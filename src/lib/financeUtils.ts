import {
  ExpenseCategory,
  FinanceCategory,
  FinanceMonthlyAggregate,
  FinanceTransaction,
  FinanceTransactionType,
  FinanceTransparencySettings,
  FinanceYearlyAggregate,
  IncomeCategory,
  PaymentMethod,
  PublicFinanceSummary,
} from '../types';
import { resolveEnglishFromPortuguese } from './autoTranslate';

export const INCOME_CATEGORIES: IncomeCategory[] = [
  'tithe',
  'offering',
  'donation',
  'campaign',
  'missions',
  'other_income',
];

export const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'utilities',
  'rent_maintenance',
  'equipment',
  'sound_instruments',
  'transportation',
  'evangelism_missions',
  'pastoral_ministry',
  'events_conferences',
  'social_assistance',
  'construction_renovation',
  'other_expense',
];

export const PAYMENT_METHODS: PaymentMethod[] = [
  'cash',
  'mpesa',
  'emola',
  'bank_transfer',
  'other',
];

const CATEGORY_LABELS: Record<FinanceCategory, { pt: string; en: string }> = {
  tithe: { pt: 'Dízimos', en: 'Tithes' },
  offering: { pt: 'Ofertas', en: 'Offerings' },
  donation: { pt: 'Doações Especiais', en: 'Special Donations' },
  campaign: { pt: 'Campanhas de Angariação', en: 'Fundraising Campaigns' },
  missions: { pt: 'Contribuições Missionárias', en: 'Mission Contributions' },
  other_income: { pt: 'Outras Receitas', en: 'Other Income' },
  utilities: { pt: 'Energia e Água', en: 'Electricity & Water' },
  rent_maintenance: { pt: 'Renda e Manutenção', en: 'Rent & Maintenance' },
  equipment: { pt: 'Equipamentos da Igreja', en: 'Church Equipment' },
  sound_instruments: { pt: 'Som e Instrumentos Musicais', en: 'Sound & Musical Instruments' },
  transportation: { pt: 'Transporte e Deslocações', en: 'Transportation' },
  evangelism_missions: { pt: 'Evangelismo e Missões', en: 'Evangelism & Missions' },
  pastoral_ministry: { pt: 'Actividades Pastorais e Ministeriais', en: 'Pastoral & Ministry Activities' },
  events_conferences: { pt: 'Eventos e Conferências', en: 'Church Events & Conferences' },
  social_assistance: { pt: 'Assistência Social', en: 'Social Assistance' },
  construction_renovation: { pt: 'Construção e Reabilitação', en: 'Construction & Renovation' },
  other_expense: { pt: 'Outras Despesas', en: 'Other Expenses' },
};

const PAYMENT_LABELS: Record<PaymentMethod, { pt: string; en: string }> = {
  cash: { pt: 'Numerário (Dinheiro)', en: 'Cash' },
  mpesa: { pt: 'M-Pesa', en: 'M-Pesa' },
  emola: { pt: 'e-Mola', en: 'e-Mola' },
  bank_transfer: { pt: 'Transferência Bancária', en: 'Bank Transfer' },
  other: { pt: 'Outro Método', en: 'Other' },
};

export function getFinanceCategoryLabel(cat: FinanceCategory, lang: 'pt' | 'en'): string {
  return CATEGORY_LABELS[cat]?.[lang] || cat;
}

export function getPaymentMethodLabel(method: PaymentMethod, lang: 'pt' | 'en'): string {
  return PAYMENT_LABELS[method]?.[lang] || method;
}

export function roundMzn(val: number): number {
  if (!Number.isFinite(val)) return 0;
  return Math.round(val * 100) / 100;
}

export function formatMzn(amount: number, lang: 'pt' | 'en' = 'pt'): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  try {
    const formatted = new Intl.NumberFormat(lang === 'en' ? 'en-US' : 'pt-PT', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(safe);
    return `${formatted} MT`;
  } catch {
    return `${safe.toFixed(2)} MT`;
  }
}

export function getTodayYmd(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseYmd(ymd: string): { year: number; month: number; day: number } | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return null;
  const year = Number(ymd.slice(0, 4));
  const month = Number(ymd.slice(5, 7));
  const day = Number(ymd.slice(8, 10));
  if (!year || month < 1 || month > 12 || day < 1 || day > 31) return null;
  return { year, month, day };
}

export function formatYmdDisplay(ymd: string, lang: 'pt' | 'en' = 'pt'): string {
  const parsed = parseYmd(ymd);
  if (!parsed) return ymd;
  try {
    const dt = new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day, 12, 0, 0));
    return new Intl.DateTimeFormat(lang === 'en' ? 'en-GB' : 'pt-MZ', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(dt);
  } catch {
    return ymd;
  }
}

export function formatMonthKeyLabel(monthKey: string, lang: 'pt' | 'en' = 'pt'): string {
  if (!/^\d{4}-\d{2}$/.test(monthKey)) return monthKey;
  const year = Number(monthKey.slice(0, 4));
  const month = Number(monthKey.slice(5, 7));
  try {
    const dt = new Date(Date.UTC(year, month - 1, 15, 12, 0, 0));
    return new Intl.DateTimeFormat(lang === 'en' ? 'en-US' : 'pt-MZ', {
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(dt);
  } catch {
    return monthKey;
  }
}

export function getPreviousMonthKey(monthKey: string): string {
  const year = Number(monthKey.slice(0, 4));
  const month = Number(monthKey.slice(5, 7));
  if (month === 1) {
    return `${year - 1}-12`;
  }
  return `${year}-${String(month - 1).padStart(2, '0')}`;
}

export function getQuarterRange(year: number, quarter: 1 | 2 | 3 | 4): { start: string; end: string } {
  const startMonth = (quarter - 1) * 3 + 1;
  const endMonth = startMonth + 2;
  const lastDay = new Date(Date.UTC(year, endMonth, 0)).getUTCDate();
  return {
    start: `${year}-${String(startMonth).padStart(2, '0')}-01`,
    end: `${year}-${String(endMonth).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`,
  };
}

export function getWeekRangeFromYmd(ymd: string): { start: string; end: string } {
  const parsed = parseYmd(ymd);
  const base = parsed
    ? new Date(Date.UTC(parsed.year, parsed.month - 1, parsed.day, 12, 0, 0))
    : new Date();
  const dayOfWeek = base.getUTCDay(); // 0 = Sunday
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const monday = new Date(base.getTime() + diffToMonday * 86400000);
  const sunday = new Date(monday.getTime() + 6 * 86400000);
  const toYmd = (d: Date) => d.toISOString().slice(0, 10);
  return { start: toYmd(monday), end: toYmd(sunday) };
}

export function generateReferenceCode(
  type: FinanceTransactionType,
  existing: FinanceTransaction[],
  dateYmd: string
): string {
  const prefix = type === 'income' ? 'REC' : 'DES';
  const year = /^\d{4}/.test(dateYmd) ? dateYmd.slice(0, 4) : String(new Date().getFullYear());
  const used = new Set(existing.map((tx) => tx.referenceCode));
  let seq = existing.filter((tx) => tx.type === type && tx.transactionDate.startsWith(year)).length + 1;
  let candidate = `${prefix}-${year}-${String(seq).padStart(4, '0')}`;
  while (used.has(candidate)) {
    seq += 1;
    candidate = `${prefix}-${year}-${String(seq).padStart(4, '0')}`;
  }
  return candidate;
}

export interface MonthlyChartPoint extends FinanceMonthlyAggregate {
  runningBalanceMzn: number;
}

export interface CategoryBreakdownItem {
  category: FinanceCategory;
  amountMzn: number;
  percentage: number;
  count: number;
}

export interface ComputedFinanceMetrics {
  confirmedCount: number;
  reversedCount: number;
  totalIncomeMzn: number;
  totalTithesMzn: number;
  totalOfferingsMzn: number;
  totalDonationsMzn: number;
  totalOtherIncomeMzn: number;
  totalExpensesMzn: number;
  currentBalanceMzn: number;
  currentMonthKey: string;
  previousMonthKey: string;
  currentYearKey: string;
  incomeThisMonthMzn: number;
  expensesThisMonthMzn: number;
  netThisMonthMzn: number;
  incomePrevMonthMzn: number;
  expensesPrevMonthMzn: number;
  incomeGrowthPct: number | null;
  expenseChangePct: number | null;
  incomeThisYearMzn: number;
  expensesThisYearMzn: number;
  netThisYearMzn: number;
  monthlySeries: MonthlyChartPoint[];
  yearlySeries: FinanceYearlyAggregate[];
  expenseByCategory: CategoryBreakdownItem[];
  incomeByCategory: CategoryBreakdownItem[];
}

export function computeFinanceMetrics(
  transactions: FinanceTransaction[],
  referenceTodayYmd: string = getTodayYmd()
): ComputedFinanceMetrics {
  const dedupedMap = new Map<string, FinanceTransaction>();
  for (const tx of transactions) {
    if (tx && tx.id && !dedupedMap.has(tx.id)) {
      dedupedMap.set(tx.id, tx);
    }
  }
  const uniqueList = Array.from(dedupedMap.values());
  const confirmed = uniqueList.filter((tx) => tx.status === 'confirmed');
  const reversedCount = uniqueList.length - confirmed.length;

  const currentMonthKey = referenceTodayYmd.slice(0, 7);
  const previousMonthKey = getPreviousMonthKey(currentMonthKey);
  const currentYearKey = referenceTodayYmd.slice(0, 4);

  let totalIncomeMzn = 0;
  let totalTithesMzn = 0;
  let totalOfferingsMzn = 0;
  let totalDonationsMzn = 0;
  let totalOtherIncomeMzn = 0;
  let totalExpensesMzn = 0;

  let incomeThisMonthMzn = 0;
  let expensesThisMonthMzn = 0;
  let incomePrevMonthMzn = 0;
  let expensesPrevMonthMzn = 0;
  let incomeThisYearMzn = 0;
  let expensesThisYearMzn = 0;

  const monthMap = new Map<string, FinanceMonthlyAggregate>();
  const yearMap = new Map<string, FinanceYearlyAggregate>();
  const expenseCatTotals = new Map<FinanceCategory, { amount: number; count: number }>();
  const incomeCatTotals = new Map<FinanceCategory, { amount: number; count: number }>();

  for (const tx of confirmed) {
    const amt = roundMzn(Number(tx.amountMzn) || 0);
    if (amt <= 0) continue;

    const dateStr = tx.transactionDate || '';
    const monthKey = /^\d{4}-\d{2}/.test(dateStr) ? dateStr.slice(0, 7) : currentMonthKey;
    const yearKey = /^\d{4}/.test(dateStr) ? dateStr.slice(0, 4) : currentYearKey;

    if (!monthMap.has(monthKey)) {
      monthMap.set(monthKey, {
        monthKey,
        incomeMzn: 0,
        expensesMzn: 0,
        tithesMzn: 0,
        offeringsMzn: 0,
        netBalanceMzn: 0,
      });
    }
    const mBucket = monthMap.get(monthKey)!;

    if (!yearMap.has(yearKey)) {
      yearMap.set(yearKey, {
        year: yearKey,
        incomeMzn: 0,
        expensesMzn: 0,
        netBalanceMzn: 0,
      });
    }
    const yBucket = yearMap.get(yearKey)!;

    if (tx.type === 'income') {
      totalIncomeMzn += amt;
      if (tx.category === 'tithe') {
        totalTithesMzn += amt;
        mBucket.tithesMzn = roundMzn(mBucket.tithesMzn + amt);
      } else if (tx.category === 'offering') {
        totalOfferingsMzn += amt;
        mBucket.offeringsMzn = roundMzn(mBucket.offeringsMzn + amt);
      } else if (tx.category === 'donation') {
        totalDonationsMzn += amt;
      } else {
        totalOtherIncomeMzn += amt;
      }

      mBucket.incomeMzn = roundMzn(mBucket.incomeMzn + amt);
      yBucket.incomeMzn = roundMzn(yBucket.incomeMzn + amt);

      if (monthKey === currentMonthKey) incomeThisMonthMzn += amt;
      if (monthKey === previousMonthKey) incomePrevMonthMzn += amt;
      if (yearKey === currentYearKey) incomeThisYearMzn += amt;

      const prevCat = incomeCatTotals.get(tx.category) || { amount: 0, count: 0 };
      incomeCatTotals.set(tx.category, {
        amount: roundMzn(prevCat.amount + amt),
        count: prevCat.count + 1,
      });
    } else {
      totalExpensesMzn += amt;
      mBucket.expensesMzn = roundMzn(mBucket.expensesMzn + amt);
      yBucket.expensesMzn = roundMzn(yBucket.expensesMzn + amt);

      if (monthKey === currentMonthKey) expensesThisMonthMzn += amt;
      if (monthKey === previousMonthKey) expensesPrevMonthMzn += amt;
      if (yearKey === currentYearKey) expensesThisYearMzn += amt;

      const prevCat = expenseCatTotals.get(tx.category) || { amount: 0, count: 0 };
      expenseCatTotals.set(tx.category, {
        amount: roundMzn(prevCat.amount + amt),
        count: prevCat.count + 1,
      });
    }
  }

  totalIncomeMzn = roundMzn(totalIncomeMzn);
  totalTithesMzn = roundMzn(totalTithesMzn);
  totalOfferingsMzn = roundMzn(totalOfferingsMzn);
  totalDonationsMzn = roundMzn(totalDonationsMzn);
  totalOtherIncomeMzn = roundMzn(totalOtherIncomeMzn);
  totalExpensesMzn = roundMzn(totalExpensesMzn);
  const currentBalanceMzn = roundMzn(totalIncomeMzn - totalExpensesMzn);

  incomeThisMonthMzn = roundMzn(incomeThisMonthMzn);
  expensesThisMonthMzn = roundMzn(expensesThisMonthMzn);
  const netThisMonthMzn = roundMzn(incomeThisMonthMzn - expensesThisMonthMzn);
  incomePrevMonthMzn = roundMzn(incomePrevMonthMzn);
  expensesPrevMonthMzn = roundMzn(expensesPrevMonthMzn);
  incomeThisYearMzn = roundMzn(incomeThisYearMzn);
  expensesThisYearMzn = roundMzn(expensesThisYearMzn);
  const netThisYearMzn = roundMzn(incomeThisYearMzn - expensesThisYearMzn);

  const incomeGrowthPct =
    incomePrevMonthMzn > 0
      ? Math.round(((incomeThisMonthMzn - incomePrevMonthMzn) / incomePrevMonthMzn) * 1000) / 10
      : null;
  const expenseChangePct =
    expensesPrevMonthMzn > 0
      ? Math.round(((expensesThisMonthMzn - expensesPrevMonthMzn) / expensesPrevMonthMzn) * 1000) /
        10
      : null;

  let runningBalance = 0;
  const monthlySeries: MonthlyChartPoint[] = Array.from(monthMap.values())
    .sort((a, b) => a.monthKey.localeCompare(b.monthKey))
    .map((m) => {
      const net = roundMzn(m.incomeMzn - m.expensesMzn);
      runningBalance = roundMzn(runningBalance + net);
      return {
        ...m,
        netBalanceMzn: net,
        runningBalanceMzn: runningBalance,
      };
    });

  const yearlySeries: FinanceYearlyAggregate[] = Array.from(yearMap.values())
    .sort((a, b) => a.year.localeCompare(b.year))
    .map((y) => ({
      ...y,
      netBalanceMzn: roundMzn(y.incomeMzn - y.expensesMzn),
    }));

  const expenseByCategory: CategoryBreakdownItem[] = Array.from(expenseCatTotals.entries())
    .map(([category, data]) => ({
      category,
      amountMzn: data.amount,
      percentage: totalExpensesMzn > 0 ? Math.round((data.amount / totalExpensesMzn) * 1000) / 10 : 0,
      count: data.count,
    }))
    .sort((a, b) => b.amountMzn - a.amountMzn);

  const incomeByCategory: CategoryBreakdownItem[] = Array.from(incomeCatTotals.entries())
    .map(([category, data]) => ({
      category,
      amountMzn: data.amount,
      percentage: totalIncomeMzn > 0 ? Math.round((data.amount / totalIncomeMzn) * 1000) / 10 : 0,
      count: data.count,
    }))
    .sort((a, b) => b.amountMzn - a.amountMzn);

  return {
    confirmedCount: confirmed.length,
    reversedCount,
    totalIncomeMzn,
    totalTithesMzn,
    totalOfferingsMzn,
    totalDonationsMzn,
    totalOtherIncomeMzn,
    totalExpensesMzn,
    currentBalanceMzn,
    currentMonthKey,
    previousMonthKey,
    currentYearKey,
    incomeThisMonthMzn,
    expensesThisMonthMzn,
    netThisMonthMzn,
    incomePrevMonthMzn,
    expensesPrevMonthMzn,
    incomeGrowthPct,
    expenseChangePct,
    incomeThisYearMzn,
    expensesThisYearMzn,
    netThisYearMzn,
    monthlySeries,
    yearlySeries,
    expenseByCategory,
    incomeByCategory,
  };
}

export const DEFAULT_TRANSPARENCY_SETTINGS: FinanceTransparencySettings = {
  isPublished: false,
  showIncome: true,
  showExpenses: true,
  showBalance: true,
  showTithesOfferings: true,
  showMonthlyCharts: true,
  transparencyNotePt: '',
  transparencyNoteEn: '',
};

export function buildPublicFinanceSummaryPayload(
  transactions: FinanceTransaction[],
  settings: FinanceTransparencySettings,
  updatedByEmail: string,
  prevSettings?: FinanceTransparencySettings
): Omit<PublicFinanceSummary, 'updatedAt'> {
  const metrics = computeFinanceMetrics(transactions);
  const notePt = (settings.transparencyNotePt || '').trim().slice(0, 1200);
  const noteEn = notePt
    ? resolveEnglishFromPortuguese(
        notePt,
        prevSettings?.transparencyNotePt,
        prevSettings?.transparencyNoteEn
      ).slice(0, 1200)
    : '';

  const showMonthly = Boolean(settings.showMonthlyCharts);

  return {
    isPublished: Boolean(settings.isPublished),
    showIncome: Boolean(settings.showIncome),
    showExpenses: Boolean(settings.showExpenses),
    showBalance: Boolean(settings.showBalance),
    showTithesOfferings: Boolean(settings.showTithesOfferings),
    showMonthlyCharts: showMonthly,
    transparencyNotePt: notePt,
    transparencyNoteEn: noteEn,
    totalIncomeMzn: settings.showIncome ? metrics.totalIncomeMzn : 0,
    totalExpensesMzn: settings.showExpenses ? metrics.totalExpensesMzn : 0,
    currentBalanceMzn: settings.showBalance ? metrics.currentBalanceMzn : 0,
    totalTithesMzn: settings.showTithesOfferings ? metrics.totalTithesMzn : 0,
    totalOfferingsMzn: settings.showTithesOfferings ? metrics.totalOfferingsMzn : 0,
    totalDonationsAndOtherMzn: settings.showIncome
      ? roundMzn(metrics.totalDonationsMzn + metrics.totalOtherIncomeMzn)
      : 0,
    monthlySeries: showMonthly
      ? metrics.monthlySeries.slice(-36).map((m) => ({
          monthKey: m.monthKey,
          incomeMzn: settings.showIncome ? m.incomeMzn : 0,
          expensesMzn: settings.showExpenses ? m.expensesMzn : 0,
          tithesMzn: settings.showTithesOfferings ? m.tithesMzn : 0,
          offeringsMzn: settings.showTithesOfferings ? m.offeringsMzn : 0,
          netBalanceMzn: settings.showBalance ? m.netBalanceMzn : 0,
        }))
      : [],
    yearlySeries: showMonthly
      ? metrics.yearlySeries.slice(-15).map((y) => ({
          year: y.year,
          incomeMzn: settings.showIncome ? y.incomeMzn : 0,
          expensesMzn: settings.showExpenses ? y.expensesMzn : 0,
          netBalanceMzn: settings.showBalance ? y.netBalanceMzn : 0,
        }))
      : [],
    updatedByEmail: (updatedByEmail || 'admin@igreja.mz').slice(0, 180),
  };
}
