import { useState, useEffect } from 'react';
import {
  ArrowLeft,
  CheckCircle,
  AlertCircle,
  Camera,
  Save,
  ThumbsUp,
  ThumbsDown,
  MessageSquare,
  ChevronDown,
  ChevronRight,
  Loader2,
  Pencil,
  X,
  User,
  Mail,
  Download,
  FileSpreadsheet,
  Printer,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { supabase } from '../lib/supabase';
import { ConfirmModal } from './ConfirmModal';
import { logAudit, AUDIT_ACTIONS, AUDIT_ENTITIES } from '../lib/auditLog';
import { createLogger, logEvent, EVENT_SEVERITIES, EVENT_CATEGORIES } from '../lib/eventLog';
import { verifiedUpdate } from '../lib/verifiedMutation';
import { exportReportToExcel } from '../lib/excelExport';

const log = createLogger('ManagerReportReview');

interface AccountManager {
  name: string | null;
  email: string | null;
  phone: string | null;
}

interface WaterProgram {
  program: string;
  startTime: string;
  duration: number;
}

interface WaterSchedule {
  [day: string]: WaterProgram[];
}

interface ZoneIssue {
  id: string;
  work_code: string;
  notes: string;
  photo_urls: string[];
}

interface ZoneInspection {
  id: string;
  zone_number: number;
  type: string;
  work_codes: string;
  notes: string | null;
  photo_urls: string[];
  issues?: ZoneIssue[];
}

interface Controller {
  id: string;
  controller_number: number;
  description: string;
  location: string;
  photo_url: string | null;
  water_start_times: WaterSchedule | null;
  zone_inspections: ZoneInspection[];
}

interface ControllerInspectionData {
  id: string;
  controller_id: string;
  controller_number: number;
  failure_codes: string[];
  notes: string;
  photo_urls: string[];
}

interface DoubleCheckInspection {
  id: string;
  description: string;
  size: number;
  failure_codes: string[];
  notes: string;
  photo_urls: string[];
}

interface ReportStyleSettings {
  header_color: string;
  header_text_color: string;
  body_background_color: string;
  body_text_color: string;
  table_header_color: string;
  table_header_label_color: string;
  section_heading_color: string;
  controller_header_color: string;
  info_label_color: string;
  summary_bg_color: string;
  summary_text_color: string;
  summary_highlight_color: string;
  border_color: string;
  ok_status_color: string;
  issue_status_color: string;
  issue_row_bg_color: string;
}

interface ManagerReportReviewProps {
  reportId: string;
  onBack: () => void;
  onApproved?: () => void;
}

export function ManagerReportReview({ reportId, onBack, onApproved }: ManagerReportReviewProps) {
  const { t } = useTranslation('inspection');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [report, setReport] = useState<any>(null);
  const [jobSite, setJobSite] = useState<any>(null);
  const [controllers, setControllers] = useState<Controller[]>([]);
  const [controllerInspections, setControllerInspections] = useState<ControllerInspectionData[]>([]);
  const [doubleCheckInspections, setDoubleCheckInspections] = useState<DoubleCheckInspection[]>([]);
  const [workCodes, setWorkCodes] = useState<Array<{ code: string; is_issue: boolean }>>([]);
  const [doubleCheckWorkCodes, setDoubleCheckWorkCodes] = useState<Array<{ code: string; is_issue: boolean }>>([]);
  const [brandSettings, setBrandSettings] = useState<{ company_name: string; logo_url: string | null }>({ company_name: '', logo_url: null });
  const [styleSettings, setStyleSettings] = useState<ReportStyleSettings>({
    header_color: '#1e40af',
    header_text_color: '#ffffff',
    body_background_color: '#ffffff',
    body_text_color: '#1f2937',
    table_header_color: '#f3f4f6',
    table_header_label_color: '#374151',
    section_heading_color: '#1f2937',
    controller_header_color: '#f9fafb',
    info_label_color: '#6b7280',
    summary_bg_color: '#f9fafb',
    summary_text_color: '#1f2937',
    summary_highlight_color: '#d97706',
    border_color: '#e5e7eb',
    ok_status_color: '#16a34a',
    issue_status_color: '#d97706',
    issue_row_bg_color: '#fffbeb',
  });

  const [managerNotes, setManagerNotes] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');
  const [expandedSections, setExpandedSections] = useState<Set<string>>(new Set(['controllers', 'doublechecks', 'notes']));

  const [editingZoneIssue, setEditingZoneIssue] = useState<string | null>(null);
  const [editingZoneIssueNotes, setEditingZoneIssueNotes] = useState('');
  const [editingControllerNotes, setEditingControllerNotes] = useState<string | null>(null);
  const [editingControllerNotesValue, setEditingControllerNotesValue] = useState('');
  const [editingDCNotes, setEditingDCNotes] = useState<string | null>(null);
  const [editingDCNotesValue, setEditingDCNotesValue] = useState('');

  const [showApproveModal, setShowApproveModal] = useState(false);
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [accountManager, setAccountManager] = useState<AccountManager | null>(null);
  const [emailSending, setEmailSending] = useState(false);
  const [sendEmailOnApprove, setSendEmailOnApprove] = useState(true);
  const [downloadingPdf, setDownloadingPdf] = useState(false);

  useEffect(() => {
    fetchReportData();
  }, [reportId]);

  const fetchReportData = async () => {
    log.debug('Fetching report data', { reportId }, EVENT_CATEGORIES.DATA_LOAD);
    try {
      const [reportResult, workCodesResult, dcWorkCodesResult, styleResult, brandResult] = await Promise.all([
        supabase
          .from('inspection_reports')
          .select('*, status:report_statuses(*)')
          .eq('id', reportId)
          .single(),
        supabase
          .from('work_codes_system')
          .select('code, is_issue, work_code_types!inner(type_name)')
          .eq('work_code_types.type_name', 'Zone'),
        supabase
          .from('work_codes_system')
          .select('code, is_issue, work_code_types!inner(type_name)')
          .eq('work_code_types.type_name', 'DoubleCheck'),
        supabase
          .from('app_themes')
          .select('report_colors')
          .eq('is_active', true)
          .maybeSingle(),
        supabase
          .from('brand_settings')
          .select('company_name, logo_url')
          .maybeSingle(),
      ]);

      if (reportResult.error) return;

      const reportData = reportResult.data;
      setReport(reportData);
      setManagerNotes(reportData.manager_notes || '');
      log.debug('Report loaded', { reportId, status: reportData.status?.status_type, jobSiteName: reportData.job_site_name, month: reportData.month }, EVENT_CATEGORIES.DATA_LOAD);

      if (workCodesResult.data) setWorkCodes(workCodesResult.data);
      log.debug('Work codes loaded', { zoneWorkCodeCount: workCodesResult.data?.length ?? 0, dcWorkCodeCount: dcWorkCodesResult.data?.length ?? 0 }, EVENT_CATEGORIES.DATA_LOAD);
      if (dcWorkCodesResult.data) setDoubleCheckWorkCodes(dcWorkCodesResult.data);
      if (styleResult.data?.report_colors) {
        setStyleSettings((prev) => ({
          ...prev,
          ...styleResult.data.report_colors,
        }));
      }
      if (brandResult.data) {
        setBrandSettings({
          company_name: brandResult.data.company_name || '',
          logo_url: brandResult.data.logo_url || null,
        });
      }
      log.debug('Style and brand settings loaded', { hasStyleOverrides: !!styleResult.data?.report_colors, hasBrandSettings: !!brandResult.data }, EVENT_CATEGORIES.DATA_LOAD);

      if (reportData.job_site_id) {
        const { data: jobSiteData } = await supabase
          .from('job_sites')
          .select('*')
          .eq('id', reportData.job_site_id)
          .maybeSingle();
        if (jobSiteData) {
          setJobSite(jobSiteData);
          log.debug('Job site data loaded', { jobSiteId: reportData.job_site_id, address: jobSiteData.address, hasAspirePropertyId: !!jobSiteData.aspire_property_id }, EVENT_CATEGORIES.DATA_LOAD);

          if (jobSiteData.aspire_property_id) {
            try {
              const { data: { session } } = await supabase.auth.getSession();
              if (session) {
                const amRes = await fetch(
                  `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/aspire-proxy?action=account-manager&propertyId=${jobSiteData.aspire_property_id}`,
                  {
                    method: 'POST',
                    headers: {
                      'Authorization': `Bearer ${session.access_token}`,
                      'Content-Type': 'application/json',
                    },
                  }
                );
                const amData = await amRes.json();
                if (amData.account_manager) {
                  setAccountManager(amData.account_manager);
                  log.debug('Account manager loaded', { name: amData.account_manager.name, hasEmail: !!amData.account_manager.email }, EVENT_CATEGORIES.DATA_LOAD);
                }
              }
            } catch {
              log.debug('Account manager fetch skipped or failed', { aspirePropertyId: jobSiteData.aspire_property_id }, EVENT_CATEGORIES.DATA_LOAD);
            }
          }
        }
      }

      const { data: ciData } = await supabase
        .from('controller_inspections')
        .select('*')
        .eq('report_id', reportId);
      if (ciData) setControllerInspections(ciData);
      log.debug('Controller inspections loaded', { reportId, count: ciData?.length ?? 0 }, EVENT_CATEGORIES.DATA_LOAD);

      const { data: zoneInspData } = await supabase
        .from('zone_inspections')
        .select('*, controllers(id, controller_number, description, location, photo_url, water_start_times)')
        .eq('report_id', reportId)
        .order('created_at');

      if (zoneInspData && zoneInspData.length > 0) {
        log.debug('Zone inspections loaded', { reportId, count: zoneInspData.length }, EVENT_CATEGORIES.DATA_LOAD);
        const { data: zoneIssuesData } = await supabase
          .from('zone_issues')
          .select('*')
          .in('zone_inspection_id', zoneInspData.map((zi: any) => zi.id));
        log.debug('Zone issues loaded', { reportId, count: zoneIssuesData?.length ?? 0 }, EVENT_CATEGORIES.DATA_LOAD);

        const issuesByZI = new Map<string, ZoneIssue[]>();
        if (zoneIssuesData) {
          zoneIssuesData.forEach((issue: any) => {
            if (!issuesByZI.has(issue.zone_inspection_id)) {
              issuesByZI.set(issue.zone_inspection_id, []);
            }
            issuesByZI.get(issue.zone_inspection_id)!.push({
              id: issue.id,
              work_code: issue.work_code,
              notes: issue.notes || '',
              photo_urls: issue.photo_urls || [],
            });
          });
        }

        const controllerMap = new Map<string, Controller>();
        zoneInspData.filter((i: any) => i.controllers).forEach((inspection: any) => {
          const c = inspection.controllers;
          if (!controllerMap.has(c.id)) {
            controllerMap.set(c.id, {
              id: c.id,
              controller_number: c.controller_number,
              description: c.description,
              location: c.location,
              photo_url: c.photo_url,
              water_start_times: c.water_start_times,
              zone_inspections: [],
            });
          }
          controllerMap.get(c.id)!.zone_inspections.push({
            id: inspection.id,
            zone_number: inspection.zone_number,
            type: inspection.type,
            work_codes: inspection.work_codes,
            notes: inspection.notes,
            photo_urls: inspection.photo_urls || [],
            issues: issuesByZI.get(inspection.id) || [],
          });
        });

        const sorted = Array.from(controllerMap.values()).sort((a, b) => a.controller_number - b.controller_number);
        sorted.forEach(c => c.zone_inspections.sort((a, b) => a.zone_number - b.zone_number));
        setControllers(sorted);
      }

      const { data: dcData } = await supabase
        .from('doublecheck_inspections')
        .select('id, failure_codes, notes, photo_urls, double_checks(description, size)')
        .eq('report_id', reportId);

      if (dcData) {
        const filteredDC = dcData.filter((dc: any) => dc.double_checks).map((dc: any) => ({
          id: dc.id,
          description: dc.double_checks.description,
          size: dc.double_checks.size,
          failure_codes: dc.failure_codes || [],
          notes: dc.notes || '',
          photo_urls: dc.photo_urls || [],
        }));
        setDoubleCheckInspections(filteredDC);
        log.debug('Double check inspections loaded', { reportId, count: filteredDC.length }, EVENT_CATEGORIES.DATA_LOAD);
      }

      const controllerCount = controllers.length;
      const zoneCount = zoneInspData?.length ?? 0;
      const dcCount = dcData?.filter((dc: any) => dc.double_checks)?.length ?? 0;
      log.info('Report data fully loaded', { reportId, controllerInspectionCount: ciData?.length ?? 0, zoneInspectionCount: zoneCount, doubleCheckCount: dcCount, hasJobSite: !!jobSite, hasAccountManager: !!accountManager }, EVENT_CATEGORIES.DATA_LOAD);
    } catch (error) {
      log.error('Failed to fetch report data', { reportId, error: error instanceof Error ? error.message : String(error) }, EVENT_CATEGORIES.API_ERROR);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveManagerNotes = async () => {
    setSaving(true);
    try {
      await verifiedUpdate({
        table: 'inspection_reports',
        update: {
          manager_notes: managerNotes,
          updated_at: new Date().toISOString(),
        },
        match: { id: reportId },
        verifyFields: ['manager_notes'],
        context: 'ManagerReportReview.handleSaveManagerNotes',
      });
      logAudit({
        action: AUDIT_ACTIONS.UPDATE,
        entityType: AUDIT_ENTITIES.INSPECTION_REPORT,
        entityId: reportId,
        entityLabel: report ? `${report.job_site_name} - ${report.month}` : reportId,
        details: { manager_notes: managerNotes },
        pageContext: 'review-report',
      });
      setHasUnsavedChanges(false);
      log.info('Manager notes saved', { reportId }, EVENT_CATEGORIES.SAVE_OPERATION);
    } catch (error: any) {
      logEvent({
        severity: EVENT_SEVERITIES.ERROR,
        category: error?.name === 'RLSRejectionError' ? EVENT_CATEGORIES.RLS_REJECTION : EVENT_CATEGORIES.API_ERROR,
        message: `Failed to save manager notes: ${error?.message || 'Unknown error'}`,
        metadata: { reportId, componentName: 'ManagerReportReview', action: 'handleSaveManagerNotes' },
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSaveZoneIssueNotes = async (issueId: string) => {
    try {
      await verifiedUpdate({
        table: 'zone_issues',
        update: { notes: editingZoneIssueNotes },
        match: { id: issueId },
        verifyFields: ['notes'],
        context: 'ManagerReportReview.handleSaveZoneIssueNotes',
      });
      logAudit({
        action: AUDIT_ACTIONS.UPDATE,
        entityType: AUDIT_ENTITIES.INSPECTION_REPORT,
        entityId: reportId,
        entityLabel: report ? `${report.job_site_name} - ${report.month}` : reportId,
        details: { zone_issue_id: issueId, notes: editingZoneIssueNotes },
        pageContext: 'review-report',
      });
      log.info('Zone issue notes saved', { reportId, issueId }, EVENT_CATEGORIES.SAVE_OPERATION);

      setControllers(prev =>
        prev.map(c => ({
          ...c,
          zone_inspections: c.zone_inspections.map(zi => ({
            ...zi,
            issues: zi.issues?.map(issue =>
              issue.id === issueId ? { ...issue, notes: editingZoneIssueNotes } : issue
            ),
          })),
        }))
      );
      setEditingZoneIssue(null);
    } catch (error: any) {
      logEvent({
        severity: EVENT_SEVERITIES.ERROR,
        category: error?.name === 'RLSRejectionError' ? EVENT_CATEGORIES.RLS_REJECTION : EVENT_CATEGORIES.API_ERROR,
        message: `Failed to save zone issue notes: ${error?.message || 'Unknown error'}`,
        metadata: { reportId, issueId, componentName: 'ManagerReportReview', action: 'handleSaveZoneIssueNotes' },
      });
    }
  };

  const handleSaveControllerNotes = async (inspectionId: string) => {
    try {
      await verifiedUpdate({
        table: 'controller_inspections',
        update: { notes: editingControllerNotesValue },
        match: { id: inspectionId },
        verifyFields: ['notes'],
        context: 'ManagerReportReview.handleSaveControllerNotes',
      });
      logAudit({
        action: AUDIT_ACTIONS.UPDATE,
        entityType: AUDIT_ENTITIES.INSPECTION_REPORT,
        entityId: reportId,
        entityLabel: report ? `${report.job_site_name} - ${report.month}` : reportId,
        details: { controller_inspection_id: inspectionId, notes: editingControllerNotesValue },
        pageContext: 'review-report',
      });
      log.info('Controller notes saved', { reportId, inspectionId }, EVENT_CATEGORIES.SAVE_OPERATION);

      setControllerInspections(prev =>
        prev.map(ci =>
          ci.id === inspectionId ? { ...ci, notes: editingControllerNotesValue } : ci
        )
      );
      setEditingControllerNotes(null);
    } catch (error: any) {
      logEvent({
        severity: EVENT_SEVERITIES.ERROR,
        category: error?.name === 'RLSRejectionError' ? EVENT_CATEGORIES.RLS_REJECTION : EVENT_CATEGORIES.API_ERROR,
        message: `Failed to save controller notes: ${error?.message || 'Unknown error'}`,
        metadata: { reportId, inspectionId, componentName: 'ManagerReportReview', action: 'handleSaveControllerNotes' },
      });
    }
  };

  const handleSaveDCNotes = async (inspectionId: string) => {
    try {
      await verifiedUpdate({
        table: 'doublecheck_inspections',
        update: { notes: editingDCNotesValue },
        match: { id: inspectionId },
        verifyFields: ['notes'],
        context: 'ManagerReportReview.handleSaveDCNotes',
      });
      logAudit({
        action: AUDIT_ACTIONS.UPDATE,
        entityType: AUDIT_ENTITIES.INSPECTION_REPORT,
        entityId: reportId,
        entityLabel: report ? `${report.job_site_name} - ${report.month}` : reportId,
        details: { doublecheck_inspection_id: inspectionId, notes: editingDCNotesValue },
        pageContext: 'review-report',
      });
      log.info('Double check notes saved', { reportId, inspectionId }, EVENT_CATEGORIES.SAVE_OPERATION);

      setDoubleCheckInspections(prev =>
        prev.map(dc =>
          dc.id === inspectionId ? { ...dc, notes: editingDCNotesValue } : dc
        )
      );
      setEditingDCNotes(null);
    } catch (error: any) {
      logEvent({
        severity: EVENT_SEVERITIES.ERROR,
        category: error?.name === 'RLSRejectionError' ? EVENT_CATEGORIES.RLS_REJECTION : EVENT_CATEGORIES.API_ERROR,
        message: `Failed to save double check notes: ${error?.message || 'Unknown error'}`,
        metadata: { reportId, inspectionId, componentName: 'ManagerReportReview', action: 'handleSaveDCNotes' },
      });
    }
  };

  const handleApprove = async () => {
    log.info('Approve initiated', { reportId }, EVENT_CATEGORIES.WORKFLOW);
    setSaving(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      const { data: approvedStatus } = await supabase
        .from('report_statuses')
        .select('id')
        .eq('status_type', 'approved')
        .maybeSingle();

      if (!approvedStatus) throw new Error('Approved status not found');

      await verifiedUpdate({
        table: 'inspection_reports',
        update: {
          status_id: approvedStatus.id,
          is_draft: false,
          manager_notes: managerNotes,
          reviewed_by: user.id,
          reviewed_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
        match: { id: reportId },
        verifyFields: ['status_id', 'is_draft'],
        context: 'ManagerReportReview.handleApprove',
      });

      setShowApproveModal(false);

      logAudit({
        action: AUDIT_ACTIONS.APPROVE,
        entityType: AUDIT_ENTITIES.INSPECTION_REPORT,
        entityId: reportId,
        entityLabel: report ? `${report.job_site_name} - ${report.month}` : reportId,
        details: { manager_notes: managerNotes || null },
        pageContext: 'review-report',
      });

      let emailMsg = '';
      if (sendEmailOnApprove && accountManager?.email) {
        setEmailSending(true);
        try {
          const { data: { session } } = await supabase.auth.getSession();
          if (session) {
            const emailRes = await fetch(
              `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/send-report-email`,
              {
                method: 'POST',
                headers: {
                  'Authorization': `Bearer ${session.access_token}`,
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify({ reportId }),
              }
            );
            const emailData = await emailRes.json();
            if (emailData.success) {
              emailMsg = ` Report emailed to ${accountManager.email}.`;
              log.info('Report email sent successfully', { reportId, recipientEmail: accountManager.email }, EVENT_CATEGORIES.WORKFLOW);
            } else {
              emailMsg = ` Email could not be sent: ${emailData.error || 'Unknown error'}. Check Integration Logs for details.`;
              log.info('Report email send failed', { reportId, error: emailData.error || 'Unknown error' }, EVENT_CATEGORIES.WORKFLOW);
            }
          }
        } catch (emailError: any) {
          emailMsg = ` Email delivery failed: ${emailError?.message || 'Unknown error'}. Check Integration Logs for details.`;
        } finally {
          setEmailSending(false);
        }
      }

      log.info('Approve completed', { reportId, emailSent: emailMsg.includes('emailed') }, EVENT_CATEGORIES.WORKFLOW);
      setSuccessMessage(`Report has been approved and is now ready for download.${emailMsg}`);
      setShowSuccessModal(true);
    } catch (error: any) {
      logEvent({
        severity: EVENT_SEVERITIES.ERROR,
        category: error?.name === 'RLSRejectionError' ? EVENT_CATEGORIES.RLS_REJECTION : EVENT_CATEGORIES.API_ERROR,
        message: `Failed to approve report: ${error?.message || 'Unknown error'}`,
        metadata: { reportId, componentName: 'ManagerReportReview', action: 'handleApprove' },
      });
      setSuccessMessage(`Failed to approve report: ${error?.message || 'Unknown error'}. Please try again.`);
      setShowSuccessModal(true);
    } finally {
      setSaving(false);
    }
  };

  const handleReject = async () => {
    if (!rejectionReason.trim()) return;

    log.info('Reject initiated', { reportId }, EVENT_CATEGORIES.WORKFLOW);
    setSaving(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      const { data: rejectedStatus } = await supabase
        .from('report_statuses')
        .select('id')
        .eq('status_type', 'rejected')
        .maybeSingle();

      const { data: draftStatus } = await supabase
        .from('report_statuses')
        .select('id')
        .eq('status_type', 'draft')
        .maybeSingle();

      if (!rejectedStatus) throw new Error('Rejected status not found');

      await verifiedUpdate({
        table: 'inspection_reports',
        update: {
          status_id: rejectedStatus.id,
          is_draft: true,
          manager_notes: managerNotes,
          rejection_reason: rejectionReason,
          reviewed_by: user.id,
          reviewed_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        },
        match: { id: reportId },
        verifyFields: ['status_id', 'is_draft', 'rejection_reason'],
        context: 'ManagerReportReview.handleReject',
      });

      logAudit({
        action: AUDIT_ACTIONS.REJECT,
        entityType: AUDIT_ENTITIES.INSPECTION_REPORT,
        entityId: reportId,
        entityLabel: report ? `${report.job_site_name} - ${report.month}` : reportId,
        details: { rejection_reason: rejectionReason, manager_notes: managerNotes || null },
        pageContext: 'review-report',
      });

      setShowRejectModal(false);
      log.info('Reject completed', { reportId }, EVENT_CATEGORIES.WORKFLOW);
      setSuccessMessage('Report has been rejected and sent back to the field technician for revisions.');
      setShowSuccessModal(true);
    } catch (error: any) {
      logEvent({
        severity: EVENT_SEVERITIES.ERROR,
        category: error?.name === 'RLSRejectionError' ? EVENT_CATEGORIES.RLS_REJECTION : EVENT_CATEGORIES.API_ERROR,
        message: `Failed to reject report: ${error?.message || 'Unknown error'}`,
        metadata: { reportId, componentName: 'ManagerReportReview', action: 'handleReject' },
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadPdf = async () => {
    log.info('PDF download initiated', { reportId }, EVENT_CATEGORIES.USER_ACTION);
    setDownloadingPdf(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error('Not authenticated');

      const res = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/generate-report-pdf`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${session.access_token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ reportId }),
        }
      );

      const data = await res.json();
      if (!data.success || !data.pdf_base64) {
        throw new Error(data.error || 'PDF generation failed');
      }

      const byteChars = atob(data.pdf_base64);
      const byteNumbers = new Array(byteChars.length);
      for (let i = 0; i < byteChars.length; i++) {
        byteNumbers[i] = byteChars.charCodeAt(i);
      }
      const blob = new Blob([new Uint8Array(byteNumbers)], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);

      const a = document.createElement('a');
      a.href = url;
      a.download = data.filename || 'inspection_report.pdf';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (error) {
      log.error('Failed to download PDF', { reportId, error: error instanceof Error ? error.message : String(error) }, EVENT_CATEGORIES.API_ERROR);
      alert('Failed to generate PDF. Please try again.');
    } finally {
      setDownloadingPdf(false);
    }
  };

  const handleExportExcel = () => {
    if (!report) return;
    log.info('Excel export initiated', { reportId }, EVENT_CATEGORIES.USER_ACTION);
    exportReportToExcel({
      report,
      jobSite,
      brandSettings,
      accountManager,
      controllers,
      controllerInspectionsData: controllerInspections,
      doubleCheckInspections,
      workCodes,
      doubleCheckWorkCodes,
    });
  };

  const handlePrintReport = () => {
    const originalTitle = document.title;
    document.title = ' ';
    window.print();
    document.title = originalTitle;
  };

  const toggleSection = (section: string) => {
    setExpandedSections(prev => {
      const next = new Set(prev);
      if (next.has(section)) {
        next.delete(section);
        log.debug('Section collapsed', { section }, EVENT_CATEGORIES.USER_ACTION);
      } else {
        next.add(section);
        log.debug('Section expanded', { section }, EVENT_CATEGORIES.USER_ACTION);
      }
      return next;
    });
  };

  const formatMonth = (monthString: string) => {
    const [year, month] = monthString.split('-');
    return new Date(parseInt(year), parseInt(month) - 1).toLocaleDateString('en-US', {
      month: 'long',
      year: 'numeric',
    });
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <p className="text-gray-600">Loading report for review...</p>
      </div>
    );
  }

  if (!report) {
    return (
      <div className="max-w-7xl mx-auto">
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-12 text-center">
          <AlertCircle size={48} className="mx-auto text-red-500 mb-4" />
          <h3 className="text-lg font-semibold text-theme-secondary mb-2">Report not found</h3>
          <button onClick={onBack} className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-semibold">
            Back to Reports
          </button>
        </div>
      </div>
    );
  }

  const isSubmitted = report.status?.status_type === 'submitted';
  const isApproved = report.status?.status_type === 'approved';

  const totalControllers = controllers.length;
  const totalZones = controllers.reduce((sum, c) => sum + c.zone_inspections.length, 0);
  const zonesWithIssues = controllers.reduce(
    (sum, c) =>
      sum +
      c.zone_inspections.filter(z => {
        if (z.issues && z.issues.length > 0) {
          return z.issues.some(issue => {
            const wc = workCodes.find(w => w.code === issue.work_code);
            return wc?.is_issue;
          });
        }
        return false;
      }).length,
    0
  );

  return (
    <div className="max-w-7xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <button
          onClick={onBack}
          className="flex items-center gap-2 text-gray-600 hover:text-gray-800 transition-colors"
        >
          <ArrowLeft size={20} />
          <span className="font-medium">Back to Reports</span>
        </button>
        <div className="flex items-center gap-2">
          <button
            onClick={handleExportExcel}
            className="p-2 bg-teal-600 text-white rounded-lg hover:bg-teal-700 transition-colors"
            title={t('viewer.exportExcel')}
          >
            <FileSpreadsheet size={18} />
          </button>
          <button
            onClick={handlePrintReport}
            className="p-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            title={t('viewer.printReport')}
          >
            <Printer size={18} />
          </button>
          {isSubmitted && (
            <>
              <button
                onClick={handleDownloadPdf}
                disabled={downloadingPdf}
                className="flex items-center gap-2 px-5 py-2.5 bg-slate-600 text-white rounded-lg hover:bg-slate-700 transition-colors font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {downloadingPdf ? <Loader2 size={18} className="animate-spin" /> : <Download size={18} />}
                {downloadingPdf ? 'Generating...' : 'Preview PDF'}
              </button>
              <button
                onClick={() => setShowRejectModal(true)}
                className="flex items-center gap-2 px-5 py-2.5 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors font-semibold"
              >
                <ThumbsDown size={18} />
                Reject
              </button>
              <button
                onClick={() => setShowApproveModal(true)}
                className="flex items-center gap-2 px-5 py-2.5 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors font-semibold"
              >
                <ThumbsUp size={18} />
                Approve
              </button>
            </>
          )}
        </div>
      </div>

      <div className="rounded-xl shadow-sm border border-gray-200 overflow-hidden mb-6" style={{ backgroundColor: styleSettings.body_background_color }}>
        <div className="text-white px-6 py-4 flex items-center justify-between" style={{ backgroundColor: styleSettings.header_color }}>
          <div className="flex items-center gap-3">
            <CheckCircle size={28} />
            <div>
              <h2 className="text-xl font-bold">Manager Review</h2>
              <p className="text-sm text-blue-100">{report.job_site_name}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-sm text-blue-100">{formatDate(report.created_at)}</span>
            {report.status && (
              <span
                className="inline-flex items-center px-3 py-1 text-xs font-semibold rounded text-white"
                style={{ backgroundColor: report.status.color }}
              >
                {report.status.label}
              </span>
            )}
          </div>
        </div>

        <div className="p-6">
          <div className="bg-gradient-to-r from-blue-50 to-slate-50 rounded-lg p-6 mb-6">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <p className="text-sm text-gray-600 font-medium">Property</p>
                <p className="text-base text-gray-900 font-semibold">{report.job_site_name}</p>
              </div>
              <div>
                <p className="text-sm text-gray-600 font-medium">Month</p>
                <p className="text-base text-gray-900">{formatMonth(report.month)}</p>
              </div>
              <div>
                <p className="text-sm text-gray-600 font-medium">Technicians</p>
                <p className="text-base text-gray-900">{report.technicians?.join(', ') || 'N/A'}</p>
              </div>
              {jobSite?.address && (
                <div>
                  <p className="text-sm text-gray-600 font-medium">Address</p>
                  <p className="text-base text-gray-900">{jobSite.address}</p>
                </div>
              )}
            </div>
            {accountManager && accountManager.name && (
              <div className="mt-4 pt-4 border-t border-blue-100 flex items-center gap-6">
                <div className="flex items-center gap-2">
                  <User size={14} className="text-blue-400" />
                  <span className="text-sm text-gray-600 font-medium">Account Manager:</span>
                  <span className="text-sm text-gray-900 font-semibold">{accountManager.name}</span>
                </div>
                {accountManager.email && (
                  <div className="flex items-center gap-1.5">
                    <Mail size={13} className="text-blue-400" />
                    <span className="text-sm text-gray-700">{accountManager.email}</span>
                  </div>
                )}
                {accountManager.phone && (
                  <span className="text-sm text-gray-500">{accountManager.phone}</span>
                )}
              </div>
            )}
            {report?.email_sent_at && report?.email_sent_to && (
              <div className="mt-3 flex items-center gap-2 text-sm text-green-700 bg-green-50 border border-green-200 rounded-lg px-3 py-2">
                <Mail size={14} />
                <span>
                  Emailed to <strong>{report.email_sent_to}</strong> on{' '}
                  {new Date(report.email_sent_at).toLocaleDateString('en-US', {
                    month: 'short', day: 'numeric', year: 'numeric',
                  })}
                </span>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-6">
            <div className="bg-white border-2 border-blue-200 rounded-lg p-3">
              <p className="text-xs text-gray-600 font-medium">Controllers</p>
              <p className="text-xl font-bold text-blue-600">{totalControllers}</p>
            </div>
            <div className="bg-white border-2 border-green-200 rounded-lg p-3">
              <p className="text-xs text-gray-600 font-medium">Total Zones</p>
              <p className="text-xl font-bold text-green-600">{totalZones}</p>
            </div>
            <div className="bg-white border-2 border-amber-200 rounded-lg p-3">
              <p className="text-xs text-gray-600 font-medium">Zone Issues</p>
              <p className="text-xl font-bold text-amber-600">{zonesWithIssues}</p>
            </div>
            <div className="bg-white border-2 border-cyan-200 rounded-lg p-3">
              <p className="text-xs text-gray-600 font-medium">Double Checks</p>
              <p className="text-xl font-bold text-cyan-600">{doubleCheckInspections.length}</p>
            </div>
          </div>
        </div>
      </div>

      {report.rejection_reason && report.status?.status_type !== 'rejected' && (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 mb-6">
          <p className="text-sm font-medium text-amber-800">Previous Rejection Reason:</p>
          <p className="text-sm text-amber-700 mt-1">{report.rejection_reason}</p>
        </div>
      )}

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 mb-6">
        <button
          onClick={() => toggleSection('notes')}
          className="w-full flex items-center justify-between p-4 hover:bg-gray-50 transition-colors"
        >
          <div className="flex items-center gap-3">
            <MessageSquare size={20} className="text-blue-600" />
            <h3 className="text-lg font-semibold text-theme-primary">Manager Notes</h3>
            <span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full font-medium">Private</span>
          </div>
          {expandedSections.has('notes') ? <ChevronDown size={20} /> : <ChevronRight size={20} />}
        </button>
        {expandedSections.has('notes') && (
          <div className="px-4 pb-4 border-t border-gray-100 pt-4">
            <p className="text-xs text-gray-500 mb-3">
              These notes are only visible to managers and admins. Field technicians cannot see this.
            </p>
            <textarea
              value={managerNotes}
              onChange={(e) => {
                setManagerNotes(e.target.value);
                setHasUnsavedChanges(true);
              }}
              rows={4}
              className="w-full border border-gray-300 rounded-lg px-4 py-3 text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-y"
              placeholder="Add private notes about this inspection report..."
            />
            <div className="flex items-center justify-end gap-2 mt-3">
              {hasUnsavedChanges && (
                <span className="text-xs text-amber-600 font-medium">Unsaved changes</span>
              )}
              <button
                onClick={handleSaveManagerNotes}
                disabled={saving || !hasUnsavedChanges}
                className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white text-sm rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors font-medium"
              >
                {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
                Save Notes
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 mb-6">
        <button
          onClick={() => toggleSection('controllers')}
          className="w-full flex items-center justify-between p-4 hover:bg-gray-50 transition-colors"
        >
          <h3 className="text-lg font-semibold text-theme-primary">Controller & Zone Inspections</h3>
          {expandedSections.has('controllers') ? <ChevronDown size={20} /> : <ChevronRight size={20} />}
        </button>
        {expandedSections.has('controllers') && (
          <div className="px-4 pb-4 space-y-4">
            {controllers.map((controller) => {
              const ci = controllerInspections.find(
                (i) => i.controller_id === controller.id
              );
              return (
                <div key={controller.id} className="border border-gray-200 rounded-lg overflow-hidden">
                  <div className="px-4 py-3 border-b border-gray-200" style={{ backgroundColor: styleSettings.controller_header_color }}>
                    <div className="flex items-center justify-between">
                      <div>
                        <h4 className="font-semibold text-gray-800 text-sm">
                          Controller {controller.controller_number}
                        </h4>
                        <p className="text-xs text-gray-600">
                          {controller.description} {controller.location && `- ${controller.location}`}
                        </p>
                      </div>
                      {ci && ci.failure_codes.length > 0 && (
                        <div className="text-xs">
                          <span className="font-medium text-gray-700">Codes: </span>
                          <span className="text-gray-600">{ci.failure_codes.join(', ')}</span>
                        </div>
                      )}
                    </div>
                    {ci && ci.notes && (
                      <div className="mt-2 flex items-start gap-2">
                        <p className="text-xs text-gray-600 italic flex-1">
                          <span className="font-medium not-italic">Tech Notes: </span>
                          {editingControllerNotes === ci.id ? (
                            <span className="block mt-1">
                              <input
                                type="text"
                                value={editingControllerNotesValue}
                                onChange={(e) => setEditingControllerNotesValue(e.target.value)}
                                className="w-full border border-gray-300 rounded px-2 py-1 text-xs"
                              />
                              <span className="flex gap-1 mt-1">
                                <button onClick={() => handleSaveControllerNotes(ci.id)} className="text-xs bg-blue-600 text-white px-2 py-0.5 rounded hover:bg-blue-700">Save</button>
                                <button onClick={() => { setEditingControllerNotes(null); log.debug('Edit controller notes cancelled', { inspectionId: ci.id }, EVENT_CATEGORIES.USER_ACTION); }} className="text-xs bg-gray-200 text-gray-700 px-2 py-0.5 rounded hover:bg-gray-300">Cancel</button>
                              </span>
                            </span>
                          ) : (
                            <>
                              {ci.notes}
                              {isSubmitted && (
                                <button
                                  onClick={() => {
                                    setEditingControllerNotes(ci.id);
                                    setEditingControllerNotesValue(ci.notes);
                                    log.debug('Edit controller notes started', { inspectionId: ci.id }, EVENT_CATEGORIES.USER_ACTION);
                                  }}
                                  className="ml-2 text-blue-500 hover:text-blue-700 inline-flex items-center"
                                >
                                  <Pencil size={12} />
                                </button>
                              )}
                            </>
                          )}
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead className="border-b border-gray-200" style={{ backgroundColor: styleSettings.table_header_color }}>
                        <tr>
                          <th className="px-3 py-2 text-left font-semibold w-16" style={{ color: styleSettings.table_header_label_color }}>Zone</th>
                          <th className="px-3 py-2 text-left font-semibold w-20" style={{ color: styleSettings.table_header_label_color }}>Type</th>
                          <th className="px-3 py-2 text-left font-semibold w-20" style={{ color: styleSettings.table_header_label_color }}>Status</th>
                          <th className="px-3 py-2 text-left font-semibold" style={{ color: styleSettings.table_header_label_color }}>Work Codes</th>
                          <th className="px-3 py-2 text-left font-semibold" style={{ color: styleSettings.table_header_label_color }}>Notes</th>
                          <th className="px-3 py-2 text-left font-semibold w-16" style={{ color: styleSettings.table_header_label_color }}>Photos</th>
                          {isSubmitted && <th className="px-3 py-2 text-left font-semibold w-16" style={{ color: styleSettings.table_header_label_color }}></th>}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-100">
                        {controller.zone_inspections.map((zone) => {
                          const zoneWorkCodes =
                            zone.issues && zone.issues.length > 0
                              ? zone.issues.map((i) => i.work_code).join(', ')
                              : zone.work_codes;
                          const zoneNotes =
                            zone.issues && zone.issues.length > 0
                              ? zone.issues.map((i) => i.notes).filter(Boolean).join('; ')
                              : zone.notes || '';
                          const hasIssues =
                            zone.issues && zone.issues.length > 0
                              ? zone.issues.some((i) => {
                                  const wc = workCodes.find((w) => w.code === i.work_code);
                                  return wc?.is_issue;
                                })
                              : false;

                          const uniquePhotos = new Set<string>();
                          if (zone.issues && zone.issues.length > 0) {
                            zone.issues.forEach((i) => i.photo_urls.forEach((u) => uniquePhotos.add(u)));
                          } else if (zone.photo_urls) {
                            zone.photo_urls.forEach((u) => uniquePhotos.add(u));
                          }

                          return (
                            <tr key={zone.id} className="hover:bg-gray-50">
                              <td className="px-3 py-2 font-medium text-blue-700">{zone.zone_number}</td>
                              <td className="px-3 py-2 text-gray-600 uppercase">{zone.type}</td>
                              <td className="px-3 py-2">
                                {hasIssues ? (
                                  <span className="inline-flex items-center gap-1 text-amber-600">
                                    <AlertCircle size={12} />
                                    <span>Issue</span>
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 text-green-600">
                                    <CheckCircle size={12} />
                                    <span>OK</span>
                                  </span>
                                )}
                              </td>
                              <td className="px-3 py-2">
                                <span className={hasIssues ? 'text-amber-700' : 'text-green-700'}>
                                  {zoneWorkCodes}
                                </span>
                              </td>
                              <td className="px-3 py-2 max-w-xs">
                                {zone.issues && zone.issues.length > 0 ? (
                                  <div className="space-y-1">
                                    {zone.issues.map((issue) => (
                                      <div key={issue.id} className="text-xs">
                                        {editingZoneIssue === issue.id ? (
                                          <div className="flex items-center gap-1">
                                            <input
                                              type="text"
                                              value={editingZoneIssueNotes}
                                              onChange={(e) => setEditingZoneIssueNotes(e.target.value)}
                                              className="flex-1 border border-gray-300 rounded px-2 py-0.5 text-xs"
                                            />
                                            <button onClick={() => handleSaveZoneIssueNotes(issue.id)} className="text-xs bg-blue-600 text-white px-1.5 py-0.5 rounded hover:bg-blue-700">
                                              <CheckCircle size={12} />
                                            </button>
                                            <button onClick={() => { setEditingZoneIssue(null); log.debug('Edit zone issue notes cancelled', { issueId: issue.id }, EVENT_CATEGORIES.USER_ACTION); }} className="text-xs bg-gray-200 text-gray-700 px-1.5 py-0.5 rounded hover:bg-gray-300">
                                              <X size={12} />
                                            </button>
                                          </div>
                                        ) : (
                                          <span className="text-gray-600 italic">
                                            {issue.notes || '—'}
                                          </span>
                                        )}
                                      </div>
                                    ))}
                                  </div>
                                ) : (
                                  <span className="text-gray-600 italic">{zoneNotes || '—'}</span>
                                )}
                              </td>
                              <td className="px-3 py-2">
                                {uniquePhotos.size > 0 && (
                                  <span className="inline-flex items-center gap-1 text-teal-600">
                                    <Camera size={12} />
                                    <span>{uniquePhotos.size}</span>
                                  </span>
                                )}
                              </td>
                              {isSubmitted && (
                                <td className="px-3 py-2">
                                  {zone.issues && zone.issues.length > 0 && (
                                    <button
                                      onClick={() => {
                                        const firstIssue = zone.issues![0];
                                        setEditingZoneIssue(firstIssue.id);
                                        setEditingZoneIssueNotes(firstIssue.notes);
                                        log.debug('Edit zone issue notes started', { issueId: firstIssue.id, zoneNumber: zone.zone_number }, EVENT_CATEGORIES.USER_ACTION);
                                      }}
                                      className="text-blue-500 hover:text-blue-700"
                                      title="Edit notes"
                                    >
                                      <Pencil size={14} />
                                    </button>
                                  )}
                                </td>
                              )}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {controller.zone_inspections.some(
                    (z) =>
                      (z.issues && z.issues.some((i) => i.photo_urls.length > 0)) ||
                      z.photo_urls.length > 0
                  ) && (
                    <div className="px-3 py-3 bg-gray-50 border-t border-gray-200">
                      <h5 className="text-sm font-semibold text-gray-800 mb-3">Zone Photos</h5>
                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                        {controller.zone_inspections.flatMap((zone) => {
                          const photos: string[] = [];
                          if (zone.issues && zone.issues.length > 0) {
                            zone.issues.forEach((i) => i.photo_urls.forEach((u) => photos.push(u)));
                          } else if (zone.photo_urls) {
                            photos.push(...zone.photo_urls);
                          }
                          return [...new Set(photos)].map((url, idx) => (
                            <div key={`${zone.id}-${idx}`} className="border border-gray-200 rounded-lg p-2 bg-white">
                              <p className="text-xs font-medium text-gray-700 mb-1">Zone {zone.zone_number}</p>
                              <img
                                src={url}
                                alt={`Zone ${zone.zone_number}`}
                                className="w-full h-32 object-cover rounded cursor-pointer hover:opacity-90 transition-opacity"
                                onClick={() => window.open(url, '_blank')}
                              />
                            </div>
                          ));
                        })}
                      </div>
                    </div>
                  )}

                  {ci && ci.photo_urls && ci.photo_urls.length > 0 && (
                    <div className="px-3 py-3 bg-amber-50 border-t border-amber-200">
                      <h5 className="text-sm font-semibold text-amber-800 mb-3">Controller Error Photos</h5>
                      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                        {ci.photo_urls.map((url, idx) => (
                          <div key={idx} className="border border-amber-200 rounded-lg p-2 bg-white">
                            <p className="text-xs font-medium text-amber-700 mb-1">Error Photo {idx + 1}</p>
                            <img
                              src={url}
                              alt={`Controller ${controller.controller_number} error photo ${idx + 1}`}
                              className="w-full h-32 object-cover rounded cursor-pointer hover:opacity-90 transition-opacity"
                              onClick={() => window.open(url, '_blank')}
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {doubleCheckInspections.length > 0 && (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 mb-6">
          <button
            onClick={() => toggleSection('doublechecks')}
            className="w-full flex items-center justify-between p-4 hover:bg-gray-50 transition-colors"
          >
            <h3 className="text-lg font-semibold text-theme-primary">Double Check Inspections</h3>
            {expandedSections.has('doublechecks') ? <ChevronDown size={20} /> : <ChevronRight size={20} />}
          </button>
          {expandedSections.has('doublechecks') && (
            <div className="px-4 pb-4">
              <div className="border border-gray-200 rounded-lg overflow-hidden">
                <table className="w-full text-xs">
                  <thead className="border-b border-gray-200" style={{ backgroundColor: styleSettings.table_header_color }}>
                    <tr>
                      <th className="px-3 py-2 text-left font-semibold" style={{ color: styleSettings.table_header_label_color }}>Description</th>
                      <th className="px-3 py-2 text-left font-semibold w-20" style={{ color: styleSettings.table_header_label_color }}>Size</th>
                      <th className="px-3 py-2 text-left font-semibold w-20" style={{ color: styleSettings.table_header_label_color }}>Status</th>
                      <th className="px-3 py-2 text-left font-semibold" style={{ color: styleSettings.table_header_label_color }}>Failure Codes / Notes</th>
                      <th className="px-3 py-2 text-left font-semibold w-16" style={{ color: styleSettings.table_header_label_color }}>Photos</th>
                      {isSubmitted && <th className="px-3 py-2 text-left font-semibold w-16" style={{ color: styleSettings.table_header_label_color }}></th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {doubleCheckInspections.map((dc) => {
                      const hasIssues =
                        dc.failure_codes.length > 0 &&
                        dc.failure_codes.some((code) => {
                          const wc = doubleCheckWorkCodes.find((w) => w.code === code);
                          return wc?.is_issue;
                        });
                      return (
                        <tr key={dc.id} className="hover:bg-gray-50">
                          <td className="px-3 py-2 font-medium text-gray-800">{dc.description}</td>
                          <td className="px-3 py-2 text-gray-600">{dc.size}"</td>
                          <td className="px-3 py-2">
                            {hasIssues ? (
                              <span className="inline-flex items-center gap-1 text-red-600">
                                <AlertCircle size={12} />
                                <span>Issue</span>
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-green-600">
                                <CheckCircle size={12} />
                                <span>OK</span>
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-2">
                            <div>
                              <span className={hasIssues ? 'text-red-700' : 'text-green-700'}>
                                {dc.failure_codes.join(', ') || 'No Issues'}
                              </span>
                              {editingDCNotes === dc.id ? (
                                <div className="flex items-center gap-1 mt-1">
                                  <input
                                    type="text"
                                    value={editingDCNotesValue}
                                    onChange={(e) => setEditingDCNotesValue(e.target.value)}
                                    className="flex-1 border border-gray-300 rounded px-2 py-0.5 text-xs"
                                  />
                                  <button onClick={() => handleSaveDCNotes(dc.id)} className="text-xs bg-blue-600 text-white px-1.5 py-0.5 rounded hover:bg-blue-700">
                                    <CheckCircle size={12} />
                                  </button>
                                  <button onClick={() => { setEditingDCNotes(null); log.debug('Edit DC notes cancelled', { inspectionId: dc.id }, EVENT_CATEGORIES.USER_ACTION); }} className="text-xs bg-gray-200 text-gray-700 px-1.5 py-0.5 rounded hover:bg-gray-300">
                                    <X size={12} />
                                  </button>
                                </div>
                              ) : (
                                dc.notes && (
                                  <span className="text-gray-600 italic ml-1">({dc.notes})</span>
                                )
                              )}
                            </div>
                          </td>
                          <td className="px-3 py-2">
                            {dc.photo_urls.length > 0 && (
                              <span className="inline-flex items-center gap-1 text-teal-600">
                                <Camera size={12} />
                                <span>{dc.photo_urls.length}</span>
                              </span>
                            )}
                          </td>
                          {isSubmitted && (
                            <td className="px-3 py-2">
                              <button
                                onClick={() => {
                                  setEditingDCNotes(dc.id);
                                  setEditingDCNotesValue(dc.notes);
                                  log.debug('Edit DC notes started', { inspectionId: dc.id, description: dc.description }, EVENT_CATEGORIES.USER_ACTION);
                                }}
                                className="text-blue-500 hover:text-blue-700"
                                title="Edit notes"
                              >
                                <Pencil size={14} />
                              </button>
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {doubleCheckInspections.some((dc) => dc.photo_urls.length > 0) && (
                <div className="mt-4">
                  <h5 className="text-sm font-semibold text-gray-800 mb-3">Double Check Photos</h5>
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                    {doubleCheckInspections.flatMap((dc) =>
                      dc.photo_urls.map((url, idx) => (
                        <div key={`${dc.id}-${idx}`} className="border border-gray-200 rounded-lg p-2 bg-white">
                          <p className="text-xs font-medium text-gray-700 mb-1">{dc.description}</p>
                          <img
                            src={url}
                            alt={dc.description}
                            className="w-full h-32 object-cover rounded cursor-pointer hover:opacity-90 transition-opacity"
                            onClick={() => window.open(url, '_blank')}
                          />
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {isSubmitted && (
        <div className="flex items-center justify-end gap-2 mb-8">
          <button
            onClick={handleExportExcel}
            className="p-2.5 bg-teal-600 text-white rounded-lg hover:bg-teal-700 transition-colors"
            title={t('viewer.exportExcel')}
          >
            <FileSpreadsheet size={18} />
          </button>
          <button
            onClick={handlePrintReport}
            className="p-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            title={t('viewer.printReport')}
          >
            <Printer size={18} />
          </button>
          <button
            onClick={handleDownloadPdf}
            disabled={downloadingPdf}
            className="flex items-center gap-2 px-6 py-3 bg-slate-600 text-white rounded-lg hover:bg-slate-700 transition-colors font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {downloadingPdf ? <Loader2 size={18} className="animate-spin" /> : <Download size={18} />}
            {downloadingPdf ? 'Generating...' : 'Preview PDF'}
          </button>
          <button
            onClick={() => setShowRejectModal(true)}
            className="flex items-center gap-2 px-6 py-3 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors font-semibold"
          >
            <ThumbsDown size={18} />
            Reject Report
          </button>
          <button
            onClick={() => setShowApproveModal(true)}
            className="flex items-center gap-2 px-6 py-3 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors font-semibold"
          >
            <ThumbsUp size={18} />
            Approve Report
          </button>
        </div>
      )}

      <ConfirmModal
        isOpen={showApproveModal}
        title={t('review.approveTitle', 'Approve Report')}
        message={t('review.approveMessage', 'Are you sure you want to approve this inspection report? Once approved, it will be available for download by account managers.')}
        confirmText={emailSending ? t('review.sendingEmail', 'Sending report email...') : t('review.approve', 'Approve')}
        cancelText={t('common:cancel', 'Cancel')}
        variant="success"
        onConfirm={handleApprove}
        onCancel={() => setShowApproveModal(false)}
        isLoading={saving || emailSending}
        loadingText={emailSending ? t('review.sendingEmail', 'Sending report email...') : t('review.approving', 'Approving...')}
      >
        {accountManager?.email && (
          <label className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg cursor-pointer select-none hover:bg-gray-100 transition-colors">
            <input
              type="checkbox"
              checked={sendEmailOnApprove}
              onChange={(e) => setSendEmailOnApprove(e.target.checked)}
              className="w-4 h-4 rounded border-gray-300 text-green-600 focus:ring-green-500"
            />
            <div className="flex items-center gap-2 min-w-0">
              <Mail size={16} className="text-gray-500 flex-shrink-0" />
              <span className="text-sm text-gray-700">
                {t('review.emailAccountManager', 'Email report to account manager')}
                <span className="text-gray-500 ml-1">({accountManager.email})</span>
              </span>
            </div>
          </label>
        )}
      </ConfirmModal>

      {showRejectModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full">
            <div className="p-6">
              <div className="flex items-start gap-4">
                <div className="flex-shrink-0 w-12 h-12 rounded-full bg-red-100 flex items-center justify-center">
                  <ThumbsDown className="text-red-600" size={24} />
                </div>
                <div className="flex-1">
                  <h3 className="text-lg font-semibold text-theme-primary mb-2">Reject Report</h3>
                  <p className="text-gray-600 text-sm mb-4">
                    Please provide a reason for rejection. The field technician will see this and can make corrections before resubmitting.
                  </p>
                  <textarea
                    value={rejectionReason}
                    onChange={(e) => setRejectionReason(e.target.value)}
                    rows={4}
                    className="w-full border border-gray-300 rounded-lg px-4 py-3 text-sm focus:ring-2 focus:ring-red-500 focus:border-transparent resize-y"
                    placeholder="Describe what needs to be corrected..."
                    autoFocus
                  />
                </div>
              </div>
            </div>
            <div className="px-6 py-4 bg-gray-50 rounded-b-xl flex items-center justify-end gap-3">
              <button
                onClick={() => {
                  setShowRejectModal(false);
                  setRejectionReason('');
                }}
                disabled={saving}
                className="px-4 py-2 text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors font-medium"
              >
                Cancel
              </button>
              <button
                onClick={handleReject}
                disabled={saving || !rejectionReason.trim()}
                className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors font-medium flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {saving && <Loader2 className="animate-spin" size={18} />}
                {saving ? 'Rejecting...' : 'Reject Report'}
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={showSuccessModal}
        title="Success"
        message={successMessage}
        confirmText="OK"
        variant="success"
        onConfirm={() => {
          setShowSuccessModal(false);
          if (successMessage.includes('approved')) {
            onApproved?.();
          }
          onBack();
        }}
        onCancel={() => {
          setShowSuccessModal(false);
          onBack();
        }}
      />
    </div>
  );
}
