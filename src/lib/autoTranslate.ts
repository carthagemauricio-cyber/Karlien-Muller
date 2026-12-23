import ptTranslations from '../i18n/pt.json';
import enTranslations from '../i18n/en.json';
import {
  DEFAULT_ANNOUNCEMENTS,
  DEFAULT_EVENTS,
  DEFAULT_SCHEDULES,
  DEFAULT_SERMONS,
  DEFAULT_SITE_CONTENT,
} from '../data/defaultContent';

export type SupportedLanguage = 'pt' | 'en';

export interface DynamicTranslateBatchItem {
  id: string;
  text: string;
  sourceLang?: SupportedLanguage | 'auto';
}

interface CacheEntry {
  t: string; // translated text
  d: SupportedLanguage; // detected source lang
  ts: number; // saved timestamp (epoch ms)
}

const STORAGE_CACHE_KEY = 'mr_translation_cache_v2';
const MAX_LOCAL_CACHE_ENTRIES = 800;
const BATCH_DEBOUNCE_MS = 250;
const CHUNK_PACING_MS = 350;
const MAX_BATCH_SIZE = 25;
const FAILURE_BACKOFF_MS = 20_000;
const RATE_LIMIT_COOLDOWN_MS = 60_000;
const KEY_MISSING_COOLDOWN_MS = 60_000;
const MAX_CONSECUTIVE_FAILURES = 4;
const GLOBAL_FAILURE_COOLDOWN_MS = 20_000;
const MIN_TRANSLATABLE_LEN = 2;

const PT_TO_EN_MAP = new Map<string, string>();
const EN_TO_PT_MAP = new Map<string, string>();

// Persistent + in-memory cache keyed by `${targetLang}:${hashText(sourceText)}`
const dynamicCache = new Map<string, CacheEntry>();
// In-flight single-key promises for deduplication
const inFlightKeys = new Map<string, Promise<string>>();
// Failed key timestamps for safe backoff (prevents retry storms)
const failedKeyUntil = new Map<string, number>();
// Queued items waiting for micro-batch flush
const pendingQueue = new Map<
  string,
  {
    targetLang: SupportedLanguage;
    text: string;
    sourceLang?: SupportedLanguage | 'auto';
    context?: string;
    resolvers: Array<(translated: string) => void>;
  }
>();

type UpdateListener = (version: number) => void;
const listeners = new Set<UpdateListener>();
let cacheVersion = 0;
let batchTimer: ReturnType<typeof setTimeout> | null = null;
let activeBatchCount = 0;
let circuitOpenUntil = 0;
let rateLimitOpenUntil = 0;
let consecutiveFailures = 0;
let storageHydrated = false;
let persistTimer: ReturnType<typeof setTimeout> | null = null;

// Optional auth token provider registered by Firebase layer to avoid circular imports
let authTokenProvider: (() => Promise<string | null>) | null = null;

export function registerTranslationAuthTokenProvider(
  provider: (() => Promise<string | null>) | null
): void {
  authTokenProvider = provider;
}

function registerPair(ptText?: string, enText?: string): void {
  const pt = (ptText || '').trim();
  const en = (enText || '').trim();
  if (!pt || !en) return;
  const ptKey = pt.toLowerCase();
  const enKey = en.toLowerCase();
  if (!PT_TO_EN_MAP.has(ptKey)) {
    PT_TO_EN_MAP.set(ptKey, en);
  }
  if (!EN_TO_PT_MAP.has(enKey)) {
    EN_TO_PT_MAP.set(enKey, pt);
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

// Seed bidirectional dictionaries from existing i18n JSON resources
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

// Common Mozambican Portuguese <-> English church terms & schedule labels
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
  ['Conteúdo institucional actualizado', 'Institutional content updated'],
  ['Horário removido', 'Schedule removed'],
  ['Comunicado removido', 'Announcement removed'],
  ['Pregação removida', 'Sermon removed'],
  ['Evento removido', 'Event removed'],
  ['Pedido de oração removido', 'Prayer request removed'],
  ['Resposta pastoral enviada ao pedido de oração', 'Pastoral reply sent to prayer request'],
];

for (const [pt, en] of EXTRA_CHURCH_PAIRS) {
  registerPair(pt, en);
}

/**
 * Fast, deterministic FNV-1a hash + length suffix (safe across all browsers/WebViews).
 */
export function hashTranslationText(text: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < text.length; i += 1) {
    const code = text.charCodeAt(i);
    h1 ^= code;
    h1 = Math.imul(h1, 0x01000193);
    h2 ^= code + i;
    h2 = Math.imul(h2, 0x85ebca6b);
  }
  const part1 = (h1 >>> 0).toString(16).padStart(8, '0');
  const part2 = (h2 >>> 0).toString(16).padStart(8, '0');
  return `${part1}${part2}_${text.length}`;
}

function makeCacheKey(targetLang: SupportedLanguage, text: string): string {
  return `${targetLang}:${hashTranslationText(text)}`;
}

function hydrateCacheFromStorage(): void {
  if (storageHydrated) return;
  storageHydrated = true;
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    const raw = window.localStorage.getItem(STORAGE_CACHE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Record<string, CacheEntry>;
    if (!parsed || typeof parsed !== 'object') return;
    const entries = Object.entries(parsed)
      .filter(([, v]) => v && typeof v.t === 'string' && (v.d === 'pt' || v.d === 'en'))
      .sort((a, b) => (a[1].ts || 0) - (b[1].ts || 0));
    const slice = entries.slice(-MAX_LOCAL_CACHE_ENTRIES);
    for (const [k, v] of slice) {
      dynamicCache.set(k, v);
    }
  } catch {
    // Ignore corrupted cache or blocked storage on strict mobile browsers
  }
}

function schedulePersistCache(): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  if (persistTimer) return;
  persistTimer = setTimeout(() => {
    persistTimer = null;
    try {
      while (dynamicCache.size > MAX_LOCAL_CACHE_ENTRIES) {
        const oldestKey = dynamicCache.keys().next().value;
        if (oldestKey === undefined) break;
        dynamicCache.delete(oldestKey);
      }
      const serializable: Record<string, CacheEntry> = {};
      for (const [k, v] of dynamicCache.entries()) {
        serializable[k] = v;
      }
      window.localStorage.setItem(STORAGE_CACHE_KEY, JSON.stringify(serializable));
    } catch {
      // Ignore storage quota errors gracefully
    }
  }, 400);
}

function notifySubscribers(): void {
  cacheVersion += 1;
  for (const listener of listeners) {
    try {
      listener(cacheVersion);
    } catch {
      // Never let a subscriber error break translation delivery
    }
  }
}

export function subscribeTranslationUpdates(listener: UpdateListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getTranslationCacheVersion(): number {
  return cacheVersion;
}

export function isDynamicTranslating(): boolean {
  return activeBatchCount > 0 || pendingQueue.size > 0;
}

export function isTranslationRateLimited(): boolean {
  return Date.now() < Math.max(circuitOpenUntil, rateLimitOpenUntil);
}

export function resetTranslationBackoff(): void {
  failedKeyUntil.clear();
  consecutiveFailures = 0;
  // Preserve active upstream 429 cooldown so language toggles don't re-trigger 429 bursts
  if (Date.now() >= rateLimitOpenUntil) {
    circuitOpenUntil = 0;
  }
}

export function clearDynamicTranslationCache(): void {
  dynamicCache.clear();
  failedKeyUntil.clear();
  circuitOpenUntil = 0;
  consecutiveFailures = 0;
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.removeItem(STORAGE_CACHE_KEY);
    } catch {
      // Ignore
    }
  }
  notifySubscribers();
}

export function primeDynamicTranslationCache(
  sourceText: string,
  targetLang: SupportedLanguage,
  translatedText: string,
  detectedLang: SupportedLanguage = targetLang === 'en' ? 'pt' : 'en'
): void {
  hydrateCacheFromStorage();
  const cleanSource = sourceText.trim();
  const cleanTranslated = translatedText.trim();
  if (!cleanSource || !cleanTranslated) return;
  const key = makeCacheKey(targetLang, cleanSource);
  dynamicCache.delete(key);
  dynamicCache.set(key, { t: cleanTranslated, d: detectedLang, ts: Date.now() });
  schedulePersistCache();
}

function readDynamicCache(targetLang: SupportedLanguage, text: string): CacheEntry | null {
  hydrateCacheFromStorage();
  const key = makeCacheKey(targetLang, text);
  const hit = dynamicCache.get(key);
  if (!hit) return null;
  // Touch LRU order
  dynamicCache.delete(key);
  dynamicCache.set(key, hit);
  return hit;
}

function writeDynamicCache(
  targetLang: SupportedLanguage,
  text: string,
  translatedText: string,
  detectedLang: SupportedLanguage
): void {
  hydrateCacheFromStorage();
  const key = makeCacheKey(targetLang, text);
  dynamicCache.delete(key);
  dynamicCache.set(key, { t: translatedText, d: detectedLang, ts: Date.now() });
  // Also prime reverse cache entry if translation produced distinct text
  if (detectedLang !== targetLang && translatedText !== text) {
    const revKey = makeCacheKey(detectedLang, translatedText);
    dynamicCache.delete(revKey);
    dynamicCache.set(revKey, { t: text, d: targetLang, ts: Date.now() });
  }
  schedulePersistCache();
}

const PT_STOP_WORDS = new Set([
  'a', 'o', 'os', 'as', 'um', 'uma', 'uns', 'umas', 'de', 'do', 'da', 'dos', 'das',
  'em', 'no', 'na', 'nos', 'nas', 'por', 'pelo', 'pela', 'pelos', 'pelas', 'para',
  'com', 'sem', 'que', 'não', 'nao', 'sim', 'mais', 'muito', 'muita', 'todos', 'todas',
  'este', 'esta', 'isso', 'essa', 'esse', 'aqui', 'como', 'quando', 'onde', 'seu', 'sua',
  'nosso', 'nossa', 'será', 'serão', 'está', 'estão', 'foi', 'foram', 'são', 'tem', 'têm',
  'pela', 'sobre', 'entre', 'até', 'após', 'dia', 'dias', 'hora', 'horas', 'culto',
  'oração', 'oracao', 'igreja', 'ministério', 'ministerio', 'senhor', 'deus', 'jesus',
  'cura', 'libertação', 'libertacao', 'testemunho', 'evento', 'aviso', 'comunicado',
  'horário', 'horario', 'actualizado', 'atualizado', 'removido', 'aprovado', 'rejeitado',
  'pedido', 'resposta', 'pastoral', 'obrigado', 'obrigada', 'bênção', 'bencao', 'família',
  'familia', 'saúde', 'saude', 'paz', 'fé', 'fe', 'biblia', 'bíblia', 'domingo', 'sábado',
]);

const EN_STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'this', 'that', 'from', 'will', 'have', 'has', 'had',
  'are', 'was', 'were', 'been', 'being', 'your', 'our', 'their', 'all', 'not', 'but',
  'you', 'they', 'them', 'who', 'what', 'when', 'where', 'how', 'please', 'thank',
  'thanks', 'church', 'ministry', 'prayer', 'service', 'sunday', 'saturday', 'healing',
  'deliverance', 'revival', 'god', 'lord', 'blessed', 'blessing', 'welcome', 'about',
  'message', 'announcement', 'event', 'events', 'schedule', 'updated', 'removed',
  'approved', 'rejected', 'family', 'health', 'peace', 'faith', 'bible', 'pastoral',
  'response', 'request', 'testimony', 'tomorrow', 'today', 'tonight', 'morning', 'evening',
]);

/**
 * Lightweight local heuristic to avoid unnecessary API calls when text is clearly
 * already in the target language or is non-linguistic (URL, number, email, date).
 */
export function shouldSkipTranslation(rawText: string): boolean {
  const text = rawText.trim();
  if (text.length < MIN_TRANSLATABLE_LEN) return true;
  if (/^https?:\/\/\S+$/i.test(text)) return true;
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text)) return true;
  if (/^[+\d\s().,:/\-–—]+$/.test(text)) return true;
  // Contains zero letters (Latin or accented)
  if (!/[a-zA-ZÀ-ÿ]/.test(text)) return true;
  return false;
}

export function detectLikelyLanguage(rawText: string): SupportedLanguage | 'unknown' {
  const text = rawText.trim();
  if (shouldSkipTranslation(text)) return 'unknown';

  let ptScore = 0;
  let enScore = 0;

  // Portuguese-specific diacritics are a very strong signal
  const diacriticMatches = text.match(/[ãõçáéíóúâêôàÃÕÇÁÉÍÓÚÂÊÔÀ]/g);
  if (diacriticMatches) {
    ptScore += Math.min(6, diacriticMatches.length * 1.5);
  }

  const tokens = text
    .toLowerCase()
    .split(/[^a-zA-ZÀ-ÿ]+/)
    .filter(Boolean);

  for (const token of tokens) {
    if (PT_STOP_WORDS.has(token)) ptScore += 1.2;
    if (EN_STOP_WORDS.has(token)) enScore += 1.2;
  }

  if (ptScore === 0 && enScore === 0) return 'unknown';
  if (ptScore >= enScore + 1) return 'pt';
  if (enScore >= ptScore + 1) return 'en';
  return 'unknown';
}

function lookupStaticDictionary(text: string, targetLang: SupportedLanguage): string | null {
  const key = text.trim().toLowerCase();
  if (!key) return null;
  if (targetLang === 'en') {
    return PT_TO_EN_MAP.get(key) || null;
  }
  return EN_TO_PT_MAP.get(key) || null;
}

async function getAuthHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (authTokenProvider) {
    try {
      const token = await authTokenProvider();
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
    } catch {
      // Proceed cleanly for public/anonymous translations
    }
  }
  return headers;
}

async function executeTranslateFetch(
  items: DynamicTranslateBatchItem[],
  targetLang: SupportedLanguage,
  context?: string,
  timeoutMs = 30_000
): Promise<Array<{ id: string; detectedLang: SupportedLanguage; translatedText: string }> | null> {
  if (typeof fetch !== 'function') return null;
  if (Date.now() < circuitOpenUntil) return null;

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;

  try {
    const headers = await getAuthHeaders();
    const res = await fetch('/api/translate', {
      method: 'POST',
      headers,
      body: JSON.stringify({
        targetLang,
        context,
        items: items.map((item) => ({
          id: item.id,
          text: item.text.slice(0, 4000),
          sourceLang: item.sourceLang || 'auto',
        })),
      }),
      signal: controller?.signal,
    });

    if (!res.ok) {
      let code = '';
      try {
        const errBody = (await res.json()) as { code?: string };
        code = errBody?.code || '';
      } catch {
        // Ignore parse error
      }
      if (code === 'TRANSLATION_KEY_MISSING' || res.status === 503) {
        circuitOpenUntil = Date.now() + KEY_MISSING_COOLDOWN_MS;
      } else if (res.status === 429) {
        rateLimitOpenUntil = Math.max(rateLimitOpenUntil, Date.now() + RATE_LIMIT_COOLDOWN_MS);
        circuitOpenUntil = Math.max(circuitOpenUntil, rateLimitOpenUntil);
      } else {
        consecutiveFailures += 1;
        if (consecutiveFailures >= MAX_CONSECUTIVE_FAILURES) {
          circuitOpenUntil = Date.now() + GLOBAL_FAILURE_COOLDOWN_MS;
          consecutiveFailures = 0;
        }
      }
      return null;
    }

    const data = (await res.json()) as {
      translations?: Array<{ id: string; detectedLang: SupportedLanguage; translatedText: string }>;
    };
    if (!Array.isArray(data?.translations)) return null;

    consecutiveFailures = 0;
    return data.translations;
  } catch {
    consecutiveFailures += 1;
    if (consecutiveFailures >= MAX_CONSECUTIVE_FAILURES) {
      circuitOpenUntil = Date.now() + GLOBAL_FAILURE_COOLDOWN_MS;
      consecutiveFailures = 0;
    }
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

function scheduleBatchFlush(): void {
  if (batchTimer) return;
  batchTimer = setTimeout(() => {
    batchTimer = null;
    void flushPendingQueue();
  }, BATCH_DEBOUNCE_MS);
}

async function flushPendingQueue(): Promise<void> {
  if (pendingQueue.size === 0) return;
  if (Date.now() < circuitOpenUntil) {
    // Resolve pending requests gracefully with original text while cooling down
    const entries = Array.from(pendingQueue.values());
    pendingQueue.clear();
    for (const entry of entries) {
      for (const resolve of entry.resolvers) resolve(entry.text);
    }
    return;
  }

  // Group queued items by targetLang so each API call translates into a single target language
  const byTarget: Record<
    SupportedLanguage,
    Array<[string, { targetLang: SupportedLanguage; text: string; sourceLang?: SupportedLanguage | 'auto'; context?: string; resolvers: Array<(t: string) => void> }]>
  > = { pt: [], en: [] };

  for (const entry of pendingQueue.entries()) {
    byTarget[entry[1].targetLang].push(entry);
  }
  pendingQueue.clear();

  let sentAny = false;
  for (const targetLang of ['en', 'pt'] as const) {
    const group = byTarget[targetLang];
    for (let i = 0; i < group.length; i += MAX_BATCH_SIZE) {
      if (Date.now() < circuitOpenUntil || Date.now() < rateLimitOpenUntil) {
        const remaining = group.slice(i);
        for (const [, entry] of remaining) {
          for (const resolve of entry.resolvers) resolve(entry.text);
        }
        break;
      }
      if (sentAny) {
        await new Promise((resolve) => setTimeout(resolve, CHUNK_PACING_MS));
      }
      const chunk = group.slice(i, i + MAX_BATCH_SIZE);
      await processQueueChunk(targetLang, chunk);
      sentAny = true;
    }
  }
}

async function processQueueChunk(
  targetLang: SupportedLanguage,
  chunk: Array<
    [
      string,
      {
        targetLang: SupportedLanguage;
        text: string;
        sourceLang?: SupportedLanguage | 'auto';
        context?: string;
        resolvers: Array<(t: string) => void>;
      },
    ]
  >
): Promise<void> {
  activeBatchCount += 1;
  const payloadItems: DynamicTranslateBatchItem[] = chunk.map(([key, item]) => ({
    id: key,
    text: item.text,
    sourceLang: item.sourceLang || 'auto',
  }));
  const sharedContext = chunk.find(([, item]) => item.context)?.[1].context;

  try {
    const results = await executeTranslateFetch(payloadItems, targetLang, sharedContext);
    let updatedAny = false;

    const resultById = new Map(
      (results || []).map((r) => [r.id, r])
    );

    for (const [key, entry] of chunk) {
      const res = resultById.get(key);
      if (res && typeof res.translatedText === 'string' && res.translatedText.trim()) {
        const cleanTranslated = res.translatedText.trim();
        writeDynamicCache(targetLang, entry.text, cleanTranslated, res.detectedLang);
        failedKeyUntil.delete(key);
        if (cleanTranslated !== entry.text) {
          updatedAny = true;
        }
        for (const resolve of entry.resolvers) resolve(cleanTranslated);
      } else {
        failedKeyUntil.set(key, Date.now() + FAILURE_BACKOFF_MS);
        for (const resolve of entry.resolvers) resolve(entry.text);
      }
      inFlightKeys.delete(key);
    }

    if (updatedAny) {
      notifySubscribers();
    }
  } finally {
    activeBatchCount = Math.max(0, activeBatchCount - 1);
  }
}

function enqueueDynamicTranslation(
  text: string,
  targetLang: SupportedLanguage,
  context?: string,
  sourceLang?: SupportedLanguage | 'auto'
): Promise<string> {
  const clean = text.trim();
  if (!clean || shouldSkipTranslation(clean)) return Promise.resolve(clean);

  const staticHit = lookupStaticDictionary(clean, targetLang);
  if (staticHit) return Promise.resolve(staticHit);

  const cached = readDynamicCache(targetLang, clean);
  if (cached) return Promise.resolve(cached.t);

  const key = makeCacheKey(targetLang, clean);

  const backoffUntil = failedKeyUntil.get(key);
  if (backoffUntil && Date.now() < backoffUntil) {
    return Promise.resolve(clean);
  }

  if (Date.now() < circuitOpenUntil) {
    return Promise.resolve(clean);
  }

  const existingFlight = inFlightKeys.get(key);
  if (existingFlight) return existingFlight;

  const promise = new Promise<string>((resolve) => {
    const queued = pendingQueue.get(key);
    if (queued) {
      queued.resolvers.push(resolve);
      return;
    }
    pendingQueue.set(key, {
      targetLang,
      text: clean,
      sourceLang,
      context,
      resolvers: [resolve],
    });
    scheduleBatchFlush();
  });

  inFlightKeys.set(key, promise);
  return promise;
}

/**
 * Explicit async batch translation for save/edit workflows.
 * Resolves static dictionary + persistent cache first, then translates only uncached items.
 * Never throws: falls back gracefully to original text on failure or timeout.
 */
export async function translateDynamicBatch(
  items: DynamicTranslateBatchItem[],
  targetLang: SupportedLanguage,
  context?: string,
  timeoutMs = 30_000
): Promise<Map<string, string>> {
  const result = new Map<string, string>();
  const toFetch: DynamicTranslateBatchItem[] = [];

  for (const item of items) {
    const clean = (item.text || '').trim();
    if (!clean || shouldSkipTranslation(clean)) {
      result.set(item.id, clean);
      continue;
    }

    const staticHit = lookupStaticDictionary(clean, targetLang);
    if (staticHit) {
      result.set(item.id, staticHit);
      continue;
    }

    const cached = readDynamicCache(targetLang, clean);
    if (cached) {
      result.set(item.id, cached.t);
      continue;
    }

    toFetch.push({ id: item.id, text: clean, sourceLang: item.sourceLang || 'auto' });
  }

  if (toFetch.length === 0) return result;

  // Split into safe chunks matching backend limit
  for (let i = 0; i < toFetch.length; i += MAX_BATCH_SIZE) {
    const chunk = toFetch.slice(i, i + MAX_BATCH_SIZE);
    const fetched = await executeTranslateFetch(chunk, targetLang, context, timeoutMs);
    const fetchedMap = new Map((fetched || []).map((entry) => [entry.id, entry]));

    for (const item of chunk) {
      const hit = fetchedMap.get(item.id);
      if (hit && hit.translatedText.trim()) {
        const cleanTranslated = hit.translatedText.trim();
        writeDynamicCache(targetLang, item.text, cleanTranslated, hit.detectedLang);
        result.set(item.id, cleanTranslated);
      } else {
        result.set(item.id, item.text);
      }
    }
  }

  return result;
}

export async function translateSingleDynamic(
  text: string,
  targetLang: SupportedLanguage,
  context?: string,
  timeoutMs = 30_000
): Promise<string> {
  const clean = (text || '').trim();
  if (!clean) return '';
  const map = await translateDynamicBatch([{ id: 'single', text: clean }], targetLang, context, timeoutMs);
  return map.get('single') ?? clean;
}

/**
 * Universal centralized dynamic translation function.
 * Accepts:
 *  - originalText: raw text from Firestore, admin forms, or member inputs
 *  - originalLanguage: 'pt' | 'en' | 'auto' (optional when unknown)
 *  - targetLanguage: currently selected interface language ('pt' | 'en')
 *  - context: content domain hint (e.g. 'homepage leadership message')
 * Returns the cached/static translation immediately when available, or queues
 * an automatic server-side Gemini translation and returns original text as safe
 * non-blocking fallback until resolved.
 */
export function translateDynamicContent(
  originalText: string | undefined,
  originalLanguage: SupportedLanguage | 'auto' | undefined,
  targetLanguage: SupportedLanguage,
  context?: string
): string {
  const clean = (originalText || '').trim();
  if (!clean) return '';
  if (shouldSkipTranslation(clean)) return clean;

  // 1. Check bidirectional static dictionary first
  const staticHit = lookupStaticDictionary(clean, targetLanguage);
  if (staticHit) return staticHit;

  // 2. Check persistent dynamic translation cache (survives refresh & reopen)
  const cached = readDynamicCache(targetLanguage, clean);
  if (cached && cached.t) {
    // Only trust cached entry if it is distinct or confirmed already in targetLanguage
    if (cached.t !== clean || cached.d === targetLanguage) {
      return cached.t;
    }
  }

  // 3. Determine source language (explicit if known, otherwise lightweight heuristic)
  const detected =
    originalLanguage === 'pt' || originalLanguage === 'en'
      ? originalLanguage
      : detectLikelyLanguage(clean);

  // Guard: if caller passed 'pt' as default but text clearly reads as English (or vice versa), trust heuristic
  const heuristic = detectLikelyLanguage(clean);
  const effectiveSource: SupportedLanguage | 'auto' =
    heuristic !== 'unknown' ? heuristic : detected === 'unknown' ? 'auto' : detected;

  if (effectiveSource === targetLanguage) {
    return clean;
  }

  // 4. Queue deduplicated micro-batched background translation & return original text immediately
  void enqueueDynamicTranslation(clean, targetLanguage, context, effectiveSource);
  return clean;
}

/**
 * Synchronous lookup for single-language dynamic text (e.g. prayer requests,
 * pastoral replies, financial descriptions, admin sync alerts).
 * Delegates directly to translateDynamicContent().
 */
export function getDynamicTranslation(
  rawText: string | undefined,
  targetLang: SupportedLanguage,
  context?: string
): string {
  return translateDynamicContent(rawText, 'auto', targetLang, context);
}

/**
 * Resolves the English display/storage value for a Portuguese-only admin entry
 * synchronously using previous unchanged translations, static dictionaries, and
 * the persistent dynamic translation cache.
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

  const cached = readDynamicCache('en', cleanPt);
  if (cached && cached.t) {
    return cached.t;
  }

  return cleanPt;
}

/**
 * Selects the localized string for display across the entire app, preserving
 * curated bilingual fields, instantly serving static & cached translations,
 * and automatically queueing live background translation for newly created or
 * edited dynamic content in EITHER direction (PT <-> EN).
 */
export function getLocalizedField(
  lang: SupportedLanguage,
  ptValue?: string,
  enValue?: string,
  options?: { context?: string; disableAutoFetch?: boolean }
): string {
  const pt = (ptValue || '').trim();
  const en = (enValue || '').trim();

  if (lang === 'pt') {
    if (!pt && en) {
      return options?.disableAutoFetch
        ? EN_TO_PT_MAP.get(en.toLowerCase()) || en
        : getDynamicTranslation(en, 'pt', options?.context);
    }
    if (!pt) return '';
    // If ptValue appears to actually be English (e.g. admin typed in English), auto-translate to PT
    if ((!en || en === pt) && detectLikelyLanguage(pt) === 'en') {
      return options?.disableAutoFetch
        ? EN_TO_PT_MAP.get(pt.toLowerCase()) || pt
        : getDynamicTranslation(pt, 'pt', options?.context);
    }
    return pt;
  }

  // Target language: English
  if (en && en !== pt) {
    // Only return en directly if it doesn't strongly look like untranslated Portuguese
    if (detectLikelyLanguage(en) === 'pt' && !EN_TO_PT_MAP.has(en.toLowerCase())) {
      return options?.disableAutoFetch
        ? resolveEnglishFromPortuguese(en)
        : getDynamicTranslation(en, 'en', options?.context);
    }
    return en;
  }

  const source = pt || en;
  if (!source) return '';

  if (options?.disableAutoFetch) {
    return resolveEnglishFromPortuguese(source);
  }

  return getDynamicTranslation(source, 'en', options?.context);
}

/**
 * Helper to resolve whether a bilingual record field pair still needs a
 * background remote translation persisted to Firestore after save.
 */
export function needsRemoteCompanionTranslation(
  sourceText: string,
  companionText: string,
  targetLang: SupportedLanguage
): boolean {
  const src = sourceText.trim();
  const cmp = companionText.trim();
  if (!src || shouldSkipTranslation(src)) return false;

  const likelySrc = detectLikelyLanguage(src);
  if (likelySrc === targetLang) return false;

  if (cmp && cmp !== src) {
    // Also refresh if an existing companion field is still strongly in the opposite language
    const likelyCmp = detectLikelyLanguage(cmp);
    if (likelyCmp !== 'unknown' && likelyCmp !== targetLang) {
      return true;
    }
    return false;
  }

  if (lookupStaticDictionary(src, targetLang)) return false;
  return true;
}
