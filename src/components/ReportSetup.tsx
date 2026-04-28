import { useState, useEffect } from 'react';
import { ChevronRight, AlertCircle, Trash2, CheckCircle } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { checkForDraftReport, deleteAllDraftReports, DraftInspection } from '../services/inspectionService';
import { createLogger, EVENT_CATEGORIES } from '../lib/eventLog';

interface ReportSetupProps {
  onStartInspection: (setup: {
    jobSiteName: string;
    jobSiteId: string;
    month: string;
    technicians: string[];
  }, draftData?: DraftInspection) => void;
}

const log = createLogger('ReportSetup');

export function ReportSetup({ onStartInspection }: ReportSetupProps) {
  const [jobSites, setJobSites] = useState<Array<{ id: string; name: string }>>([]);
  const [selectedJobSiteId, setSelectedJobSiteId] = useState<string>('');
  const [month, setMonth] = useState<string>(new Date().toISOString().slice(0, 10));
  const [technicians, setTechnicians] = useState<string[]>(['']);
  const [draftReport, setDraftReport] = useState<DraftInspection | null>(null);
  const [showDraftModal, setShowDraftModal] = useState(false);
  const [showCompletedModal, setShowCompletedModal] = useState(false);
  const [isCheckingDraft, setIsCheckingDraft] = useState(false);

  useEffect(() => {
    const fetchUserAndData = async () => {
      log.debug('fetchUserAndData started', undefined, EVENT_CATEGORIES.DATA_LOAD);
      const { data: { user } } = await supabase.auth.getUser();
      if (user?.email) {
        log.debug('fetchUserAndData resolved user', { email: user.email }, EVENT_CATEGORIES.DATA_LOAD);
        setTechnicians([user.email]);
      } else {
        log.warn('fetchUserAndData could not resolve user email', undefined, EVENT_CATEGORIES.AUTH_ERROR);
      }
      log.debug('fetchUserAndData completed', undefined, EVENT_CATEGORIES.DATA_LOAD);
    };

    const fetchJobSites = async () => {
      log.debug('fetchJobSites started', undefined, EVENT_CATEGORIES.DATA_LOAD);
      const { data, error } = await supabase
        .from('job_sites')
        .select('id, name')
        .eq('active', true)
        .order('name');

      if (data && !error) {
        log.info('fetchJobSites loaded job sites', { count: data.length }, EVENT_CATEGORIES.DATA_LOAD);
        setJobSites(data);
      } else {
        log.error('fetchJobSites failed to load job sites', { error: error?.message }, EVENT_CATEGORIES.API_ERROR);
      }
      log.debug('fetchJobSites completed', undefined, EVENT_CATEGORIES.DATA_LOAD);
    };

    log.info('Component mounted, fetching initial data', undefined, EVENT_CATEGORIES.WORKFLOW);
    fetchUserAndData();
    fetchJobSites();
  }, []);

  const handleTechnicianChange = (value: string) => {
    log.debug('handleTechnicianChange called', { value }, EVENT_CATEGORIES.USER_ACTION);
    setTechnicians([value]);
  };

  const checkForExistingReport = async (): Promise<'draft' | 'completed' | 'none'> => {
    if (isCheckingDraft) {
      log.debug('checkForExistingReport skipped, already checking', undefined, EVENT_CATEGORIES.WORKFLOW);
      return 'none';
    }

    log.debug('checkForExistingReport started', { selectedJobSiteId, month }, EVENT_CATEGORIES.WORKFLOW);
    setIsCheckingDraft(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        log.warn('checkForExistingReport aborted, no authenticated user', undefined, EVENT_CATEGORIES.AUTH_ERROR);
        return 'none';
      }

      const selectedSite = jobSites.find(s => s.id === selectedJobSiteId);
      if (!selectedSite) {
        log.warn('checkForExistingReport aborted, no matching job site found', { selectedJobSiteId }, EVENT_CATEGORIES.UNEXPECTED_STATE);
        return 'none';
      }

      log.debug('checkForExistingReport querying completed reports', { jobSiteName: selectedSite.name, month, userId: user.id }, EVENT_CATEGORIES.DATA_LOAD);
      const { data: completedReport } = await supabase
        .from('inspection_reports')
        .select('id, job_site_name, month, technicians, created_at')
        .eq('user_id', user.id)
        .eq('job_site_name', selectedSite.name)
        .eq('month', month)
        .eq('is_draft', false)
        .maybeSingle();

      if (completedReport) {
        log.info('Completed report found', { reportId: completedReport.id, jobSiteName: completedReport.job_site_name, month: completedReport.month }, EVENT_CATEGORIES.DATA_LOAD);
        setDraftReport({
          reportId: completedReport.id,
          jobSiteName: completedReport.job_site_name,
          month: completedReport.month,
          technicians: completedReport.technicians,
          controllers: [],
          lastUpdated: completedReport.created_at,
          totalDraftsForMonth: 1,
        });
        return 'completed';
      }

      log.debug('checkForExistingReport querying draft reports', { userId: user.id, month }, EVENT_CATEGORIES.DATA_LOAD);
      const draft = await checkForDraftReport(user.id, month);
      if (draft) {
        log.info('Draft report found', { reportId: draft.reportId, jobSiteName: draft.jobSiteName, totalDrafts: draft.totalDraftsForMonth }, EVENT_CATEGORIES.DATA_LOAD);
        setDraftReport(draft);
        return 'draft';
      }

      log.debug('checkForExistingReport completed, no existing report found', undefined, EVENT_CATEGORIES.DATA_LOAD);
      return 'none';
    } catch (error) {
      log.error('Failed to check for existing report', { error: error instanceof Error ? error.message : String(error) }, EVENT_CATEGORIES.API_ERROR);
      return 'none';
    } finally {
      setIsCheckingDraft(false);
    }
  };

  const handleStartInspection = async (e: React.FormEvent) => {
    e.preventDefault();
    log.info('handleStartInspection called', { selectedJobSiteId, month, technician: technicians[0] }, EVENT_CATEGORIES.USER_ACTION);

    if (!technicians[0]?.trim()) {
      log.warn('handleStartInspection validation failed, missing technician', undefined, EVENT_CATEGORIES.VALIDATION_ERROR);
      alert('Please enter a technician name');
      return;
    }

    const selectedSite = jobSites.find(s => s.id === selectedJobSiteId);
    if (!selectedSite) {
      log.warn('handleStartInspection validation failed, no property selected', { selectedJobSiteId }, EVENT_CATEGORIES.VALIDATION_ERROR);
      alert('Please select a property');
      return;
    }

    const reportStatus = await checkForExistingReport();
    log.debug('handleStartInspection report status resolved', { reportStatus, jobSiteName: selectedSite.name }, EVENT_CATEGORIES.WORKFLOW);

    if (reportStatus === 'completed') {
      log.info('Showing completed report modal', { jobSiteName: selectedSite.name, month }, EVENT_CATEGORIES.WORKFLOW);
      setShowCompletedModal(true);
    } else if (reportStatus === 'draft') {
      log.info('Showing draft report modal', { jobSiteName: selectedSite.name, month }, EVENT_CATEGORIES.WORKFLOW);
      setShowDraftModal(true);
    } else {
      log.info('Starting new inspection', { jobSiteName: selectedSite.name, jobSiteId: selectedJobSiteId, month }, EVENT_CATEGORIES.WORKFLOW);
      onStartInspection({
        jobSiteName: selectedSite.name,
        jobSiteId: selectedJobSiteId,
        month,
        technicians: [technicians[0].trim()],
      });
    }
  };

  const handleContinueDraft = () => {
    log.debug('handleContinueDraft called', undefined, EVENT_CATEGORIES.USER_ACTION);
    if (!draftReport) {
      log.warn('handleContinueDraft aborted, no draft report available', undefined, EVENT_CATEGORIES.UNEXPECTED_STATE);
      return;
    }

    const selectedSite = jobSites.find(s => s.name === draftReport.jobSiteName);
    if (!selectedSite) {
      log.warn('handleContinueDraft aborted, no matching job site found for draft', { jobSiteName: draftReport.jobSiteName }, EVENT_CATEGORIES.UNEXPECTED_STATE);
      return;
    }

    log.info('Continuing draft report', { reportId: draftReport.reportId, jobSiteName: draftReport.jobSiteName, month: draftReport.month }, EVENT_CATEGORIES.WORKFLOW);
    onStartInspection(
      {
        jobSiteName: draftReport.jobSiteName,
        jobSiteId: selectedSite.id,
        month: draftReport.month,
        technicians: draftReport.technicians,
      },
      draftReport
    );
  };

  const handleDeleteDraft = async () => {
    log.debug('handleDeleteDraft called', undefined, EVENT_CATEGORIES.USER_ACTION);
    if (!draftReport) {
      log.warn('handleDeleteDraft aborted, no draft report available', undefined, EVENT_CATEGORIES.UNEXPECTED_STATE);
      return;
    }

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        log.warn('handleDeleteDraft aborted, no authenticated user', undefined, EVENT_CATEGORIES.AUTH_ERROR);
        return;
      }

      log.info('Deleting draft reports', { userId: user.id, month, reportId: draftReport.reportId }, EVENT_CATEGORIES.SAVE_OPERATION);
      await deleteAllDraftReports(user.id, month);
      log.info('Draft reports deleted successfully', { userId: user.id, month }, EVENT_CATEGORIES.SAVE_OPERATION);
      setShowDraftModal(false);
      setDraftReport(null);

      const selectedSite = jobSites.find(s => s.id === selectedJobSiteId);
      if (selectedSite && technicians[0]?.trim()) {
        log.info('Starting new inspection after draft deletion', { jobSiteName: selectedSite.name, jobSiteId: selectedJobSiteId, month }, EVENT_CATEGORIES.WORKFLOW);
        onStartInspection({
          jobSiteName: selectedSite.name,
          jobSiteId: selectedJobSiteId,
          month,
          technicians: [technicians[0].trim()],
        });
      } else {
        log.warn('handleDeleteDraft could not start new inspection, missing site or technician', { selectedJobSiteId, hasTechnician: !!technicians[0]?.trim() }, EVENT_CATEGORIES.UNEXPECTED_STATE);
      }
    } catch (error) {
      log.error('Failed to delete drafts', { error: error instanceof Error ? error.message : String(error), reportId: draftReport.reportId }, EVENT_CATEGORIES.API_ERROR);
      alert('Failed to delete drafts. Please try again.');
    }
  };

  const handleEditCompletedReport = async () => {
    log.debug('handleEditCompletedReport called', undefined, EVENT_CATEGORIES.USER_ACTION);
    if (!draftReport) {
      log.warn('handleEditCompletedReport aborted, no draft report available', undefined, EVENT_CATEGORIES.UNEXPECTED_STATE);
      return;
    }

    try {
      log.info('Setting completed report back to draft', { reportId: draftReport.reportId }, EVENT_CATEGORIES.SAVE_OPERATION);
      const { error } = await supabase
        .from('inspection_reports')
        .update({ is_draft: true })
        .eq('id', draftReport.reportId);

      if (error) {
        log.error('Failed to set report to draft', { error: error.message, reportId: draftReport.reportId }, EVENT_CATEGORIES.API_ERROR);
        alert('Failed to edit report. Please try again.');
        return;
      }

      log.debug('Report set to draft successfully', { reportId: draftReport.reportId }, EVENT_CATEGORIES.SAVE_OPERATION);

      const selectedSite = jobSites.find(s => s.name === draftReport.jobSiteName);
      if (!selectedSite) {
        log.warn('handleEditCompletedReport aborted, no matching job site found', { jobSiteName: draftReport.jobSiteName }, EVENT_CATEGORIES.UNEXPECTED_STATE);
        return;
      }

      log.debug('Fetching controllers for completed report', { reportId: draftReport.reportId }, EVENT_CATEGORIES.DATA_LOAD);
      const { data: controllers } = await supabase
        .from('controllers')
        .select(`
          id,
          controller_number,
          description,
          location,
          photo_url,
          zone_inspections (
            id,
            zone_number,
            type,
            work_codes,
            notes,
            photo_urls
          )
        `)
        .eq('report_id', draftReport.reportId)
        .order('controller_number');

      const formattedControllers = controllers?.map(c => ({
        id: c.id,
        controller_number: c.controller_number,
        description: c.description,
        location: c.location,
        photo_url: c.photo_url,
        zoneCount: c.zone_inspections?.length || 0,
        zones: c.zone_inspections?.map(z => ({
          id: z.id,
          zone_number: z.zone_number,
          type: z.type,
          work_codes: z.work_codes,
          notes: z.notes,
          photo_urls: z.photo_urls,
        })) || []
      })) || [];

      log.info('Editing completed report', { reportId: draftReport.reportId, jobSiteName: draftReport.jobSiteName, controllerCount: formattedControllers.length }, EVENT_CATEGORIES.WORKFLOW);
      onStartInspection(
        {
          jobSiteName: draftReport.jobSiteName,
          jobSiteId: selectedSite.id,
          month: draftReport.month,
          technicians: draftReport.technicians,
        },
        {
          ...draftReport,
          controllers: formattedControllers,
        }
      );
    } catch (error) {
      log.error('Failed to edit completed report', { error: error instanceof Error ? error.message : String(error), reportId: draftReport.reportId }, EVENT_CATEGORIES.API_ERROR);
      alert('Failed to edit report. Please try again.');
    }
  };

  const handleCancelCompletedEdit = () => {
    log.info('User cancelled completed report edit, returning to setup', undefined, EVENT_CATEGORIES.USER_ACTION);
    setShowCompletedModal(false);
    setDraftReport(null);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-slate-100 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-xl p-8 max-w-2xl w-full">
        <h1 className="text-3xl font-bold text-theme-primary mb-2">Irrigation Inspection</h1>
        <p className="text-gray-600 mb-8">Set up your inspection report to begin</p>

        <form onSubmit={handleStartInspection} className="space-y-6">
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              Property *
            </label>
            <select
              required
              value={selectedJobSiteId}
              onChange={(e) => setSelectedJobSiteId(e.target.value)}
              className="w-full px-4 py-3 text-lg border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="">Select a property...</option>
              {jobSites.map((site) => (
                <option key={site.id} value={site.id}>
                  {site.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              Inspection Date *
            </label>
            <input
              type="date"
              required
              value={month}
              onChange={(e) => setMonth(e.target.value)}
              className="w-full px-4 py-3 text-lg border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              Technician *
            </label>
            <input
              type="text"
              required
              value={technicians[0] || ''}
              onChange={(e) => handleTechnicianChange(e.target.value)}
              placeholder="Technician name or email"
              className="w-full px-4 py-3 text-lg border border-gray-300 rounded-xl focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>

          <button
            type="submit"
            className="w-full flex items-center justify-center gap-3 px-6 py-4 bg-blue-600 text-white rounded-xl hover:bg-blue-700 font-semibold text-lg shadow-lg hover:shadow-xl transition-all"
          >
            Start Inspection
            <ChevronRight size={24} />
          </button>
        </form>
      </div>

      {showDraftModal && draftReport && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full">
            <div className="bg-yellow-500 text-white px-6 py-4 flex items-center gap-3">
              <AlertCircle size={28} />
              <h2 className="text-xl font-bold">Draft Report Found</h2>
            </div>

            <div className="p-6">
              <p className="text-gray-700 text-lg mb-4">
                {draftReport.totalDraftsForMonth > 1 ? (
                  <>
                    <span className="font-bold">{draftReport.totalDraftsForMonth} unsubmitted inspection reports</span> were found for <span className="font-bold">{draftReport.jobSiteName}</span> in <span className="font-bold">{draftReport.month}</span>.
                  </>
                ) : (
                  <>
                    An unsubmitted inspection report was found for <span className="font-bold">{draftReport.jobSiteName}</span> in <span className="font-bold">{draftReport.month}</span>.
                  </>
                )}
              </p>

              <div className="bg-gray-50 rounded-lg p-4 mb-6">
                <h3 className="font-semibold text-gray-800 mb-2">
                  {draftReport.totalDraftsForMonth > 1 ? 'Most Recent Draft:' : 'Draft Details:'}
                </h3>
                <ul className="space-y-1 text-gray-700">
                  <li><span className="font-medium">Property:</span> {draftReport.jobSiteName}</li>
                  <li><span className="font-medium">Month:</span> {draftReport.month}</li>
                  <li><span className="font-medium">Technicians:</span> {draftReport.technicians.join(', ')}</li>
                  <li><span className="font-medium">Controllers:</span> {draftReport.controllers.length}</li>
                  <li>
                    <span className="font-medium">Zones:</span>{' '}
                    {draftReport.controllers.reduce((sum, c) => sum + c.zones.length, 0)}
                  </li>
                  <li>
                    <span className="font-medium">Last Updated:</span>{' '}
                    {new Date(draftReport.lastUpdated).toLocaleString('en-US', {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                      hour: 'numeric',
                      minute: '2-digit',
                      hour12: true
                    })}
                  </li>
                </ul>
              </div>

              {draftReport.totalDraftsForMonth > 1 && (
                <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 mb-6">
                  <p className="text-yellow-800 text-sm">
                    <span className="font-semibold">Note:</span> Starting a new report will delete all {draftReport.totalDraftsForMonth} draft reports for this month.
                  </p>
                </div>
              )}

              <p className="text-gray-600 mb-6">
                Would you like to continue with {draftReport.totalDraftsForMonth > 1 ? 'the most recent draft' : 'this draft'} or start a new report?
              </p>

              <div className="flex gap-3">
                <button
                  onClick={handleContinueDraft}
                  className="flex-1 px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-semibold transition-colors"
                >
                  Continue Draft
                </button>
                <button
                  onClick={handleDeleteDraft}
                  className="flex items-center gap-2 px-6 py-3 bg-red-600 text-white rounded-lg hover:bg-red-700 font-semibold transition-colors"
                >
                  <Trash2 size={20} />
                  {draftReport.totalDraftsForMonth > 1 ? `Delete All ${draftReport.totalDraftsForMonth} Drafts` : 'Start New Report'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showCompletedModal && draftReport && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full">
            <div className="bg-green-600 text-white px-6 py-4 flex items-center gap-3">
              <CheckCircle size={28} />
              <h2 className="text-xl font-bold">Completed Report Found</h2>
            </div>

            <div className="p-6">
              <p className="text-gray-700 text-lg mb-4">
                A completed inspection report already exists for <span className="font-bold">{draftReport.jobSiteName}</span> in <span className="font-bold">{draftReport.month}</span>.
              </p>

              <div className="bg-gray-50 rounded-lg p-4 mb-6">
                <h3 className="font-semibold text-gray-800 mb-2">Report Details:</h3>
                <ul className="space-y-1 text-gray-700">
                  <li><span className="font-medium">Property:</span> {draftReport.jobSiteName}</li>
                  <li><span className="font-medium">Month:</span> {draftReport.month}</li>
                  <li><span className="font-medium">Technicians:</span> {draftReport.technicians.join(', ')}</li>
                  <li>
                    <span className="font-medium">Submitted:</span>{' '}
                    {new Date(draftReport.lastUpdated).toLocaleString('en-US', {
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                      hour: 'numeric',
                      minute: '2-digit',
                      hour12: true
                    })}
                  </li>
                </ul>
              </div>

              <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 mb-6">
                <p className="text-amber-800 text-sm">
                  <span className="font-semibold">Note:</span> Editing a completed report will set it back to draft mode. You will need to re-submit the report after making changes.
                </p>
              </div>

              <p className="text-gray-600 mb-6">
                Would you like to edit this completed report or return to the setup screen?
              </p>

              <div className="flex gap-3">
                <button
                  onClick={handleCancelCompletedEdit}
                  className="flex-1 px-6 py-3 bg-white border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 font-semibold transition-colors"
                >
                  Back to Setup
                </button>
                <button
                  onClick={handleEditCompletedReport}
                  className="flex-1 px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-semibold transition-colors"
                >
                  Edit Completed Report
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
