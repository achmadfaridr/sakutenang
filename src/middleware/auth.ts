import type { NextFunction, Request, Response } from 'express';
import { and, eq, gt } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { authSessions, users } from '../db/schema.ts';
import { hashSessionToken } from '../lib/crypto.ts';
import { adminAuth } from '../lib/firebase-admin.ts';

export interface AppUser {
  id: number;
  uid: string;
  username: string | null;
  email: string;
  displayName: string;
  authProvider: 'password' | 'google';
}

export interface AuthRequest extends Request {
  appUser?: AppUser;
  sessionTokenHash?: string;
}

export async function upsertFirebaseUser(uid: string, email: string, name?: string): Promise<AppUser> {
  const safeName = (name && name.trim()) || email.split('@')[0] || 'Pengguna SakuTenang';
  const result = await db
    .insert(users)
    .values({
      uid,
      email,
      displayName: safeName,
    })
    .onConflictDoUpdate({
      target: users.uid,
      set: {
        email,
        displayName: safeName,
      },
    })
    .returning({
      id: users.id,
      uid: users.uid,
      username: users.username,
      email: users.email,
      displayName: users.displayName,
    });

  const row = result[0];
  return {
    id: row.id,
    uid: row.uid,
    username: row.username,
    email: row.email,
    displayName: row.displayName,
    authProvider: 'google',
  };
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Sesi belum aktif. Silakan masuk terlebih dahulu.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Token otentikasi kosong.' });
    return;
  }

  // 1. Check custom ID/Password session token stored as SHA-256 hash in PostgreSQL
  if (token.startsWith('st_')) {
    try {
      const tokenHash = hashSessionToken(token.slice(3));
      const rows = await db
        .select({
          id: users.id,
          uid: users.uid,
          username: users.username,
          email: users.email,
          displayName: users.displayName,
          expiresAt: authSessions.expiresAt,
        })
        .from(authSessions)
        .innerJoin(users, eq(authSessions.userId, users.id))
        .where(and(eq(authSessions.tokenHash, tokenHash), gt(authSessions.expiresAt, new Date())))
        .limit(1);

      if (rows.length === 0) {
        res.status(401).json({ error: 'Sesi login tidak valid atau telah berakhir.' });
        return;
      }

      const row = rows[0];
      req.sessionTokenHash = tokenHash;
      req.appUser = {
        id: row.id,
        uid: row.uid,
        username: row.username,
        email: row.email,
        displayName: row.displayName,
        authProvider: 'password',
      };
      next();
      return;
    } catch (error) {
      console.error('Session verification error:', error);
      res.status(500).json({ error: 'Gagal memverifikasi sesi. Coba beberapa saat lagi.' });
      return;
    }
  }

  // 2. Otherwise verify Firebase ID token (Google Login)
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    const appUser = await upsertFirebaseUser(
      decoded.uid,
      decoded.email ?? '',
      typeof decoded.name === 'string' ? decoded.name : undefined,
    );
    req.appUser = appUser;
    next();
    return;
  } catch (error) {
    console.error('Firebase token verification error:', error);
    res.status(401).json({ error: 'Sesi tidak valid. Silakan masuk kembali.' });
    return;
  }
};
