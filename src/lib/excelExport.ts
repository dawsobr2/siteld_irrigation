import * as XLSX from 'xlsx';
import type {
  Controller,
  ControllerInspectionData,
  DoubleCheckInspection,
  BrandSettingsData,
  AccountManagerData,
  WaterSchedule,
} from '../components/report/types';

interface ExportReportData {
  report: {
    job_site_name: string;
    month: string;
    created_at: string;
    technicians?: string[];
    status?: { label: string; status_type: string } | null;
    is_draft?: boolean;
  };
  jobSite: {
    address?: string;
    contact_name?: string;
    contact_phone?: string;
    contact_email?: string;
  } | null;
  brandSettings: BrandSettingsData;
  accountManager: AccountManagerData | null;
  controllers: Controller[];
  controllerInspectionsData: ControllerInspectionData[];
  doubleCheckInspections: DoubleCheckInspection[];
  workCodes: Array<{ code: string; is_issue: boolean }>;
  doubleCheckWorkCodes: Array<{ code: string; is_issue: boolean }>;
}

function formatMonth(monthString: string): string {
  const [year, month] = monthString.split('-');
  return new Date(parseInt(year), parseInt(month) - 1).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });
}

function formatDate(dateString: string): string {
  return new Date(dateString).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
}

function formatWaterSchedule(schedule: WaterSchedule | null): string {
  if (!schedule || !schedule.programs || schedule.programs.length === 0) return '';
  return schedule.programs
    .map(p => `${p.programName}: ${p.days.join(', ')} @ ${p.startTime} (${p.duration}m)`)
    .join('; ');
}

function zoneHasIssues(
  zone: Controller['zone_inspections'][0],
  workCodesList: Array<{ code: string; is_issue: boolean }>
): boolean {
  if (zone.issues && zone.issues.length > 0) {
    return zone.issues.some(issue => {
      const wc = workCodesList.find(w => w.code === issue.work_code);
      return wc?.is_issue;
    });
  }
  return false;
}

function setColWidths(ws: XLSX.WorkSheet, widths: number[]) {
  ws['!cols'] = widths.map(w => ({ wch: w }));
}

function addHeaderRow(rows: any[][], label: string, value: string) {
  rows.push([label, value]);
}

export function exportReportToExcel(data: ExportReportData) {
  const wb = XLSX.utils.book_new();

  const statusLabel = data.report.status
    ? data.report.status.label
    : data.report.is_draft
      ? 'Draft'
      : 'Submitted';

  // --- Sheet 1: Report Summary ---
  const summaryRows: any[][] = [];
  summaryRows.push(['INSPECTION REPORT']);
  summaryRows.push([]);

  if (data.brandSettings.company_name) {
    addHeaderRow(summaryRows, 'Company', data.brandSettings.company_name);
  }
  addHeaderRow(summaryRows, 'Property', data.report.job_site_name);
  addHeaderRow(summaryRows, 'Report Period', formatMonth(data.report.month));
  addHeaderRow(summaryRows, 'Created', formatDate(data.report.created_at));
  addHeaderRow(summaryRows, 'Status', statusLabel);

  if (data.jobSite?.address) {
    addHeaderRow(summaryRows, 'Address', data.jobSite.address);
  }
  if (data.report.technicians?.length) {
    addHeaderRow(summaryRows, 'Technicians', data.report.technicians.join(', '));
  }
  if (data.jobSite?.contact_name) {
    addHeaderRow(summaryRows, 'Contact', data.jobSite.contact_name);
  }
  if (data.jobSite?.contact_phone) {
    addHeaderRow(summaryRows, 'Phone', data.jobSite.contact_phone);
  }
  if (data.jobSite?.contact_email) {
    addHeaderRow(summaryRows, 'Email', data.jobSite.contact_email);
  }
  if (data.accountManager?.name) {
    addHeaderRow(summaryRows, 'Account Manager', data.accountManager.name);
    if (data.accountManager.email) {
      addHeaderRow(summaryRows, 'AM Email', data.accountManager.email);
    }
    if (data.accountManager.phone) {
      addHeaderRow(summaryRows, 'AM Phone', data.accountManager.phone);
    }
  }

  summaryRows.push([]);
  summaryRows.push(['SUMMARY STATISTICS']);

  const totalControllers = data.controllers.length;
  const totalZones = data.controllers.reduce((s, c) => s + c.zone_inspections.length, 0);
  const zonesWithIssues = data.controllers.reduce(
    (s, c) => s + c.zone_inspections.filter(z => zoneHasIssues(z, data.workCodes)).length,
    0
  );
  const zonesWithPhotos = data.controllers.reduce(
    (s, c) =>
      s +
      c.zone_inspections.filter(z => {
        const issuePhotos = z.issues ? z.issues.reduce((cnt, i) => cnt + i.photo_urls.length, 0) : 0;
        return z.photo_urls.length > 0 || issuePhotos > 0;
      }).length,
    0
  );
  const totalDoubleChecks = data.doubleCheckInspections.length;
  const dcWithIssues = data.doubleCheckInspections.filter(dc => {
    if (dc.failure_codes.length === 0) return false;
    return dc.failure_codes.some(code => {
      const wc = data.doubleCheckWorkCodes.find(w => w.code === code);
      return wc?.is_issue === true;
    });
  }).length;

  addHeaderRow(summaryRows, 'Controllers', String(totalControllers));
  addHeaderRow(summaryRows, 'Total Zones', String(totalZones));
  addHeaderRow(summaryRows, 'Zone Issues', String(zonesWithIssues));
  addHeaderRow(summaryRows, 'Zones with Photos', String(zonesWithPhotos));
  addHeaderRow(summaryRows, 'Double Checks', String(totalDoubleChecks));
  addHeaderRow(summaryRows, 'DC Issues', String(dcWithIssues));

  const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows);
  setColWidths(wsSummary, [22, 50]);
  XLSX.utils.book_append_sheet(wb, wsSummary, 'Summary');

  // --- Sheet 2: Zone Inspections ---
  const zoneRows: any[][] = [];
  zoneRows.push([
    'Controller #',
    'Controller Description',
    'Controller Location',
    'Water Schedule',
    'Controller Issues',
    'Controller Notes',
    'Zone #',
    'Zone Type',
    'Status',
    'Work Codes',
    'Notes',
    'Photos',
  ]);

  data.controllers.forEach(controller => {
    const ci = data.controllerInspectionsData.find(c => c.controller_id === controller.id);
    const ctrlIssues = ci && ci.failure_codes.length > 0 ? ci.failure_codes.join(', ') : '';
    const ctrlNotes = ci?.notes || '';
    const schedule = formatWaterSchedule(controller.water_start_times);

    controller.zone_inspections.forEach(zone => {
      const workCodesDisplay =
        zone.issues && zone.issues.length > 0
          ? zone.issues.map(i => i.work_code).join(', ')
          : zone.work_codes;

      const notes =
        zone.issues && zone.issues.length > 0
          ? zone.issues
              .filter(i => i.notes && i.notes.trim() !== '')
              .map(i => i.notes)
              .join('; ')
          : zone.notes || '';

      const hasIssues = zoneHasIssues(zone, data.workCodes);

      const uniquePhotos = new Set<string>();
      if (zone.issues && zone.issues.length > 0) {
        zone.issues.forEach(i => i.photo_urls.forEach(u => uniquePhotos.add(u)));
      } else if (zone.photo_urls) {
        zone.photo_urls.forEach(u => uniquePhotos.add(u));
      }

      zoneRows.push([
        controller.controller_number,
        controller.description,
        controller.location || '',
        schedule,
        ctrlIssues,
        ctrlNotes,
        zone.zone_number,
        zone.type,
        hasIssues ? 'Issue' : 'OK',
        workCodesDisplay,
        notes,
        uniquePhotos.size > 0 ? `${uniquePhotos.size} photo(s)` : '',
      ]);
    });
  });

  const wsZones = XLSX.utils.aoa_to_sheet(zoneRows);
  setColWidths(wsZones, [14, 25, 20, 35, 18, 25, 10, 14, 10, 18, 35, 14]);
  XLSX.utils.book_append_sheet(wb, wsZones, 'Zone Inspections');

  // --- Sheet 3: Double Check Inspections (if any) ---
  if (data.doubleCheckInspections.length > 0) {
    const dcRows: any[][] = [];
    dcRows.push(['Description', 'Size', 'Status', 'Failure Codes', 'Notes', 'Photos']);

    data.doubleCheckInspections.forEach(dc => {
      const hasIssues =
        dc.failure_codes.length > 0 &&
        dc.failure_codes.some(code => {
          const wc = data.doubleCheckWorkCodes.find(w => w.code === code);
          return wc?.is_issue === true;
        });

      dcRows.push([
        dc.description,
        `${dc.size}"`,
        hasIssues ? 'Issue' : 'OK',
        dc.failure_codes.length > 0 ? dc.failure_codes.join(', ') : 'No Issues',
        dc.notes || '',
        dc.photo_urls.length > 0 ? `${dc.photo_urls.length} photo(s)` : '',
      ]);
    });

    const wsDC = XLSX.utils.aoa_to_sheet(dcRows);
    setColWidths(wsDC, [30, 10, 10, 25, 35, 14]);
    XLSX.utils.book_append_sheet(wb, wsDC, 'Double Checks');
  }

  // --- Sheet 4: Photo Index ---
  const photoRows: any[][] = [];
  photoRows.push(['Location', 'Work Codes / Details', 'Photo URL']);

  data.controllers.forEach(controller => {
    controller.zone_inspections.forEach(zone => {
      const workCodesLabel =
        zone.issues && zone.issues.length > 0
          ? zone.issues.map(i => i.work_code).join(', ')
          : zone.work_codes || 'Inspection';

      const uniqueUrls = new Set<string>();
      if (zone.issues && zone.issues.length > 0) {
        zone.issues.forEach(i => i.photo_urls.forEach(u => uniqueUrls.add(u)));
      } else if (zone.photo_urls) {
        zone.photo_urls.forEach(u => uniqueUrls.add(u));
      }

      Array.from(uniqueUrls).forEach(url => {
        photoRows.push([
          `Controller ${controller.controller_number}, Zone ${zone.zone_number}`,
          workCodesLabel,
          url,
        ]);
      });
    });

    const ci = data.controllerInspectionsData.find(c => c.controller_id === controller.id);
    if (ci && ci.photo_urls.length > 0) {
      ci.photo_urls.forEach(url => {
        photoRows.push([
          `Controller ${controller.controller_number} - Issue`,
          ci.failure_codes.length > 0 ? ci.failure_codes.join(', ') : '',
          url,
        ]);
      });
    }
  });

  data.doubleCheckInspections.forEach(dc => {
    dc.photo_urls.forEach(url => {
      photoRows.push([
        `${dc.description} (${dc.size}")`,
        dc.failure_codes.length > 0 ? dc.failure_codes.join(', ') : 'No Issues',
        url,
      ]);
    });
  });

  if (photoRows.length > 1) {
    const wsPhotos = XLSX.utils.aoa_to_sheet(photoRows);
    setColWidths(wsPhotos, [35, 25, 80]);
    XLSX.utils.book_append_sheet(wb, wsPhotos, 'Photo Index');
  }

  const safeName = data.report.job_site_name
    .replace(/[^a-zA-Z0-9 ]/g, '')
    .replace(/\s+/g, '_')
    .substring(0, 30);
  const monthSlug = data.report.month.replace('-', '');
  const filename = `Inspection_Report_${safeName}_${monthSlug}.xlsx`;

  XLSX.writeFile(wb, filename);
}
