import { useState, useEffect, useRef, useCallback } from 'react';
import { Wifi, WifiOff, X, ChevronDown } from 'lucide-react';
import { useTranslation } from 'react-i18next';

interface ConnectionInfo {
  online: boolean;
  downlinkMbps: number | null;
  effectiveType: string | null;
  rtt: number | null;
  saveData: boolean;
  lastChecked: Date;
  supabaseReachable: boolean | null;
  supabaseLatencyMs: number | null;
}

interface NetworkInformation extends EventTarget {
  downlink?: number;
  effectiveType?: string;
  rtt?: number;
  saveData?: boolean;
  addEventListener(type: 'change', listener: () => void): void;
  removeEventListener(type: 'change', listener: () => void): void;
}

function getNetworkInfo(): Omit<ConnectionInfo, 'lastChecked' | 'supabaseReachable' | 'supabaseLatencyMs'> {
  const nav = navigator as Navigator & { connection?: NetworkInformation };
  const conn = nav.connection;
  return {
    online: navigator.onLine,
    downlinkMbps: conn?.downlink ?? null,
    effectiveType: conn?.effectiveType ?? null,
    rtt: conn?.rtt ?? null,
    saveData: conn?.saveData ?? false,
  };
}

interface ConnectionStatusProps {
  colors: {
    text_primary_color: string;
    text_secondary_color: string;
    card_bg_color: string;
    border_color: string;
    hover_bg_color: string;
  };
}

export function ConnectionStatus({ colors }: ConnectionStatusProps) {
  const { t } = useTranslation('common');
  const [info, setInfo] = useState<ConnectionInfo>({
    ...getNetworkInfo(),
    lastChecked: new Date(),
    supabaseReachable: null,
    supabaseLatencyMs: null,
  });
  const [isTooltipOpen, setIsTooltipOpen] = useState(false);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const checkSupabase = useCallback(async () => {
    const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
    if (!supabaseUrl) return;

    try {
      const start = performance.now();
      const res = await fetch(`${supabaseUrl}/rest/v1/`, {
        method: 'GET',
        headers: {
          'apikey': import.meta.env.VITE_SUPABASE_ANON_KEY || '',
        },
        signal: AbortSignal.timeout(5000),
      });
      const latency = Math.round(performance.now() - start);
      setInfo(prev => ({
        ...prev,
        supabaseReachable: res.status < 500,
        supabaseLatencyMs: latency,
        lastChecked: new Date(),
      }));
    } catch {
      setInfo(prev => ({
        ...prev,
        supabaseReachable: false,
        supabaseLatencyMs: null,
        lastChecked: new Date(),
      }));
    }
  }, []);

  useEffect(() => {
    const updateNetwork = () => {
      setInfo(prev => ({
        ...prev,
        ...getNetworkInfo(),
        lastChecked: new Date(),
      }));
    };

    window.addEventListener('online', updateNetwork);
    window.addEventListener('offline', updateNetwork);

    const nav = navigator as Navigator & { connection?: NetworkInformation };
    const conn = nav.connection;
    if (conn) {
      conn.addEventListener('change', updateNetwork);
    }

    checkSupabase();
    const interval = setInterval(checkSupabase, 30000);

    return () => {
      window.removeEventListener('online', updateNetwork);
      window.removeEventListener('offline', updateNetwork);
      if (conn) {
        conn.removeEventListener('change', updateNetwork);
      }
      clearInterval(interval);
    };
  }, [checkSupabase]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        tooltipRef.current && !tooltipRef.current.contains(e.target as Node) &&
        buttonRef.current && !buttonRef.current.contains(e.target as Node)
      ) {
        setIsTooltipOpen(false);
      }
    };
    if (isTooltipOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isTooltipOpen]);

  const isOnline = info.online;
  const isHealthy = isOnline && info.supabaseReachable !== false;

  const statusColor = !isOnline
    ? '#ef4444'
    : info.supabaseReachable === false
      ? '#f59e0b'
      : '#22c55e';

  const effectiveLabel = (type: string | null) => {
    if (!type) return t('connection.unknown');
    const map: Record<string, string> = {
      'slow-2g': '2G (slow)',
      '2g': '2G',
      '3g': '3G',
      '4g': '4G / LTE',
    };
    return map[type] || type;
  };

  return (
    <div className="relative">
      <button
        ref={buttonRef}
        onClick={() => {
          if (!isTooltipOpen) checkSupabase();
          setIsTooltipOpen(!isTooltipOpen);
        }}
        className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg transition-colors"
        style={{ color: colors.text_primary_color, backgroundColor: 'transparent' }}
        onMouseEnter={(e) => e.currentTarget.style.backgroundColor = colors.hover_bg_color}
        onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
        title={isHealthy ? t('connection.connected') : t('connection.disconnected')}
      >
        {isOnline ? (
          <Wifi size={16} style={{ color: statusColor }} />
        ) : (
          <WifiOff size={16} style={{ color: statusColor }} />
        )}
        <div
          className="w-1.5 h-1.5 rounded-full"
          style={{ backgroundColor: statusColor }}
        />
        <ChevronDown size={12} style={{ color: colors.text_secondary_color }} />
      </button>

      {isTooltipOpen && (
        <>
          <div className="fixed inset-0 z-50" onClick={() => setIsTooltipOpen(false)} />
          <div
            ref={tooltipRef}
            className="absolute right-0 mt-1 w-72 rounded-xl shadow-xl z-50 overflow-hidden"
            style={{ backgroundColor: colors.card_bg_color, border: `1px solid ${colors.border_color}` }}
          >
            <div
              className="flex items-center justify-between px-4 py-3"
              style={{ borderBottom: `1px solid ${colors.border_color}` }}
            >
              <div className="flex items-center gap-2">
                <div
                  className="w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: statusColor }}
                />
                <span className="text-sm font-semibold" style={{ color: colors.text_primary_color }}>
                  {isOnline ? t('connection.online') : t('connection.offline')}
                </span>
              </div>
              <button
                onClick={() => setIsTooltipOpen(false)}
                className="p-1 rounded-lg transition-colors"
                style={{ color: colors.text_secondary_color }}
                onMouseEnter={(e) => e.currentTarget.style.backgroundColor = colors.hover_bg_color}
                onMouseLeave={(e) => e.currentTarget.style.backgroundColor = 'transparent'}
              >
                <X size={14} />
              </button>
            </div>

            <div className="px-4 py-3 space-y-2.5">
              <InfoRow
                label={t('connection.browserStatus')}
                value={isOnline ? t('connection.online') : t('connection.offline')}
                valueColor={isOnline ? '#22c55e' : '#ef4444'}
                colors={colors}
              />
              <InfoRow
                label={t('connection.serverStatus')}
                value={
                  info.supabaseReachable === null
                    ? t('connection.checking')
                    : info.supabaseReachable
                      ? t('connection.reachable')
                      : t('connection.unreachable')
                }
                valueColor={
                  info.supabaseReachable === null
                    ? colors.text_secondary_color
                    : info.supabaseReachable
                      ? '#22c55e'
                      : '#ef4444'
                }
                colors={colors}
              />
              {info.supabaseLatencyMs !== null && (
                <InfoRow
                  label={t('connection.latency')}
                  value={`${info.supabaseLatencyMs} ms`}
                  valueColor={
                    info.supabaseLatencyMs < 200
                      ? '#22c55e'
                      : info.supabaseLatencyMs < 500
                        ? '#f59e0b'
                        : '#ef4444'
                  }
                  colors={colors}
                />
              )}
              {info.effectiveType && (
                <InfoRow
                  label={t('connection.networkType')}
                  value={effectiveLabel(info.effectiveType)}
                  colors={colors}
                />
              )}
              {info.downlinkMbps !== null && (
                <InfoRow
                  label={t('connection.bandwidth')}
                  value={`${info.downlinkMbps} Mbps`}
                  colors={colors}
                />
              )}
              {info.rtt !== null && (
                <InfoRow
                  label={t('connection.roundTrip')}
                  value={`${info.rtt} ms`}
                  colors={colors}
                />
              )}
              {info.saveData && (
                <InfoRow
                  label={t('connection.dataSaver')}
                  value={t('connection.enabled')}
                  valueColor="#f59e0b"
                  colors={colors}
                />
              )}
            </div>

            <div
              className="px-4 py-2 text-xs"
              style={{ borderTop: `1px solid ${colors.border_color}`, color: colors.text_secondary_color }}
            >
              {t('connection.lastChecked')}: {info.lastChecked.toLocaleTimeString()}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function InfoRow({
  label,
  value,
  valueColor,
  colors,
}: {
  label: string;
  value: string;
  valueColor?: string;
  colors: { text_primary_color: string; text_secondary_color: string };
}) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-xs" style={{ color: colors.text_secondary_color }}>{label}</span>
      <span
        className="text-xs font-medium"
        style={{ color: valueColor || colors.text_primary_color }}
      >
        {value}
      </span>
    </div>
  );
}
