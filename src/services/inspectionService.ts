import { supabase } from '../lib/supabase';
import { InspectionFormData } from '../types/inspection';
import { PHOTO_BUCKETS, uploadPhotoFile } from '../lib/photoUpload';
import { createLogger, EVENT_CATEGORIES } from '../lib/eventLog';

const log = createLogger('InspectionService');

export interface DraftInspection {
  reportId: string;
  jobSiteId: string;
  jobSiteName: string;
  month: string;
  technicians: string[];
  totalDraftsForMonth: number;
  lastUpdated: string;
  controllers: Array<{
    id: string;
    controller_number: number;
    description: string;
    location: string;
    photo_url: string | null;
    zones: Array<{
      id: string;
      zone_number: number;
      type: string;
      work_codes: string;
      notes: string;
      photo_urls: string[];
      issues?: Array<{
        tempId: string;
        work_code: string;
        notes: string;
        photo_urls: string[];
      }>;
    }>;
  }>;
}

export async function uploadPhoto(file: File, path: string): Promise<string> {
  const fileExt = file.name.split('.').pop();
  const filePath = `${path}_${Date.now()}.${fileExt}`;
  return uploadPhotoFile(file, PHOTO_BUCKETS.INSPECTION, filePath);
}

export async function checkForDraftReport(userId: string, month: string): Promise<DraftInspection | null> {
  const { count } = await supabase
    .from('inspection_reports')
    .select('*', { count: 'exact', head: true })
    .eq('user_id', userId)
    .eq('month', month)
    .eq('is_draft', true);

  const totalDrafts = count || 0;

  if (totalDrafts === 0) {
    return null;
  }

  const { data: reportData, error: reportError } = await supabase
    .from('inspection_reports')
    .select('*')
    .eq('user_id', userId)
    .eq('month', month)
    .eq('is_draft', true)
    .order('updated_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (reportError || !reportData) {
    log.debug('checkForDraftReport: no draft report found', { userId, month, error: reportError?.message }, EVENT_CATEGORIES.DATA_LOAD);
    return null;
  }

  log.debug('checkForDraftReport: loading zone inspections', { reportId: reportData.id }, EVENT_CATEGORIES.DATA_LOAD);

  const { data: zoneInspectionsData, error: zoneInspectionsError } = await supabase
    .from('zone_inspections')
    .select(`
      *,
      zones!inner(
        id,
        zone_number,
        controller_id,
        controllers!inner(
          id,
          controller_number,
          name,
          description,
          location,
          photo_url
        )
      )
    `)
    .eq('report_id', reportData.id);

  if (zoneInspectionsError) {
    log.error('checkForDraftReport: zone inspections query failed', { reportId: reportData.id, error: zoneInspectionsError.message }, EVENT_CATEGORIES.API_ERROR);
  }

  if (zoneInspectionsError || !zoneInspectionsData) {
    log.warn('checkForDraftReport: no zone inspections data, returning null', { reportId: reportData.id }, EVENT_CATEGORIES.DATA_LOAD);
    return null;
  }

  log.debug('checkForDraftReport: loading zone issues', {
    reportId: reportData.id,
    zoneInspectionCount: zoneInspectionsData.length,
    zoneInspectionIds: zoneInspectionsData.map((zi: any) => zi.id),
  }, EVENT_CATEGORIES.DATA_LOAD);

  const { data: zoneIssuesData, error: zoneIssuesError } = await supabase
    .from('zone_issues')
    .select('*')
    .in('zone_inspection_id', zoneInspectionsData.map((zi: any) => zi.id));

  if (zoneIssuesError) {
    log.error('checkForDraftReport: zone issues query failed', { error: zoneIssuesError.message }, EVENT_CATEGORIES.API_ERROR);
  }

  log.debug('checkForDraftReport: zone issues loaded', { zoneIssueCount: zoneIssuesData?.length || 0 }, EVENT_CATEGORIES.DATA_LOAD);

  const issuesByZoneInspection = new Map<string, any[]>();
  if (zoneIssuesData) {
    zoneIssuesData.forEach((issue: any) => {
      if (!issuesByZoneInspection.has(issue.zone_inspection_id)) {
        issuesByZoneInspection.set(issue.zone_inspection_id, []);
      }
      issuesByZoneInspection.get(issue.zone_inspection_id)!.push({
        tempId: issue.id,
        work_code: issue.work_code,
        notes: issue.notes || '',
        photo_urls: issue.photo_urls || [],
      });
    });
  }

  log.debug('checkForDraftReport: issues grouped by zone inspection', {
    groupCount: issuesByZoneInspection.size,
    groups: Array.from(issuesByZoneInspection.entries()).map(([id, issues]) => ({ zone_inspection_id: id, issueCount: issues.length })),
  }, EVENT_CATEGORIES.DATA_LOAD);

  const controllerMap = new Map();

  for (const zoneInspection of zoneInspectionsData) {
    const controller = zoneInspection.zones.controllers;
    const controllerId = controller.id;

    if (!controllerMap.has(controllerId)) {
      controllerMap.set(controllerId, {
        id: controllerId,
        controller_number: controller.controller_number,
        description: controller.description || '',
        location: controller.location || '',
        photo_url: controller.photo_url,
        zones: [],
      });
    }

    const issues = issuesByZoneInspection.get(zoneInspection.id) || [];

    controllerMap.get(controllerId).zones.push({
      id: zoneInspection.zones.id,
      zone_number: zoneInspection.zone_number,
      type: zoneInspection.type,
      work_codes: zoneInspection.work_codes || '',
      notes: zoneInspection.notes || '',
      photo_urls: zoneInspection.photo_urls || [],
      issues: issues.length > 0 ? issues : undefined,
    });
  }

  const controllers = Array.from(controllerMap.values()).sort(
    (a, b) => a.controller_number - b.controller_number
  );

  log.info('checkForDraftReport: completed', {
    reportId: reportData.id,
    jobSiteName: reportData.job_site_name,
    controllerCount: controllers.length,
    totalZones: controllers.reduce((sum: number, c: any) => sum + c.zones.length, 0),
  }, EVENT_CATEGORIES.DATA_LOAD);

  return {
    reportId: reportData.id,
    jobSiteId: reportData.job_site_id,
    jobSiteName: reportData.job_site_name,
    month: reportData.month,
    technicians: reportData.technicians,
    totalDraftsForMonth: totalDrafts,
    lastUpdated: reportData.updated_at,
    controllers,
  };
}

export async function deleteDraftReport(reportId: string): Promise<void> {
  log.info('deleteDraftReport: deleting draft', { reportId }, EVENT_CATEGORIES.SAVE_OPERATION);

  const { error } = await supabase
    .from('inspection_reports')
    .delete()
    .eq('id', reportId)
    .eq('is_draft', true);

  if (error) {
    log.error('deleteDraftReport: failed', { reportId, error: error.message }, EVENT_CATEGORIES.API_ERROR);
    throw new Error(`Failed to delete draft: ${error.message}`);
  }

  log.info('deleteDraftReport: success', { reportId }, EVENT_CATEGORIES.SAVE_OPERATION);
}

export async function deleteAllDraftReports(userId: string, month: string): Promise<void> {
  log.info('deleteAllDraftReports: deleting all drafts', { userId, month }, EVENT_CATEGORIES.SAVE_OPERATION);

  const { error } = await supabase
    .from('inspection_reports')
    .delete()
    .eq('user_id', userId)
    .eq('month', month)
    .eq('is_draft', true);

  if (error) {
    log.error('deleteAllDraftReports: failed', { userId, month, error: error.message }, EVENT_CATEGORIES.API_ERROR);
    throw new Error(`Failed to delete drafts: ${error.message}`);
  }

  log.info('deleteAllDraftReports: success', { userId, month }, EVENT_CATEGORIES.SAVE_OPERATION);
}

let _saveMutex: Promise<string> | null = null;

export async function saveDraftReport(
  reportId: string | null,
  jobSiteId: string,
  jobSiteName: string,
  month: string,
  technicians: string[],
  controllers: any[],
  userId: string
): Promise<string> {
  if (_saveMutex) {
    await _saveMutex.catch(() => {});
  }

  const run = _saveDraftReportInternal(reportId, jobSiteId, jobSiteName, month, technicians, controllers, userId);
  _saveMutex = run;

  try {
    return await run;
  } finally {
    if (_saveMutex === run) {
      _saveMutex = null;
    }
  }
}

async function _saveDraftReportInternal(
  reportId: string | null,
  jobSiteId: string,
  jobSiteName: string,
  month: string,
  technicians: string[],
  controllers: any[],
  userId: string
): Promise<string> {
  log.debug('saveDraftReport: called', {
    reportId, jobSiteId, jobSiteName, month, technicians, controllerCount: controllers.length, userId,
  }, EVENT_CATEGORIES.SAVE_OPERATION);

  const { data: draftStatus } = await supabase
    .from('report_statuses')
    .select('id')
    .eq('status_type', 'draft')
    .maybeSingle();

  log.debug('saveDraftReport: resolved draft status', { draftStatusId: draftStatus?.id }, EVENT_CATEGORIES.DATA_LOAD);

  if (reportId) {
    log.debug('saveDraftReport: updating existing report', { reportId }, EVENT_CATEGORIES.SAVE_OPERATION);
    const { error: updateError } = await supabase
      .from('inspection_reports')
      .update({
        job_site_id: jobSiteId,
        job_site_name: jobSiteName,
        technicians,
        status_id: draftStatus?.id,
        updated_at: new Date().toISOString(),
      })
      .eq('id', reportId)
      .eq('user_id', userId);

    if (updateError) {
      log.error('saveDraftReport: update failed', { reportId, error: updateError.message }, EVENT_CATEGORIES.API_ERROR);
      throw new Error(`Failed to update draft: ${updateError.message}`);
    }

    log.debug('saveDraftReport: deleting existing zone inspections', { reportId }, EVENT_CATEGORIES.SAVE_OPERATION);
    const { error: deleteZonesError } = await supabase
      .from('zone_inspections')
      .delete()
      .eq('report_id', reportId);

    if (deleteZonesError) {
      log.error('saveDraftReport: delete zones failed', { reportId, error: deleteZonesError.message }, EVENT_CATEGORIES.API_ERROR);
      throw new Error(`Failed to update zones: ${deleteZonesError.message}`);
    }
  } else {
    log.debug('saveDraftReport: creating new report', { jobSiteId, month }, EVENT_CATEGORIES.SAVE_OPERATION);
    const { data: newReport, error: createError } = await supabase
      .from('inspection_reports')
      .insert({
        job_site_id: jobSiteId,
        job_site_name: jobSiteName,
        month,
        technicians,
        user_id: userId,
        is_draft: true,
        status_id: draftStatus?.id,
      })
      .select()
      .single();

    if (createError || !newReport) {
      log.error('saveDraftReport: create failed', { error: createError?.message }, EVENT_CATEGORIES.API_ERROR);
      throw new Error(`Failed to create draft: ${createError?.message}`);
    }

    reportId = newReport.id;
    log.info('saveDraftReport: new report created', { reportId }, EVENT_CATEGORIES.SAVE_OPERATION);
  }

  log.debug('saveDraftReport: saving zones', { controllerCount: controllers.length, reportId }, EVENT_CATEGORIES.SAVE_OPERATION);
  for (const controller of controllers) {
    log.debug('saveDraftReport: processing controller', { controllerNumber: controller.controller_number, zoneCount: controller.zones.length }, EVENT_CATEGORIES.SAVE_OPERATION);
    for (const zone of controller.zones) {
      const { data: zoneInspectionData, error: zoneError } = await supabase
        .from('zone_inspections')
        .insert({
          report_id: reportId,
          zone_id: zone.id,
          controller_id: controller.id,
          zone_number: zone.zone_number,
          type: zone.type,
          zone_type_name: zone.type,
          work_codes: zone.work_codes,
          notes: zone.notes,
          photo_urls: zone.photo_urls,
        })
        .select()
        .single();

      if (zoneError || !zoneInspectionData) {
        log.error('saveDraftReport: zone save failed', { zoneNumber: zone.zone_number, error: zoneError?.message }, EVENT_CATEGORIES.API_ERROR);
        throw new Error(`Failed to save zone: ${zoneError?.message}`);
      }

      if (zone.issues && zone.issues.length > 0) {
        log.debug('saveDraftReport: saving zone issues', { zoneNumber: zone.zone_number, issueCount: zone.issues.length, zoneInspectionId: zoneInspectionData.id }, EVENT_CATEGORIES.SAVE_OPERATION);
        for (const issue of zone.issues) {
          const { error: issueError } = await supabase
            .from('zone_issues')
            .insert({
              zone_inspection_id: zoneInspectionData.id,
              work_code: issue.work_code,
              notes: issue.notes,
              photo_urls: issue.photo_urls,
            });

          if (issueError) {
            log.error('saveDraftReport: zone issue save failed', { zoneInspectionId: zoneInspectionData.id, workCode: issue.work_code, error: issueError.message }, EVENT_CATEGORIES.API_ERROR);
          }
        }
      }
    }
  }

  log.info('saveDraftReport: completed', { reportId, controllerCount: controllers.length }, EVENT_CATEGORIES.SAVE_OPERATION);
  return reportId;
}

export async function submitInspectionReport(formData: InspectionFormData, userId: string): Promise<void> {
  log.info('submitInspectionReport: starting submission', {
    jobSiteId: formData.job_site_id, jobSiteName: formData.job_site_name, month: formData.month, controllerCount: formData.controllers.length,
  }, EVENT_CATEGORIES.WORKFLOW);

  const { data: submittedStatus } = await supabase
    .from('report_statuses')
    .select('id')
    .eq('status_type', 'submitted')
    .maybeSingle();

  const { data: reportData, error: reportError } = await supabase
    .from('inspection_reports')
    .insert({
      job_site_id: formData.job_site_id,
      job_site_name: formData.job_site_name,
      month: formData.month,
      technicians: formData.technicians,
      user_id: userId,
      is_draft: false,
      status_id: submittedStatus?.id,
    })
    .select()
    .single();

  if (reportError) {
    log.error('submitInspectionReport: report creation failed', { error: reportError.message }, EVENT_CATEGORIES.API_ERROR);
    throw new Error(`Failed to create report: ${reportError.message}`);
  }

  log.debug('submitInspectionReport: report created', { reportId: reportData.id }, EVENT_CATEGORIES.SAVE_OPERATION);

  for (const controller of formData.controllers) {
    for (const [zoneIndex, zone] of controller.zones.entries()) {
      const zonePhotoUrls: string[] = [];

      for (const [photoIndex, photo] of zone.photos.entries()) {
        try {
          const photoUrl = await uploadPhoto(
            photo,
            `zone_${reportData.id}_${zone.zone_number}_${photoIndex}`
          );
          zonePhotoUrls.push(photoUrl);
        } catch (error: any) {
          log.error('submitInspectionReport: zone photo upload failed', { zoneNumber: zone.zone_number, photoIndex, error: error?.message }, EVENT_CATEGORIES.PHOTO_UPLOAD);
        }
      }

      const { data: zoneInspectionData, error: zoneError } = await supabase
        .from('zone_inspections')
        .insert({
          report_id: reportData.id,
          zone_id: zone.id,
          controller_id: controller.id,
          zone_number: zone.zone_number,
          type: zone.type,
          zone_type_name: zone.type,
          work_codes: zone.work_codes,
          notes: zone.notes,
          photo_urls: zonePhotoUrls,
        })
        .select()
        .single();

      if (zoneError || !zoneInspectionData) {
        log.error('submitInspectionReport: zone inspection creation failed', { zoneNumber: zone.zone_number, error: zoneError?.message }, EVENT_CATEGORIES.API_ERROR);
        throw new Error(`Failed to create zone inspection: ${zoneError?.message}`);
      }

      if (zone.issues && zone.issues.length > 0) {
        for (const issue of zone.issues) {
          const issuePhotoUrls: string[] = [];

          for (const [photoIndex, photo] of issue.photos.entries()) {
            try {
              const photoUrl = await uploadPhoto(
                photo,
                `issue_${reportData.id}_${zone.zone_number}_${photoIndex}`
              );
              issuePhotoUrls.push(photoUrl);
            } catch (error: any) {
              log.error('submitInspectionReport: issue photo upload failed', { zoneNumber: zone.zone_number, photoIndex, error: error?.message }, EVENT_CATEGORIES.PHOTO_UPLOAD);
            }
          }

          const { error: issueError } = await supabase
            .from('zone_issues')
            .insert({
              zone_inspection_id: zoneInspectionData.id,
              work_code: issue.work_code,
              notes: issue.notes,
              photo_urls: issuePhotoUrls,
            });

          if (issueError) {
            log.error('submitInspectionReport: zone issue save failed', { workCode: issue.work_code, error: issueError.message }, EVENT_CATEGORIES.API_ERROR);
          }
        }
      }
    }
  }

  log.info('submitInspectionReport: submission completed', { reportId: reportData.id }, EVENT_CATEGORIES.WORKFLOW);
}
