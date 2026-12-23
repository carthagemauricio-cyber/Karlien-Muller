import React from 'react';
import { useTranslation } from 'react-i18next';
import { CloudOff, RefreshCw, Wifi } from 'lucide-react';
import { SyncConnectionState } from '../types';
import { cn } from '../lib/utils';

interface SyncStatusBadgeProps {
  state: SyncConnectionState;
  lastSyncedAt?: string | null;
  tone?: 'light' | 'dark';
  className?: string;
}

export const SyncStatusBadge: React.FC<SyncStatusBadgeProps> = ({
  state,
  lastSyncedAt,
  tone = 'light',
  className,
}) => {
  const { t } = useTranslation();

  const formattedTime = React.useMemo(() => {
    if (!lastSyncedAt) return '';
    const date = new Date(lastSyncedAt);
    if (Number.isNaN(date.getTime())) return '';
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }, [lastSyncedAt]);

  const config = (() => {
    switch (state) {
      case 'connected':
        return {
          label: t('admin.syncConnected'),
          dotClass: 'bg-[#16805E]',
          lightClass:
            'bg-[#DCECE5] dark:bg-[#16805E]/20 border-[#16805E]/35 text-[#064536] dark:text-[#A7F3D0]',
          darkClass: 'bg-[#16805E]/25 border-[#16805E]/50 text-[#D8F3E8]',
          icon: <Wifi size={13} className="shrink-0" />,
        };
      case 'synchronizing':
        return {
          label: t('admin.syncSynchronizing'),
          dotClass: 'bg-[#C9A227]',
          lightClass:
            'bg-[#FBF5E3] dark:bg-[#C9A227]/15 border-[#C9A227]/45 text-[#7A5E0D] dark:text-[#E2C879]',
          darkClass: 'bg-[#C9A227]/20 border-[#D6B34A]/45 text-[#E2C879]',
          icon: <RefreshCw size={13} className="shrink-0 animate-spin" />,
        };
      case 'reconnecting':
        return {
          label: t('admin.syncReconnecting'),
          dotClass: 'bg-[#D99A27]',
          lightClass:
            'bg-[#FBF5E3] dark:bg-[#D99A27]/15 border-[#D99A27]/45 text-[#7A5E0D] dark:text-[#E2C879]',
          darkClass: 'bg-[#D99A27]/20 border-[#E2C879]/40 text-[#FBF5E3]',
          icon: <RefreshCw size={13} className="shrink-0 animate-spin" />,
        };
      case 'offline':
        return {
          label: t('admin.syncOffline'),
          dotClass: 'bg-[#D64545]',
          lightClass:
            'bg-red-50 dark:bg-[#D64545]/20 border-[#D64545]/35 text-[#9B2C2C] dark:text-red-200',
          darkClass: 'bg-[#D64545]/25 border-[#D64545]/45 text-red-100',
          icon: <CloudOff size={13} className="shrink-0" />,
        };
    }
  })();

  const title = formattedTime
    ? `${config.label} · ${t('admin.syncLastUpdated', { time: formattedTime })}`
    : config.label;

  return (
    <span
      role="status"
      aria-live="polite"
      title={title}
      className={cn(
        'inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10.5px] font-semibold whitespace-nowrap shrink-0',
        tone === 'dark' ? config.darkClass : config.lightClass,
        className
      )}
    >
      <span className={cn('w-1.5 h-1.5 rounded-full shrink-0', config.dotClass)} aria-hidden="true" />
      {config.icon}
      <span>{config.label}</span>
    </span>
  );
};
