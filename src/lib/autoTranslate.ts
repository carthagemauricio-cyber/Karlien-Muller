import ptTranslations from '../i18n/pt.json';
import enTranslations from '../i18n/en.json';
import {
  DEFAULT_ANNOUNCEMENTS,
  DEFAULT_EVENTS,
  DEFAULT_SCHEDULES,
  DEFAULT_SERMONS,
  DEFAULT_SITE_CONTENT,
} from '../data/defaultContent';

const PT_TO_EN_MAP = new Map<string, string>();

function registerPair(ptText?: string, enText?: string): void {
  const pt = (ptText || '').trim();
  const en = (enText || '').trim();
  if (!pt || !en) return;
  const key = pt.toLowerCase();
  if (!PT_TO_EN_MAP.has(key)) {
    PT_TO_EN_MAP.set(key, en);
  }
}

function registerJsonNode(ptNode: unknown, enNode: unknown): void {
  if (typeof ptNode === 'string' && typeof enNode === 'string') {
    registerPair(ptNode, enNode);
    return;
  }
  if (
    ptNode &&
    enNode &&
    typeof ptNode === 'object' &&
    typeof enNode === 'object' &&
    !Array.isArray(ptNode) &&
    !Array.isArray(enNode)
  ) {
    const ptObj = ptNode as Record<string, unknown>;
    const enObj = enNode as Record<string, unknown>;
    for (const key of Object.keys(ptObj)) {
      if (key in enObj) {
        registerJsonNode(ptObj[key], enObj[key]);
      }
    }
  }
}

// Seed from existing i18n translation files
registerJsonNode(ptTranslations, enTranslations);

// Seed from institutional defaults
registerPair(DEFAULT_SITE_CONTENT.sloganPt, DEFAULT_SITE_CONTENT.sloganEn);
registerPair(DEFAULT_SITE_CONTENT.heroTitlePt, DEFAULT_SITE_CONTENT.heroTitleEn);
registerPair(DEFAULT_SITE_CONTENT.heroSubtitlePt, DEFAULT_SITE_CONTENT.heroSubtitleEn);
registerPair(DEFAULT_SITE_CONTENT.welcomeTitlePt, DEFAULT_SITE_CONTENT.welcomeTitleEn);
registerPair(DEFAULT_SITE_CONTENT.welcomeMessagePt, DEFAULT_SITE_CONTENT.welcomeMessageEn);
registerPair(DEFAULT_SITE_CONTENT.leadershipTitlePt, DEFAULT_SITE_CONTENT.leadershipTitleEn);
registerPair(DEFAULT_SITE_CONTENT.leadershipMessagePt, DEFAULT_SITE_CONTENT.leadershipMessageEn);
registerPair(DEFAULT_SITE_CONTENT.aboutHistoryPt, DEFAULT_SITE_CONTENT.aboutHistoryEn);
registerPair(DEFAULT_SITE_CONTENT.aboutMissionPt, DEFAULT_SITE_CONTENT.aboutMissionEn);
registerPair(DEFAULT_SITE_CONTENT.aboutVisionPt, DEFAULT_SITE_CONTENT.aboutVisionEn);
registerPair(DEFAULT_SITE_CONTENT.aboutValuesPt, DEFAULT_SITE_CONTENT.aboutValuesEn);
registerPair(DEFAULT_SITE_CONTENT.aboutObjectivesPt, DEFAULT_SITE_CONTENT.aboutObjectivesEn);
registerPair(DEFAULT_SITE_CONTENT.leadershipTeamPt, DEFAULT_SITE_CONTENT.leadershipTeamEn);

for (const s of DEFAULT_SCHEDULES) {
  registerPair(s.titlePt, s.titleEn);
  registerPair(s.dayPt, s.dayEn);
  registerPair(s.locationPt, s.locationEn);
  registerPair(s.descriptionPt, s.descriptionEn);
}

for (const a of DEFAULT_ANNOUNCEMENTS) {
  registerPair(a.titlePt, a.titleEn);
  registerPair(a.contentPt, a.contentEn);
}

for (const sr of DEFAULT_SERMONS) {
  registerPair(sr.titlePt, sr.titleEn);
  registerPair(sr.summaryPt, sr.summaryEn);
}

for (const ev of DEFAULT_EVENTS) {
  registerPair(ev.titlePt, ev.titleEn);
  registerPair(ev.descriptionPt, ev.descriptionEn);
  registerPair(ev.locationPt, ev.locationEn);
}

// Common Mozambican Portuguese church terms & schedule days
const EXTRA_CHURCH_PAIRS: [string, string][] = [
  ['Domingo', 'Sunday'],
  ['Domingos', 'Sundays'],
  ['Segunda-feira', 'Monday'],
  ['Segundas-feiras', 'Mondays'],
  ['Terça-feira', 'Tuesday'],
  ['Terças-feiras', 'Tuesdays'],
  ['Quarta-feira', 'Wednesday'],
  ['Quartas-feiras', 'Wednesdays'],
  ['Quinta-feira', 'Thursday'],
  ['Quintas-feiras', 'Thursdays'],
  ['Sexta-feira', 'Friday'],
  ['Sextas-feiras', 'Fridays'],
  ['Sábado', 'Saturday'],
  ['Sábados', 'Saturdays'],
  ['Todos os domingos', 'Every Sunday'],
  ['Todas as quartas-feiras', 'Every Wednesday'],
  ['Todas as sextas-feiras', 'Every Friday'],
  ['Todos os sábados', 'Every Saturday'],
  ['Templo Principal', 'Main Sanctuary'],
  ['Sede da Igreja', 'Church Headquarters'],
  ['Auditório Principal', 'Main Auditorium'],
  ['Culto de Domingo', 'Sunday Worship Service'],
  ['Culto Dominical', 'Sunday Worship Service'],
  ['Culto de Oração', 'Prayer Service'],
  ['Culto de Ensino', 'Bible Teaching Service'],
  ['Culto da Família', 'Family Service'],
  ['Culto de Jovens', 'Youth Service'],
  ['Culto de Cura', 'Healing Service'],
  ['Culto de Libertação', 'Deliverance Service'],
  ['Culto de Acção de Graças', 'Thanksgiving Service'],
  ['Vigília de Oração', 'Prayer Vigil'],
  ['Campanha de Oração', 'Prayer Campaign'],
  ['Jejum e Oração', 'Fasting and Prayer'],
  ['Batismo nas Águas', 'Water Baptism'],
  ['Conferência Anual', 'Annual Conference'],
  ['Escola Bíblica Dominical', 'Sunday Bible School'],
  ['Santa Ceia', 'Holy Communion'],
  ['Estudo Bíblico', 'Bible Study'],
  ['Maputo, Moçambique', 'Maputo, Mozambique'],
  ['Matola, Moçambique', 'Matola, Mozambique'],
  ['Beira, Moçambique', 'Beira, Mozambique'],
  ['Nampula, Moçambique', 'Nampula, Mozambique'],
  ['Quelimane, Moçambique', 'Quelimane, Mozambique'],
  ['Tete, Moçambique', 'Tete, Mozambique'],
  ['Xai-Xai, Moçambique', 'Xai-Xai, Mozambique'],
  ['Inhambane, Moçambique', 'Inhambane, Mozambique'],
];

for (const [pt, en] of EXTRA_CHURCH_PAIRS) {
  registerPair(pt, en);
}

/**
 * Resolves the English display/storage value for a Portuguese-only admin entry
 * by reusing existing i18n/default translations and preserving any existing
 * English translation when the Portuguese source text was not modified.
 */
export function resolveEnglishFromPortuguese(
  ptValue: string,
  previousPt?: string,
  previousEn?: string
): string {
  const cleanPt = ptValue.trim();
  if (!cleanPt) return '';

  if (
    previousPt !== undefined &&
    cleanPt === previousPt.trim() &&
    previousEn &&
    previousEn.trim()
  ) {
    return previousEn.trim();
  }

  const exact = PT_TO_EN_MAP.get(cleanPt.toLowerCase());
  if (exact) {
    return exact;
  }

  return cleanPt;
}

/**
 * Selects the localized string for visitor display, preserving existing curated
 * English fields and falling back to automatic PT->EN translation or Portuguese.
 */
export function getLocalizedField(
  lang: 'pt' | 'en',
  ptValue?: string,
  enValue?: string
): string {
  const pt = (ptValue || '').trim();
  if (lang === 'pt') return pt;
  const en = (enValue || '').trim();
  if (en && en !== pt) return en;
  if (en) return resolveEnglishFromPortuguese(en);
  return resolveEnglishFromPortuguese(pt);
}
