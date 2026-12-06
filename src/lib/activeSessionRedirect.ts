import { auth } from '@/lib/firebase/client';
import { onAuthStateChanged, signOut, type Auth, type User } from 'firebase/auth';

const TEAM_STORAGE_KEY = 'fest_current_team_user_v2';
const JUDGE_SESSION_KEY = 'judge_session';

async function waitForCurrentUser(firebaseAuth: Auth): Promise<User | null> {
  const maybeReady = (firebaseAuth as Auth & { authStateReady?: () => Promise<void> }).authStateReady;
  if (typeof maybeReady === 'function') {
    await maybeReady.call(firebaseAuth);
    return firebaseAuth.currentUser;
  }
  return new Promise((resolve) => {
    const unsubscribe = onAuthStateChanged(firebaseAuth, (user) => {
      unsubscribe();
      resolve(user);
    });
  });
}

function clearTeamStorage() {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(TEAM_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

export function clearJudgeSession() {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(JUDGE_SESSION_KEY);
  } catch {
    // ignore storage errors
  }
}

/**
 * Checks whether a Firebase staff/admin/team/super-admin user currently holds a
 * valid, non-expired, non-revoked session and returns their portal destination URL.
 * Returns null (and clears stale sessions when timed out/disabled) if unauthenticated.
 */
export async function resolveActiveStaffDestination(options?: {
  expectedFestivalSlug?: string;
  signOutOnInvalid?: boolean;
}): Promise<string | null> {
  if (!auth) return null;

  const user = await waitForCurrentUser(auth);
  if (!user) return null;

  try {
    const expectedSlug = options?.expectedFestivalSlug?.trim();
    const verifyWithToken = async (token: string) =>
      fetch('/api/auth/staff-login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        cache: 'no-store',
        body: JSON.stringify(expectedSlug ? { expectedFestivalSlug: expectedSlug } : {}),
      });

    let res = await verifyWithToken(await user.getIdToken());
    let data = await res.json().catch(() => ({}));

    if (res.ok && data.needsTokenRefresh) {
      res = await verifyWithToken(await user.getIdToken(true));
      data = await res.json().catch(() => ({}));
    }

    if (!res.ok || !data.success || typeof data.redirectUrl !== 'string') {
      const isCrossFestivalMismatch = Boolean(expectedSlug) && res.status === 403;
      if (options?.signOutOnInvalid !== false && !isCrossFestivalMismatch) {
        await signOut(auth).catch(() => {});
        clearTeamStorage();
      }
      return null;
    }

    if (typeof window !== 'undefined') {
      try {
        if (data.role === 'TEAM_MANAGER' && data.team) {
          localStorage.setItem(TEAM_STORAGE_KEY, JSON.stringify(data.team));
        } else {
          localStorage.removeItem(TEAM_STORAGE_KEY);
        }
      } catch {
        // ignore storage errors
      }
    }

    return data.redirectUrl;
  } catch {
    return null;
  }
}

/**
 * Verifies whether a Participant HttpOnly session cookie is still active and valid.
 */
export async function resolveActiveParticipantDestination(
  headers?: Record<string, string>
): Promise<boolean> {
  try {
    const res = await fetch('/api/participant/me', {
      method: 'GET',
      headers: headers ? { Accept: 'application/json', ...headers } : { Accept: 'application/json' },
      credentials: 'same-origin',
      cache: 'no-store',
    });
    return res.ok;
  } catch {
    return false;
  }
}

/**
 * Verifies whether a stored judge session in sessionStorage is still active and valid.
 * Clears stale or expired judge sessions automatically.
 */
export async function resolveActiveJudgeDestination(
  headers?: Record<string, string>
): Promise<{ assignmentId: string; competitionId: string } | null> {
  if (typeof window === 'undefined') return null;

  let stored: {
    assignment?: { id?: string; competitionId?: string };
    secret?: string;
  } | null = null;

  try {
    const raw = window.sessionStorage.getItem(JUDGE_SESSION_KEY);
    if (!raw) return null;
    stored = JSON.parse(raw);
  } catch {
    clearJudgeSession();
    return null;
  }

  const assignmentId = typeof stored?.assignment?.id === 'string' ? stored.assignment.id.trim() : '';
  const competitionId =
    typeof stored?.assignment?.competitionId === 'string'
      ? stored.assignment.competitionId.trim()
      : '';
  const secret = typeof stored?.secret === 'string' ? stored.secret.trim() : '';

  if (!assignmentId || !competitionId || !secret) {
    clearJudgeSession();
    return null;
  }

  try {
    const res = await fetch('/api/judge/session', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(headers || {}),
      },
      cache: 'no-store',
      body: JSON.stringify({ assignmentId, competitionId, secret }),
    });

    if (res.ok) {
      return { assignmentId, competitionId };
    }

    if ([401, 403, 404, 410].includes(res.status)) {
      clearJudgeSession();
    }
    return null;
  } catch {
    return null;
  }
}
