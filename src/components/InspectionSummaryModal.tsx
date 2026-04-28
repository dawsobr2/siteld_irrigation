import { X, CheckCircle, AlertCircle } from 'lucide-react';
import { createLogger, EVENT_CATEGORIES } from '../lib/eventLog';

interface WorkCodeTranslation {
  work_code_id: string;
  locale: string;
  translated_code: string;
  translated_description: string;
}

interface WorkCode {
  id?: string;
  code: string;
  description: string;
  is_default: boolean;
  is_issue: boolean;
}

interface FailureCode {
  id?: string;
  code: string;
  description: string;
  is_default: boolean;
  is_issue: boolean;
}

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

interface InspectionSummaryModalProps {
  jobSiteName: string;
  controllers: ControllerData[];
  controllerInspections: ControllerInspection[];
  controllerFailureCodes: FailureCode[];
  doubleChecks: DoubleCheckData[];
  doublecheckInspections: DoubleCheckInspection[];
  doublecheckFailureCodes: FailureCode[];
  zoneInspections: ZoneInspection[];
  workCodes: WorkCode[];
  translations?: WorkCodeTranslation[];
  onConfirm: () => void;
  onCancel: () => void;
  isSubmitting: boolean;
}

export function InspectionSummaryModal({
  jobSiteName,
  controllers,
  controllerInspections,
  controllerFailureCodes,
  doubleChecks,
  doublecheckInspections,
  doublecheckFailureCodes,
  zoneInspections,
  workCodes,
  translations = [],
  onConfirm,
  onCancel,
  isSubmitting,
}: InspectionSummaryModalProps) {
  const log = createLogger('InspectionSummaryModal');

  const totalControllers = controllers.length;
  const totalDoubleChecks = doubleChecks.length;
  const totalZones = controllers.reduce((sum, c) => sum + c.zones.length, 0);

  const controllersWithIssues = controllerInspections.filter(ci =>
    ci.failure_codes.some(code => {
      const fc = controllerFailureCodes.find(f => f.code === code);
      return fc?.is_issue;
    })
  ).length;

  const doublechecksWithIssues = doublecheckInspections.filter(di =>
    di.failure_codes.some(code => {
      const fc = doublecheckFailureCodes.find(f => f.code === code);
      return fc?.is_issue;
    })
  ).length;

  const zonesWithIssues = zoneInspections.filter(zi =>
    zi.issues.some(issue => {
      const wc = workCodes.find(w => w.code === issue.work_code);
      return wc?.is_issue;
    })
  ).length;

  const totalPhotos =
    controllerInspections.reduce((sum, ci) => sum + (ci.photo_urls?.length || 0), 0) +
    doublecheckInspections.reduce((sum, di) => sum + di.photo_urls.length, 0) +
    zoneInspections.reduce((sum, zi) => sum + zi.issues.reduce((s, i) => s + i.photo_urls.length, 0), 0);

  // Validation: Check for uninspected items
  const inspectedControllerIds = new Set(
    controllerInspections
      .filter(ci => ci.failure_codes && ci.failure_codes.length > 0)
      .map(ci => ci.controller_id)
  );
  const uninspectedControllers = controllers.filter(c => !inspectedControllerIds.has(c.id));

  const inspectedDoubleCheckIds = new Set(
    doublecheckInspections
      .filter(di => di.failure_codes && di.failure_codes.length > 0)
      .map(di => di.doublecheck_id)
  );
  const uninspectedDoubleChecks = doubleChecks.filter(dc => !inspectedDoubleCheckIds.has(dc.id));

  const allZones = controllers.flatMap(c => c.zones.map(z => ({ ...z, controllerId: c.id })));
  const inspectedZoneIds = new Set(
    zoneInspections
      .filter(zi => zi.issues && zi.issues.length > 0)
      .map(zi => zi.zone_id)
  );
  const uninspectedZones = allZones.filter(z => !inspectedZoneIds.has(z.id));

  const hasUninspectedItems = uninspectedControllers.length > 0 ||
                              uninspectedDoubleChecks.length > 0 ||
                              uninspectedZones.length > 0;

  log.info('Summary modal rendered', {
    totalControllers,
    totalDoubleChecks,
    totalZones,
    controllersWithIssues,
    doublechecksWithIssues,
    zonesWithIssues,
    totalPhotos,
    hasUninspectedItems,
  }, EVENT_CATEGORIES.WORKFLOW);

  if (hasUninspectedItems) {
    log.warn('Inspection has uninspected items', {
      uninspectedControllers: uninspectedControllers.length,
      uninspectedDoubleChecks: uninspectedDoubleChecks.length,
      uninspectedZones: uninspectedZones.length,
    }, EVENT_CATEGORIES.VALIDATION_ERROR);
  }

  const getTranslatedFailureCode = (code: string, codes: FailureCode[]) => {
    if (translations.length === 0) return code;
    const fc = codes.find(f => f.code === code);
    if (!fc?.id) return code;
    const t = translations.find(tr => tr.work_code_id === fc.id);
    return t?.translated_code || code;
  };

  const getTranslatedWorkCode = (code: string) => {
    if (translations.length === 0) return code;
    const wc = workCodes.find(w => w.code === code);
    if (!wc?.id) return code;
    const t = translations.find(tr => tr.work_code_id === wc.id);
    return t?.translated_code || code;
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50 overflow-y-auto">
      <div className="bg-white rounded-xl shadow-2xl max-w-5xl w-full max-h-[90vh] overflow-hidden flex flex-col my-8">
        <div className="bg-green-600 text-white px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <CheckCircle size={28} />
            <h2 className="text-xl font-bold">Review Inspection Report</h2>
          </div>
          <button
            onClick={() => { log.info('User clicked cancel (X button)', {}, EVENT_CATEGORIES.USER_ACTION); onCancel(); }}
            disabled={isSubmitting}
            className="p-1 hover:bg-green-700 rounded-lg transition-colors disabled:opacity-50"
          >
            <X size={24} />
          </button>
        </div>

        <div className="p-6 overflow-y-auto flex-1">
          <div className="bg-gradient-to-r from-green-50 to-slate-50 rounded-lg p-6 mb-6">
            <h3 className="text-lg font-bold text-theme-primary mb-4">Report Information</h3>
            <div className="grid grid-cols-1 gap-2">
              <div>
                <p className="text-sm text-gray-600 font-medium">Property</p>
                <p className="text-base text-gray-900">{jobSiteName}</p>
              </div>
            </div>
          </div>

          {hasUninspectedItems && (
            <div className="bg-red-50 border-2 border-red-300 rounded-lg p-4 mb-6">
              <div className="flex items-start gap-3">
                <AlertCircle className="text-red-600 flex-shrink-0 mt-0.5" size={24} />
                <div className="flex-1">
                  <h3 className="text-lg font-bold text-red-800 mb-2">Incomplete Inspection</h3>
                  <p className="text-sm text-red-700 mb-3">
                    All devices and zones must be inspected before submitting the report.
                  </p>
                  <div className="space-y-2">
                    {uninspectedControllers.length > 0 && (
                      <div className="bg-white rounded p-3">
                        <p className="text-sm font-semibold text-red-800 mb-1">
                          Uninspected Controllers ({uninspectedControllers.length}):
                        </p>
                        <div className="text-xs text-gray-700 space-y-1">
                          {uninspectedControllers.map(c => (
                            <div key={c.id}>
                              Controller #{c.controller_number} - {c.location}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                    {uninspectedDoubleChecks.length > 0 && (
                      <div className="bg-white rounded p-3">
                        <p className="text-sm font-semibold text-red-800 mb-1">
                          Uninspected Double Checks ({uninspectedDoubleChecks.length}):
                        </p>
                        <div className="text-xs text-gray-700 space-y-1">
                          {uninspectedDoubleChecks.map(dc => (
                            <div key={dc.id}>
                              {dc.size}" - {dc.description}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                    {uninspectedZones.length > 0 && (
                      <div className="bg-white rounded p-3">
                        <p className="text-sm font-semibold text-red-800 mb-1">
                          Uninspected Zones ({uninspectedZones.length}):
                        </p>
                        <div className="text-xs text-gray-700 space-y-1 max-h-32 overflow-y-auto">
                          {uninspectedZones.map(z => {
                            const controller = controllers.find(c => c.id === z.controllerId);
                            return (
                              <div key={z.id}>
                                Controller #{controller?.controller_number}, Zone #{z.zone_number} - {z.location}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
            <div className="bg-white border-2 border-blue-200 rounded-lg p-4">
              <p className="text-sm text-gray-600 font-medium">Controllers</p>
              <p className="text-2xl font-bold text-blue-600">{totalControllers}</p>
              {controllersWithIssues > 0 && (
                <p className="text-xs text-red-600 mt-1">{controllersWithIssues} with issues</p>
              )}
            </div>
            <div className="bg-white border-2 border-teal-200 rounded-lg p-4">
              <p className="text-sm text-gray-600 font-medium">Double Checks</p>
              <p className="text-2xl font-bold text-teal-600">{totalDoubleChecks}</p>
              {doublechecksWithIssues > 0 && (
                <p className="text-xs text-red-600 mt-1">{doublechecksWithIssues} with issues</p>
              )}
            </div>
            <div className="bg-white border-2 border-green-200 rounded-lg p-4">
              <p className="text-sm text-gray-600 font-medium">Zones</p>
              <p className="text-2xl font-bold text-green-600">{totalZones}</p>
              {zonesWithIssues > 0 && (
                <p className="text-xs text-red-600 mt-1">{zonesWithIssues} with issues</p>
              )}
            </div>
            <div className="bg-white border-2 border-orange-200 rounded-lg p-4">
              <p className="text-sm text-gray-600 font-medium">Photos</p>
              <p className="text-2xl font-bold text-orange-600">{totalPhotos}</p>
            </div>
          </div>

          <div className="space-y-6">
            {controllersWithIssues > 0 && (
              <div>
                <h3 className="text-lg font-bold text-theme-primary mb-3">Controllers with Issues</h3>
                {controllerInspections
                  .filter(ci => ci.failure_codes.some(code => {
                    const fc = controllerFailureCodes.find(f => f.code === code);
                    return fc?.is_issue;
                  }))
                  .map(inspection => {
                    const controller = controllers.find(c => c.id === inspection.controller_id);
                    if (!controller) return null;

                    return (
                      <div key={controller.id} className="bg-white border border-gray-200 rounded-lg p-4 mb-3">
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex-1">
                            <h4 className="font-semibold text-gray-800">
                              Controller #{controller.controller_number}
                              {controller.name && ` - ${controller.name}`}
                            </h4>
                            <p className="text-sm text-gray-600 mb-2">{controller.location}</p>
                            <div className="flex flex-wrap gap-2 mb-2">
                              {inspection.failure_codes
                                .filter(code => {
                                  const fc = controllerFailureCodes.find(f => f.code === code);
                                  return fc?.is_issue;
                                })
                                .map(code => (
                                  <span
                                    key={code}
                                    className="inline-block px-2 py-1 bg-red-100 text-red-800 text-xs font-semibold rounded"
                                  >
                                    {getTranslatedFailureCode(code, controllerFailureCodes)}
                                  </span>
                                ))}
                            </div>
                            {inspection.notes && (
                              <div className="bg-blue-50 border-l-2 border-blue-400 px-3 py-2 rounded">
                                <p className="text-xs font-semibold text-blue-800 mb-1">Notes:</p>
                                <p className="text-sm text-gray-700">{inspection.notes}</p>
                              </div>
                            )}
                            {inspection.photo_urls && inspection.photo_urls.length > 0 && (
                              <div className="mt-2">
                                <p className="text-xs font-semibold text-orange-800 mb-2">Photos:</p>
                                <div className="flex flex-wrap gap-2">
                                  {inspection.photo_urls.map((url, idx) => (
                                    <div key={idx} className="relative group">
                                      <img
                                        src={url}
                                        alt={`Photo ${idx + 1}`}
                                        className="w-20 h-20 object-cover rounded-lg border-2 border-orange-200 cursor-pointer hover:border-orange-400 transition-all"
                                        onClick={() => window.open(url, '_blank')}
                                      />
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
              </div>
            )}

            {doublechecksWithIssues > 0 && (
              <div>
                <h3 className="text-lg font-bold text-theme-primary mb-3">Double Checks with Issues</h3>
                {doublecheckInspections
                  .filter(di => di.failure_codes.some(code => {
                    const fc = doublecheckFailureCodes.find(f => f.code === code);
                    return fc?.is_issue;
                  }))
                  .map(inspection => {
                    const doubleCheck = doubleChecks.find(dc => dc.id === inspection.doublecheck_id);
                    if (!doubleCheck) return null;

                    return (
                      <div key={doubleCheck.id} className="bg-white border border-gray-200 rounded-lg p-4 mb-3">
                        <h4 className="font-semibold text-gray-800 mb-2">
                          {doubleCheck.size}" Double Check - {doubleCheck.description}
                        </h4>
                        <div className="flex flex-wrap gap-2 mb-2">
                          {inspection.failure_codes
                            .filter(code => {
                              const fc = doublecheckFailureCodes.find(f => f.code === code);
                              return fc?.is_issue;
                            })
                            .map(code => (
                              <span
                                key={code}
                                className="inline-block px-2 py-1 bg-red-100 text-red-800 text-xs font-semibold rounded"
                              >
                                {getTranslatedFailureCode(code, doublecheckFailureCodes)}
                              </span>
                            ))}
                        </div>
                        {inspection.notes && (
                          <div className="bg-blue-50 border-l-2 border-blue-400 px-3 py-2 rounded mb-2">
                            <p className="text-xs font-semibold text-blue-800 mb-1">Notes:</p>
                            <p className="text-sm text-gray-700">{inspection.notes}</p>
                          </div>
                        )}
                        {inspection.photo_urls.length > 0 && (
                          <div>
                            <p className="text-xs font-semibold text-orange-800 mb-2">Photos:</p>
                            <div className="flex flex-wrap gap-2">
                              {inspection.photo_urls.map((url, idx) => (
                                <div key={idx} className="relative group">
                                  <img
                                    src={url}
                                    alt={`Photo ${idx + 1}`}
                                    className="w-20 h-20 object-cover rounded-lg border-2 border-orange-200 cursor-pointer hover:border-orange-400 transition-all"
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

            {zonesWithIssues > 0 && (
              <div>
                <h3 className="text-lg font-bold text-theme-primary mb-3">Zones with Issues</h3>
                {zoneInspections
                  .filter(zi => zi.issues.some(issue => {
                    const wc = workCodes.find(w => w.code === issue.work_code);
                    return wc?.is_issue;
                  }))
                  .map(inspection => {
                    const zone = controllers.flatMap(c => c.zones).find(z => z.id === inspection.zone_id);
                    if (!zone) return null;

                    const controller = controllers.find(c => c.zones.some(z => z.id === inspection.zone_id));
                    if (!controller) return null;

                    const issueEntries = inspection.issues.filter(issue => {
                      const wc = workCodes.find(w => w.code === issue.work_code);
                      return wc?.is_issue;
                    });

                    return (
                      <div key={zone.id} className="bg-white border border-gray-200 rounded-lg p-4 mb-3">
                        <h4 className="font-semibold text-gray-800 mb-2">
                          Controller #{controller.controller_number}, Zone #{zone.zone_number} ({zone.type})
                        </h4>
                        <p className="text-sm text-gray-600 mb-2">{zone.location}</p>
                        <div className="space-y-3">
                          {issueEntries.map((issue, idx) => (
                            <div key={idx} className="border border-amber-200 rounded-lg p-3 bg-amber-50">
                              <span className="inline-block px-2 py-1 bg-amber-100 text-amber-800 text-xs font-semibold rounded mb-2">
                                {getTranslatedWorkCode(issue.work_code)}
                              </span>
                              {issue.notes && (
                                <div className="bg-white border-l-2 border-blue-400 px-3 py-2 rounded mb-2">
                                  <p className="text-xs font-semibold text-blue-800 mb-1">Notes:</p>
                                  <p className="text-sm text-gray-700">{issue.notes}</p>
                                </div>
                              )}
                              {issue.photo_urls.length > 0 && (
                                <div>
                                  <p className="text-xs font-semibold text-orange-800 mb-2">Photos:</p>
                                  <div className="flex flex-wrap gap-2">
                                    {issue.photo_urls.map((url, pIdx) => (
                                      <div key={pIdx} className="relative group">
                                        <img
                                          src={url}
                                          alt={`Photo ${pIdx + 1}`}
                                          className="w-20 h-20 object-cover rounded-lg border-2 border-orange-200 cursor-pointer hover:border-orange-400 transition-all"
                                          onClick={() => window.open(url, '_blank')}
                                        />
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
              </div>
            )}
          </div>
        </div>

        <div className="bg-gray-50 px-6 py-4 border-t border-gray-200 flex gap-3">
          <button
            onClick={() => { log.info('User clicked Back to Edit', {}, EVENT_CATEGORIES.USER_ACTION); onCancel(); }}
            disabled={isSubmitting}
            className="flex-1 px-6 py-3 bg-white border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 font-semibold transition-colors disabled:opacity-50"
          >
            Back to Edit
          </button>
          <button
            onClick={() => { log.info('User clicked Confirm & Submit Report', {}, EVENT_CATEGORIES.USER_ACTION); onConfirm(); }}
            disabled={isSubmitting || hasUninspectedItems}
            className="flex-1 px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            title={hasUninspectedItems ? 'All devices and zones must be inspected before submitting' : ''}
          >
            {isSubmitting ? (
              <>
                <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-white"></div>
                Submitting...
              </>
            ) : (
              <>
                <CheckCircle size={20} />
                Confirm & Submit Report
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
