/**
 * Server-Side API Festival Scope Resolver.
 *
 * Resolves the target FestivalScopeTarget for API route handlers while enforcing
 * fail-closed cross-festival isolation for festival-scoped accounts.
 */

import type { NextRequest } from 'next/server';
import type { CollectionReference, DocumentReference, Firestore } from 'firebase-admin/firestore';
import {
  LEGACY_ROOT_DISABLED_MESSAGE,
  LEGACY_ROOT_FESTIVAL_ID,
  assertValidFestivalId,
  getFestivalCollectionPath,
  getFestivalDocPath,
  isLegacyRootFestivalEnabled,
  type FestivalCollectionName,
  type FestivalScopeTarget,
} from '@/lib/firebase/festivalScope';
import type { VerifiedUserContext } from '@/services/authService';

function ensureLegacyRootAllowed(scope: FestivalScopeTarget): FestivalScopeTarget {
  if (scope.isLegacyRoot && !isLegacyRootFestivalEnabled()) {
    throw new Error(`Not Found: ${LEGACY_ROOT_DISABLED_MESSAGE}`);
  }
  return scope;
}

export function resolveApiFestivalScope(
  req: NextRequest,
  user?: Pick<VerifiedUserContext, 'role' | 'festivalId' | 'festivalSlug'> | null
): FestivalScopeTarget {
  const requestedId =
    req.headers.get('x-festival-id')?.trim() ||
    req.nextUrl.searchParams.get('festivalId')?.trim() ||
    '';

  if (user && user.role !== 'SUPER_ADMIN') {
    if (user.festivalId) {
      if (requestedId && requestedId !== user.festivalId) {
        throw new Error(
          `Unauthorized: Cross-festival access denied. Account is bound to "${user.festivalId}", not "${requestedId}".`
        );
      }
      return {
        festivalId: assertValidFestivalId(user.festivalId),
        slug: user.festivalSlug,
        isLegacyRoot: false,
      };
    }

    // Legacy-root scoped staff without a festivalId cannot target isolated festivals via headers.
    if (requestedId && requestedId !== LEGACY_ROOT_FESTIVAL_ID) {
      throw new Error(
        `Unauthorized: Cross-festival access denied. Account is bound to "${LEGACY_ROOT_FESTIVAL_ID}", not "${requestedId}".`
      );
    }
    return ensureLegacyRootAllowed({
      festivalId: LEGACY_ROOT_FESTIVAL_ID,
      isLegacyRoot: true,
    });
  }

  if (requestedId && requestedId !== LEGACY_ROOT_FESTIVAL_ID) {
    return {
      festivalId: assertValidFestivalId(requestedId),
      isLegacyRoot: false,
    };
  }

  return ensureLegacyRootAllowed({
    festivalId: LEGACY_ROOT_FESTIVAL_ID,
    isLegacyRoot: true,
  });
}

export function getAdminFestivalCollection(
  db: Firestore,
  scope: FestivalScopeTarget,
  collectionName: FestivalCollectionName
): CollectionReference {
  return db.collection(getFestivalCollectionPath(scope, collectionName));
}

export function getAdminFestivalDoc(
  db: Firestore,
  scope: FestivalScopeTarget,
  collectionName: FestivalCollectionName,
  docId: string
): DocumentReference {
  return db.doc(getFestivalDocPath(scope, collectionName, docId));
}
