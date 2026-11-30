/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  User
} from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import { StepItem } from './types';

export const OWNER_EMAIL = 'devayam301@gmail.com';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write'
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map(provider => ({
          providerId: provider.providerId,
          email: provider.email
        })) || []
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

export async function signInWithGoogle(): Promise<User> {
  const result = await signInWithPopup(auth, googleProvider);
  return result.user;
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

export function emailToMemberId(email: string): string {
  return email.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '_');
}

export function sanitizeDocId(rawId: string, prefix = 'lesson'): string {
  const cleaned = rawId
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
  return cleaned || `${prefix}-${Date.now()}`;
}

export function isOwnerEmail(email?: string | null): boolean {
  return Boolean(email && email.trim().toLowerCase() === OWNER_EMAIL);
}

export function sanitizeStepsForFirestore(steps: StepItem[]): Record<string, unknown>[] {
  const bounded = (Array.isArray(steps) ? steps : []).slice(0, 150);
  if (bounded.length === 0) {
    return [{ id: 's1', holdSecs: 5, text: '', col: 'col1' }];
  }
  return bounded.map((s, idx) => {
    const out: Record<string, unknown> = {
      id: String(s.id || `s${idx + 1}`).slice(0, 64),
      holdSecs: Number.isFinite(Number(s.holdSecs)) ? Math.max(1, Math.min(120, Math.round(Number(s.holdSecs)))) : 5,
      text: String(s.text ?? '').slice(0, 4000),
      col: s.col === 'col2' || s.col === 'col3' ? s.col : 'col1'
    };
    if (typeof s.stepSpeed === 'number' && Number.isFinite(s.stepSpeed)) {
      out.stepSpeed = Math.max(0.25, Math.min(3, s.stepSpeed));
    }
    if (s.narration) out.narration = String(s.narration).slice(0, 4000);
    if (s.highlightColor) out.highlightColor = String(s.highlightColor).slice(0, 32);
    if (s.boxStyle) out.boxStyle = String(s.boxStyle).slice(0, 32);
    if (s.customColor) out.customColor = String(s.customColor).slice(0, 32);
    if (typeof s.customFontSize === 'number' && Number.isFinite(s.customFontSize)) {
      out.customFontSize = Math.max(10, Math.min(48, Math.round(s.customFontSize)));
    }
    if (s.pinned) out.pinned = true;
    if (s.isSimplification) out.isSimplification = true;
    if (s.isCallout) out.isCallout = true;
    if (s.calloutGroup) out.calloutGroup = String(s.calloutGroup).slice(0, 64);
    if (s.questionHighlight) out.questionHighlight = String(s.questionHighlight).slice(0, 300);
    if (s.revealAfterPhrase) out.revealAfterPhrase = String(s.revealAfterPhrase).slice(0, 300);
    if (s.visualNote) out.visualNote = String(s.visualNote).slice(0, 2000);
    return out;
  });
}
