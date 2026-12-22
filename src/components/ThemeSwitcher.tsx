import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, ChevronDown, Monitor, Moon, Sun } from 'lucide-react';
import { ThemeMode, useTheme } from '../lib/theme';
import { cn } from '../lib/utils';

interface ThemeSwitcherProps {
  variant?: 'dropdown' | 'segmented';
  tone?: 'light' | 'dark';
  compact?: boolean;
  iconOnly?: boolean;
  fullWidth?: boolean;
  className?: string;
}

const OPTIONS: { id: ThemeMode; icon: React.ComponentType<{ size?: number; className?: string }>; labelKey: string }[] = [
  { id: 'light', icon: Sun, labelKey: 'theme.light' },
  { id: 'dark', icon: Moon, labelKey: 'theme.dark' },
  { id: 'system', icon: Monitor, labelKey: 'theme.system' },
];

export const ThemeSwitcher: React.FC<ThemeSwitcherProps> = ({
  variant = 'dropdown',
  tone = 'light',
  compact = false,
  iconOnly = false,
  fullWidth = false,
  className,
}) => {
  const { t } = useTranslation();
  const { mode, resolvedTheme, setMode } = useTheme();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (variant !== 'dropdown') return;
    const handleOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [variant]);

  if (variant === 'segmented') {
    return (
      <div
        role="radiogroup"
        aria-label={t('theme.label')}
        className={cn(
          fullWidth
            ? 'grid grid-cols-3 w-full'
            : 'inline-grid grid-cols-3 w-full sm:w-auto sm:inline-flex',
          'items-center gap-1 p-1 rounded-xl border min-w-0',
          tone === 'dark'
            ? 'bg-[#0B1713] border-[#294638]'
            : 'bg-[#EAF3EF] dark:bg-[#0B1713] border-[#D6E5DC] dark:border-[#294638]',
          className
        )}
      >
        {OPTIONS.map(({ id, icon: Icon, labelKey }) => {
          const active = mode === id;
          return (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={active}
              onClick={() => setMode(id)}
              className={cn(
                'inline-flex items-center justify-center gap-1 sm:gap-1.5 px-2 sm:px-3 py-2 min-h-[42px] sm:min-h-[38px] rounded-lg text-[11px] sm:text-xs font-semibold transition-all cursor-pointer min-w-0',
                active
                  ? 'bg-[#075B46] text-white dark:bg-[#16805E] dark:text-[#F4F8F5] shadow-xs ring-1 ring-[#C9A227]/40'
                  : tone === 'dark'
                    ? 'text-[#B6C9BE] hover:bg-white/10 hover:text-white'
                    : 'text-[#243B32] dark:text-[#B6C9BE] hover:bg-[#DCECE5] dark:hover:bg-[#193328]'
              )}
            >
              <Icon
                size={14}
                className={cn('shrink-0', active ? 'text-[#E2C879]' : 'text-[#64766D] dark:text-[#B6C9BE]')}
              />
              <span className="truncate">{t(labelKey)}</span>
            </button>
          );
        })}
      </div>
    );
  }

  const ActiveIcon = mode === 'system' ? Monitor : resolvedTheme === 'dark' ? Moon : Sun;
  const activeLabel =
    mode === 'light' ? t('theme.light') : mode === 'dark' ? t('theme.dark') : t('theme.system');

  return (
    <div className={cn('relative inline-block text-left', className)} ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={`${t('theme.label')}: ${activeLabel}`}
        title={t('theme.tooltip')}
        className={cn(
          'inline-flex items-center justify-center gap-1.5 rounded-xl border text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0',
          iconOnly ? 'w-10 h-10 sm:w-11 sm:h-11' : 'px-2.5 sm:px-3 min-h-[42px] sm:min-h-[44px]',
          tone === 'dark'
            ? 'border-white/20 bg-white/10 text-white hover:bg-white/15'
            : 'border-[#D6E5DC] dark:border-[#294638] bg-white dark:bg-[#193328] text-[#243B32] dark:text-[#F4F8F5] hover:border-[#C9A227]/60 hover:bg-[#EAF3EF] dark:hover:bg-[#11241C]'
        )}
      >
        <ActiveIcon
          size={iconOnly ? 17 : 15}
          className={cn(
            'shrink-0',
            tone === 'dark' ? 'text-[#E2C879]' : 'text-[#075B46] dark:text-[#D6B34A]'
          )}
        />
        {!iconOnly && !compact && <span>{activeLabel}</span>}
        {!iconOnly && (
          <ChevronDown
            size={14}
            className={cn(
              'transition-transform duration-200',
              tone === 'dark' ? 'text-white/70' : 'text-[#64766D] dark:text-[#B6C9BE]',
              open && 'rotate-180'
            )}
          />
        )}
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 mt-2 w-48 origin-top-right bg-white dark:bg-[#193328] rounded-xl border border-[#D6E5DC] dark:border-[#294638] shadow-xl z-50 p-1.5"
        >
          {OPTIONS.map(({ id, icon: Icon, labelKey }) => {
            const active = mode === id;
            return (
              <button
                key={id}
                type="button"
                role="menuitemradio"
                aria-checked={active}
                onClick={() => {
                  setMode(id);
                  setOpen(false);
                }}
                className={cn(
                  'w-full flex items-center justify-between px-3 py-2.5 min-h-[42px] text-sm rounded-lg transition-colors text-left cursor-pointer',
                  active
                    ? 'bg-[#DCECE5] dark:bg-[#16805E]/25 text-[#075B46] dark:text-[#E2C879] font-semibold'
                    : 'text-[#243B32] dark:text-[#F4F8F5] hover:bg-[#EAF3EF] dark:hover:bg-[#11241C]'
                )}
              >
                <span className="flex items-center gap-2.5">
                  <Icon
                    size={15}
                    className={active ? 'text-[#075B46] dark:text-[#D6B34A]' : 'text-[#64766D] dark:text-[#B6C9BE]'}
                  />
                  <span>{t(labelKey)}</span>
                </span>
                {active && <Check size={15} className="text-[#C9A227] dark:text-[#D6B34A]" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
