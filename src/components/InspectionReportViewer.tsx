import { useState, useEffect } from 'react';
import { ArrowLeft, AlertCircle, Printer, Download, FileSpreadsheet } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { supabase } from '../lib/supabase';
import { createLogger, EVENT_CATEGORIES } from '../lib/eventLog';
import { ReportHeader } from './report/ReportHeader';
import { ReportSummaryBar } from './report/ReportSummaryBar';
import { ReportControllerSection } from './report/ReportControllerSection';
import { ReportDoubleChecks } from './report/ReportDoubleChecks';
import { ReportPhotoIndex } from './report/ReportPhotoIndex';
import { exportReportToExcel } from '../lib/excelExport';
import type {
  Controller,
  ZoneIssue,
  DoubleCheckInspection,
  ControllerInspectionData,
  BrandSettingsData,
  ReportStyleSettings,
  AccountManagerData,
} from './report/types';
import { DEFAULT_REPORT_STYLE } from './report/types';

const log = createLogger('InspectionReportViewer');

interface InspectionReportViewerProps {
  reportId: string;
  onBack: () => void;
}

export function InspectionReportViewer({ reportId, onBack }: InspectionReportViewerProps) {
  const { t } = useTranslation('inspection');
  const [loading, setLoading] = useState(true);
  const [report, setReport] = useState<any>(null);
  const [jobSite, setJobSite] = useState<any>(null);
  const [controllers, setControllers] = useState<Controller[]>([]);
  const [doubleCheckInspections, setDoubleCheckInspections] = useState<DoubleCheckInspection[]>([]);
  const [controllerInspectionsData, setControllerInspectionsData] = useState<ControllerInspectionData[]>([]);
  const [workCodes, setWorkCodes] = useState<Array<{ code: string; is_issue: boolean }>>([]);
  const [doubleCheckWorkCodes, setDoubleCheckWorkCodes] = useState<Array<{ code: string; is_issue: boolean }>>([]);
  const [brandSettings, setBrandSettings] = useState<BrandSettingsData>({ company_name: '', logo_url: null });
  const [styleSettings, setStyleSettings] = useState<ReportStyleSettings>({ ...DEFAULT_REPORT_STYLE });
  const [accountManager, setAccountManager] = useState<AccountManagerData | null>(null);

  useEffect(() => {
    fetchReportData();
  }, [reportId]);

  const fetchReportData = async () => {
    log.debug('fetchReportData started', { reportId }, EVENT_CATEGORIES.DATA_LOAD);
    try {
      const [reportResult, workCodesResult, doubleCheckWorkCodesResult, styleSettingsResult, brandSettingsResult] = await Promise.all([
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
          .maybeSingle()
      ]);

      if (reportResult.error) {
        log.error('Failed to fetch report', { reportId, error: reportResult.error.message, code: reportResult.error.code }, EVENT_CATEGORIES.API_ERROR);
        return;
      }

      const reportData = reportResult.data;
      log.info('Report data loaded', { reportId, jobSiteName: reportData.job_site_name, statusType: reportData.status_type }, EVENT_CATEGORIES.DATA_LOAD);
      setReport(reportData);

      if (workCodesResult.data) {
        log.debug('Work codes loaded', { count: workCodesResult.data.length }, EVENT_CATEGORIES.DATA_LOAD);
        setWorkCodes(workCodesResult.data);
      } else {
        log.warn('No work codes returned', { error: workCodesResult.error?.message }, EVENT_CATEGORIES.DATA_LOAD);
      }

      if (doubleCheckWorkCodesResult.data) {
        log.debug('Double check work codes loaded', { count: doubleCheckWorkCodesResult.data.length }, EVENT_CATEGORIES.DATA_LOAD);
        setDoubleCheckWorkCodes(doubleCheckWorkCodesResult.data);
      } else {
        log.warn('No double check work codes returned', { error: doubleCheckWorkCodesResult.error?.message }, EVENT_CATEGORIES.DATA_LOAD);
      }

      if (styleSettingsResult.data?.report_colors) {
        log.debug('Style settings loaded', undefined, EVENT_CATEGORIES.DATA_LOAD);
        const d = styleSettingsResult.data.report_colors;
        setStyleSettings({
          ...DEFAULT_REPORT_STYLE,
          ...d,
        });
      } else {
        log.debug('No custom style settings found, using defaults', undefined, EVENT_CATEGORIES.DATA_LOAD);
      }

      if (brandSettingsResult.data) {
        log.debug('Brand settings loaded', { companyName: brandSettingsResult.data.company_name }, EVENT_CATEGORIES.DATA_LOAD);
        setBrandSettings({
          company_name: brandSettingsResult.data.company_name,
          logo_url: brandSettingsResult.data.logo_url,
        });
      } else {
        log.debug('No brand settings found', undefined, EVENT_CATEGORIES.DATA_LOAD);
      }

      if (reportData.job_site_id) {
        log.debug('Fetching job site data', { jobSiteId: reportData.job_site_id }, EVENT_CATEGORIES.DATA_LOAD);
        const { data: jobSiteData, error: jobSiteError } = await supabase
          .from('job_sites')
          .select('*')
          .eq('id', reportData.job_site_id)
          .maybeSingle();

        if (!jobSiteError && jobSiteData) {
          log.debug('Job site data loaded', { jobSiteId: jobSiteData.id, jobSiteName: jobSiteData.name }, EVENT_CATEGORIES.DATA_LOAD);
          setJobSite(jobSiteData);

          if (jobSiteData.aspire_property_id) {
            log.debug('Fetching account manager via aspire-proxy', { aspirePropertyId: jobSiteData.aspire_property_id }, EVENT_CATEGORIES.DATA_LOAD);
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
                  log.info('Account manager loaded', { aspirePropertyId: jobSiteData.aspire_property_id }, EVENT_CATEGORIES.DATA_LOAD);
                  setAccountManager(amData.account_manager);
                } else {
                  log.debug('No account manager returned for property', { aspirePropertyId: jobSiteData.aspire_property_id }, EVENT_CATEGORIES.DATA_LOAD);
                }
              } else {
                log.warn('No active session for account manager fetch', undefined, EVENT_CATEGORIES.AUTH_ERROR);
              }
            } catch (amError) {
              log.warn('Account manager fetch failed (non-critical)', { aspirePropertyId: jobSiteData.aspire_property_id, error: String(amError) }, EVENT_CATEGORIES.EDGE_FUNCTION_ERROR);
            }
          }
        } else if (jobSiteError) {
          log.error('Failed to fetch job site', { jobSiteId: reportData.job_site_id, error: jobSiteError.message }, EVENT_CATEGORIES.API_ERROR);
        }
      } else {
        log.debug('No job_site_id on report, skipping job site fetch', { reportId }, EVENT_CATEGORIES.DATA_LOAD);
      }

      log.debug('Fetching zone inspections', { reportId }, EVENT_CATEGORIES.DATA_LOAD);
      const { data: zoneInspectionsData, error: zoneInspectionsError } = await supabase
        .from('zone_inspections')
        .select(`
          *,
          controllers (
            id,
            controller_number,
            description,
            location,
            photo_url,
            water_start_times
          )
        `)
        .eq('report_id', reportId)
        .order('created_at');

      if (zoneInspectionsError) {
        log.error('Failed to fetch zone inspections', { reportId, error: zoneInspectionsError.message, code: zoneInspectionsError.code }, EVENT_CATEGORIES.API_ERROR);
        return;
      }

      if (!zoneInspectionsData || zoneInspectionsData.length === 0) {
        log.info('No zone inspections found for report', { reportId }, EVENT_CATEGORIES.DATA_LOAD);
        setControllers([]);
        return;
      }

      log.debug('Zone inspections loaded', { reportId, count: zoneInspectionsData.length }, EVENT_CATEGORIES.DATA_LOAD);

      log.debug('Fetching zone issues', { zoneInspectionCount: zoneInspectionsData.length }, EVENT_CATEGORIES.DATA_LOAD);
      const { data: zoneIssuesData } = await supabase
        .from('zone_issues')
        .select('*')
        .in('zone_inspection_id', zoneInspectionsData.map((zi: any) => zi.id));

      log.debug('Zone issues loaded', { count: zoneIssuesData?.length ?? 0 }, EVENT_CATEGORIES.DATA_LOAD);
      const issuesByZoneInspection = new Map<string, ZoneIssue[]>();
      if (zoneIssuesData) {
        zoneIssuesData.forEach((issue: any) => {
          if (!issuesByZoneInspection.has(issue.zone_inspection_id)) {
            issuesByZoneInspection.set(issue.zone_inspection_id, []);
          }
          issuesByZoneInspection.get(issue.zone_inspection_id)!.push({
            id: issue.id,
            work_code: issue.work_code,
            notes: issue.notes || '',
            photo_urls: issue.photo_urls || [],
          });
        });
      }

      const controllerMap = new Map<string, Controller>();
      const inspectionsWithControllers = zoneInspectionsData.filter((i: any) => i.controllers);
      log.debug('Processing controller mapping', { inspectionsWithControllers: inspectionsWithControllers.length, totalInspections: zoneInspectionsData.length }, EVENT_CATEGORIES.DATA_LOAD);

      if (inspectionsWithControllers.length > 0) {
        inspectionsWithControllers.forEach((inspection: any) => {
          const controller = inspection.controllers;
          const controllerId = controller.id;

          if (!controllerMap.has(controllerId)) {
            controllerMap.set(controllerId, {
              id: controllerId,
              controller_number: controller.controller_number,
              description: controller.description,
              location: controller.location,
              photo_url: controller.photo_url,
              water_start_times: controller.water_start_times,
              zone_inspections: [],
            });
          }

          controllerMap.get(controllerId)!.zone_inspections.push({
            id: inspection.id,
            zone_number: inspection.zone_number,
            type: inspection.type,
            work_codes: inspection.work_codes,
            notes: inspection.notes,
            photo_urls: inspection.photo_urls || [],
            issues: issuesByZoneInspection.get(inspection.id) || [],
          });
        });
      } else {
        log.debug('No controller references on inspections, falling back to job site lookup', { jobSiteName: reportData.job_site_name }, EVENT_CATEGORIES.DATA_LOAD);
        const { data: jobSiteData } = await supabase
          .from('job_sites')
          .select('id')
          .eq('name', reportData.job_site_name)
          .maybeSingle();

        if (!jobSiteData) {
          log.error('Job site not found by name', { jobSiteName: reportData.job_site_name, reportId }, EVENT_CATEGORIES.UNEXPECTED_STATE);
          setControllers([]);
          return;
        }

        log.debug('Fetching controllers for job site', { jobSiteId: jobSiteData.id }, EVENT_CATEGORIES.DATA_LOAD);
        const { data: controllersData, error: controllersError } = await supabase
          .from('controllers')
          .select(`
            id,
            controller_number,
            description,
            location,
            photo_url,
            water_start_times,
            zones (
              id,
              zone_number
            )
          `)
          .eq('job_site_id', jobSiteData.id)
          .order('controller_number');

        if (controllersError || !controllersData) {
          log.error('Failed to fetch controllers', { jobSiteId: jobSiteData.id, error: controllersError?.message }, EVENT_CATEGORIES.API_ERROR);
          setControllers([]);
          return;
        }

        log.debug('Controllers loaded via fallback', { count: controllersData.length }, EVENT_CATEGORIES.DATA_LOAD);

        controllersData.forEach((controller: any) => {
          controllerMap.set(controller.id, {
            id: controller.id,
            controller_number: controller.controller_number,
            description: controller.description,
            location: controller.location,
            photo_url: controller.photo_url,
            water_start_times: controller.water_start_times,
            zone_inspections: [],
          });
        });

        const sortedControllersList = Array.from(controllerMap.values())
          .sort((a, b) => a.controller_number - b.controller_number);

        let controllerIndex = 0;
        for (const inspection of zoneInspectionsData) {
          const currentController = sortedControllersList[controllerIndex];
          if (!currentController) break;

          currentController.zone_inspections.push({
            id: inspection.id,
            zone_number: inspection.zone_number,
            type: inspection.type,
            work_codes: inspection.work_codes,
            notes: inspection.notes,
            photo_urls: inspection.photo_urls || [],
          });

          const controllerZoneCount = controllersData[controllerIndex].zones.length;
          if (currentController.zone_inspections.length >= controllerZoneCount) {
            controllerIndex++;
          }
        }
      }

      const sortedControllers = Array.from(controllerMap.values())
        .sort((a, b) => a.controller_number - b.controller_number);

      sortedControllers.forEach(controller => {
        controller.zone_inspections.sort((a, b) => a.zone_number - b.zone_number);
      });

      log.info('Controllers processed and sorted', { controllerCount: sortedControllers.length, totalZoneInspections: sortedControllers.reduce((sum, c) => sum + c.zone_inspections.length, 0) }, EVENT_CATEGORIES.DATA_LOAD);
      setControllers(sortedControllers);

      log.debug('Fetching double check inspections', { reportId }, EVENT_CATEGORIES.DATA_LOAD);
      const { data: doubleCheckData, error: doubleCheckError } = await supabase
        .from('doublecheck_inspections')
        .select(`
          id,
          failure_codes,
          notes,
          photo_urls,
          double_checks (
            description,
            size
          )
        `)
        .eq('report_id', reportId);

      if (doubleCheckError) {
        log.error('Failed to fetch double check inspections', { reportId, error: doubleCheckError.message, code: doubleCheckError.code }, EVENT_CATEGORIES.API_ERROR);
        setDoubleCheckInspections([]);
      } else if (doubleCheckData) {
        const formattedDoubleChecks: DoubleCheckInspection[] = doubleCheckData
          .filter((dc: any) => dc.double_checks)
          .map((dc: any) => ({
            id: dc.id,
            description: dc.double_checks.description,
            size: dc.double_checks.size,
            failure_codes: dc.failure_codes || [],
            notes: dc.notes || '',
            photo_urls: dc.photo_urls || [],
          }));
        log.info('Double check inspections loaded', { reportId, count: formattedDoubleChecks.length }, EVENT_CATEGORIES.DATA_LOAD);
        setDoubleCheckInspections(formattedDoubleChecks);
      }

      log.debug('Fetching controller inspections', { reportId }, EVENT_CATEGORIES.DATA_LOAD);
      const { data: ciData } = await supabase
        .from('controller_inspections')
        .select('controller_id, failure_codes, notes, photo_urls')
        .eq('report_id', reportId);

      if (ciData) {
        log.debug('Controller inspections loaded', { reportId, count: ciData.length }, EVENT_CATEGORIES.DATA_LOAD);
        setControllerInspectionsData(ciData.map((ci: any) => ({
          controller_id: ci.controller_id,
          failure_codes: ci.failure_codes || [],
          notes: ci.notes || '',
          photo_urls: ci.photo_urls || [],
        })));
      } else {
        log.debug('No controller inspections found', { reportId }, EVENT_CATEGORIES.DATA_LOAD);
      }
    } catch (error) {
      log.error('Unhandled error in fetchReportData', { reportId, error: error instanceof Error ? error.message : String(error), stack: error instanceof Error ? error.stack : undefined }, EVENT_CATEGORIES.API_ERROR);
    } finally {
      log.debug('fetchReportData completed', { reportId }, EVENT_CATEGORIES.DATA_LOAD);
      setLoading(false);
    }
  };

  const formatMonth = (monthString: string) => {
    const [year, month] = monthString.split('-');
    return new Date(parseInt(year), parseInt(month) - 1).toLocaleDateString('en-US', {
      month: 'long',
      year: 'numeric'
    });
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    });
  };

  const handlePrint = () => {
    log.info('Print/download report initiated', { reportId }, EVENT_CATEGORIES.USER_ACTION);
    const originalTitle = document.title;
    document.title = ' ';
    window.print();
    document.title = originalTitle;
    log.debug('Print dialog closed', { reportId }, EVENT_CATEGORIES.USER_ACTION);
  };

  const handleExportExcel = () => {
    if (!report) {
      log.warn('Excel export attempted with no report data', { reportId }, EVENT_CATEGORIES.UNEXPECTED_STATE);
      return;
    }
    log.info('Excel export initiated', { reportId, jobSiteName: report.job_site_name, controllerCount: controllers.length }, EVENT_CATEGORIES.USER_ACTION);
    exportReportToExcel({
      report,
      jobSite,
      brandSettings,
      accountManager,
      controllers,
      controllerInspectionsData,
      doubleCheckInspections,
      workCodes,
      doubleCheckWorkCodes,
    });
    log.debug('Excel export completed', { reportId }, EVENT_CATEGORIES.USER_ACTION);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <p className="text-gray-600">Loading report...</p>
      </div>
    );
  }

  if (!report) {
    log.warn('Report not found after loading completed', { reportId }, EVENT_CATEGORIES.UNEXPECTED_STATE);
    return (
      <div className="max-w-7xl mx-auto">
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-12 text-center">
          <AlertCircle size={48} className="mx-auto text-red-500 mb-4" />
          <h3 className="text-lg font-semibold text-theme-secondary mb-2">Report not found</h3>
          <p className="text-gray-500 mb-6">The requested report could not be loaded.</p>
          <button
            onClick={onBack}
            className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-semibold"
          >
            Back to Reports
          </button>
        </div>
      </div>
    );
  }

  const totalControllers = controllers.length;
  const totalZones = controllers.reduce((sum, c) => sum + c.zone_inspections.length, 0);
  const zonesWithIssues = controllers.reduce(
    (sum, c) => sum + c.zone_inspections.filter(z => {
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
  const zonesWithPhotos = controllers.reduce(
    (sum, c) => sum + c.zone_inspections.filter(z => {
      const issuePhotos = z.issues ? z.issues.reduce((count, issue) => count + issue.photo_urls.length, 0) : 0;
      return z.photo_urls.length > 0 || issuePhotos > 0;
    }).length,
    0
  );
  const totalDoubleChecks = doubleCheckInspections.length;
  const doubleChecksWithIssues = doubleCheckInspections.filter(dc => {
    if (dc.failure_codes.length === 0) return false;
    return dc.failure_codes.some(code => {
      const workCode = doubleCheckWorkCodes.find(wc => wc.code === code);
      return workCode?.is_issue === true;
    });
  }).length;

  return (
    <>
      <div className="max-w-7xl mx-auto">
        <div className="no-print flex items-center justify-between mb-6">
          <button
            onClick={onBack}
            className="flex items-center gap-2 text-gray-600 hover:text-gray-800 transition-colors"
          >
            <ArrowLeft size={20} />
            <span className="font-medium">Back to Reports</span>
          </button>
          <div className="flex items-center gap-3">
            {report?.status_type === 'approved' || report?.status?.status_type === 'approved' ? (
              <button
                onClick={handlePrint}
                className="flex items-center gap-2 px-4 py-2 bg-emerald-600 text-white rounded-lg hover:bg-emerald-700 transition-colors font-semibold"
              >
                <Download size={20} />
                <span>Download Report</span>
              </button>
            ) : null}
            <button
              onClick={handleExportExcel}
              className="p-2 bg-teal-600 text-white rounded-lg hover:bg-teal-700 transition-colors"
              title={t('viewer.exportExcel')}
            >
              <FileSpreadsheet size={18} />
            </button>
            <button
              onClick={handlePrint}
              className="p-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
              title={t('viewer.printReport')}
            >
              <Printer size={18} />
            </button>
          </div>
        </div>

        {report?.rejection_reason && (report?.status?.status_type === 'rejected' || report?.status_type === 'rejected') && (
          <div className="no-print bg-red-50 border border-red-200 rounded-xl p-4 mb-6">
            <div className="flex items-start gap-3">
              <AlertCircle size={20} className="text-red-500 mt-0.5 flex-shrink-0" />
              <div>
                <h4 className="font-semibold text-red-800">Report Rejected - Revisions Required</h4>
                <p className="text-sm text-red-700 mt-1">{report.rejection_reason}</p>
                <p className="text-xs text-red-500 mt-2">Please make the requested changes and resubmit.</p>
              </div>
            </div>
          </div>
        )}

        <div id="report-content" className="report-document">
          <ReportHeader
            report={report}
            jobSite={jobSite}
            brandSettings={brandSettings}
            styleSettings={styleSettings}
            formatDate={formatDate}
            formatMonth={formatMonth}
            accountManager={accountManager}
          />

          <ReportSummaryBar
            totalControllers={totalControllers}
            totalZones={totalZones}
            zonesWithIssues={zonesWithIssues}
            zonesWithPhotos={zonesWithPhotos}
            totalDoubleChecks={totalDoubleChecks}
            doubleChecksWithIssues={doubleChecksWithIssues}
            styleSettings={styleSettings}
          />

          <div className="report-body">
            <h2 className="report-section-title" style={{ color: styleSettings.section_heading_color }}>
              Inspection Details
            </h2>

            <ReportControllerSection
              controllers={controllers}
              controllerInspectionsData={controllerInspectionsData}
              workCodes={workCodes}
              styleSettings={styleSettings}
            />

            <ReportDoubleChecks
              doubleCheckInspections={doubleCheckInspections}
              doubleCheckWorkCodes={doubleCheckWorkCodes}
              styleSettings={styleSettings}
            />

            <ReportPhotoIndex
              controllers={controllers}
              controllerInspectionsData={controllerInspectionsData}
              doubleCheckInspections={doubleCheckInspections}
              styleSettings={styleSettings}
            />
          </div>
        </div>
      </div>
    </>
  );
}
