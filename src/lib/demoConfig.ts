export const DEMO_FESTIVAL_ID = 'demo-showcase';
export const DEMO_FESTIVAL_SLUG = 'demo';
export const DEMO_FESTIVAL_NAME = 'FESTIO Live Showcase';
export const DEMO_INSTITUTION_NAME = 'Crescent Arts & Science College';
export const DEMO_FESTIVAL_YEAR = '2026';

export const DEMO_TEAM_ID = 'demo-team-aurora';
export const DEMO_TEAM_NAME = 'Aurora House';
export const DEMO_TEAM_CODE = 'AUR';

export const DEMO_ADMIN_EMAIL = 'demo-admin@festio.site';
export const DEMO_TEAM_EMAIL = 'demo-team@festio.site';

export const DEMO_PARTICIPANT_ID = 'part-demo-1001';
export const DEMO_PARTICIPANT_CHEST = '1001';
export const DEMO_PARTICIPANT_NAME = 'Amina Rahman';
export const DEMO_PARTICIPANT_DOB = '2006-05-15';

export const DEMO_JUDGE_ASSIGNMENT_ID = 'demo-judge-assign-1';
export const DEMO_JUDGE_COMPETITION_ID = 'demo-comp-story';
export const DEMO_JUDGE_ACCESS_CODE = 'JRY-DEMO';
export const DEMO_JUDGE_PIN = '2026';

export type DemoRoleKey = 'admin' | 'team' | 'judge' | 'participant';

export interface DemoShowcaseLinks {
  demoHubUrl: string;
  publicHomeUrl: string;
  championshipUrl: string;
  directoryUrl: string;
  scheduleUrl: string;
  galleryUrl: string;
  participantLoginUrl: string;
  judgeLoginUrl: string;
  staffLoginUrl: string;
}

export function isDemoFestivalContext(input?: {
  id?: string | null;
  festivalId?: string | null;
  slug?: string | null;
  isDemo?: boolean | null;
} | null): boolean {
  if (!input) return false;
  if (input.isDemo === true) return true;
  const id = (input.id || input.festivalId || '').trim().toLowerCase();
  const slug = (input.slug || '').trim().toLowerCase();
  return id === DEMO_FESTIVAL_ID || slug === DEMO_FESTIVAL_SLUG;
}

export function normalizeOrigin(origin?: string | null): string {
  const trimmed = (origin || '').trim().replace(/\/+$/, '');
  if (trimmed && /^https?:\/\//i.test(trimmed)) return trimmed;
  return 'https://www.festio.site';
}

export function buildDemoShowcaseLinks(origin?: string | null): DemoShowcaseLinks {
  const base = normalizeOrigin(origin);
  return {
    demoHubUrl: `${base}/try-demo`,
    publicHomeUrl: `${base}/${DEMO_FESTIVAL_SLUG}`,
    championshipUrl: `${base}/${DEMO_FESTIVAL_SLUG}/championship`,
    directoryUrl: `${base}/${DEMO_FESTIVAL_SLUG}/directory`,
    scheduleUrl: `${base}/${DEMO_FESTIVAL_SLUG}/schedule`,
    galleryUrl: `${base}/${DEMO_FESTIVAL_SLUG}/gallery`,
    participantLoginUrl: `${base}/${DEMO_FESTIVAL_SLUG}/participant/login`,
    judgeLoginUrl: `${base}/${DEMO_FESTIVAL_SLUG}/judge/login`,
    staffLoginUrl: `${base}/${DEMO_FESTIVAL_SLUG}/login`,
  };
}

export function buildAiAgentDemoReplyTemplates(origin?: string | null): {
  english: string;
  malayalam: string;
} {
  const links = buildDemoShowcaseLinks(origin);
  return {
    english: [
      `Here is your instant live FESTIO demo:`,
      ``,
      `1) Interactive Demo Hub (1-click Admin, Team, Judge & Participant access):`,
      `${links.demoHubUrl}`,
      ``,
      `2) Live Public Festival Website (Results, Points, Schedule & Posters):`,
      `${links.publicHomeUrl}`,
      ``,
      `Want a personalized sandbox with your school/college name and logo? Reply with your institution name and approximate team/participant count and we will set it up in minutes.`,
    ].join('\n'),
    malayalam: [
      `ഇതാ FESTIO ലൈവ് ഡെമോ ലിങ്കുകൾ:`,
      ``,
      `1) Interactive Demo Hub (ഒറ്റ ക്ലിക്കിൽ Admin, Team Manager, Judge, Participant പോർട്ടലുകൾ ഉപയോഗിച്ചു നോക്കാൻ):`,
      `${links.demoHubUrl}`,
      ``,
      `2) Public Festival Website (റിസൾട്ടുകൾ, പോയിന്റ് ടേബിൾ, ഷെഡ്യൂൾ, വിന്നർ പോസ്റ്ററുകൾ എന്നിവ കാണാൻ):`,
      `${links.publicHomeUrl}`,
      ``,
      `നിങ്ങളുടെ സ്ഥാപനത്തിന്റെ പേരും ലോഗോയും വെച്ച് ഒരു കസ്റ്റം ഡെമോ വേണമെങ്കിൽ സ്ഥാപനത്തിന്റെ പേരും ഏകദേശ ടീം/പാർട്ടിസിപ്പന്റ് എണ്ണവും ഇവിടെ അയക്കൂ!`,
    ].join('\n'),
  };
}
