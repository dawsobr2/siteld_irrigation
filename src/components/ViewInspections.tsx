import { useState, useEffect, useMemo } from 'react';
import { FileText, Search, Eye, Pencil, Trash2, ClipboardCheck, AlertCircle, Download, ArrowUp, ArrowDown, ArrowUpDown, ChevronLeft, ChevronRight } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { ConfirmModal } from './ConfirmModal';
import { ReportStatus } from '../types/inspection';
import { logAudit, AUDIT_ACTIONS, AUDIT_ENTITIES } from '../lib/auditLog';
import { logEvent, EVENT_SEVERITIES, EVENT_CATEGORIES, createLogger } from '../lib/eventLog';
import { verifiedDelete } from '../lib/verifiedMutation';

interface InspectionReport {
  id: string;
  job_site_name: string;
  month: string;
  technicians: string[];
  is_draft: boolean;
  status_id?: string;
  status?: ReportStatus;
  rejection_reason?: string;
  created_at: string;
  updated_at: string;
}

interface ViewInspectionsProps {
  onViewReport: (reportId: string) => void;
  onEditReport: (reportId: string) => void;
  onReviewReport?: (reportId: string) => void;
}

type SortKey = 'job_site_name' | 'month' | 'created_at' | 'status';
type SortDir = 'asc' | 'desc';

const PAGE_SIZE_OPTIONS = [15, 25, 50];
const log = createLogger('ViewInspections');

export function ViewInspections({ onViewReport, onEditReport, onReviewReport }: ViewInspectionsProps) {
  const [reports, setReports] = useState<InspectionReport[]>([]);
  const [filteredReports, setFilteredReports] = useState<InspectionReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [jobSiteFilter, setJobSiteFilter] = useState<string>('all');
  const [jobSites, setJobSites] = useState<string[]>([]);
  const [statuses, setStatuses] = useState<ReportStatus[]>([]);
  const [userRole, setUserRole] = useState<string | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<{ reportId: string; jobSiteName: string } | null>(null);
  const [sortKey, setSortKey] = useState<SortKey>('created_at');
  const [sortDir, setSortDir] = useState<SortDir>('desc');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  useEffect(() => {
    fetchUserRole();
    fetchStatuses();
    fetchReports();
  }, []);

  useEffect(() => {
    filterReports();
  }, [reports, searchTerm, statusFilter, jobSiteFilter]);

  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, statusFilter, jobSiteFilter, sortKey, sortDir]);

  const fetchUserRole = async () => {
    log.debug('fetchUserRole started', undefined, EVENT_CATEGORIES.DATA_LOAD);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        log.warn('fetchUserRole: no authenticated user found', undefined, EVENT_CATEGORIES.AUTH_ERROR);
        return;
      }

      const { data: profile } = await supabase
        .from('user_profiles')
        .select('role')
        .eq('id', user.id)
        .maybeSingle();

      setUserRole(profile?.role || null);
      log.info('User role loaded', { role: profile?.role || null, userId: user.id }, EVENT_CATEGORIES.DATA_LOAD);
    } catch (error) {
      log.error('Failed to fetch user role', { error: String(error) }, EVENT_CATEGORIES.API_ERROR);
    }
  };

  const fetchStatuses = async () => {
    log.debug('fetchStatuses started', undefined, EVENT_CATEGORIES.DATA_LOAD);
    try {
      const { data, error } = await supabase
        .from('report_statuses')
        .select('*')
        .order('order_index');

      if (error) throw error;
      setStatuses(data || []);
      log.info('Statuses loaded', { count: data?.length || 0 }, EVENT_CATEGORIES.DATA_LOAD);
    } catch (error) {
      log.error('Failed to fetch statuses', { error: String(error) }, EVENT_CATEGORIES.API_ERROR);
    }
  };

  const fetchReports = async () => {
    log.debug('fetchReports started', undefined, EVENT_CATEGORIES.DATA_LOAD);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        log.warn('fetchReports: no authenticated user found', undefined, EVENT_CATEGORIES.AUTH_ERROR);
        return;
      }

      const { data: profile } = await supabase
        .from('user_profiles')
        .select('role')
        .eq('id', user.id)
        .maybeSingle();

      const role = profile?.role;
      log.debug('fetchReports querying with role filter', { role, userId: user.id }, EVENT_CATEGORIES.DATA_LOAD);

      let query = supabase
        .from('inspection_reports')
        .select(`
          *,
          status:report_statuses(*)
        `);

      if (role !== 'Admin' && role !== 'Manager') {
        query = query.eq('user_id', user.id);
      }

      const { data, error } = await query.order('created_at', { ascending: false });

      if (error) {
        log.error('Supabase query error fetching reports', { error: String(error), code: (error as any)?.code }, EVENT_CATEGORIES.API_ERROR);
        return;
      }

      setReports(data || []);

      const uniqueJobSites = Array.from(new Set(data?.map(r => r.job_site_name) || []));
      setJobSites(uniqueJobSites);
      log.info('Reports loaded', { reportCount: data?.length || 0, jobSiteCount: uniqueJobSites.length, role }, EVENT_CATEGORIES.DATA_LOAD);
    } catch (error) {
      log.error('Failed to fetch reports', { error: String(error) }, EVENT_CATEGORIES.API_ERROR);
    } finally {
      setLoading(false);
    }
  };

  const filterReports = () => {
    log.debug('filterReports started', { totalReports: reports.length, searchTerm, statusFilter, jobSiteFilter }, EVENT_CATEGORIES.DATA_LOAD);
    let filtered = [...reports];

    if (searchTerm) {
      filtered = filtered.filter(
        report =>
          report.job_site_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
          report.month.includes(searchTerm) ||
          report.technicians.some(tech => tech.toLowerCase().includes(searchTerm.toLowerCase()))
      );
    }

    if (statusFilter !== 'all') {
      filtered = filtered.filter(report => report.status_id === statusFilter);
    }

    if (jobSiteFilter !== 'all') {
      filtered = filtered.filter(report => report.job_site_name === jobSiteFilter);
    }

    setFilteredReports(filtered);
    log.debug('filterReports completed', { filteredCount: filtered.length, totalReports: reports.length }, EVENT_CATEGORIES.DATA_LOAD);
  };

  const sortedReports = useMemo(() => {
    const sorted = [...filteredReports];
    sorted.sort((a, b) => {
      let cmp = 0;
      switch (sortKey) {
        case 'job_site_name':
          cmp = a.job_site_name.localeCompare(b.job_site_name);
          break;
        case 'month':
          cmp = a.month.localeCompare(b.month);
          break;
        case 'created_at':
          cmp = new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
          break;
        case 'status':
          cmp = (a.status?.label || '').localeCompare(b.status?.label || '');
          break;
      }
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return sorted;
  }, [filteredReports, sortKey, sortDir]);

  const totalPages = Math.max(1, Math.ceil(sortedReports.length / pageSize));
  const paginatedReports = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return sortedReports.slice(start, start + pageSize);
  }, [sortedReports, currentPage, pageSize]);

  const handleSort = (key: SortKey) => {
    log.debug('handleSort invoked', { key, previousSortKey: sortKey, previousSortDir: sortDir }, EVENT_CATEGORIES.USER_ACTION);
    if (sortKey === key) {
      setSortDir(prev => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'job_site_name' ? 'asc' : 'desc');
    }
  };

  const SortIcon = ({ columnKey }: { columnKey: SortKey }) => {
    if (sortKey !== columnKey) return <ArrowUpDown size={12} className="text-gray-300" />;
    return sortDir === 'asc'
      ? <ArrowUp size={12} className="text-blue-600" />
      : <ArrowDown size={12} className="text-blue-600" />;
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
    });
  };

  const formatMonth = (monthString: string) => {
    const [year, month] = monthString.split('-');
    return new Date(parseInt(year), parseInt(month) - 1).toLocaleDateString('en-US', {
      month: 'short',
      year: '2-digit',
    });
  };

  const handleDeleteReport = async () => {
    if (!deleteConfirm) {
      log.warn('handleDeleteReport called with no deleteConfirm set', undefined, EVENT_CATEGORIES.UNEXPECTED_STATE);
      return;
    }

    log.info('Delete report initiated', { reportId: deleteConfirm.reportId, jobSiteName: deleteConfirm.jobSiteName }, EVENT_CATEGORIES.USER_ACTION);
    try {
      await verifiedDelete({
        table: 'inspection_reports',
        match: { id: deleteConfirm.reportId },
        context: 'ViewInspections.handleDeleteReport',
      });

      logAudit({
        action: AUDIT_ACTIONS.DELETE,
        entityType: AUDIT_ENTITIES.INSPECTION_REPORT,
        entityId: deleteConfirm.reportId,
        entityLabel: deleteConfirm.jobSiteName,
        pageContext: 'view-inspections',
      });

      log.info('Report deleted successfully', { reportId: deleteConfirm.reportId, jobSiteName: deleteConfirm.jobSiteName }, EVENT_CATEGORIES.WORKFLOW);
      setDeleteConfirm(null);
      await fetchReports();
    } catch (error: any) {
      const category = error?.name === 'RLSRejectionError' ? EVENT_CATEGORIES.RLS_REJECTION : EVENT_CATEGORIES.API_ERROR;
      log.error('Failed to delete report', { reportId: deleteConfirm.reportId, jobSiteName: deleteConfirm.jobSiteName, error: error?.message || 'Unknown error', errorName: error?.name }, category);
      logEvent({
        severity: EVENT_SEVERITIES.ERROR,
        category,
        message: `Failed to delete report: ${error?.message || 'Unknown error'}`,
        metadata: { reportId: deleteConfirm.reportId, componentName: 'ViewInspections', action: 'handleDeleteReport' },
      });
      alert('Failed to delete report');
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <p className="text-gray-600">Loading inspection reports...</p>
      </div>
    );
  }

  const canEdit = (report: InspectionReport) =>
    (report.is_draft || report.status?.status_type === 'draft' || report.status?.status_type === 'rejected' || report.status?.status_type === 'in_progress') && userRole;

  const canReview = (report: InspectionReport) =>
    (userRole === 'Manager' || userRole === 'Admin') && report.status?.status_type === 'submitted' && onReviewReport;

  const gridCols = '1fr 60px 60px 80px auto';

  return (
    <div className="max-w-7xl mx-auto h-full flex flex-col overflow-hidden">
      <div className="flex items-center justify-between mb-4 flex-shrink-0">
        <h1 className="text-xl sm:text-2xl font-bold text-theme-primary">Inspection Reports</h1>
        <span className="text-xs text-gray-500">
          {filteredReports.length} of {reports.length}
        </span>
      </div>

      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-3 mb-3 flex-shrink-0">
        <div className="flex flex-col sm:flex-row gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-2.5 top-1/2 transform -translate-y-1/2 text-gray-400" size={16} />
            <input
              type="text"
              placeholder="Search..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-8 pr-3 py-1.5 text-sm border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>
          <div className="flex gap-2">
            <select
              value={statusFilter}
              onChange={(e) => { log.debug('Status filter changed', { value: e.target.value }, EVENT_CATEGORIES.USER_ACTION); setStatusFilter(e.target.value); }}
              className="flex-1 sm:flex-none px-2 py-1.5 text-sm border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="all">All Status</option>
              {statuses.map((status) => (
                <option key={status.id} value={status.id}>{status.label}</option>
              ))}
            </select>
            <select
              value={jobSiteFilter}
              onChange={(e) => { log.debug('Job site filter changed', { value: e.target.value }, EVENT_CATEGORIES.USER_ACTION); setJobSiteFilter(e.target.value); }}
              className="flex-1 sm:flex-none px-2 py-1.5 text-sm border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent max-w-[180px]"
            >
              <option value="all">All Properties</option>
              {jobSites.map((site) => (
                <option key={site} value={site}>{site}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {filteredReports.length === 0 ? (
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-8 text-center">
          <FileText size={36} className="mx-auto text-gray-300 mb-3" />
          <h3 className="text-sm font-semibold text-gray-700 mb-1">No reports found</h3>
          <p className="text-xs text-gray-500">
            {reports.length === 0
              ? 'No inspection reports have been created yet.'
              : 'Try adjusting your search or filter criteria.'}
          </p>
        </div>
      ) : (
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 flex flex-col min-h-0 flex-1">
          <div
            className="grid items-center px-2 sm:px-3 py-2.5 border-b border-gray-200 bg-gray-50 rounded-t-lg gap-x-2 flex-shrink-0"
            style={{ gridTemplateColumns: gridCols }}
          >
            <button
              onClick={() => handleSort('job_site_name')}
              className="flex items-center gap-1 text-[11px] font-semibold text-gray-500 uppercase tracking-wider hover:text-gray-700 transition-colors"
            >
              Property <SortIcon columnKey="job_site_name" />
            </button>
            <button
              onClick={() => handleSort('month')}
              className="flex items-center justify-end gap-1 text-[11px] font-semibold text-gray-500 uppercase tracking-wider hover:text-gray-700 transition-colors"
            >
              Month <SortIcon columnKey="month" />
            </button>
            <button
              onClick={() => handleSort('created_at')}
              className="hidden sm:flex items-center justify-end gap-1 text-[11px] font-semibold text-gray-500 uppercase tracking-wider hover:text-gray-700 transition-colors"
            >
              Created <SortIcon columnKey="created_at" />
            </button>
            <button
              onClick={() => handleSort('status')}
              className="flex items-center justify-center gap-1 text-[11px] font-semibold text-gray-500 uppercase tracking-wider hover:text-gray-700 transition-colors"
            >
              Status <SortIcon columnKey="status" />
            </button>
            <span className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider text-right">Actions</span>
          </div>

          <div className="overflow-y-auto min-h-0 flex-1 divide-y divide-gray-100">
            {paginatedReports.map((report) => (
              <div
                key={report.id}
                className="grid items-center px-2 sm:px-3 py-1.5 hover:bg-gray-50 transition-colors gap-x-2 cursor-pointer"
                style={{ gridTemplateColumns: gridCols }}
                title={report.job_site_name}
                onClick={() => { log.info('Report row clicked', { reportId: report.id, jobSiteName: report.job_site_name }, EVENT_CATEGORIES.NAVIGATION); onViewReport(report.id); }}
              >
                <span className="font-medium text-sm text-gray-900 truncate min-w-0">
                  {report.job_site_name}
                  {report.status?.status_type === 'rejected' && report.rejection_reason && (
                    <AlertCircle size={12} className="inline ml-1 -mt-0.5 text-red-500" title={report.rejection_reason} />
                  )}
                </span>
                <span className="text-xs text-gray-400 whitespace-nowrap text-right">{formatMonth(report.month)}</span>
                <span className="hidden sm:block text-xs text-gray-400 whitespace-nowrap text-right">{formatDate(report.created_at)}</span>
                <span className="text-center">
                  {report.status ? (
                    <span
                      className="inline-flex items-center px-1.5 py-0.5 text-[10px] font-semibold rounded text-white leading-none whitespace-nowrap"
                      style={{ backgroundColor: report.status.color }}
                    >
                      {report.status.label}
                    </span>
                  ) : (
                    <span className="inline-flex items-center px-1.5 py-0.5 bg-gray-100 text-gray-600 text-[10px] font-semibold rounded leading-none whitespace-nowrap">
                      Unknown
                    </span>
                  )}
                </span>
                <div className="flex items-center gap-0 justify-end flex-shrink-0" onClick={(e) => e.stopPropagation()}>
                  <button
                    onClick={() => { log.info('View report clicked', { reportId: report.id, jobSiteName: report.job_site_name }, EVENT_CATEGORIES.NAVIGATION); onViewReport(report.id); }}
                    className="p-1 text-blue-600 hover:bg-blue-50 rounded transition-colors"
                    title="View Report"
                  >
                    <Eye size={15} />
                  </button>
                  {canEdit(report) && (
                    <button
                      onClick={() => { log.info('Edit report clicked', { reportId: report.id, jobSiteName: report.job_site_name, statusType: report.status?.status_type }, EVENT_CATEGORIES.NAVIGATION); onEditReport(report.id); }}
                      className="p-1 text-amber-600 hover:bg-amber-50 rounded transition-colors"
                      title={report.status?.status_type === 'rejected' ? 'Edit & Resubmit' : 'Edit Report'}
                    >
                      <Pencil size={15} />
                    </button>
                  )}
                  {canReview(report) && (
                    <button
                      onClick={() => { log.info('Review report clicked', { reportId: report.id, jobSiteName: report.job_site_name }, EVENT_CATEGORIES.NAVIGATION); onReviewReport!(report.id); }}
                      className="p-1 text-emerald-600 hover:bg-emerald-50 rounded transition-colors"
                      title="Review Report"
                    >
                      <ClipboardCheck size={15} />
                    </button>
                  )}
                  {report.status?.status_type === 'approved' && (
                    <button
                      onClick={() => { log.info('Download report clicked', { reportId: report.id, jobSiteName: report.job_site_name }, EVENT_CATEGORIES.USER_ACTION); onViewReport(report.id); }}
                      className="p-1 text-emerald-600 hover:bg-emerald-50 rounded transition-colors"
                      title="Download Report"
                    >
                      <Download size={15} />
                    </button>
                  )}
                  {userRole === 'Admin' && (
                    <button
                      onClick={() => { log.info('Delete report requested', { reportId: report.id, jobSiteName: report.job_site_name }, EVENT_CATEGORIES.USER_ACTION); setDeleteConfirm({ reportId: report.id, jobSiteName: report.job_site_name }); }}
                      className="p-1 text-red-400 hover:text-red-600 hover:bg-red-50 rounded transition-colors"
                      title="Delete Report"
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between px-3 py-2 border-t border-gray-200 bg-gray-50 rounded-b-lg flex-shrink-0">
            <div className="flex items-center gap-2">
              <span className="text-xs text-gray-500">Rows per page</span>
              <select
                value={pageSize}
                onChange={(e) => {
                  log.debug('Page size changed', { newPageSize: Number(e.target.value) }, EVENT_CATEGORIES.USER_ACTION);
                  setPageSize(Number(e.target.value));
                  setCurrentPage(1);
                }}
                className="text-xs border border-gray-300 rounded px-1.5 py-0.5 focus:ring-1 focus:ring-blue-500 focus:border-transparent"
              >
                {PAGE_SIZE_OPTIONS.map((size) => (
                  <option key={size} value={size}>{size}</option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-3">
              <span className="text-xs text-gray-500">
                {(currentPage - 1) * pageSize + 1}
                {' '}-{' '}
                {Math.min(currentPage * pageSize, sortedReports.length)}
                {' '}of{' '}
                {sortedReports.length}
              </span>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => { log.debug('Previous page clicked', { currentPage, totalPages }, EVENT_CATEGORIES.USER_ACTION); setCurrentPage(prev => Math.max(1, prev - 1)); }}
                  disabled={currentPage <= 1}
                  className="p-1 rounded hover:bg-gray-200 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                >
                  <ChevronLeft size={16} className="text-gray-600" />
                </button>
                <button
                  onClick={() => { log.debug('Next page clicked', { currentPage, totalPages }, EVENT_CATEGORIES.USER_ACTION); setCurrentPage(prev => Math.min(totalPages, prev + 1)); }}
                  disabled={currentPage >= totalPages}
                  className="p-1 rounded hover:bg-gray-200 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                >
                  <ChevronRight size={16} className="text-gray-600" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={deleteConfirm !== null}
        title="Delete Inspection Report"
        message={`Are you sure you want to delete the report for "${deleteConfirm?.jobSiteName}"? This action cannot be undone.`}
        confirmText="Delete"
        cancelText="Cancel"
        variant="danger"
        onConfirm={handleDeleteReport}
        onCancel={() => { log.debug('Delete report cancelled', { reportId: deleteConfirm?.reportId }, EVENT_CATEGORIES.USER_ACTION); setDeleteConfirm(null); }}
      />
    </div>
  );
}
