import { doc, DocumentReference, getDoc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { db } from './firebase';
import {
  detectLikelyLanguage,
  hashTranslationText,
  isTranslationRateLimited,
  needsRemoteCompanionTranslation,
  shouldSkipTranslation,
  translateDynamicBatch,
} from './autoTranslate';
import type {
  Announcement,
  ChurchEvent,
  ChurchSchedule,
  DigitalBook,
  MediaAsset,
  PublicFinanceSummary,
  Sermon,
  SiteContent,
  Testimony,
} from '../types';

export interface BilingualFieldSpec {
  ptField: string;
  enField: string;
  ptValue: string;
  enValue: string;
  maxLen: number;
}

const TRANSLATION_TIMEOUT_MS = 30_000;
// Session-scoped dedupe set so backfill never re-translates the same doc field hash twice
const attemptedBackfillKeys = new Set<string>();
let activeBackfillRunning = false;

/**
 * Fires a non-blocking background Gemini translation for newly created or edited
 * bilingual Firestore fields, then safely patches only the companion language
 * field(s) if the source text has not been edited again in the meantime.
 */
export function scheduleBilingualDocTranslation(
  collectionPath: string,
  docId: string,
  fields: BilingualFieldSpec[],
  context: string
): Promise<void> {
  if (!docId || fields.length === 0) return Promise.resolve();
  const docRef: DocumentReference = doc(db, collectionPath, docId);

  const toEn: BilingualFieldSpec[] = [];
  const toPt: BilingualFieldSpec[] = [];

  for (const field of fields) {
    const pt = field.ptValue.trim();
    const en = field.enValue.trim();
    if (!pt || shouldSkipTranslation(pt)) continue;

    // Case 1: Admin typed in English inside the primary field -> keep original in *En and translate *Pt
    if ((!en || en === pt) && detectLikelyLanguage(pt) === 'en') {
      toPt.push(field);
      continue;
    }

    // Case 2: Standard PT source missing or holding a stale wrong-language companion
    if (needsRemoteCompanionTranslation(pt, en, 'en')) {
      toEn.push(field);
    }
  }

  if (toEn.length === 0 && toPt.length === 0) return Promise.resolve();

  return (async () => {
    try {
      const [enMap, ptMap] = await Promise.all([
        toEn.length > 0
          ? translateDynamicBatch(
              toEn.map((f) => ({ id: f.ptField, text: f.ptValue, sourceLang: 'pt' as const })),
              'en',
              context,
              TRANSLATION_TIMEOUT_MS
            )
          : Promise.resolve(new Map<string, string>()),
        toPt.length > 0
          ? translateDynamicBatch(
              toPt.map((f) => ({ id: f.ptField, text: f.ptValue, sourceLang: 'en' as const })),
              'pt',
              context,
              TRANSLATION_TIMEOUT_MS
            )
          : Promise.resolve(new Map<string, string>()),
      ]);

      const patch: Record<string, string> = {};
      const guards: Array<{ field: string; expected: string }> = [];

      for (const f of toEn) {
        const translated = (enMap.get(f.ptField) || '').trim().slice(0, f.maxLen);
        if (translated && translated !== f.ptValue.trim()) {
          patch[f.enField] = translated;
          guards.push({ field: f.ptField, expected: f.ptValue.trim() });
        }
      }

      for (const f of toPt) {
        const translated = (ptMap.get(f.ptField) || '').trim().slice(0, f.maxLen);
        if (translated && translated !== f.ptValue.trim()) {
          patch[f.ptField] = translated;
          patch[f.enField] = f.ptValue.trim().slice(0, f.maxLen);
          guards.push({ field: f.ptField, expected: f.ptValue.trim() });
        }
      }

      if (Object.keys(patch).length === 0 || guards.length === 0) return;

      const latestSnap = await getDoc(docRef);
      if (!latestSnap.exists()) return;
      const latestData = latestSnap.data() as Record<string, unknown>;

      // Filter out any field whose source text was edited again while translating
      const safePatch: Record<string, unknown> = {};
      for (const f of toEn) {
        if (
          f.enField in patch &&
          typeof latestData[f.ptField] === 'string' &&
          (latestData[f.ptField] as string).trim() === f.ptValue.trim()
        ) {
          safePatch[f.enField] = patch[f.enField];
        }
      }
      for (const f of toPt) {
        if (
          f.ptField in patch &&
          typeof latestData[f.ptField] === 'string' &&
          (latestData[f.ptField] as string).trim() === f.ptValue.trim()
        ) {
          safePatch[f.ptField] = patch[f.ptField];
          safePatch[f.enField] = patch[f.enField];
        }
      }

      if (Object.keys(safePatch).length === 0) return;
      safePatch.updatedAt = serverTimestamp();

      await updateDoc(docRef, safePatch);
    } catch {
      // Non-fatal: original content stays intact and live UI translation handles fallback
    }
  })();
}

/**
 * Safely scans existing loaded Firestore records when an authorized admin session
 * is active, identifies any missing or stale wrong-language companion fields,
 * and generates & persists translations without overwriting original text or
 * firing duplicate requests.
 */
export function backfillExistingFirestoreTranslations(payload: {
  siteContent?: SiteContent;
  announcements?: Announcement[];
  schedules?: ChurchSchedule[];
  sermons?: Sermon[];
  events?: ChurchEvent[];
  books?: DigitalBook[];
  mediaAssets?: MediaAsset[];
  testimonies?: Testimony[];
  publicFinanceSummary?: PublicFinanceSummary | null;
}): void {
  if (activeBackfillRunning) return;

  const jobs: Array<{
    collectionPath: string;
    docId: string;
    fields: BilingualFieldSpec[];
    context: string;
  }> = [];

  const pushIfNeeded = (
    collectionPath: string,
    docId: string,
    fields: BilingualFieldSpec[],
    context: string
  ) => {
    const needed = fields.filter((f) => {
      const pt = f.ptValue.trim();
      const en = f.enValue.trim();
      if (!pt || shouldSkipTranslation(pt)) return false;
      const isEnglishEntered = (!en || en === pt) && detectLikelyLanguage(pt) === 'en';
      const needsEn = needsRemoteCompanionTranslation(pt, en, 'en');
      if (!isEnglishEntered && !needsEn) return false;
      const key = `${collectionPath}/${docId}:${f.ptField}:${hashTranslationText(pt)}:${hashTranslationText(en)}`;
      if (attemptedBackfillKeys.has(key)) return false;
      attemptedBackfillKeys.add(key);
      return true;
    });
    if (needed.length > 0) {
      jobs.push({ collectionPath, docId, fields: needed, context });
    }
  };

  if (payload.siteContent) {
    const s = payload.siteContent;
    pushIfNeeded(
      'site_content',
      'main',
      [
        { ptField: 'sloganPt', enField: 'sloganEn', ptValue: s.sloganPt, enValue: s.sloganEn, maxLen: 160 },
        { ptField: 'heroTitlePt', enField: 'heroTitleEn', ptValue: s.heroTitlePt, enValue: s.heroTitleEn, maxLen: 200 },
        { ptField: 'heroSubtitlePt', enField: 'heroSubtitleEn', ptValue: s.heroSubtitlePt, enValue: s.heroSubtitleEn, maxLen: 800 },
        { ptField: 'welcomeTitlePt', enField: 'welcomeTitleEn', ptValue: s.welcomeTitlePt, enValue: s.welcomeTitleEn, maxLen: 200 },
        { ptField: 'welcomeMessagePt', enField: 'welcomeMessageEn', ptValue: s.welcomeMessagePt, enValue: s.welcomeMessageEn, maxLen: 2500 },
        { ptField: 'leadershipTitlePt', enField: 'leadershipTitleEn', ptValue: s.leadershipTitlePt, enValue: s.leadershipTitleEn, maxLen: 200 },
        { ptField: 'leadershipMessagePt', enField: 'leadershipMessageEn', ptValue: s.leadershipMessagePt, enValue: s.leadershipMessageEn, maxLen: 2500 },
        { ptField: 'aboutHistoryPt', enField: 'aboutHistoryEn', ptValue: s.aboutHistoryPt, enValue: s.aboutHistoryEn, maxLen: 4000 },
        { ptField: 'aboutMissionPt', enField: 'aboutMissionEn', ptValue: s.aboutMissionPt, enValue: s.aboutMissionEn, maxLen: 1500 },
        { ptField: 'aboutVisionPt', enField: 'aboutVisionEn', ptValue: s.aboutVisionPt, enValue: s.aboutVisionEn, maxLen: 1500 },
        { ptField: 'aboutValuesPt', enField: 'aboutValuesEn', ptValue: s.aboutValuesPt, enValue: s.aboutValuesEn, maxLen: 2500 },
        { ptField: 'aboutObjectivesPt', enField: 'aboutObjectivesEn', ptValue: s.aboutObjectivesPt, enValue: s.aboutObjectivesEn, maxLen: 2500 },
        { ptField: 'leadershipTeamPt', enField: 'leadershipTeamEn', ptValue: s.leadershipTeamPt, enValue: s.leadershipTeamEn, maxLen: 2500 },
        { ptField: 'contactAddressPt', enField: 'contactAddressEn', ptValue: s.contactAddressPt, enValue: s.contactAddressEn, maxLen: 300 },
      ],
      'Church institutional homepage and about content'
    );
  }

  for (const ann of payload.announcements || []) {
    pushIfNeeded(
      'announcements',
      ann.id,
      [
        { ptField: 'titlePt', enField: 'titleEn', ptValue: ann.titlePt, enValue: ann.titleEn, maxLen: 180 },
        { ptField: 'contentPt', enField: 'contentEn', ptValue: ann.contentPt, enValue: ann.contentEn, maxLen: 2500 },
      ],
      'Church announcement'
    );
  }

  for (const sch of payload.schedules || []) {
    pushIfNeeded(
      'church_schedules',
      sch.id,
      [
        { ptField: 'titlePt', enField: 'titleEn', ptValue: sch.titlePt, enValue: sch.titleEn, maxLen: 160 },
        { ptField: 'dayPt', enField: 'dayEn', ptValue: sch.dayPt, enValue: sch.dayEn, maxLen: 120 },
        { ptField: 'locationPt', enField: 'locationEn', ptValue: sch.locationPt, enValue: sch.locationEn, maxLen: 200 },
        { ptField: 'descriptionPt', enField: 'descriptionEn', ptValue: sch.descriptionPt, enValue: sch.descriptionEn, maxLen: 1500 },
      ],
      'Church service schedule'
    );
  }

  for (const sr of payload.sermons || []) {
    pushIfNeeded(
      'sermons',
      sr.id,
      [
        { ptField: 'titlePt', enField: 'titleEn', ptValue: sr.titlePt, enValue: sr.titleEn, maxLen: 200 },
        { ptField: 'summaryPt', enField: 'summaryEn', ptValue: sr.summaryPt, enValue: sr.summaryEn, maxLen: 3000 },
      ],
      'Church sermon and Bible teaching'
    );
  }

  for (const ev of payload.events || []) {
    pushIfNeeded(
      'events',
      ev.id,
      [
        { ptField: 'titlePt', enField: 'titleEn', ptValue: ev.titlePt, enValue: ev.titleEn, maxLen: 200 },
        { ptField: 'descriptionPt', enField: 'descriptionEn', ptValue: ev.descriptionPt, enValue: ev.descriptionEn, maxLen: 3000 },
        { ptField: 'locationPt', enField: 'locationEn', ptValue: ev.locationPt, enValue: ev.locationEn, maxLen: 240 },
      ],
      'Church event'
    );
  }

  for (const book of payload.books || []) {
    pushIfNeeded(
      'books',
      book.id,
      [
        { ptField: 'titlePt', enField: 'titleEn', ptValue: book.titlePt, enValue: book.titleEn || '', maxLen: 200 },
        { ptField: 'descriptionPt', enField: 'descriptionEn', ptValue: book.descriptionPt, enValue: book.descriptionEn || '', maxLen: 3000 },
      ],
      'Digital Christian library book'
    );
  }

  for (const asset of payload.mediaAssets || []) {
    pushIfNeeded(
      'media_assets',
      asset.id,
      [
        { ptField: 'titlePt', enField: 'titleEn', ptValue: asset.titlePt, enValue: asset.titleEn || '', maxLen: 200 },
        { ptField: 'descriptionPt', enField: 'descriptionEn', ptValue: asset.descriptionPt || '', enValue: asset.descriptionEn || '', maxLen: 2000 },
      ],
      'Church media gallery title and description'
    );
  }

  for (const item of payload.testimonies || []) {
    pushIfNeeded(
      'testimonies',
      item.id,
      [
        { ptField: 'titlePt', enField: 'titleEn', ptValue: item.titlePt, enValue: item.titleEn || '', maxLen: 200 },
        { ptField: 'storyPt', enField: 'storyEn', ptValue: item.storyPt, enValue: item.storyEn || '', maxLen: 3500 },
      ],
      'Christian church member testimony'
    );
  }

  if (payload.publicFinanceSummary?.transparencyNotePt) {
    pushIfNeeded(
      'finance_public',
      'summary',
      [
        {
          ptField: 'transparencyNotePt',
          enField: 'transparencyNoteEn',
          ptValue: payload.publicFinanceSummary.transparencyNotePt,
          enValue: payload.publicFinanceSummary.transparencyNoteEn || '',
          maxLen: 1200,
        },
      ],
      'Church financial transparency note'
    );
  }

  if (jobs.length === 0 || isTranslationRateLimited()) return;

  activeBackfillRunning = true;
  void (async () => {
    try {
      // Process truly sequentially with gentle pacing to avoid upstream 429 rate limits
      for (let i = 0; i < jobs.length; i += 1) {
        if (isTranslationRateLimited()) break;
        const job = jobs[i];
        await scheduleBilingualDocTranslation(
          job.collectionPath,
          job.docId,
          job.fields,
          job.context
        );
        if (i < jobs.length - 1 && !isTranslationRateLimited()) {
          await new Promise((resolve) => setTimeout(resolve, 1200));
        }
      }
    } finally {
      // Allow re-checks after cooldown window if records change later
      setTimeout(() => {
        activeBackfillRunning = false;
      }, 30_000);
    }
  })();
}
