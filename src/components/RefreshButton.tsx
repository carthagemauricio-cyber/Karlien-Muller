import React from 'react';
import { useTranslation } from 'react-i18next';
import { RefreshCw } from 'lucide-react';
import { cn } from '../lib/utils';

interface RefreshButtonProps {
  onRefresh: () => void | Promise<unknown>;
  isRefreshing?: boolean;
  tone?: 'light' | 'dark';
  compact?: boolean;
  iconOnly?: boolean;
  size?: 'sm' | 'md';
  className?: string;
}

export const RefreshButton: React.FC<RefreshButtonProps> = ({
  onRefresh,
  isRefreshing = false,
  tone = 'light',
  compact = false,
  iconOnly = false,
  size = 'md',
  className,
}) => {
  const { t } = useTranslation();

  const label = isRefreshing ? t('refresh.loading') : t('refresh.button');
  const tooltip = t('refresh.tooltip');

  const toneClasses =
    tone === 'dark'
      ? 'border-white/20 bg-white/10 hover:bg-white/20 text-white disabled:opacity-65'
      : 'border-[#D6E5DC] dark:border-[#294638] bg-white dark:bg-[#193328] hover:bg-[#EAF3EF] dark:hover:bg-[#11241C] hover:border-[#C9A227]/60 text-[#243B32] dark:text-[#F4F8F5] shadow-xs disabled:opacity-65';

  const sizeClasses = iconOnly
    ? size === 'sm'
      ? 'w-9 h-9 rounded-xl'
      : 'w-10 h-10 sm:w-11 sm:h-11 rounded-xl'
    : size === 'sm'
      ? 'px-3 min-h-[38px] rounded-xl text-xs'
      : 'px-3.5 min-h-[42px] sm:min-h-[44px] rounded-xl text-xs sm:text-sm';

  return (
    <button
      type="button"
      onClick={() => {
        if (!isRefreshing) {
          void onRefresh();
        }
      }}
      disabled={isRefreshing}
      aria-busy={isRefreshing}
      aria-label={isRefreshing ? t('refresh.loading') : tooltip}
      title={tooltip}
      className={cn(
        'inline-flex items-center justify-center gap-1.5 border font-semibold whitespace-nowrap shrink-0 transition-all cursor-pointer disabled:cursor-not-allowed',
        toneClasses,
        sizeClasses,
        className
      )}
    >
      <RefreshCw
        size={iconOnly ? 17 : size === 'sm' ? 14 : 15}
        className={cn(
          'shrink-0',
          tone === 'light' ? 'text-[#075B46] dark:text-[#D6B34A]' : 'text-[#E2C879]',
          isRefreshing && 'animate-spin'
        )}
        aria-hidden="true"
      />
      {!iconOnly && (
        <span className={cn(compact ? 'hidden sm:inline' : 'inline')}>
          {label}
        </span>
      )}
    </button>
  );
};
