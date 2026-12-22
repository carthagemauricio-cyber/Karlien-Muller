import React, { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Landmark, Lock, ShieldCheck, TrendingDown, TrendingUp, Wallet } from 'lucide-react';
import { useChurchStore } from '../store';
import { formatMzn, getFinanceCategoryLabel } from '../lib/financeUtils';
import { getLocalizedField } from '../lib/autoTranslate';
import {
  InteractiveDualBarChart,
  InteractiveLineBarChart,
  mapMonthlySeriesForCharts,
  mapYearlySeriesForCharts,
} from '../components/FinanceCharts';
import { MinistryLogo } from '../components/MinistryLogo';
import { cn } from '../lib/utils';

export const FinancialTransparencyPage: React.FC = () => {
  const { t, i18n } = useTranslation();
  const lang = i18n.language?.startsWith('en') ? 'en' : 'pt';
  const { publicFinanceSummary, hasFinanceAccess, siteContent } = useChurchStore();

  const isVisible = Boolean(publicFinanceSummary && publicFinanceSummary.isPublished);

  const monthlyChartData = useMemo(
    () =>
      publicFinanceSummary?.monthlySeries
        ? mapMonthlySeriesForCharts(publicFinanceSummary.monthlySeries, lang)
        : [],
    [publicFinanceSummary, lang]
  );

  const yearlyChartData = useMemo(
    () =>
      publicFinanceSummary?.yearlySeries
        ? mapYearlySeriesForCharts(publicFinanceSummary.yearlySeries, lang)
        : [],
    [publicFinanceSummary, lang]
  );

  const stewardshipNote = publicFinanceSummary
    ? getLocalizedField(
        lang,
        publicFinanceSummary.transparencyNotePt || '',
        publicFinanceSummary.transparencyNoteEn || ''
      )
    : '';

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-10">
      {/* Header */}
      <div className="max-w-3xl space-y-3">
        <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#075B46] dark:text-[#57C99E]">
          {t('finance.publicPage.eyebrow')}
        </p>
        <h1 className="font-display text-4xl sm:text-5xl font-bold text-[#243B32] dark:text-[#F4F8F5] leading-tight">
          {t('finance.publicPage.title')}
        </h1>
        <p className="text-base text-[#243B32] dark:text-[#F4F8F5] leading-relaxed">
          {t('finance.publicPage.subtitle')}
        </p>
      </div>

      {/* Privacy Notice */}
      <div className="rounded-2xl bg-[#DCECE5] dark:bg-[#11241C] border border-[#0B7659]/25 p-4 sm:p-5 flex items-start gap-3.5">
        <ShieldCheck size={20} className="text-[#0B7659] dark:text-[#6CD0A9] shrink-0 mt-0.5" />
        <p className="text-xs sm:text-sm text-[#243B32] dark:text-[#F4F8F5] leading-relaxed">
          {t('finance.publicPage.privacyNotice')}
        </p>
      </div>

      {!isVisible ? (
        <div className="sacred-surface rounded-3xl p-10 sm:p-14 text-center max-w-2xl mx-auto space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-[#DCECE5] dark:bg-[#11241C] text-[#075B46] dark:text-[#57C99E] flex items-center justify-center mx-auto">
            <Lock size={26} />
          </div>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#243B32] dark:text-[#F4F8F5]">
            {t('finance.publicPage.unpublishedTitle')}
          </h2>
          <p className="text-sm text-[#64766D] dark:text-[#B6C9BE] leading-relaxed">
            {t('finance.publicPage.unpublishedDesc')}
          </p>
          {hasFinanceAccess && (
            <p className="text-xs text-[#075B46] dark:text-[#57C99E] font-semibold pt-2">
              {lang === 'en'
                ? 'Finance Admin Notice: Enable public visibility under "Church Funds -> Member Transparency" when ready to share.'
                : 'Nota da Tesouraria: Active a publicação no Painel Administrativo em "Fundos da Igreja → Transparência para Membros" quando desejar publicar.'}
            </p>
          )}
        </div>
      ) : (
        publicFinanceSummary && (
          <div className="space-y-8">
            {/* Pastoral Note if provided */}
            {stewardshipNote.trim().length > 0 && (
              <div className="sacred-surface rounded-3xl p-6 sm:p-8 space-y-2 border-t-4 border-t-[#C9A227] relative overflow-hidden">
                <div
                  className="pointer-events-none select-none absolute -right-6 -bottom-6 flex items-center justify-center"
                  aria-hidden="true"
                >
                  <MinistryLogo
                    logoImageUrl={siteContent.logoImageUrl}
                    variant="watermark"
                    tone="light-bg"
                    className="w-40 h-40 opacity-[0.04]"
                  />
                </div>
                <p className="relative z-10 text-xs font-bold uppercase tracking-[0.18em] text-[#8B6C12] dark:text-[#E2C879]">
                  {t('brand.shortName')}
                </p>
                <p className="relative z-10 text-sm sm:text-base text-[#243B32] dark:text-[#F4F8F5] leading-relaxed whitespace-pre-line max-w-3xl">
                  {stewardshipNote}
                </p>
              </div>
            )}

            {/* Aggregated Approved Totals */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {publicFinanceSummary.showIncome && (
                <div className="sacred-surface rounded-2xl p-6 space-y-2 border-t-4 border-t-[#075B46]">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold uppercase tracking-wider text-[#64766D] dark:text-[#B6C9BE]">
                      {t('finance.publicPage.totalIncome')}
                    </p>
                    <TrendingUp size={18} className="text-[#075B46] dark:text-[#57C99E]" />
                  </div>
                  <p className="font-mono-tabular text-3xl font-bold text-[#075B46] dark:text-[#57C99E]">
                    {formatMzn(publicFinanceSummary.totalIncomeMzn, lang)}
                  </p>
                </div>
              )}

              {publicFinanceSummary.showExpenses && (
                <div className="sacred-surface rounded-2xl p-6 space-y-2 border-t-4 border-t-red-600">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold uppercase tracking-wider text-[#64766D] dark:text-[#B6C9BE]">
                      {t('finance.publicPage.totalExpenses')}
                    </p>
                    <TrendingDown size={18} className="text-[#B83232] dark:text-red-300" />
                  </div>
                  <p className="font-mono-tabular text-3xl font-bold text-[#B83232] dark:text-red-300">
                    {formatMzn(publicFinanceSummary.totalExpensesMzn, lang)}
                  </p>
                </div>
              )}

              {publicFinanceSummary.showBalance && (
                <div className="sacred-surface rounded-2xl p-6 space-y-2 border-t-4 border-t-[#0B7659]">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold uppercase tracking-wider text-[#64766D] dark:text-[#B6C9BE]">
                      {t('finance.publicPage.currentBalance')}
                    </p>
                    <Wallet size={18} className="text-[#0B7659] dark:text-[#6CD0A9]" />
                  </div>
                  <p
                    className={cn(
                      'font-mono-tabular text-3xl font-bold',
                      publicFinanceSummary.currentBalanceMzn >= 0
                        ? 'text-[#0B7659] dark:text-[#6CD0A9]'
                        : 'text-[#B83232] dark:text-red-300'
                    )}
                  >
                    {formatMzn(publicFinanceSummary.currentBalanceMzn, lang)}
                  </p>
                </div>
              )}

              {publicFinanceSummary.showTithesOfferings && (
                <>
                  <div className="sacred-surface rounded-2xl p-6 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold uppercase tracking-wider text-[#64766D] dark:text-[#B6C9BE]">
                        {t('finance.publicPage.tithesTotal')}
                      </p>
                      <Landmark size={18} className="text-[#075B46] dark:text-[#57C99E]" />
                    </div>
                    <p className="font-mono-tabular text-2xl font-bold text-[#243B32] dark:text-[#F4F8F5]">
                      {formatMzn(publicFinanceSummary.totalTithesMzn, lang)}
                    </p>
                  </div>

                  <div className="sacred-surface rounded-2xl p-6 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold uppercase tracking-wider text-[#64766D] dark:text-[#B6C9BE]">
                        {t('finance.publicPage.offeringsTotal')}
                      </p>
                      <Wallet size={18} className="text-[#0B7659] dark:text-[#6CD0A9]" />
                    </div>
                    <p className="font-mono-tabular text-2xl font-bold text-[#243B32] dark:text-[#F4F8F5]">
                      {formatMzn(publicFinanceSummary.totalOfferingsMzn, lang)}
                    </p>
                  </div>
                </>
              )}

              {publicFinanceSummary.showIncome && (
                <div className="sacred-surface rounded-2xl p-6 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold uppercase tracking-wider text-[#64766D] dark:text-[#B6C9BE]">
                      {t('finance.publicPage.donationsTotal')}
                    </p>
                    <TrendingUp size={18} className="text-[#C9A227] dark:text-[#D6B34A]" />
                  </div>
                  <p className="font-mono-tabular text-2xl font-bold text-[#243B32] dark:text-[#F4F8F5]">
                    {formatMzn(publicFinanceSummary.totalDonationsAndOtherMzn, lang)}
                  </p>
                </div>
              )}
            </div>

            {/* Interactive Aggregated Charts */}
            {publicFinanceSummary.showMonthlyCharts && (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {publicFinanceSummary.showIncome && publicFinanceSummary.showExpenses && (
                  <InteractiveDualBarChart
                    title={t('finance.charts.incomeVsExpenses')}
                    items={monthlyChartData.map((m) => ({
                      label: m.label,
                      aValue: m.incomeMzn,
                      bValue: m.expensesMzn,
                      aName: t('finance.ledger.typeIncome'),
                      bName: t('finance.ledger.typeExpense'),
                    }))}
                    aLegend={t('finance.ledger.typeIncome')}
                    bLegend={t('finance.ledger.typeExpense')}
                    lang={lang}
                    emptyText={t('finance.charts.empty')}
                  />
                )}

                {publicFinanceSummary.showTithesOfferings && (
                  <InteractiveDualBarChart
                    title={t('finance.charts.tithesVsOfferings')}
                    items={monthlyChartData.map((m) => ({
                      label: m.label,
                      aValue: m.tithesMzn,
                      bValue: m.offeringsMzn,
                      aName: getFinanceCategoryLabel('tithe', lang),
                      bName: getFinanceCategoryLabel('offering', lang),
                    }))}
                    aColor="#075B46"
                    bColor="#0B7659"
                    aLegend={getFinanceCategoryLabel('tithe', lang)}
                    bLegend={getFinanceCategoryLabel('offering', lang)}
                    lang={lang}
                    emptyText={t('finance.charts.empty')}
                  />
                )}

                {publicFinanceSummary.showBalance && (
                  <InteractiveLineBarChart
                    title={t('finance.charts.balanceEvolution')}
                    points={monthlyChartData.map((m) => ({
                      label: m.label,
                      value: m.runningBalanceMzn,
                    }))}
                    color="#0B7659"
                    variant="area"
                    allowNegative
                    lang={lang}
                    emptyText={t('finance.charts.empty')}
                  />
                )}

                {publicFinanceSummary.showIncome && publicFinanceSummary.showExpenses && (
                  <InteractiveDualBarChart
                    title={t('finance.charts.yearlyPerformance')}
                    items={yearlyChartData}
                    aLegend={t('finance.ledger.typeIncome')}
                    bLegend={t('finance.ledger.typeExpense')}
                    lang={lang}
                    emptyText={t('finance.charts.empty')}
                  />
                )}
              </div>
            )}

            {publicFinanceSummary.updatedAt && (
              <p className="text-xs text-[#64766D] dark:text-[#B6C9BE] text-right font-mono-tabular">
                {t('finance.publicPage.lastUpdated')}:{' '}
                {new Date(publicFinanceSummary.updatedAt).toLocaleDateString(
                  lang === 'en' ? 'en-GB' : 'pt-MZ'
                )}
              </p>
            )}
          </div>
        )
      )}
    </div>
  );
};
