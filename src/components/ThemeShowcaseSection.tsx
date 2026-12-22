import React from 'react';
import { useTranslation } from 'react-i18next';
import { Check, Monitor, Moon, Sun } from 'lucide-react';
import { ThemeMode, useTheme } from '../lib/theme';
import { cn } from '../lib/utils';

interface ThemeCardConfig {
  id: ThemeMode;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  titleKey: string;
  descKey: string;
  swatches: { color: string; label: string }[];
}

const THEME_CARDS: ThemeCardConfig[] = [
  {
    id: 'light',
    icon: Sun,
    titleKey: 'theme.lightTitle',
    descKey: 'theme.lightDesc',
    swatches: [
      { color: '#075B46', label: '#075B46' },
      { color: '#0B7659', label: '#0B7659' },
      { color: '#C9A227', label: '#C9A227' },
      { color: '#FFFFFF', label: '#FFFFFF' },
      { color: '#EAF3EF', label: '#EAF3EF' },
    ],
  },
  {
    id: 'dark',
    icon: Moon,
    titleKey: 'theme.darkTitle',
    descKey: 'theme.darkDesc',
    swatches: [
      { color: '#0B1713', label: '#0B1713' },
      { color: '#11241C', label: '#11241C' },
      { color: '#193328', label: '#193328' },
      { color: '#D6B34A', label: '#D6B34A' },
      { color: '#F4F8F5', label: '#F4F8F5' },
    ],
  },
  {
    id: 'system',
    icon: Monitor,
    titleKey: 'theme.systemTitle',
    descKey: 'theme.systemDesc',
    swatches: [
      { color: '#EAF3EF', label: '#EAF3EF' },
      { color: '#075B46', label: '#075B46' },
      { color: '#C9A227', label: '#C9A227' },
      { color: '#193328', label: '#193328' },
      { color: '#0B1713', label: '#0B1713' },
    ],
  },
];

const LightMiniPreview: React.FC = () => (
  <div
    className="w-full h-28 sm:h-32 rounded-xl overflow-hidden border border-[#D6E5DC] bg-[#EAF3EF] flex flex-col"
    aria-hidden="true"
  >
    <div className="h-6 bg-white border-b border-[#D6E5DC] px-2.5 flex items-center justify-between">
      <div className="flex items-center gap-1.5">
        <span className="w-2.5 h-2.5 rounded-full bg-[#075B46]" />
        <span className="w-10 h-1.5 rounded-full bg-[#243B32]/75" />
      </div>
      <div className="flex items-center gap-1">
        <span className="w-4 h-1.5 rounded-full bg-[#C9A227]" />
        <span className="w-2 h-2 rounded-full bg-[#0B7659]" />
      </div>
    </div>
    <div className="flex-1 p-2.5 grid grid-cols-12 gap-2">
      <div className="col-span-4 rounded-lg bg-[#075B46] p-1.5 flex flex-col justify-between">
        <span className="w-6 h-1.5 rounded-full bg-[#C9A227]" />
        <div className="space-y-1">
          <span className="block w-full h-1 rounded-full bg-white/60" />
          <span className="block w-3/4 h-1 rounded-full bg-white/40" />
        </div>
      </div>
      <div className="col-span-8 flex flex-col gap-1.5">
        <div className="flex-1 rounded-lg bg-white border border-[#D6E5DC] p-2 flex flex-col justify-between">
          <span className="w-14 h-1.5 rounded-full bg-[#243B32]/80" />
          <div className="flex items-center justify-between gap-2">
            <span className="w-10 h-1.5 rounded-full bg-[#64766D]/50" />
            <span className="w-8 h-3 rounded bg-[#0B7659]" />
          </div>
        </div>
        <div className="h-5 rounded-lg bg-[#DCECE5] border border-[#D6E5DC] px-2 flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-[#C9A227]" />
          <span className="w-12 h-1 rounded-full bg-[#075B46]/60" />
        </div>
      </div>
    </div>
  </div>
);

const DarkMiniPreview: React.FC = () => (
  <div
    className="w-full h-28 sm:h-32 rounded-xl overflow-hidden border border-[#294638] bg-[#0B1713] flex flex-col"
    aria-hidden="true"
  >
    <div className="h-6 bg-[#11241C] border-b border-[#294638] px-2.5 flex items-center justify-between">
      <div className="flex items-center gap-1.5">
        <span className="w-2.5 h-2.5 rounded-full bg-[#D6B34A]" />
        <span className="w-10 h-1.5 rounded-full bg-[#F4F8F5]/80" />
      </div>
      <div className="flex items-center gap-1">
        <span className="w-4 h-1.5 rounded-full bg-[#D6B34A]" />
        <span className="w-2 h-2 rounded-full bg-[#16805E]" />
      </div>
    </div>
    <div className="flex-1 p-2.5 grid grid-cols-12 gap-2">
      <div className="col-span-4 rounded-lg bg-[#091B14] border border-[#294638] p-1.5 flex flex-col justify-between">
        <span className="w-6 h-1.5 rounded-full bg-[#D6B34A]" />
        <div className="space-y-1">
          <span className="block w-full h-1 rounded-full bg-[#F4F8F5]/45" />
          <span className="block w-3/4 h-1 rounded-full bg-[#B6C9BE]/35" />
        </div>
      </div>
      <div className="col-span-8 flex flex-col gap-1.5">
        <div className="flex-1 rounded-lg bg-[#193328] border border-[#294638] p-2 flex flex-col justify-between">
          <span className="w-14 h-1.5 rounded-full bg-[#F4F8F5]/85" />
          <div className="flex items-center justify-between gap-2">
            <span className="w-10 h-1.5 rounded-full bg-[#B6C9BE]/55" />
            <span className="w-8 h-3 rounded bg-[#D6B34A]" />
          </div>
        </div>
        <div className="h-5 rounded-lg bg-[#11241C] border border-[#294638] px-2 flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-[#16805E]" />
          <span className="w-12 h-1 rounded-full bg-[#B6C9BE]/60" />
        </div>
      </div>
    </div>
  </div>
);

const SystemMiniPreview: React.FC = () => (
  <div
    className="w-full h-28 sm:h-32 rounded-xl overflow-hidden border border-[#C9A227]/45 grid grid-cols-2"
    aria-hidden="true"
  >
    {/* Light half */}
    <div className="bg-[#EAF3EF] flex flex-col border-r border-[#C9A227]/50">
      <div className="h-6 bg-white border-b border-[#D6E5DC] px-2 flex items-center gap-1.5">
        <span className="w-2 h-2 rounded-full bg-[#075B46]" />
        <span className="w-8 h-1.5 rounded-full bg-[#243B32]/75" />
      </div>
      <div className="flex-1 p-2 flex flex-col gap-1.5">
        <div className="flex-1 rounded-lg bg-white border border-[#D6E5DC] p-1.5 flex flex-col justify-between">
          <span className="w-9 h-1.5 rounded-full bg-[#075B46]" />
          <span className="w-full h-2.5 rounded bg-[#DCECE5]" />
        </div>
        <div className="h-4 rounded bg-[#075B46] flex items-center px-1.5">
          <span className="w-5 h-1 rounded-full bg-[#C9A227]" />
        </div>
      </div>
    </div>
    {/* Dark half */}
    <div className="bg-[#0B1713] flex flex-col">
      <div className="h-6 bg-[#11241C] border-b border-[#294638] px-2 flex items-center justify-end gap-1.5">
        <span className="w-8 h-1.5 rounded-full bg-[#F4F8F5]/75" />
        <span className="w-2 h-2 rounded-full bg-[#D6B34A]" />
      </div>
      <div className="flex-1 p-2 flex flex-col gap-1.5">
        <div className="flex-1 rounded-lg bg-[#193328] border border-[#294638] p-1.5 flex flex-col justify-between">
          <span className="w-9 h-1.5 rounded-full bg-[#D6B34A]" />
          <span className="w-full h-2.5 rounded bg-[#11241C]" />
        </div>
        <div className="h-4 rounded bg-[#D6B34A] flex items-center justify-end px-1.5">
          <span className="w-5 h-1 rounded-full bg-[#091B14]" />
        </div>
      </div>
    </div>
  </div>
);

export const ThemeShowcaseSection: React.FC = () => {
  const { t } = useTranslation();
  const { mode, systemPrefersDark, setMode } = useTheme();

  return (
    <section
      id="personalizar-aparencia"
      aria-labelledby="appearance-heading"
      className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8"
    >
      <div className="sacred-surface rounded-3xl p-5 sm:p-8 lg:p-10 space-y-6 sm:space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-2 max-w-2xl min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#075B46] dark:text-[#D6B34A]">
              {t('theme.sectionEyebrow')}
            </p>
            <h2
              id="appearance-heading"
              className="font-display text-2xl sm:text-3xl lg:text-4xl font-bold text-[#243B32] dark:text-[#F4F8F5] leading-tight"
            >
              {t('theme.sectionTitle')}
            </h2>
            <p className="text-sm sm:text-base text-[#64766D] dark:text-[#B6C9BE] leading-relaxed">
              {t('theme.sectionSubtitle')}
            </p>
          </div>
          <p className="text-xs font-medium text-[#64766D] dark:text-[#B6C9BE] shrink-0">
            {t('theme.savedNote')}
          </p>
        </div>

        <div
          role="radiogroup"
          aria-labelledby="appearance-heading"
          className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6"
        >
          {THEME_CARDS.map(({ id, icon: Icon, titleKey, descKey, swatches }) => {
            const isActive = mode === id;

            return (
              <div
                key={id}
                role="radio"
                aria-checked={isActive}
                tabIndex={0}
                onClick={() => setMode(id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setMode(id);
                  }
                }}
                className={cn(
                  'group relative rounded-2xl p-4 sm:p-5 border transition-all flex flex-col justify-between gap-4 cursor-pointer min-w-0',
                  isActive
                    ? 'bg-[#EAF3EF]/70 dark:bg-[#11241C] border-[#C9A227] dark:border-[#D6B34A] ring-2 ring-[#C9A227]/35 shadow-md'
                    : 'bg-white dark:bg-[#193328] border-[#D6E5DC] dark:border-[#294638] hover:border-[#075B46]/55 dark:hover:border-[#D6B34A]/60 hover:shadow-sm'
                )}
              >
                <div className="space-y-4 min-w-0">
                  {/* Live Palette Preview */}
                  {id === 'light' && <LightMiniPreview />}
                  {id === 'dark' && <DarkMiniPreview />}
                  {id === 'system' && <SystemMiniPreview />}

                  {/* Title & Active Indicator */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span
                        className={cn(
                          'w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border',
                          isActive
                            ? 'bg-[#075B46] dark:bg-[#16805E] text-[#E2C879] border-[#C9A227]/50'
                            : 'bg-[#DCECE5] dark:bg-[#11241C] text-[#075B46] dark:text-[#D6B34A] border-[#D6E5DC] dark:border-[#294638]'
                        )}
                      >
                        <Icon size={17} />
                      </span>
                      <h3 className="font-display text-xl font-bold text-[#243B32] dark:text-[#F4F8F5] leading-tight">
                        {t(titleKey)}
                      </h3>
                    </div>

                    {isActive && (
                      <span className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#C9A227] dark:bg-[#D6B34A] text-[#091B14] text-[11px] font-bold uppercase tracking-wider shrink-0">
                        <Check size={12} strokeWidth={3} />
                        <span>{t('theme.activeBadge')}</span>
                      </span>
                    )}
                  </div>

                  {/* Description */}
                  <p className="text-sm text-[#64766D] dark:text-[#B6C9BE] leading-relaxed">
                    {t(descKey)}
                  </p>

                  {id === 'system' && (
                    <p className="text-xs font-semibold text-[#075B46] dark:text-[#D6B34A]">
                      {systemPrefersDark
                        ? t('theme.systemDetectedDark')
                        : t('theme.systemDetectedLight')}
                    </p>
                  )}

                  {/* Color Swatches */}
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {swatches.map((swatch) => (
                      <span
                        key={swatch.label}
                        title={swatch.label}
                        aria-label={swatch.label}
                        className="w-6 h-6 rounded-full border border-[#243B32]/15 dark:border-white/20 shadow-xs shrink-0"
                        style={{ backgroundColor: swatch.color }}
                      />
                    ))}
                  </div>
                </div>

                {/* Selection Button */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMode(id);
                  }}
                  aria-pressed={isActive}
                  className={cn(
                    'w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all cursor-pointer',
                    isActive
                      ? 'bg-[#075B46] dark:bg-[#16805E] text-white border border-[#C9A227]/60 shadow-xs'
                      : 'bg-[#EAF3EF] dark:bg-[#11241C] text-[#243B32] dark:text-[#F4F8F5] border border-[#D6E5DC] dark:border-[#294638] hover:bg-[#075B46] hover:text-white dark:hover:bg-[#16805E] hover:border-[#075B46]'
                  )}
                >
                  {isActive ? (
                    <>
                      <Check size={16} className="text-[#E2C879]" />
                      <span>{t('theme.selectedBtn')}</span>
                    </>
                  ) : (
                    <span>{t('theme.selectBtn')}</span>
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
