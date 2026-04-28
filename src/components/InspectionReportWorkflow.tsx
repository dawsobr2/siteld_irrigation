import { useState, useEffect, useCallback } from 'react';
import { ChevronLeft, Save, Send, Settings2 } from 'lucide-react';
import { InspectionMapButton } from './InspectionMapModal';
import { useTranslation } from 'react-i18next';
import { supabase } from '../lib/supabase';
import { ControllerInspectionForm } from './ControllerInspectionForm';
import { DoubleCheckInspectionForm } from './DoubleCheckInspectionForm';
import { ZonesInspectionForm } from './ZonesInspectionForm';
import { JobSiteDevices } from './JobSiteDevices';
import { ConfirmModal, type ErrorContext } from './ConfirmModal';
import { InspectionSummaryModal } from './InspectionSummaryModal';
import { InspectionReportValidationError, type ValidationErrorItem } from './InspectionReportValidationError';
import { ReportStatus } from '../types/inspection';
import { logAudit, AUDIT_ACTIONS, AUDIT_ENTITIES } from '../lib/auditLog';
import { createLogger, logEvent, EVENT_SEVERITIES, EVENT_CATEGORIES } from '../lib/eventLog';
import { verifiedUpdate } from '../lib/verifiedMutation';

interface WorkCodeTranslation {
  work_code_id: string;
  locale: string;
  translated_code: string;
  translated_description: string;
}

interface InspectionReportWorkflowProps {
  jobSiteId: string;
  jobSiteName: string;
  reportId?: string;
  onBack: () => void;
}

const log = createLogger('InspectionReportWorkflow');

type InspectionTab = 'controllers' | 'doublechecks' | 'zones' | 'manage';

interface ControllerData {
  id: string;
  name: string;
  controller_number: number;
  location: string;
  photo_url: string | null;
  zones: Array<{
    id: string;
    zone_number: number;
    type: string;
    location: string;
  }>;
}

interface DoubleCheckData {
  id: string;
  description: string;
  size: number;
  photo_url: string | null;
}

interface ControllerInspection {
  controller_id: string;
  failure_codes: string[];
  notes: string;
  photo_urls: string[];
}

interface DoubleCheckInspection {
  doublecheck_id: string;
  failure_codes: string[];
  notes: string;
  photo_urls: string[];
}

interface ZoneIssueEntry {
  tempId: string;
  work_code: string;
  notes: string;
  photo_urls: string[];
}

interface ZoneInspection {
  zone_id: string;
  issues: ZoneIssueEntry[];
}

export function InspectionReportWorkflow({
  jobSiteId,
  jobSiteName,
  reportId,
  onBack,
}: InspectionReportWorkflowProps) {
  const { i18n } = useTranslation();
  const [currentTab, setCurrentTab] = useState<InspectionTab>('controllers');
  const [loading, setLoading] = useState(true);

  const [controllers, setControllers] = useState<ControllerData[]>([]);
  const [doubleChecks, setDoubleChecks] = useState<DoubleCheckData[]>([]);
  const [controllerFailureCodes, setControllerFailureCodes] = useState<any[]>([]);
  const [doublecheckFailureCodes, setDoublecheckFailureCodes] = useState<any[]>([]);
  const [workCodes, setWorkCodes] = useState<any[]>([]);
  const [reportStatuses, setReportStatuses] = useState<ReportStatus[]>([]);
  const [translations, setTranslations] = useState<WorkCodeTranslation[]>([]);

  const [controllerInspections, setControllerInspections] = useState<ControllerInspection[]>([]);
  const [doublecheckInspections, setDoublecheckInspections] = useState<DoubleCheckInspection[]>([]);
  const [zoneInspections, setZoneInspections] = useState<ZoneInspection[]>([]);

  const [expandedControllers, setExpandedControllers] = useState<Set<string>>(new Set());
  const [expandedDoubleChecks, setExpandedDoubleChecks] = useState<Set<string>>(new Set());
  const [expandedZoneControllers, setExpandedZoneControllers] = useState<Set<string>>(new Set());
  const [expandedZones, setExpandedZones] = useState<Set<string>>(new Set());

  const [devicesChanged, setDevicesChanged] = useState(false);

  const [isSaving, setIsSaving] = useState(false);
  const [showSummaryModal, setShowSummaryModal] = useState(false);
  const [showSaveDraftModal, setShowSaveDraftModal] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [errorCtx, setErrorCtx] = useState<ErrorContext | undefined>(undefined);
  const [validationErrors, setValidationErrors] = useState<ValidationErrorItem[]>([]);

  useEffect(() => {
    loadInspectionData();
    if (reportId) {
      loadExistingReport();
    }
  }, [jobSiteId, reportId]);

  useEffect(() => {
    const loadTranslations = async () => {
      if (i18n.language === 'en') {
        log.debug('Skipping translations load for English locale', { locale: i18n.language }, EVENT_CATEGORIES.DATA_LOAD);
        setTranslations([]);
        return;
      }
      log.debug('loadTranslations started', { locale: i18n.language }, EVENT_CATEGORIES.DATA_LOAD);
      const { data } = await supabase
        .from('work_code_translations')
        .select('work_code_id, locale, translated_code, translated_description')
        .eq('locale', i18n.language);
      setTranslations(data || []);
      log.debug('loadTranslations completed', { locale: i18n.language, translationsCount: data?.length ?? 0 }, EVENT_CATEGORIES.DATA_LOAD);
    };
    loadTranslations();
  }, [i18n.language]);

  const loadInspectionData = async () => {
    log.debug('loadInspectionData started', { jobSiteId }, EVENT_CATEGORIES.DATA_LOAD);
    setLoading(true);
    try {
      const [controllersRes, doubleChecksRes, controllerCodesRes, doublecheckCodesRes, workCodesRes, statusesRes] = await Promise.all([
        supabase
          .from('controllers')
          .select('*, zones(*)')
          .eq('job_site_id', jobSiteId)
          .order('controller_number'),
        supabase
          .from('double_checks')
          .select('*')
          .eq('job_site_id', jobSiteId)
          .order('description'),
        supabase
          .from('work_codes_system')
          .select('*, work_code_types!inner(type_name)')
          .eq('work_code_types.type_name', 'Controller')
          .order('code'),
        supabase
          .from('work_codes_system')
          .select('*, work_code_types!inner(type_name)')
          .eq('work_code_types.type_name', 'DoubleCheck')
          .order('code'),
        supabase
          .from('work_codes_system')
          .select('*, work_code_types!inner(type_name)')
          .eq('work_code_types.type_name', 'Zone')
          .order('code'),
        supabase
          .from('report_statuses')
          .select('*')
          .order('order_index'),
      ]);

      if (controllersRes.data) {
        const formattedControllers = controllersRes.data.map(c => ({
          ...c,
          zones: (c.zones || []).sort((a: any, b: any) => a.zone_number - b.zone_number),
        }));
        setControllers(formattedControllers);
        setExpandedControllers(new Set(formattedControllers.map(c => c.id)));
        setExpandedZoneControllers(new Set());
        setExpandedZones(new Set());
      }

      if (doubleChecksRes.data) {
        setDoubleChecks(doubleChecksRes.data);
        setExpandedDoubleChecks(new Set(doubleChecksRes.data.map(dc => dc.id)));
      }
      if (controllerCodesRes.data) setControllerFailureCodes(controllerCodesRes.data);
      if (doublecheckCodesRes.data) setDoublecheckFailureCodes(doublecheckCodesRes.data);
      if (workCodesRes.data) setWorkCodes(workCodesRes.data);
      if (statusesRes.data) setReportStatuses(statusesRes.data);

      log.info('loadInspectionData completed', {
        jobSiteId,
        controllersCount: controllersRes.data?.length ?? 0,
        doubleChecksCount: doubleChecksRes.data?.length ?? 0,
        controllerCodesCount: controllerCodesRes.data?.length ?? 0,
        doublecheckCodesCount: doublecheckCodesRes.data?.length ?? 0,
        workCodesCount: workCodesRes.data?.length ?? 0,
        statusesCount: statusesRes.data?.length ?? 0,
      }, EVENT_CATEGORIES.DATA_LOAD);
    } catch (error) {
      log.error('Failed to load inspection data', { jobSiteId, error: error instanceof Error ? error.message : String(error) }, EVENT_CATEGORIES.API_ERROR);
      setErrorMessage('Failed to load inspection data. Please try again.');
      setErrorCtx({ error, componentName: 'InspectionReportWorkflow', action: 'loadInspectionData', pageContext: 'inspection-form' });
    } finally {
      setLoading(false);
    }
  };

  const loadExistingReport = async () => {
    if (!reportId) return;

    log.debug('loadExistingReport started', { reportId, jobSiteId }, EVENT_CATEGORIES.DATA_LOAD);
    try {
      const [controllerInspRes, doublecheckInspRes, zoneInspRes] = await Promise.all([
        supabase
          .from('controller_inspections')
          .select('*')
          .eq('report_id', reportId),
        supabase
          .from('doublecheck_inspections')
          .select('*')
          .eq('report_id', reportId),
        supabase
          .from('zone_inspections')
          .select(`
            *,
            zone_issues(*)
          `)
          .eq('report_id', reportId),
      ]);

      if (controllerInspRes.data) {
        setControllerInspections(controllerInspRes.data.map(ci => ({
          controller_id: ci.controller_id,
          failure_codes: ci.failure_codes || [],
          notes: ci.notes || '',
          photo_urls: ci.photo_urls || [],
        })));
      }

      if (doublecheckInspRes.data) {
        setDoublecheckInspections(doublecheckInspRes.data.map(di => ({
          doublecheck_id: di.doublecheck_id,
          failure_codes: di.failure_codes || [],
          notes: di.notes || '',
          photo_urls: di.photo_urls || [],
        })));
      }

      if (zoneInspRes.data) {
        const groupedZoneInspections = zoneInspRes.data.reduce((acc: { [key: string]: ZoneInspection }, zi) => {
          const dbIssues = (zi.zone_issues || []) as any[];
          const issueEntries: ZoneIssueEntry[] = dbIssues.map((issue: any) => ({
            tempId: issue.id || `issue-${Date.now()}-${Math.random().toString(36).slice(2)}`,
            work_code: issue.work_code,
            notes: issue.notes || '',
            photo_urls: issue.photo_urls || [],
          }));

          acc[zi.zone_id] = {
            zone_id: zi.zone_id,
            issues: issueEntries,
          };

          return acc;
        }, {});

        setZoneInspections(Object.values(groupedZoneInspections));
      }

      log.info('loadExistingReport completed', {
        reportId,
        controllerInspectionsCount: controllerInspRes.data?.length ?? 0,
        doublecheckInspectionsCount: doublecheckInspRes.data?.length ?? 0,
        zoneInspectionsCount: zoneInspRes.data?.length ?? 0,
      }, EVENT_CATEGORIES.DATA_LOAD);
    } catch (error) {
      log.error('Failed to load existing report', { reportId, jobSiteId, error: error instanceof Error ? error.message : String(error) }, EVENT_CATEGORIES.API_ERROR);
      setErrorMessage('Failed to load existing report data. Please try again.');
      setErrorCtx({ error, componentName: 'InspectionReportWorkflow', action: 'loadExistingReport', pageContext: 'inspection-form' });
    }
  };

  const handleDevicesChanged = useCallback(() => {
    log.info('Devices changed, reload pending on tab switch', { jobSiteId }, EVENT_CATEGORIES.WORKFLOW);
    setDevicesChanged(true);
  }, []);

  const handleTabChange = useCallback((tab: InspectionTab) => {
    log.debug('Tab change requested', { fromTab: currentTab, toTab: tab }, EVENT_CATEGORIES.NAVIGATION);
    if (currentTab === 'manage' && tab !== 'manage' && devicesChanged) {
      log.info('Reloading data after device changes on tab switch', { fromTab: currentTab, toTab: tab, reportId }, EVENT_CATEGORIES.WORKFLOW);
      loadInspectionData();
      if (reportId) {
        loadExistingReport();
      }
      setDevicesChanged(false);
    }
    setCurrentTab(tab);
  }, [currentTab, devicesChanged, reportId]);

  const validateInspection = () => {
    log.debug('validateInspection started', {
      controllersCount: controllers.length,
      doubleChecksCount: doubleChecks.length,
      controllerInspectionsCount: controllerInspections.length,
      doublecheckInspectionsCount: doublecheckInspections.length,
      zoneInspectionsCount: zoneInspections.length,
    }, EVENT_CATEGORIES.VALIDATION_ERROR);
    const validationErrors: ValidationErrorItem[] = [];

    // Check that all controllers have been inspected with failure codes
    const inspectedControllerIds = new Set(
      controllerInspections
        .filter(ci => ci.failure_codes && ci.failure_codes.length > 0)
        .map(ci => ci.controller_id)
    );
    const uninspectedControllers = controllers.filter(c => !inspectedControllerIds.has(c.id));
    if (uninspectedControllers.length > 0) {
      uninspectedControllers.forEach(controller => {
        validationErrors.push({
          message: `Controller #${controller.controller_number} (${controller.location}): Not inspected. Please add failure codes.`,
          deviceType: 'controller',
          deviceId: controller.id,
        });
      });
    }

    // Check that all double checks have been inspected with failure codes
    const inspectedDoubleCheckIds = new Set(
      doublecheckInspections
        .filter(di => di.failure_codes && di.failure_codes.length > 0)
        .map(di => di.doublecheck_id)
    );
    const uninspectedDoubleChecks = doubleChecks.filter(dc => !inspectedDoubleCheckIds.has(dc.id));
    if (uninspectedDoubleChecks.length > 0) {
      uninspectedDoubleChecks.forEach(dc => {
        validationErrors.push({
          message: `Double Check (${dc.size}" - ${dc.description}): Not inspected. Please add failure codes.`,
          deviceType: 'doublecheck',
          deviceId: dc.id,
        });
      });
    }

    const allZones = controllers.flatMap(c => c.zones.map(z => ({ ...z, controllerId: c.id })));
    const zonesWithValidWorkCodes = new Set(
      zoneInspections
        .filter(zi => zi.issues && zi.issues.length > 0 && zi.issues.every(issue => issue.work_code && issue.work_code.trim().length > 0))
        .map(zi => zi.zone_id)
    );
    const uninspectedZones = allZones.filter(z => !zonesWithValidWorkCodes.has(z.id));
    if (uninspectedZones.length > 0) {
      uninspectedZones.forEach(zone => {
        const controller = controllers.find(c => c.id === zone.controllerId);
        validationErrors.push({
          message: `Controller #${controller?.controller_number}, Zone #${zone.zone_number} (${zone.location}): Not inspected. Please add work codes.`,
          deviceType: 'zone',
          deviceId: zone.id,
          controllerId: zone.controllerId,
          zoneNumber: zone.zone_number,
        });
      });
    }

    controllerInspections.forEach(inspection => {
      const controller = controllers.find(c => c.id === inspection.controller_id);
      if (!controller) return;

      const hasIssues = inspection.failure_codes.some(code => {
        const fc = controllerFailureCodes.find(f => f.code === code);
        return fc?.is_issue;
      });

      if (hasIssues) {
        const hasNotes = inspection.notes && inspection.notes.trim().length > 0;
        if (!hasNotes) {
          validationErrors.push({
            message: `Controller #${controller.controller_number}: Issues found but no notes provided. Please add notes describing the problem.`,
            deviceType: 'controller',
            deviceId: inspection.controller_id,
          });
        }
      }
    });

    doublecheckInspections.forEach(inspection => {
      const doubleCheck = doubleChecks.find(dc => dc.id === inspection.doublecheck_id);
      if (!doubleCheck) return;

      const hasIssues = inspection.failure_codes.some(code => {
        const fc = doublecheckFailureCodes.find(f => f.code === code);
        return fc?.is_issue;
      });

      if (hasIssues) {
        const hasNotes = inspection.notes && inspection.notes.trim().length > 0;

        if (!hasNotes) {
          validationErrors.push({
            message: `Double Check (${doubleCheck.size}" - ${doubleCheck.description}): Issues found but no notes provided. Please add notes describing the problem.`,
            deviceType: 'doublecheck',
            deviceId: inspection.doublecheck_id,
          });
        }
      }
    });

    zoneInspections.forEach(inspection => {
      const zone = controllers.flatMap(c => c.zones).find(z => z.id === inspection.zone_id);
      if (!zone) return;

      const controller = controllers.find(c => c.zones.some(z => z.id === inspection.zone_id));
      if (!controller) return;

      const hasIssues = inspection.issues.some(issue => {
        const wc = workCodes.find(w => w.code === issue.work_code);
        return wc?.is_issue;
      });

      if (hasIssues) {
        const issuesWithoutNotes = inspection.issues.filter(i => {
          const wc = workCodes.find(w => w.code === i.work_code);
          return wc?.is_issue && (!i.notes || i.notes.trim().length === 0);
        });

        if (issuesWithoutNotes.length > 0) {
          validationErrors.push({
            message: `Controller #${controller.controller_number}, Zone #${zone.zone_number}: Issues found but no notes provided. Please add notes describing the problem.`,
            deviceType: 'zone',
            deviceId: inspection.zone_id,
            controllerId: controller.id,
            zoneNumber: zone.zone_number,
          });
        }
      }
    });

    if (validationErrors.length > 0) {
      log.warn('Validation failed', { errorCount: validationErrors.length, errors: validationErrors.map(e => e.message) }, EVENT_CATEGORIES.VALIDATION_ERROR);
    } else {
      log.debug('validateInspection passed with no errors', undefined, EVENT_CATEGORIES.VALIDATION_ERROR);
    }

    return validationErrors;
  };

  const saveReport = async (isDraft: boolean) => {
    log.info('saveReport started', { isDraft, reportId, jobSiteId, jobSiteName }, EVENT_CATEGORIES.SAVE_OPERATION);
    setIsSaving(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('User not authenticated');

      const statusType = isDraft ? 'draft' : 'submitted';
      const status = reportStatuses.find(s => s.status_type === statusType);
      if (!status) throw new Error(`Status '${statusType}' not found`);

      let reportData;

      if (reportId) {
        log.debug('Updating existing report', { reportId, statusType, statusId: status.id }, EVENT_CATEGORIES.SAVE_OPERATION);
        await verifiedUpdate({
          table: 'inspection_reports',
          update: {
            is_draft: isDraft,
            status_id: status.id,
            rejection_reason: isDraft ? undefined : '',
            updated_at: new Date().toISOString(),
          },
          match: { id: reportId },
          verifyFields: ['status_id', 'is_draft'],
          context: 'InspectionReportWorkflow.saveReport.update',
        });

        const { data, error: refetchError } = await supabase
          .from('inspection_reports')
          .select('*')
          .eq('id', reportId)
          .single();
        if (refetchError || !data) throw refetchError;
        reportData = data;

        log.debug('Clearing previous inspection data before re-insert', { reportId }, EVENT_CATEGORIES.SAVE_OPERATION);
        await Promise.all([
          supabase.from('controller_inspections').delete().eq('report_id', reportId),
          supabase.from('doublecheck_inspections').delete().eq('report_id', reportId),
          supabase.from('zone_inspections').delete().eq('report_id', reportId),
        ]);
      } else {
        log.debug('Creating new report', { jobSiteId, statusType, statusId: status.id }, EVENT_CATEGORIES.SAVE_OPERATION);
        const { data, error: reportError } = await supabase
          .from('inspection_reports')
          .insert({
            job_site_id: jobSiteId,
            job_site_name: jobSiteName,
            month: new Date().toISOString().slice(0, 7),
            user_id: user.id,
            is_draft: isDraft,
            status_id: status.id,
          })
          .select()
          .single();

        if (reportError || !data) throw reportError;
        reportData = data;
        log.debug('New report created', { newReportId: reportData.id }, EVENT_CATEGORIES.SAVE_OPERATION);
      }

      const controllerInspectionsToInsert = controllerInspections.map(ci => {
        const controller = controllers.find(c => c.id === ci.controller_id);
        return {
          report_id: reportData.id,
          controller_id: ci.controller_id,
          controller_number: controller?.controller_number,
          controller_description: controller?.name || '',
          controller_location: controller?.location || '',
          failure_codes: ci.failure_codes,
          notes: ci.notes,
          photo_urls: ci.photo_urls,
        };
      });

      if (controllerInspectionsToInsert.length > 0) {
        log.debug('Inserting controller inspections', { count: controllerInspectionsToInsert.length, reportId: reportData.id }, EVENT_CATEGORIES.SAVE_OPERATION);
        const { error: ciError } = await supabase
          .from('controller_inspections')
          .insert(controllerInspectionsToInsert);
        if (ciError) throw ciError;
      }

      const doublecheckInspectionsToInsert = doublecheckInspections.map(di => {
        const doubleCheck = doubleChecks.find(dc => dc.id === di.doublecheck_id);
        return {
          report_id: reportData.id,
          doublecheck_id: di.doublecheck_id,
          doublecheck_description: doubleCheck?.description || '',
          doublecheck_size: doubleCheck?.size,
          failure_codes: di.failure_codes,
          notes: di.notes,
          photo_urls: di.photo_urls,
        };
      });

      if (doublecheckInspectionsToInsert.length > 0) {
        log.debug('Inserting doublecheck inspections', { count: doublecheckInspectionsToInsert.length, reportId: reportData.id }, EVENT_CATEGORIES.SAVE_OPERATION);
        const { error: diError } = await supabase
          .from('doublecheck_inspections')
          .insert(doublecheckInspectionsToInsert);
        if (diError) throw diError;
      }

      log.debug('Inserting zone inspections', { count: zoneInspections.length, reportId: reportData.id }, EVENT_CATEGORIES.SAVE_OPERATION);
      for (const zoneInspection of zoneInspections) {
        const zone = controllers
          .flatMap(c => c.zones)
          .find(z => z.id === zoneInspection.zone_id);
        if (!zone) {
          log.warn('Zone not found during save, skipping', { zoneId: zoneInspection.zone_id, reportId: reportData.id }, EVENT_CATEGORIES.UNEXPECTED_STATE);
          continue;
        }

        const controller = controllers.find(c =>
          c.zones.some(z => z.id === zoneInspection.zone_id)
        );
        if (!controller) {
          log.warn('Controller not found for zone during save, skipping', { zoneId: zoneInspection.zone_id, reportId: reportData.id }, EVENT_CATEGORIES.UNEXPECTED_STATE);
          continue;
        }

        const { data: zoneInspData, error: ziError } = await supabase
          .from('zone_inspections')
          .insert({
            report_id: reportData.id,
            zone_id: zone.id,
            controller_id: controller.id,
            zone_number: zone.zone_number,
            type: zone.type,
            zone_type_name: zone.type,
          })
          .select()
          .single();

        if (ziError || !zoneInspData) throw ziError;

        if (zoneInspection.issues.length > 0) {
          const zoneIssuesToInsert = zoneInspection.issues.map(issue => ({
            zone_inspection_id: zoneInspData.id,
            work_code: issue.work_code,
            notes: issue.notes,
            photo_urls: issue.photo_urls,
          }));

          const { error: issueError } = await supabase
            .from('zone_issues')
            .insert(zoneIssuesToInsert);
          if (issueError) throw issueError;
        }
      }

      logAudit({
        action: isDraft
          ? (reportId ? AUDIT_ACTIONS.UPDATE : AUDIT_ACTIONS.CREATE)
          : AUDIT_ACTIONS.SUBMIT,
        entityType: AUDIT_ENTITIES.INSPECTION_REPORT,
        entityId: reportData.id,
        entityLabel: `${jobSiteName} - ${reportData.month}`,
        parentEntityType: AUDIT_ENTITIES.PROPERTY,
        parentEntityId: jobSiteId,
        parentEntityLabel: jobSiteName,
        details: {
          is_draft: isDraft,
          month: reportData.month,
          controller_inspections: controllerInspections.length,
          zone_inspections: zoneInspections.length,
          doublecheck_inspections: doublecheckInspections.length,
          zone_issues: zoneInspections.reduce((sum, zi) => sum + (zi.issues?.length || 0), 0),
        },
        pageContext: 'inspection-form',
      });

      log.info('saveReport completed successfully', {
        isDraft,
        reportId: reportData.id,
        jobSiteId,
        controllerInspectionsCount: controllerInspections.length,
        doublecheckInspectionsCount: doublecheckInspections.length,
        zoneInspectionsCount: zoneInspections.length,
        totalZoneIssues: zoneInspections.reduce((sum, zi) => sum + (zi.issues?.length || 0), 0),
      }, EVENT_CATEGORIES.SAVE_OPERATION);

      setShowSummaryModal(false);
      setShowSaveDraftModal(false);
      setSuccessMessage(isDraft ? 'Draft saved successfully!' : 'Inspection report submitted successfully!');
      setShowSuccessModal(true);
    } catch (error: any) {
      log.error(`Failed to save report: ${error?.message || 'Unknown error'}`, {
        reportId,
        jobSiteId,
        isDraft,
        errorName: error?.name,
        error: error instanceof Error ? error.message : String(error),
      }, error?.name === 'RLSRejectionError' ? EVENT_CATEGORIES.RLS_REJECTION : EVENT_CATEGORIES.API_ERROR);
      logEvent({
        severity: EVENT_SEVERITIES.ERROR,
        category: error?.name === 'RLSRejectionError' ? EVENT_CATEGORIES.RLS_REJECTION : EVENT_CATEGORIES.API_ERROR,
        message: `Failed to save report: ${error?.message || 'Unknown error'}`,
        metadata: { reportId, jobSiteId, isDraft, componentName: 'InspectionReportWorkflow', action: 'saveReport' },
      });
      setErrorMessage('Failed to save report. Please try again.');
      setErrorCtx({ error, componentName: 'InspectionReportWorkflow', action: 'saveReport', pageContext: 'inspection-form' });
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveDraft = () => {
    log.info('Save draft requested', { reportId, jobSiteId }, EVENT_CATEGORIES.USER_ACTION);
    setShowSaveDraftModal(true);
  };

  const handleErrorClick = (error: ValidationErrorItem) => {
    log.debug('Validation error clicked, navigating to device', { deviceType: error.deviceType, deviceId: error.deviceId, controllerId: error.controllerId }, EVENT_CATEGORIES.NAVIGATION);
    if (error.deviceType === 'controller') {
      setCurrentTab('controllers');
      setExpandedControllers(new Set([error.deviceId]));
    } else if (error.deviceType === 'doublecheck') {
      setCurrentTab('doublechecks');
      setExpandedDoubleChecks(new Set([error.deviceId]));
    } else if (error.deviceType === 'zone') {
      setCurrentTab('zones');
      setExpandedZoneControllers(new Set([error.controllerId]));
      setExpandedZones(new Set([error.deviceId]));
    }
  };

  const handleSubmitReport = () => {
    log.info('Submit report requested', { reportId, jobSiteId }, EVENT_CATEGORIES.USER_ACTION);
    const errors = validateInspection();
    if (errors.length > 0) {
      log.info('Submit blocked by validation errors', { errorCount: errors.length, reportId, jobSiteId }, EVENT_CATEGORIES.WORKFLOW);
      setValidationErrors(errors);
      return;
    }
    log.info('Validation passed, showing summary modal', { reportId, jobSiteId }, EVENT_CATEGORIES.WORKFLOW);
    setShowSummaryModal(true);
  };

  const handleConfirmSaveDraft = () => {
    log.info('Draft save confirmed by user', { reportId, jobSiteId }, EVENT_CATEGORIES.WORKFLOW);
    saveReport(true);
  };

  const handleConfirmSubmit = () => {
    log.info('Report submission confirmed by user', { reportId, jobSiteId }, EVENT_CATEGORIES.WORKFLOW);
    saveReport(false);
  };

  const handleSuccessClose = () => {
    log.debug('Success modal closed, navigating back', { reportId, jobSiteId }, EVENT_CATEGORIES.NAVIGATION);
    setShowSuccessModal(false);
    onBack();
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <p className="text-gray-600">Loading inspection data...</p>
      </div>
    );
  }

  const tabs: Array<{ id: InspectionTab; label: string; shortLabel: string; count?: number; icon?: boolean }> = [
    { id: 'controllers', label: 'Controllers', shortLabel: 'Ctrl', count: controllers.length },
    { id: 'doublechecks', label: 'Double Checks', shortLabel: 'DC', count: doubleChecks.length },
    { id: 'zones', label: 'Zones', shortLabel: 'Zones', count: controllers.reduce((sum, c) => sum + c.zones.length, 0) },
    { id: 'manage', label: 'Manage', shortLabel: 'Manage', icon: true },
  ];

  return (
    <div className="max-w-7xl mx-auto pb-20 md:pb-6">
      <div className="mb-4">
        <button
          onClick={onBack}
          className="flex items-center gap-1 text-blue-600 hover:text-blue-800 mb-1 text-sm"
        >
          <ChevronLeft size={18} />
          Back
        </button>
        <div className="flex items-center gap-2 mt-0.5">
          <h1 className="text-lg md:text-2xl font-bold text-theme-primary leading-tight">{jobSiteName}</h1>
          <InspectionMapButton jobSiteId={jobSiteId} jobSiteName={jobSiteName} />
        </div>
      </div>

      <div className="sticky top-0 z-10 -mx-4 px-4 bg-gray-50 pb-3 pt-1">
        <div className="bg-white rounded-lg shadow-sm border border-gray-200">
          <div className="flex">
            {tabs.map(tab => (
              <button
                key={tab.id}
                onClick={() => handleTabChange(tab.id)}
                className={`flex-1 py-2.5 font-medium transition-colors text-xs md:text-sm relative ${
                  currentTab === tab.id
                    ? tab.id === 'manage'
                      ? 'text-amber-700 bg-amber-50'
                      : 'text-blue-600 bg-blue-50'
                    : 'text-gray-500 active:bg-gray-50'
                }`}
              >
                {tab.icon && <Settings2 size={14} className="inline-block mr-0.5 -mt-0.5 md:mr-1" />}
                <span className="md:hidden">{tab.shortLabel}</span>
                <span className="hidden md:inline">{tab.label}</span>
                {tab.count !== undefined && (
                  <span className={`ml-0.5 md:ml-1.5 px-1 md:px-1.5 py-0.5 text-[10px] md:text-xs rounded-full inline-block ${
                    currentTab === tab.id ? 'bg-blue-100 text-blue-700' : 'bg-gray-100 text-gray-600'
                  }`}>
                    {tab.count}
                  </span>
                )}
                {currentTab === tab.id && (
                  <div className={`absolute bottom-0 left-2 right-2 h-0.5 rounded-full ${
                    tab.id === 'manage' ? 'bg-amber-500' : 'bg-blue-500'
                  }`} />
                )}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="mb-4">
        {currentTab === 'controllers' && (
          <ControllerInspectionForm
            controllers={controllers}
            inspections={controllerInspections}
            failureCodes={controllerFailureCodes}
            onInspectionChange={setControllerInspections}
            expandedControllers={expandedControllers}
            onExpandedChange={setExpandedControllers}
            translations={translations}
          />
        )}

        {currentTab === 'doublechecks' && (
          <DoubleCheckInspectionForm
            doubleChecks={doubleChecks}
            inspections={doublecheckInspections}
            failureCodes={doublecheckFailureCodes}
            onInspectionChange={setDoublecheckInspections}
            expandedDoubleChecks={expandedDoubleChecks}
            onExpandedChange={setExpandedDoubleChecks}
            translations={translations}
          />
        )}

        {currentTab === 'zones' && (
          <ZonesInspectionForm
            controllers={controllers}
            inspections={zoneInspections}
            workCodes={workCodes}
            onInspectionsChange={setZoneInspections}
            expandedControllers={expandedZoneControllers}
            onExpandedControllersChange={setExpandedZoneControllers}
            expandedZones={expandedZones}
            onExpandedZonesChange={setExpandedZones}
            translations={translations}
          />
        )}

        {currentTab === 'manage' && (
          <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 md:p-6">
            <div className="mb-4 p-3 bg-amber-50 border border-amber-200 rounded-lg">
              <p className="text-sm text-amber-800">
                Add, edit, or remove controllers, zones, and double check devices for this property. Changes will be reflected in the inspection tabs when you switch back.
              </p>
            </div>
            <JobSiteDevices
              jobSiteId={jobSiteId}
              jobSiteName={jobSiteName}
              onDataChange={handleDevicesChanged}
            />
          </div>
        )}
      </div>

      <div className="fixed bottom-0 left-0 right-0 md:static md:mt-4 bg-white border-t md:border-t-0 border-gray-200 p-3 md:p-0 flex items-center gap-2 z-20 md:bg-transparent shadow-[0_-2px_8px_rgba(0,0,0,0.08)] md:shadow-none">
        <button
          onClick={handleSaveDraft}
          disabled={isSaving}
          className="flex-1 flex items-center justify-center gap-2 py-3 md:py-3.5 bg-gray-600 text-white rounded-xl hover:bg-gray-700 transition-colors font-medium disabled:opacity-50 disabled:cursor-not-allowed text-sm active:scale-[0.98]"
        >
          <Save size={18} />
          <span>Save Progress</span>
        </button>
        <button
          onClick={handleSubmitReport}
          disabled={isSaving}
          className="flex-1 flex items-center justify-center gap-2 py-3 md:py-3.5 bg-green-600 text-white rounded-xl hover:bg-green-700 transition-colors font-medium disabled:opacity-50 disabled:cursor-not-allowed text-sm active:scale-[0.98]"
        >
          <Send size={18} />
          <span>Submit</span>
        </button>
      </div>

      <ConfirmModal
        isOpen={showSaveDraftModal}
        title="Save Progress"
        message="Save this inspection report? You can continue editing it later."
        confirmText="Save Progress"
        cancelText="Cancel"
        variant="success"
        onConfirm={handleConfirmSaveDraft}
        onCancel={() => setShowSaveDraftModal(false)}
      />

      {showSummaryModal && (
        <InspectionSummaryModal
          jobSiteName={jobSiteName}
          controllers={controllers}
          controllerInspections={controllerInspections}
          controllerFailureCodes={controllerFailureCodes}
          doubleChecks={doubleChecks}
          doublecheckInspections={doublecheckInspections}
          doublecheckFailureCodes={doublecheckFailureCodes}
          zoneInspections={zoneInspections}
          workCodes={workCodes}
          translations={translations}
          onConfirm={handleConfirmSubmit}
          onCancel={() => setShowSummaryModal(false)}
          isSubmitting={isSaving}
        />
      )}

      <ConfirmModal
        isOpen={showSuccessModal}
        title="Success"
        message={successMessage}
        confirmText="OK"
        variant="success"
        onConfirm={handleSuccessClose}
        onCancel={handleSuccessClose}
      />

      <InspectionReportValidationError
        isOpen={validationErrors.length > 0}
        errors={validationErrors}
        onClose={() => setValidationErrors([])}
        onErrorClick={handleErrorClick}
      />

      <ConfirmModal
        isOpen={errorMessage !== null}
        title="Error"
        message={errorMessage || ''}
        confirmText="OK"
        variant="danger"
        onConfirm={() => { setErrorMessage(null); setErrorCtx(undefined); }}
        onCancel={() => { setErrorMessage(null); setErrorCtx(undefined); }}
        errorContext={errorCtx}
      />
    </div>
  );
}
