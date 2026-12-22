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
          dotClass: 'bg-[#13B981]',
          lightClass: 'bg-[#E6F5F0] border-[#13B981]/35 text-[#065F46]',
          darkClass: 'bg-[#13B981]/15 border-[#13B981]/40 text-[#A7F3D0]',
          icon: <Wifi size={13} className="shrink-0" />,
        };
      case 'synchronizing':
        return {
          label: t('admin.syncSynchronizing'),
          dotClass: 'bg-[#0756B8]',
          lightClass: 'bg-[#EBF3FD] border-[#0756B8]/30 text-[#0756B8]',
          darkClass: 'bg-[#0756B8]/25 border-[#60A5FA]/40 text-[#BFDBFE]',
          icon: <RefreshCw size={13} className="shrink-0 animate-spin" />,
        };
      case 'reconnecting':
        return {
          label: t('admin.syncReconnecting'),
          dotClass: 'bg-[#D6A84F]',
          lightClass: 'bg-amber-50 border-amber-300 text-amber-900',
          darkClass: 'bg-amber-500/20 border-amber-300/40 text-amber-100',
          icon: <RefreshCw size={13} className="shrink-0 animate-spin" />,
        };
      case 'offline':
        return {
          label: t('admin.syncOffline'),
          dotClass: 'bg-red-500',
          lightClass: 'bg-red-50 border-red-200 text-red-800',
          darkClass: 'bg-red-500/20 border-red-300/40 text-red-100',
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
        'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-semibold whitespace-nowrap shrink-0',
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
