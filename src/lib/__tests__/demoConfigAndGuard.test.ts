import { describe, expect, it } from 'vitest';
import {
  buildAiAgentDemoReplyTemplates,
  buildDemoShowcaseLinks,
  DEMO_FESTIVAL_ID,
  DEMO_FESTIVAL_SLUG,
  DEMO_TEAM_ID,
  isDemoFestivalContext,
} from '@/lib/demoConfig';
import { assertNotDemoProtectedTeamMutation, isDemoFestivalScope } from '@/lib/demoGuard';
import { isValidFestivalSlug, RESERVED_FESTIVAL_SLUGS } from '@/domain/platformConfig';

describe('demoConfig & demoGuard', () => {
  it('reserves try-demo route while allowing /demo as a multi-festival slug', () => {
    expect(RESERVED_FESTIVAL_SLUGS.has('try-demo')).toBe(true);
    expect(isValidFestivalSlug('try-demo')).toBe(false);
    expect(RESERVED_FESTIVAL_SLUGS.has(DEMO_FESTIVAL_SLUG)).toBe(false);
    expect(isValidFestivalSlug(DEMO_FESTIVAL_SLUG)).toBe(true);
  });

  it('detects demo festival context and scope cleanly', () => {
    expect(isDemoFestivalContext({ id: DEMO_FESTIVAL_ID })).toBe(true);
    expect(isDemoFestivalContext({ slug: DEMO_FESTIVAL_SLUG })).toBe(true);
    expect(isDemoFestivalContext({ isDemo: true, id: 'custom-id' })).toBe(true);
    expect(isDemoFestivalContext({ id: 'college-fest-2026', slug: 'college-fest' })).toBe(false);

    expect(isDemoFestivalScope({ festivalId: DEMO_FESTIVAL_ID })).toBe(true);
    expect(isDemoFestivalScope({ festivalId: 'other', slug: DEMO_FESTIVAL_SLUG })).toBe(true);
    expect(isDemoFestivalScope({ festivalId: 'other', slug: 'other' })).toBe(false);
  });

  it('blocks disabling or hijacking the primary demo team while allowing regular festivals', () => {
    const demoScope = { festivalId: DEMO_FESTIVAL_ID, slug: DEMO_FESTIVAL_SLUG };
    const normalScope = { festivalId: 'fest-2026', slug: 'fest-2026' };

    expect(() =>
      assertNotDemoProtectedTeamMutation(demoScope, DEMO_TEAM_ID, 'Disabling portal access')
    ).toThrow(/Validation Error:/);

    expect(() =>
      assertNotDemoProtectedTeamMutation(demoScope, 'demo-team-zenith', 'Disabling portal access')
    ).not.toThrow();

    expect(() =>
      assertNotDemoProtectedTeamMutation(normalScope, DEMO_TEAM_ID, 'Disabling portal access')
    ).not.toThrow();
  });

  it('builds consistent demo links and bilingual AI sales agent templates', () => {
    const links = buildDemoShowcaseLinks('https://www.festio.site/');
    expect(links.demoHubUrl).toBe('https://www.festio.site/try-demo');
    expect(links.publicHomeUrl).toBe('https://www.festio.site/demo');
    expect(links.participantLoginUrl).toBe('https://www.festio.site/demo/participant/login');

    const templates = buildAiAgentDemoReplyTemplates('https://www.festio.site');
    expect(templates.english).toContain('https://www.festio.site/try-demo');
    expect(templates.english).toContain('https://www.festio.site/demo');
    expect(templates.malayalam).toContain('https://www.festio.site/try-demo');
    expect(templates.malayalam).toContain('https://www.festio.site/demo');
  });
});
