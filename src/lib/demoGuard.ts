import type { FestivalScopeTarget } from '@/lib/firebase/festivalScope';
import { DEMO_FESTIVAL_ID, DEMO_FESTIVAL_SLUG, DEMO_TEAM_ID } from '@/lib/demoConfig';

export function isDemoFestivalScope(scope?: Pick<FestivalScopeTarget, 'festivalId' | 'slug'> | null): boolean {
  if (!scope) return false;
  return (
    scope.festivalId?.trim().toLowerCase() === DEMO_FESTIVAL_ID ||
    scope.slug?.trim().toLowerCase() === DEMO_FESTIVAL_SLUG
  );
}

/**
 * Prevents public demo visitors from disabling, deleting, or replacing the
 * shared Aurora House Team Manager account used by the /try-demo hub.
 */
export function assertNotDemoProtectedTeamMutation(
  scope: Pick<FestivalScopeTarget, 'festivalId' | 'slug'> | null | undefined,
  teamId: string,
  actionDescription: string
): void {
  if (!isDemoFestivalScope(scope)) return;
  if (teamId.trim() === DEMO_TEAM_ID) {
    throw new Error(
      `Validation Error: ${actionDescription} for the primary demo team is disabled in the public demo sandbox so other visitors can keep testing.`
    );
  }
}
