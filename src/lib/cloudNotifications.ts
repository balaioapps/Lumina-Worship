import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  auth,
  buildFirestoreErrorInfo,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from './firebaseClient';

export type CloudNotificationKind = 'verse' | 'pix' | 'notice' | 'update';

export interface CloudNotification {
  id: string;
  kind: CloudNotificationKind;
  title: string;
  body: string;
  reference: string;
  pixKey: string;
  pixRecipient: string;
  actionLabel: string;
  actionUrl: string;
  active: boolean;
  pinned: boolean;
  authorId: string;
  createdAtMs: number;
  updatedAtMs: number;
  isFallback?: boolean;
}

export interface CloudNotificationDraft {
  kind: CloudNotificationKind;
  title: string;
  body: string;
  reference: string;
  pixKey: string;
  pixRecipient: string;
  actionLabel: string;
  actionUrl: string;
  active: boolean;
  pinned: boolean;
}

// Synchronized verbatim with firebase-blueprint.json & firestore.rules
export const NOTIFICATION_LIMITS = {
  titleMin: 2,
  titleMax: 110,
  bodyMin: 2,
  bodyMax: 1500,
  referenceMax: 80,
  pixKeyMax: 140,
  pixRecipientMax: 80,
  actionLabelMax: 40,
  actionUrlMax: 300,
} as const;

export const NOTIFICATION_KIND_LABELS: Record<CloudNotificationKind, string> = {
  verse: 'Versículo',
  pix: 'Apoio PIX',
  notice: 'Aviso',
  update: 'Novidade',
};

const BOOTSTRAPPED_ADMIN_EMAIL = 'ojoaobalaio@gmail.com';
const NOTIFICATIONS_COLLECTION = 'notifications';
const CACHE_STORAGE_KEY = 'lumina_cloud_notifications_cache_v1';
const READ_IDS_STORAGE_KEY = 'lumina_cloud_notifications_read_v1';

export const OFFLINE_FALLBACK_NOTIFICATION: CloudNotification = {
  id: 'fallback-verse-daily',
  kind: 'verse',
  title: '“Lâmpada para os meus pés é a tua palavra e luz, para o meu caminho.”',
  body: '“Lâmpada para os meus pés é a tua palavra e luz, para o meu caminho.”\n\nQue Deus abençoe o culto e toda a equipe de mídia da sua igreja hoje.',
  reference: 'Salmos 119:105',
  pixKey: '',
  pixRecipient: '',
  actionLabel: '',
  actionUrl: '',
  active: true,
  pinned: false,
  authorId: 'system',
  createdAtMs: 0,
  updatedAtMs: 0,
  isFallback: true,
};

function toMillis(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (val && typeof val === 'object' && 'seconds' in val) {
    const secs = Number((val as { seconds?: unknown }).seconds);
    if (Number.isFinite(secs)) return secs * 1000;
  }
  return Date.now();
}

function normalizeKind(val: unknown): CloudNotificationKind {
  if (val === 'verse' || val === 'pix' || val === 'notice' || val === 'update') {
    return val;
  }
  return 'notice';
}

function mapDocToNotification(id: string, raw: Record<string, unknown>): CloudNotification {
  return {
    id,
    kind: normalizeKind(raw.kind),
    title: String(raw.title ?? '').trim(),
    body: String(raw.body ?? '').trim(),
    reference: String(raw.reference ?? '').trim(),
    pixKey: String(raw.pixKey ?? '').trim(),
    pixRecipient: String(raw.pixRecipient ?? '').trim(),
    actionLabel: String(raw.actionLabel ?? '').trim(),
    actionUrl: String(raw.actionUrl ?? '').trim(),
    active: Boolean(raw.active),
    pinned: Boolean(raw.pinned),
    authorId: String(raw.authorId ?? ''),
    createdAtMs: toMillis(raw.createdAt),
    updatedAtMs: toMillis(raw.updatedAt),
  };
}

export function sortNotifications(list: CloudNotification[]): CloudNotification[] {
  return [...list].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    if (b.updatedAtMs !== a.updatedAtMs) return b.updatedAtMs - a.updatedAtMs;
    return b.createdAtMs - a.createdAtMs;
  });
}

export function loadCachedNotifications(): CloudNotification[] {
  try {
    const raw = localStorage.getItem(CACHE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return sortNotifications(
      parsed
        .filter((item): item is CloudNotification => Boolean(item && typeof item.id === 'string' && typeof item.title === 'string'))
        .slice(0, 15)
    );
  } catch {
    return [];
  }
}

export function saveCachedNotifications(list: CloudNotification[]): void {
  try {
    const clean = list.filter((item) => !item.isFallback).slice(0, 15);
    localStorage.setItem(CACHE_STORAGE_KEY, JSON.stringify(clean));
  } catch {
    // ignore storage errors
  }
}

export function loadReadNotificationIds(): Set<string> {
  try {
    const raw = localStorage.getItem(READ_IDS_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return new Set();
    return new Set(parsed.filter((id): id is string => typeof id === 'string').slice(0, 200));
  } catch {
    return new Set();
  }
}

export function saveReadNotificationIds(ids: Set<string>): void {
  try {
    localStorage.setItem(READ_IDS_STORAGE_KEY, JSON.stringify(Array.from(ids).slice(-200)));
  } catch {
    // ignore storage errors
  }
}

export function validateNotificationDraft(
  draft: CloudNotificationDraft
): { ok: true; sanitized: CloudNotificationDraft } | { ok: false; error: string } {
  const kind = normalizeKind(draft.kind);
  const title = draft.title.trim().slice(0, NOTIFICATION_LIMITS.titleMax);
  const body = draft.body.trim().slice(0, NOTIFICATION_LIMITS.bodyMax);
  const reference = draft.reference.trim().slice(0, NOTIFICATION_LIMITS.referenceMax);
  const pixKey = draft.pixKey.trim().slice(0, NOTIFICATION_LIMITS.pixKeyMax);
  const pixRecipient = draft.pixRecipient.trim().slice(0, NOTIFICATION_LIMITS.pixRecipientMax);
  const actionLabel = draft.actionLabel.trim().slice(0, NOTIFICATION_LIMITS.actionLabelMax);
  const actionUrl = draft.actionUrl.trim().slice(0, NOTIFICATION_LIMITS.actionUrlMax);

  if (title.length < NOTIFICATION_LIMITS.titleMin) {
    return { ok: false, error: 'Informe um título curto com pelo menos 2 caracteres.' };
  }
  if (body.length < NOTIFICATION_LIMITS.bodyMin) {
    return { ok: false, error: 'Escreva a mensagem completa com pelo menos 2 caracteres.' };
  }
  if (actionUrl && !/^https:\/\/.+/i.test(actionUrl)) {
    return { ok: false, error: 'O link opcional deve começar com https://' };
  }
  if (actionUrl) {
    try {
      const parsed = new URL(actionUrl);
      if (parsed.protocol !== 'https:') {
        return { ok: false, error: 'Somente links HTTPS são permitidos.' };
      }
    } catch {
      return { ok: false, error: 'O endereço do link informado não é válido.' };
    }
  }

  return {
    ok: true,
    sanitized: {
      kind,
      title,
      body,
      reference,
      pixKey,
      pixRecipient,
      actionLabel,
      actionUrl,
      active: Boolean(draft.active),
      pinned: Boolean(draft.pinned),
    },
  };
}

/**
 * Verifies whether the signed-in Google account is authorized to manage notifications.
 */
export async function checkIsAuthorizedAdmin(user: User | null): Promise<boolean> {
  if (!user || !user.emailVerified) return false;
  if ((user.email || '').toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL) {
    return true;
  }
  try {
    const adminDoc = await getDoc(doc(db, 'admins', user.uid));
    return adminDoc.exists();
  } catch {
    return false;
  }
}

export async function signInAdminWithGoogle(): Promise<{
  ok: boolean;
  user?: User;
  error?: string;
}> {
  try {
    const result = await signInWithPopup(auth, googleProvider);
    const allowed = await checkIsAuthorizedAdmin(result.user);
    if (!allowed) {
      await signOut(auth);
      return {
        ok: false,
        error: 'Esta conta Google não tem permissão de administrador do Lumina Worship.',
      };
    }
    return { ok: true, user: result.user };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('popup-closed-by-user') || msg.includes('cancelled-popup-request')) {
      return { ok: false, error: 'Login cancelado.' };
    }
    return {
      ok: false,
      error: 'Não foi possível concluir o login com Google. Verifique sua conexão e tente novamente.',
    };
  }
}

export async function signOutAdmin(): Promise<void> {
  try {
    await signOut(auth);
  } catch {
    // ignore sign-out errors
  }
}

/**
 * Public real-time subscription used by all churches (no sign-in required).
 * Enforces where('active', '==', true) + limit(15) to match security rules & quota efficiency.
 */
export function subscribeActiveNotifications(
  onData: (items: CloudNotification[]) => void,
  onStatus?: (status: { online: boolean; error?: string }) => void
): Unsubscribe {
  const q = query(
    collection(db, NOTIFICATIONS_COLLECTION),
    where('active', '==', true),
    limit(15)
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const items = sortNotifications(
        snapshot.docs.map((docSnap) =>
          mapDocToNotification(docSnap.id, docSnap.data() as Record<string, unknown>)
        )
      );
      saveCachedNotifications(items);
      onData(items);
      onStatus?.({ online: true });
    },
    (error) => {
      const errInfo = buildFirestoreErrorInfo(error, OperationType.LIST, NOTIFICATIONS_COLLECTION);
      console.error('Firestore Error: ', JSON.stringify(errInfo));
      onStatus?.({ online: false, error: errInfo.error });
    }
  );
}

/**
 * Admin-only real-time subscription (returns both active and paused notifications).
 */
export function subscribeAdminNotifications(
  onData: (items: CloudNotification[]) => void,
  onError?: (message: string) => void
): Unsubscribe {
  const q = query(collection(db, NOTIFICATIONS_COLLECTION), limit(50));

  return onSnapshot(
    q,
    (snapshot) => {
      const items = sortNotifications(
        snapshot.docs.map((docSnap) =>
          mapDocToNotification(docSnap.id, docSnap.data() as Record<string, unknown>)
        )
      );
      onData(items);
    },
    (error) => {
      const errInfo = buildFirestoreErrorInfo(error, OperationType.LIST, NOTIFICATIONS_COLLECTION);
      console.error('Firestore Error: ', JSON.stringify(errInfo));
      onError?.('Sem permissão ou sem conexão para carregar notificações.');
    }
  );
}

function createSafeNotificationId(): string {
  const rand =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/[^a-zA-Z0-9_-]/g, '')
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  return `ntf_${rand}`.slice(0, 64);
}

export async function createCloudNotification(draft: CloudNotificationDraft): Promise<string> {
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Faça login como administrador para publicar.');
  }
  const validated = validateNotificationDraft(draft);
  if ('error' in validated) {
    throw new Error(validated.error);
  }
  const id = createSafeNotificationId();
  const docPath = `${NOTIFICATIONS_COLLECTION}/${id}`;
  try {
    await setDoc(doc(db, NOTIFICATIONS_COLLECTION, id), {
      ...validated.sanitized,
      authorId: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, docPath);
  }
}

export async function updateCloudNotification(
  id: string,
  draft: CloudNotificationDraft
): Promise<void> {
  const validated = validateNotificationDraft(draft);
  if ('error' in validated) {
    throw new Error(validated.error);
  }
  const docPath = `${NOTIFICATIONS_COLLECTION}/${id}`;
  try {
    await updateDoc(doc(db, NOTIFICATIONS_COLLECTION, id), {
      ...validated.sanitized,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function toggleCloudNotificationActive(id: string, active: boolean): Promise<void> {
  const docPath = `${NOTIFICATIONS_COLLECTION}/${id}`;
  try {
    await updateDoc(doc(db, NOTIFICATIONS_COLLECTION, id), {
      active: Boolean(active),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function toggleCloudNotificationPinned(id: string, pinned: boolean): Promise<void> {
  const docPath = `${NOTIFICATIONS_COLLECTION}/${id}`;
  try {
    await updateDoc(doc(db, NOTIFICATIONS_COLLECTION, id), {
      pinned: Boolean(pinned),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, docPath);
  }
}

export async function deleteCloudNotification(id: string): Promise<void> {
  const docPath = `${NOTIFICATIONS_COLLECTION}/${id}`;
  try {
    await deleteDoc(doc(db, NOTIFICATIONS_COLLECTION, id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, docPath);
  }
}
