import { useState, useEffect, useMemo, useCallback } from 'react';
import { Bug, Lightbulb, Search, Trash2, Loader2, Clock, CheckCircle2, CircleDot, XCircle, AlertCircle, MessageSquare, Monitor, Image, X, RefreshCw } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { supabase } from '../lib/supabase';
import { ConfirmModal } from './ConfirmModal';
import { ErrorSimulatorButton, ErrorSimulatorModal } from './ErrorSimulator';
import { DataTable, type ColumnDef } from './DataTable';
import { logAudit, AUDIT_ACTIONS, AUDIT_ENTITIES } from '../lib/auditLog';

interface FeedbackItem {
  id: string;
  user_id: string;
  type: 'bug' | 'feature';
  title: string;
  description: string;
  status: 'open' | 'in_progress' | 'resolved' | 'closed';
  priority: 'low' | 'medium' | 'high' | 'critical';
  error_details: Record<string, unknown> | null;
  page_context: string;
  user_agent: string;
  admin_notes: string;
  screenshot_urls: string[];
  resolved_by: string | null;
  resolved_at: string | null;
  created_at: string;
  updated_at: string;
  user_email?: string;
}

type FilterType = 'all' | 'bug' | 'feature';
type FilterStatus = 'all' | 'open' | 'in_progress' | 'resolved' | 'closed';

export function FeedbackManagement() {
  const { t } = useTranslation('common');
  const [items, setItems] = useState<FeedbackItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filterType, setFilterType] = useState<FilterType>('all');
  const [filterStatus, setFilterStatus] = useState<FilterStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortKey, setSortKey] = useState('created_at');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [editingNotesId, setEditingNotesId] = useState<string | null>(null);
  const [notesText, setNotesText] = useState('');
  const [savingNotes, setSavingNotes] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState<string | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<{ id: string; title: string } | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(25);
  const [totalCount, setTotalCount] = useState(0);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [isErrorSimOpen, setIsErrorSimOpen] = useState(false);

  const loadFeedback = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      let query = supabase
        .from('feedback')
        .select('*', { count: 'exact' });

      if (filterType !== 'all') {
        query = query.eq('type', filterType);
      }
      if (filterStatus !== 'all') {
        query = query.eq('status', filterStatus);
      }

      query = query.order(sortKey, { ascending: sortDir === 'asc' });

      const from = page * pageSize;
      const to = from + pageSize - 1;
      query = query.range(from, to);

      const { data, error: fetchError, count } = await query;
      if (fetchError) throw fetchError;

      setTotalCount(count || 0);

      const userIds = [...new Set((data || []).map((d: FeedbackItem) => d.user_id))];
      let emailMap: Record<string, string> = {};
      if (userIds.length > 0) {
        const { data: profiles } = await supabase
          .from('user_profiles')
          .select('id, email')
          .in('id', userIds);
        if (profiles) {
          emailMap = Object.fromEntries(profiles.map((p) => [p.id, p.email]));
        }
      }

      setItems(
        (data || []).map((item: FeedbackItem) => ({
          ...item,
          screenshot_urls: item.screenshot_urls || [],
          user_email: emailMap[item.user_id] || 'Unknown',
        }))
      );
    } catch (err) {
      console.error('Error loading feedback:', err);
      setError(t('feedback.failedToLoad'));
    } finally {
      setLoading(false);
    }
  }, [filterType, filterStatus, sortKey, sortDir, page, pageSize, t]);

  useEffect(() => {
    loadFeedback();
  }, [loadFeedback]);

  const handleSort = (key: string) => {
    if (sortKey === key) {
      setSortDir(sortDir === 'asc' ? 'desc' : 'asc');
    } else {
      setSortKey(key);
      setSortDir('desc');
    }
    setPage(0);
  };

  const handleStatusChange = async (id: string, newStatus: FeedbackItem['status']) => {
    try {
      setUpdatingStatus(id);
      const updateData: Record<string, unknown> = { status: newStatus, updated_at: new Date().toISOString() };

      if (newStatus === 'resolved') {
        const { data: { user } } = await supabase.auth.getUser();
        updateData.resolved_by = user?.id;
        updateData.resolved_at = new Date().toISOString();
      } else if (newStatus === 'open' || newStatus === 'in_progress') {
        updateData.resolved_by = null;
        updateData.resolved_at = null;
      }

      const { error } = await supabase.from('feedback').update(updateData).eq('id', id);
      if (error) throw error;

      const item = items.find(i => i.id === id);
      logAudit({
        action: AUDIT_ACTIONS.UPDATE,
        entityType: AUDIT_ENTITIES.FEEDBACK,
        entityId: id,
        entityLabel: item?.title || '',
        details: { status: { old: item?.status, new: newStatus } },
        pageContext: 'feedback-management',
      });
      setItems((prev) =>
        prev.map((item) => (item.id === id ? { ...item, ...updateData } as FeedbackItem : item))
      );
    } catch (err) {
      console.error('Error updating status:', err);
      setError(t('feedback.failedToUpdate'));
    } finally {
      setUpdatingStatus(null);
    }
  };

  const handleSaveNotes = async (id: string) => {
    try {
      setSavingNotes(true);
      const { error } = await supabase
        .from('feedback')
        .update({ admin_notes: notesText, updated_at: new Date().toISOString() })
        .eq('id', id);
      if (error) throw error;

      const item = items.find(i => i.id === id);
      logAudit({
        action: AUDIT_ACTIONS.UPDATE,
        entityType: AUDIT_ENTITIES.FEEDBACK,
        entityId: id,
        entityLabel: item?.title || '',
        details: { admin_notes: notesText },
        pageContext: 'feedback-management',
      });

      setItems((prev) =>
        prev.map((item) => (item.id === id ? { ...item, admin_notes: notesText } : item))
      );
      setEditingNotesId(null);
    } catch (err) {
      console.error('Error saving notes:', err);
      setError(t('feedback.failedToSave'));
    } finally {
      setSavingNotes(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteConfirm) return;
    try {
      setDeleting(true);
      const { error } = await supabase.from('feedback').delete().eq('id', deleteConfirm.id);
      if (error) throw error;
      logAudit({
        action: AUDIT_ACTIONS.DELETE,
        entityType: AUDIT_ENTITIES.FEEDBACK,
        entityId: deleteConfirm.id,
        entityLabel: deleteConfirm.title,
        pageContext: 'feedback-management',
      });
      setItems((prev) => prev.filter((item) => item.id !== deleteConfirm.id));
      setTotalCount((prev) => prev - 1);
      setDeleteConfirm(null);
    } catch (err) {
      console.error('Error deleting feedback:', err);
      setError(t('feedback.failedToDelete'));
    } finally {
      setDeleting(false);
    }
  };

  const filteredItems = useMemo(() => {
    if (!searchQuery.trim()) return items;
    const q = searchQuery.toLowerCase();
    return items.filter(
      (item) =>
        item.title.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        (item.user_email || '').toLowerCase().includes(q)
    );
  }, [items, searchQuery]);

  const statusIcon = (status: string) => {
    switch (status) {
      case 'open': return <CircleDot size={14} className="text-blue-500" />;
      case 'in_progress': return <Clock size={14} className="text-amber-500" />;
      case 'resolved': return <CheckCircle2 size={14} className="text-green-500" />;
      case 'closed': return <XCircle size={14} className="text-gray-400" />;
      default: return null;
    }
  };

  const statusLabel = (status: string) => {
    const map: Record<string, string> = {
      open: t('feedback.open'),
      in_progress: t('feedback.inProgress'),
      resolved: t('feedback.resolved'),
      closed: t('feedback.closed'),
    };
    return map[status] || status;
  };

  const statusBadge = (status: string) => {
    const colors: Record<string, string> = {
      open: 'bg-blue-100 text-blue-700',
      in_progress: 'bg-amber-100 text-amber-700',
      resolved: 'bg-green-100 text-green-700',
      closed: 'bg-gray-100 text-gray-500',
    };
    return (
      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${colors[status] || ''}`}>
        {statusIcon(status)}
        {statusLabel(status)}
      </span>
    );
  };

  const priorityBadge = (priority: string) => {
    const labels: Record<string, string> = {
      low: t('feedback.priorityLow'),
      medium: t('feedback.priorityMedium'),
      high: t('feedback.priorityHigh'),
      critical: t('feedback.priorityCritical'),
    };
    const colors: Record<string, string> = {
      low: 'bg-gray-100 text-gray-600',
      medium: 'bg-blue-50 text-blue-600',
      high: 'bg-amber-50 text-amber-700',
      critical: 'bg-red-100 text-red-700',
    };
    return (
      <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${colors[priority] || ''}`}>
        {labels[priority] || priority}
      </span>
    );
  };

  const bugCount = items.filter((i) => i.type === 'bug').length;
  const featureCount = items.filter((i) => i.type === 'feature').length;

  const columns: ColumnDef<FeedbackItem>[] = useMemo(() => [
    {
      key: 'type',
      label: '',
      headerClassName: 'w-10',
      render: (item) => {
        const done = item.status === 'resolved' || item.status === 'closed';
        return item.type === 'bug'
          ? <Bug size={16} className={done ? 'text-red-300' : 'text-red-500'} />
          : <Lightbulb size={16} className={done ? 'text-teal-300' : 'text-teal-500'} />;
      },
    },
    {
      key: 'id',
      label: t('feedback.bugId'),
      headerClassName: 'hidden lg:table-cell w-24',
      cellClassName: 'hidden lg:table-cell',
      render: (item) => (
        <span className="text-xs font-mono text-gray-400" title={item.id}>
          {item.id.slice(0, 8)}
        </span>
      ),
    },
    {
      key: 'title',
      label: t('feedback.title'),
      sortable: false,
      render: (item) => {
        const done = item.status === 'resolved' || item.status === 'closed';
        return (
          <div className="flex items-center gap-2 min-w-0">
            <span className={`text-sm font-medium truncate ${done ? 'line-through text-gray-400' : 'text-gray-900'}`}>{item.title}</span>
            {item.screenshot_urls?.length > 0 && (
              <Image size={14} className="text-gray-400 flex-shrink-0" />
            )}
          </div>
        );
      },
    },
    {
      key: 'user',
      label: t('feedback.user'),
      headerClassName: 'hidden md:table-cell',
      cellClassName: 'hidden md:table-cell',
      render: (item) => {
        const done = item.status === 'resolved' || item.status === 'closed';
        return (
          <span className={`text-xs truncate block max-w-[160px] ${done ? 'text-gray-400' : 'text-gray-500'}`}>{item.user_email}</span>
        );
      },
    },
    {
      key: 'priority',
      label: t('feedback.priority'),
      sortable: true,
      headerClassName: 'hidden sm:table-cell',
      cellClassName: 'hidden sm:table-cell',
      render: (item) => {
        const done = item.status === 'resolved' || item.status === 'closed';
        return done ? (
          <span className="inline-flex px-2 py-0.5 rounded-full text-xs font-medium bg-gray-50 text-gray-400">
            {({ low: t('feedback.priorityLow'), medium: t('feedback.priorityMedium'), high: t('feedback.priorityHigh'), critical: t('feedback.priorityCritical') } as Record<string, string>)[item.priority] || item.priority}
          </span>
        ) : priorityBadge(item.priority);
      },
    },
    {
      key: 'status',
      label: t('feedback.statusCol'),
      sortable: true,
      render: (item) => statusBadge(item.status),
    },
    {
      key: 'created_at',
      label: t('feedback.date'),
      sortable: true,
      headerClassName: 'hidden lg:table-cell',
      cellClassName: 'hidden lg:table-cell',
      render: (item) => {
        const done = item.status === 'resolved' || item.status === 'closed';
        return (
          <span className={`text-xs ${done ? 'text-gray-400' : 'text-gray-500'}`}>{new Date(item.created_at).toLocaleDateString()}</span>
        );
      },
    },
    {
      key: 'actions',
      label: '',
      headerClassName: 'w-10',
      render: (item) => (
        <button
          onClick={(e) => {
            e.stopPropagation();
            setDeleteConfirm({ id: item.id, title: item.title });
          }}
          className="p-1.5 text-gray-400 hover:text-red-500 rounded-lg hover:bg-red-50 transition-colors"
        >
          <Trash2 size={14} />
        </button>
      ),
    },
  ], [t]);

  const renderExpandedRow = (item: FeedbackItem) => {
    const isUpdating = updatingStatus === item.id;
    const isEditingNotes = editingNotesId === item.id;

    return (
      <div className="bg-gray-50 rounded-lg border border-gray-200 p-4 space-y-4 ml-6">
        <div>
          <p className="text-xs font-medium text-gray-500 mb-1">{t('feedback.description')}</p>
          <p className="text-sm text-gray-700 whitespace-pre-wrap">{item.description}</p>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-xs">
          <div>
            <p className="text-gray-500 font-medium">{t('feedback.bugId')}</p>
            <p className="text-gray-700 mt-0.5 font-mono text-[11px] select-all">{item.id}</p>
          </div>
          <div>
            <p className="text-gray-500 font-medium">{t('feedback.submittedBy')}</p>
            <p className="text-gray-700 mt-0.5">{item.user_email}</p>
          </div>
          <div>
            <p className="text-gray-500 font-medium">{t('feedback.page')}</p>
            <p className="text-gray-700 mt-0.5">{item.page_context || t('feedback.na')}</p>
          </div>
          <div>
            <p className="text-gray-500 font-medium">{t('feedback.created')}</p>
            <p className="text-gray-700 mt-0.5">{new Date(item.created_at).toLocaleString()}</p>
          </div>
          {item.resolved_at && (
            <div>
              <p className="text-gray-500 font-medium">{t('feedback.resolved')}</p>
              <p className="text-gray-700 mt-0.5">{new Date(item.resolved_at).toLocaleString()}</p>
            </div>
          )}
        </div>

        {item.screenshot_urls?.length > 0 && (
          <div>
            <div className="flex items-center gap-1.5 mb-2">
              <Image size={12} className="text-gray-400" />
              <p className="text-xs font-medium text-gray-500">{t('feedback.screenshots')}</p>
            </div>
            <div className="flex gap-2 flex-wrap">
              {item.screenshot_urls.map((url, i) => (
                <button
                  key={i}
                  onClick={(e) => { e.stopPropagation(); setLightboxUrl(url); }}
                  className="w-24 h-24 rounded-lg overflow-hidden border border-gray-200 hover:border-blue-400 hover:shadow-md transition-all"
                >
                  <img src={url} alt="" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          </div>
        )}

        {item.error_details && (
          <div>
            <div className="flex items-center gap-1.5 mb-1">
              <Monitor size={12} className="text-gray-400" />
              <p className="text-xs font-medium text-gray-500">{t('feedback.errorDetails')}</p>
            </div>
            <pre className="text-xs bg-gray-900 text-gray-100 rounded-lg p-3 overflow-y-auto max-h-48 whitespace-pre-wrap break-all">
              {JSON.stringify(item.error_details, null, 2)}
            </pre>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <p className="text-xs font-medium text-gray-500 mr-1">{t('feedback.setStatus')}</p>
          {(['open', 'in_progress', 'resolved', 'closed'] as const).map((s) => (
            <button
              key={s}
              onClick={(e) => { e.stopPropagation(); handleStatusChange(item.id, s); }}
              disabled={isUpdating || item.status === s}
              className={`px-2.5 py-1 rounded-md text-xs font-medium border transition-colors ${
                item.status === s
                  ? 'bg-blue-100 border-blue-300 text-blue-700'
                  : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-100'
              } disabled:opacity-50 disabled:cursor-not-allowed`}
            >
              {isUpdating ? <Loader2 size={12} className="animate-spin" /> : statusLabel(s)}
            </button>
          ))}
        </div>

        <div>
          <div className="flex items-center justify-between mb-1">
            <p className="text-xs font-medium text-gray-500">{t('feedback.adminNotes')}</p>
            {!isEditingNotes && (
              <button
                onClick={(e) => { e.stopPropagation(); setEditingNotesId(item.id); setNotesText(item.admin_notes || ''); }}
                className="text-xs text-blue-600 hover:underline"
              >
                {item.admin_notes ? t('actions.edit') : t('feedback.addNote')}
              </button>
            )}
          </div>
          {isEditingNotes ? (
            <div className="space-y-2" onClick={(e) => e.stopPropagation()}>
              <textarea
                value={notesText}
                onChange={(e) => setNotesText(e.target.value)}
                rows={3}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
                placeholder={t('feedback.internalNotesPlaceholder')}
              />
              <div className="flex gap-2">
                <button
                  onClick={() => handleSaveNotes(item.id)}
                  disabled={savingNotes}
                  className="px-3 py-1.5 bg-blue-600 text-white rounded-md text-xs font-medium hover:bg-blue-700 transition-colors disabled:opacity-50 flex items-center gap-1"
                >
                  {savingNotes && <Loader2 size={12} className="animate-spin" />}
                  {t('actions.save')}
                </button>
                <button
                  onClick={() => setEditingNotesId(null)}
                  disabled={savingNotes}
                  className="px-3 py-1.5 bg-white border border-gray-300 text-gray-600 rounded-md text-xs font-medium hover:bg-gray-50 transition-colors"
                >
                  {t('actions.cancel')}
                </button>
              </div>
            </div>
          ) : item.admin_notes ? (
            <p className="text-sm text-gray-600 bg-white border border-gray-200 rounded-lg p-3">{item.admin_notes}</p>
          ) : (
            <p className="text-xs text-gray-400 italic">{t('feedback.noAdminNotes')}</p>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-7xl mx-auto h-full flex flex-col overflow-hidden">
      <div className="flex items-center justify-between mb-4 flex-shrink-0">
        <div>
          <h1 className="text-2xl font-bold text-theme-primary">{t('feedback.mgmtTitle')}</h1>
          <p className="text-sm text-gray-500 mt-1">{t('feedback.mgmtSubtitle')}</p>
        </div>
        <div className="flex items-center gap-2">
          <ErrorSimulatorButton onClick={() => setIsErrorSimOpen(true)} />
          <button
            onClick={loadFeedback}
            disabled={loading}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-gray-300 bg-white hover:bg-gray-50 transition-colors text-xs font-medium text-gray-600 disabled:opacity-50"
            title="Refresh"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            Refresh
          </button>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-4 mb-3 flex-shrink-0">
        <div className="bg-white rounded-lg border border-gray-200 px-4 py-3 flex items-center gap-3">
          <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
            <MessageSquare size={18} className="text-blue-600" />
          </div>
          <div>
            <p className="text-2xl font-bold text-theme-primary">{totalCount}</p>
            <p className="text-xs text-gray-500">{t('feedback.total')}</p>
          </div>
        </div>
        <div className="bg-white rounded-lg border border-gray-200 px-4 py-3 flex items-center gap-3">
          <div className="w-10 h-10 bg-red-100 rounded-lg flex items-center justify-center">
            <Bug size={18} className="text-red-600" />
          </div>
          <div>
            <p className="text-2xl font-bold text-theme-primary">{bugCount}</p>
            <p className="text-xs text-gray-500">{t('feedback.bugReports')}</p>
          </div>
        </div>
        <div className="bg-white rounded-lg border border-gray-200 px-4 py-3 flex items-center gap-3">
          <div className="w-10 h-10 bg-teal-100 rounded-lg flex items-center justify-center">
            <Lightbulb size={18} className="text-teal-600" />
          </div>
          <div>
            <p className="text-2xl font-bold text-theme-primary">{featureCount}</p>
            <p className="text-xs text-gray-500">{t('feedback.featureRequests')}</p>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-3 mb-3 flex-shrink-0">
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search size={16} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('feedback.searchPlaceholder')}
              className="w-full pl-8 pr-3 py-1.5 text-sm border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>
          <div className="flex gap-2">
            <select
              value={filterType}
              onChange={(e) => { setFilterType(e.target.value as FilterType); setPage(0); }}
              className="flex-1 sm:flex-none px-2 py-1.5 text-sm border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="all">{t('feedback.allTypes')}</option>
              <option value="bug">{t('feedback.bugs')}</option>
              <option value="feature">{t('feedback.features')}</option>
            </select>
            <select
              value={filterStatus}
              onChange={(e) => { setFilterStatus(e.target.value as FilterStatus); setPage(0); }}
              className="flex-1 sm:flex-none px-2 py-1.5 text-sm border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="all">{t('feedback.allStatuses')}</option>
              <option value="open">{t('feedback.open')}</option>
              <option value="in_progress">{t('feedback.inProgress')}</option>
              <option value="resolved">{t('feedback.resolved')}</option>
              <option value="closed">{t('feedback.closed')}</option>
            </select>
          </div>
        </div>
      </div>

      {error && (
        <div className="py-4 text-center flex-shrink-0">
          <AlertCircle size={24} className="mx-auto text-red-400 mb-1" />
          <p className="text-sm text-red-600">{error}</p>
          <button onClick={loadFeedback} className="mt-1 text-sm text-blue-600 hover:underline">{t('actions.retry')}</button>
        </div>
      )}

      <DataTable
        data={filteredItems}
        columns={columns}
        keyField="id"
        loading={loading}
        emptyIcon={<MessageSquare size={40} className="text-gray-300" />}
        emptyTitle={t('feedback.noFeedback')}
        emptyDescription={t('feedback.noFeedbackSub')}
        sortKey={sortKey}
        sortDir={sortDir}
        onSort={handleSort}
        serverPagination
        totalCount={totalCount}
        page={page}
        onPageChange={setPage}
        pageSize={pageSize}
        onPageSizeChange={(size) => { setPageSize(size); setPage(0); }}
        onRowClick={(item) => setExpandedId(expandedId === item.id ? null : item.id)}
        expandedId={expandedId}
        expandedRow={renderExpandedRow}
        rowClassName={(item) => (item.status === 'resolved' || item.status === 'closed') ? 'opacity-60' : ''}
      />

      <ConfirmModal
        isOpen={!!deleteConfirm}
        title={t('feedback.deleteFeedback')}
        message={t('feedback.deleteConfirm', { title: deleteConfirm?.title })}
        confirmText={t('actions.delete')}
        onConfirm={handleDelete}
        onCancel={() => setDeleteConfirm(null)}
        variant="danger"
        isLoading={deleting}
        loadingText={t('feedback.deleting')}
      />

      <ErrorSimulatorModal
        isOpen={isErrorSimOpen}
        onClose={() => setIsErrorSimOpen(false)}
        onSubmitted={loadFeedback}
      />

      {lightboxUrl && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          onClick={() => setLightboxUrl(null)}
        >
          <button
            onClick={() => setLightboxUrl(null)}
            className="absolute top-4 right-4 p-2 bg-black/50 text-white rounded-full hover:bg-black/70 transition-colors"
          >
            <X size={20} />
          </button>
          <img
            src={lightboxUrl}
            alt=""
            className="max-w-full max-h-[90vh] rounded-lg object-contain"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}
    </div>
  );
}
