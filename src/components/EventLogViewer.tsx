import { useState, useEffect, useCallback, useMemo } from 'react';
import { AlertTriangle, Download, RefreshCw, Search, X, ChevronDown, ChevronRight, Loader2, ShieldAlert, Wifi, WifiOff, Lock, Bug, Zap, HelpCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { supabase } from '../lib/supabase';
import { EVENT_SEVERITIES, EVENT_CATEGORIES } from '../lib/eventLog';
import { DataTable, type ColumnDef } from './DataTable';

interface EventLogEntry {
  id: string;
  severity: string;
  category: string;
  message: string;
  metadata: Record<string, unknown> | null;
  user_id: string | null;
  user_email: string;
  created_at: string;
}

interface SummaryStats {
  errors24h: number;
  warnings24h: number;
  rlsRejections24h: number;
}

const SEVERITY_LABELS: Record<string, string> = {
  error: 'Error',
  warning: 'Warning',
  info: 'Info',
  debug: 'Debug',
};

const SEVERITY_COLORS: Record<string, string> = {
  error: 'bg-red-100 text-red-800',
  warning: 'bg-amber-100 text-amber-800',
  info: 'bg-blue-100 text-blue-800',
  debug: 'bg-gray-100 text-gray-600',
};

const SEVERITY_DOT_COLORS: Record<string, string> = {
  error: 'bg-red-500',
  warning: 'bg-amber-500',
  info: 'bg-blue-500',
  debug: 'bg-gray-400',
};

const CATEGORY_LABELS: Record<string, string> = {
  rls_rejection: 'RLS Rejection',
  api_error: 'API Error',
  network_error: 'Network Error',
  auth_error: 'Auth Error',
  validation_error: 'Validation Error',
  edge_function_error: 'Edge Function Error',
  unexpected_state: 'Unexpected State',
};

const CATEGORY_ICONS: Record<string, typeof AlertTriangle> = {
  rls_rejection: ShieldAlert,
  api_error: Bug,
  network_error: WifiOff,
  auth_error: Lock,
  validation_error: AlertTriangle,
  edge_function_error: Zap,
  unexpected_state: HelpCircle,
};

const CATEGORY_COLORS: Record<string, string> = {
  rls_rejection: 'text-red-600',
  api_error: 'text-orange-600',
  network_error: 'text-slate-600',
  auth_error: 'text-rose-600',
  validation_error: 'text-amber-600',
  edge_function_error: 'text-sky-600',
  unexpected_state: 'text-gray-600',
};

const DATE_PRESETS = [
  { label: 'Last Hour', hours: 1 },
  { label: 'Last 24h', hours: 24 },
  { label: 'Last 3 Days', hours: 72 },
  { label: 'Last 7 Days', hours: 168 },
];

function getDateRange(hours: number): { from: string; to: string } {
  const to = new Date();
  const from = new Date(to.getTime() - hours * 60 * 60 * 1000);
  return { from: from.toISOString(), to: to.toISOString() };
}

function formatTimestamp(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export function EventLogViewer() {
  const { t } = useTranslation('common');
  const [logs, setLogs] = useState<EventLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(25);
  const [sortKey, setSortKey] = useState('created_at');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const [datePreset, setDatePreset] = useState(24);
  const [filterSeverity, setFilterSeverity] = useState('');
  const [filterCategory, setFilterCategory] = useState('');
  const [filterUser, setFilterUser] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');

  const [stats, setStats] = useState<SummaryStats>({ errors24h: 0, warnings24h: 0, rlsRejections24h: 0 });
  const [exporting, setExporting] = useState(false);
  const [users, setUsers] = useState<string[]>([]);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchQuery), 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    setPage(0);
  }, [datePreset, filterSeverity, filterCategory, filterUser, debouncedSearch, pageSize]);

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    try {
      const { from, to } = getDateRange(datePreset);
      let query = supabase
        .from('event_logs')
        .select('*', { count: 'exact' })
        .gte('created_at', from)
        .lte('created_at', to);

      if (filterSeverity) query = query.eq('severity', filterSeverity);
      if (filterCategory) query = query.eq('category', filterCategory);
      if (filterUser) query = query.eq('user_email', filterUser);
      if (debouncedSearch) {
        query = query.or(
          `message.ilike.%${debouncedSearch}%,user_email.ilike.%${debouncedSearch}%`
        );
      }

      const ascending = sortDir === 'asc';
      query = query.order(sortKey, { ascending });
      query = query.range(page * pageSize, (page + 1) * pageSize - 1);

      const { data, error, count } = await query;
      if (error) throw error;
      setLogs(data || []);
      setTotalCount(count || 0);
    } catch (err) {
      console.error('Error fetching event logs:', err);
    } finally {
      setLoading(false);
    }
  }, [datePreset, filterSeverity, filterCategory, filterUser, debouncedSearch, sortKey, sortDir, page, pageSize]);

  const fetchStats = useCallback(async () => {
    try {
      const { from } = getDateRange(24);

      const [errorsRes, warningsRes, rlsRes] = await Promise.all([
        supabase.from('event_logs').select('id', { count: 'exact', head: true }).gte('created_at', from).eq('severity', 'error'),
        supabase.from('event_logs').select('id', { count: 'exact', head: true }).gte('created_at', from).eq('severity', 'warning'),
        supabase.from('event_logs').select('id', { count: 'exact', head: true }).gte('created_at', from).eq('category', 'rls_rejection'),
      ]);

      setStats({
        errors24h: errorsRes.count || 0,
        warnings24h: warningsRes.count || 0,
        rlsRejections24h: rlsRes.count || 0,
      });
    } catch (err) {
      console.error('Error fetching stats:', err);
    }
  }, []);

  const fetchUsers = useCallback(async () => {
    try {
      const { data } = await supabase
        .from('event_logs')
        .select('user_email')
        .not('user_email', 'is', null)
        .not('user_email', 'eq', '');

      const unique = [...new Set((data || []).map(r => r.user_email).filter(Boolean))].sort();
      setUsers(unique);
    } catch (err) {
      console.error('Error fetching users:', err);
    }
  }, []);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  useEffect(() => {
    fetchStats();
    fetchUsers();
  }, [fetchStats, fetchUsers]);

  const handleSort = (key: string) => {
    if (sortKey === key) {
      setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    } else {
      setSortKey(key);
      setSortDir('desc');
    }
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      const { from, to } = getDateRange(datePreset);
      let query = supabase
        .from('event_logs')
        .select('*')
        .gte('created_at', from)
        .lte('created_at', to)
        .order('created_at', { ascending: false })
        .limit(10000);

      if (filterSeverity) query = query.eq('severity', filterSeverity);
      if (filterCategory) query = query.eq('category', filterCategory);
      if (filterUser) query = query.eq('user_email', filterUser);

      const { data, error } = await query;
      if (error) throw error;

      const rows = (data || []).map(row => ({
        Timestamp: new Date(row.created_at).toISOString(),
        Severity: SEVERITY_LABELS[row.severity] || row.severity,
        Category: CATEGORY_LABELS[row.category] || row.category,
        Message: row.message,
        User: row.user_email || '',
        Metadata: row.metadata ? JSON.stringify(row.metadata) : '',
      }));

      const headers = Object.keys(rows[0] || {});
      const csvContent = [
        headers.join(','),
        ...rows.map(row =>
          headers.map(h => {
            const val = String((row as Record<string, string>)[h] || '');
            return val.includes(',') || val.includes('"') || val.includes('\n')
              ? `"${val.replace(/"/g, '""')}"`
              : val;
          }).join(',')
        ),
      ].join('\n');

      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `event-log-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Export error:', err);
    } finally {
      setExporting(false);
    }
  };

  const clearFilters = () => {
    setDatePreset(24);
    setFilterSeverity('');
    setFilterCategory('');
    setFilterUser('');
    setSearchQuery('');
    setDebouncedSearch('');
  };

  const hasActiveFilters = filterSeverity || filterCategory || filterUser || searchQuery;

  const columns: ColumnDef<EventLogEntry>[] = useMemo(() => [
    {
      key: 'created_at',
      label: t('eventLog.time', 'Time'),
      sortable: true,
      headerClassName: 'w-40',
      render: (entry) => (
        <span className="text-xs text-gray-600 font-mono whitespace-nowrap">
          {formatTimestamp(entry.created_at)}
        </span>
      ),
    },
    {
      key: 'severity',
      label: t('eventLog.severity', 'Severity'),
      sortable: true,
      headerClassName: 'w-24',
      render: (entry) => (
        <div className="flex items-center gap-1.5">
          <span className={`w-2 h-2 rounded-full flex-shrink-0 ${SEVERITY_DOT_COLORS[entry.severity] || 'bg-gray-400'}`} />
          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${SEVERITY_COLORS[entry.severity] || 'bg-gray-100 text-gray-700'}`}>
            {SEVERITY_LABELS[entry.severity] || entry.severity}
          </span>
        </div>
      ),
    },
    {
      key: 'category',
      label: t('eventLog.category', 'Category'),
      sortable: true,
      headerClassName: 'w-36',
      render: (entry) => {
        const Icon = CATEGORY_ICONS[entry.category] || HelpCircle;
        const color = CATEGORY_COLORS[entry.category] || 'text-gray-600';
        return (
          <div className="flex items-center gap-1.5">
            <Icon size={14} className={color} />
            <span className="text-xs text-gray-700 font-medium">
              {CATEGORY_LABELS[entry.category] || entry.category}
            </span>
          </div>
        );
      },
    },
    {
      key: 'message',
      label: t('eventLog.message', 'Message'),
      render: (entry) => (
        <p className="text-sm text-gray-800 truncate max-w-md" title={entry.message}>
          {entry.message}
        </p>
      ),
    },
    {
      key: 'user_email',
      label: t('eventLog.user', 'User'),
      sortable: true,
      headerClassName: 'w-40 hidden lg:table-cell',
      cellClassName: 'hidden lg:table-cell',
      render: (entry) => (
        <span className="text-xs text-gray-600 truncate block max-w-36">{entry.user_email || 'System'}</span>
      ),
    },
    {
      key: 'expand',
      label: '',
      headerClassName: 'w-8',
      render: (entry) => entry.metadata ? (
        <button
          onClick={(e) => { e.stopPropagation(); setExpandedId(expandedId === entry.id ? null : entry.id); }}
          className="p-1 rounded hover:bg-gray-100 transition-colors text-gray-400"
        >
          {expandedId === entry.id ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
        </button>
      ) : null,
    },
  ], [expandedId, t]);

  const buildRowTooltip = useCallback((entry: EventLogEntry): string => {
    if (!entry.metadata || expandedId === entry.id) return '';
    const lines: string[] = [];
    lines.push(`[${SEVERITY_LABELS[entry.severity]}] ${CATEGORY_LABELS[entry.category] || entry.category}`);
    lines.push(entry.message);
    if (entry.user_email) lines.push(`User: ${entry.user_email}`);
    lines.push(`Time: ${formatTimestamp(entry.created_at)}`);
    lines.push('');
    lines.push('--- Metadata ---');
    for (const [key, value] of Object.entries(entry.metadata)) {
      lines.push(`${key}: ${typeof value === 'object' ? JSON.stringify(value) : String(value ?? '')}`);
    }
    return lines.join('\n');
  }, [expandedId]);

  const renderExpandedRow = (entry: EventLogEntry) => {
    if (!entry.metadata) return null;
    return (
      <div className="bg-gray-50 rounded-lg border border-gray-200 p-4 space-y-2">
        <div className="flex items-center gap-2 mb-3">
          <h4 className="text-xs font-semibold text-gray-600 uppercase tracking-wider">{t('eventLog.metadata', 'Metadata')}</h4>
          <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${SEVERITY_COLORS[entry.severity]}`}>
            {SEVERITY_LABELS[entry.severity]}
          </span>
        </div>
        <p className="text-sm text-gray-800 mb-3 bg-white p-2 rounded border border-gray-100">{entry.message}</p>
        <div className="space-y-1">
          {Object.entries(entry.metadata).map(([key, value]) => (
            <div key={key} className="flex items-start gap-2 text-sm">
              <span className="font-medium text-gray-700 min-w-28 flex-shrink-0">{key}:</span>
              <span className="text-gray-600 break-all font-mono text-xs">
                {typeof value === 'object' ? JSON.stringify(value, null, 2) : String(value ?? '')}
              </span>
            </div>
          ))}
        </div>
      </div>
    );
  };

  const rowClassName = (entry: EventLogEntry): string => {
    if (entry.severity === 'error') return 'bg-red-50/50 hover:bg-red-50';
    if (entry.severity === 'warning') return 'bg-amber-50/30 hover:bg-amber-50';
    return '';
  };

  return (
    <div className="max-w-7xl mx-auto h-full flex flex-col overflow-hidden">
      <div className="flex items-center justify-between mb-4 flex-shrink-0">
        <div>
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-6 h-6 text-amber-600" />
            <h1 className="text-2xl font-bold text-theme-primary">{t('eventLog.title', 'Event Log')}</h1>
          </div>
          <p className="text-sm text-gray-600 mt-1">{t('eventLog.subtitle', 'Track errors, warnings, RLS rejections, and system events')}</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => { fetchLogs(); fetchStats(); }}
            className="flex items-center gap-1.5 px-3 py-2 bg-gray-100 text-gray-700 hover:bg-gray-200 rounded-lg transition-colors text-sm"
          >
            <RefreshCw size={14} />
            {t('integrations.refresh', 'Refresh')}
          </button>
          <button
            onClick={handleExport}
            disabled={exporting}
            className="flex items-center gap-1.5 px-3 py-2 bg-blue-600 text-white hover:bg-blue-700 rounded-lg transition-colors text-sm disabled:opacity-50"
          >
            {exporting ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />}
            {t('eventLog.exportCsv', 'Export CSV')}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-4 mb-4 flex-shrink-0">
        <div className="bg-white rounded-lg border border-red-200 p-4">
          <div className="flex items-center gap-2">
            <div className="w-2.5 h-2.5 rounded-full bg-red-500" />
            <p className="text-xs font-medium text-gray-500 uppercase tracking-wider">{t('eventLog.errors', 'Errors')} (24h)</p>
          </div>
          <p className="text-2xl font-bold text-red-700 mt-1">{stats.errors24h.toLocaleString()}</p>
        </div>
        <div className="bg-white rounded-lg border border-amber-200 p-4">
          <div className="flex items-center gap-2">
            <div className="w-2.5 h-2.5 rounded-full bg-amber-500" />
            <p className="text-xs font-medium text-gray-500 uppercase tracking-wider">{t('eventLog.warnings', 'Warnings')} (24h)</p>
          </div>
          <p className="text-2xl font-bold text-amber-700 mt-1">{stats.warnings24h.toLocaleString()}</p>
        </div>
        <div className="bg-white rounded-lg border border-rose-200 p-4">
          <div className="flex items-center gap-2">
            <ShieldAlert size={14} className="text-rose-500" />
            <p className="text-xs font-medium text-gray-500 uppercase tracking-wider">{t('eventLog.rlsRejections', 'RLS Rejections')} (24h)</p>
          </div>
          <p className="text-2xl font-bold text-rose-700 mt-1">{stats.rlsRejections24h.toLocaleString()}</p>
        </div>
      </div>

      <div className="bg-white rounded-lg border border-gray-200 p-3 mb-4 flex-shrink-0">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5 bg-gray-50 rounded-lg p-1">
            {DATE_PRESETS.map((preset) => (
              <button
                key={preset.hours}
                onClick={() => setDatePreset(preset.hours)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
                  datePreset === preset.hours
                    ? 'bg-blue-600 text-white shadow-sm'
                    : 'text-gray-600 hover:bg-gray-200'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>

          <select
            value={filterSeverity}
            onChange={(e) => setFilterSeverity(e.target.value)}
            className="text-sm border border-gray-300 rounded-lg px-3 py-1.5 focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white"
          >
            <option value="">{t('eventLog.allSeverities', 'All Severities')}</option>
            {Object.values(EVENT_SEVERITIES).map((val) => (
              <option key={val} value={val}>{SEVERITY_LABELS[val] || val}</option>
            ))}
          </select>

          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className="text-sm border border-gray-300 rounded-lg px-3 py-1.5 focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white"
          >
            <option value="">{t('eventLog.allCategories', 'All Categories')}</option>
            {Object.values(EVENT_CATEGORIES).map((val) => (
              <option key={val} value={val}>{CATEGORY_LABELS[val] || val}</option>
            ))}
          </select>

          <select
            value={filterUser}
            onChange={(e) => setFilterUser(e.target.value)}
            className="text-sm border border-gray-300 rounded-lg px-3 py-1.5 focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white"
          >
            <option value="">{t('eventLog.allUsers', 'All Users')}</option>
            {users.map((email) => (
              <option key={email} value={email}>{email}</option>
            ))}
          </select>

          <div className="relative flex-1 min-w-48">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              placeholder={t('eventLog.searchPlaceholder', 'Search messages or emails...')}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-8 pr-8 py-1.5 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
            {searchQuery && (
              <button
                onClick={() => { setSearchQuery(''); setDebouncedSearch(''); }}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                <X size={14} />
              </button>
            )}
          </div>

          {hasActiveFilters && (
            <button
              onClick={clearFilters}
              className="text-xs text-blue-600 hover:text-blue-800 font-medium whitespace-nowrap"
            >
              {t('eventLog.clearFilters', 'Clear filters')}
            </button>
          )}
        </div>
      </div>

      <DataTable
        data={logs}
        columns={columns}
        keyField="id"
        loading={loading}
        emptyIcon={<Wifi size={40} className="text-gray-300" />}
        emptyTitle={t('eventLog.noEvents', 'No events found')}
        emptyDescription={t('eventLog.noEventsHint', 'Try adjusting your date range or filters')}
        sortKey={sortKey}
        sortDir={sortDir}
        onSort={handleSort}
        serverPagination
        totalCount={totalCount}
        page={page}
        onPageChange={setPage}
        pageSize={pageSize}
        onPageSizeChange={setPageSize}
        onRowClick={(entry) => {
          if (entry.metadata) {
            setExpandedId(expandedId === entry.id ? null : entry.id);
          }
        }}
        expandedId={expandedId}
        expandedRow={renderExpandedRow}
        rowTitle={buildRowTooltip}
        rowClassName={rowClassName}
      />
    </div>
  );
}
