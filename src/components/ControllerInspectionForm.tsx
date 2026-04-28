import { useState, useEffect } from 'react';
import { Monitor, CheckCircle, AlertTriangle, ChevronLeft, ChevronRight, List } from 'lucide-react';
import { PhotoCapture } from './PhotoCapture';
import { PHOTO_BUCKETS } from '../lib/photoUpload';
import { InspectionProgressBar, InspectionQuickNav, ItemStatus } from './InspectionProgressBar';
import { createLogger, EVENT_CATEGORIES } from '../lib/eventLog';

const log = createLogger('ControllerInspectionForm');

interface WorkCodeTranslation {
  work_code_id: string;
  locale: string;
  translated_code: string;
  translated_description: string;
}

interface ControllerFailureCode {
  id?: string;
  code: string;
  description: string;
  is_default: boolean;
  is_issue: boolean;
}

interface Controller {
  id: string;
  name: string;
  controller_number: number;
  location: string;
  photo_url: string | null;
}

interface ControllerInspection {
  controller_id: string;
  failure_codes: string[];
  notes: string;
  photo_urls: string[];
}

interface ControllerInspectionFormProps {
  controllers: Controller[];
  inspections: ControllerInspection[];
  failureCodes: ControllerFailureCode[];
  onInspectionChange: (inspections: ControllerInspection[]) => void;
  expandedControllers?: Set<string>;
  onExpandedChange?: (expanded: Set<string>) => void;
  translations?: WorkCodeTranslation[];
}

export function ControllerInspectionForm({
  controllers,
  inspections,
  failureCodes,
  onInspectionChange,
  translations = [],
}: ControllerInspectionFormProps) {
  const [localInspections, setLocalInspections] = useState<ControllerInspection[]>(inspections);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [showQuickNav, setShowQuickNav] = useState(false);

  useEffect(() => {
    log.info('Component initialized', { itemCount: controllers.length }, EVENT_CATEGORIES.WORKFLOW);
    const updatedInspections = controllers.map(controller => {
      const existing = localInspections.find(i => i.controller_id === controller.id);
      if (existing) return existing;
      const defaultCode = failureCodes.find(fc => fc.is_default);
      return {
        controller_id: controller.id,
        failure_codes: defaultCode ? [defaultCode.code] : [],
        notes: '',
        photo_urls: [],
      };
    });
    setLocalInspections(updatedInspections);
  }, [controllers, failureCodes]);

  const getStatus = (controllerId: string): ItemStatus => {
    const inspection = localInspections.find(i => i.controller_id === controllerId);
    if (!inspection || inspection.failure_codes.length === 0) return 'pending';
    const hasIssue = inspection.failure_codes.some(code => {
      const fc = failureCodes.find(f => f.code === code);
      return fc?.is_issue;
    });
    return hasIssue ? 'issues' : 'good';
  };

  const handleFailureCodeToggle = (controllerId: string, code: string) => {
    const currentInspection = localInspections.find(i => i.controller_id === controllerId);
    const hasCode = currentInspection?.failure_codes.includes(code) || false;
    log.debug('Failure code toggled', { itemId: controllerId, code, isAdding: !hasCode, isRemoving: hasCode }, EVENT_CATEGORIES.USER_ACTION);
    const updated = localInspections.map(inspection => {
      if (inspection.controller_id !== controllerId) return inspection;
      const hasCode = inspection.failure_codes.includes(code);
      const clicked = failureCodes.find(fc => fc.code === code);
      if (!clicked) return inspection;

      let newCodes: string[];
      if (hasCode) {
        newCodes = inspection.failure_codes.filter(c => c !== code);
      } else if (clicked.is_issue) {
        newCodes = [...inspection.failure_codes.filter(c => {
          const fc = failureCodes.find(f => f.code === c);
          return fc?.is_issue;
        }), code];
      } else {
        newCodes = [code];
      }

      return { ...inspection, failure_codes: newCodes };
    });
    setLocalInspections(updated);
    onInspectionChange(updated);
  };

  const handleNotesChange = (controllerId: string, notes: string) => {
    log.debug('Notes changed', { itemId: controllerId, notesLength: notes.length }, EVENT_CATEGORIES.USER_ACTION);
    const updated = localInspections.map(inspection =>
      inspection.controller_id === controllerId ? { ...inspection, notes } : inspection
    );
    setLocalInspections(updated);
    onInspectionChange(updated);
  };

  const handlePhotosChange = (controllerId: string, urls: string[]) => {
    log.debug('Photos changed', { itemId: controllerId, photoCount: urls.length }, EVENT_CATEGORIES.PHOTO_UPLOAD);
    const updated = localInspections.map(inspection =>
      inspection.controller_id === controllerId ? { ...inspection, photo_urls: urls } : inspection
    );
    setLocalInspections(updated);
    onInspectionChange(updated);
  };

  const goNext = () => {
    log.debug('Navigation: goNext', { currentIndex }, EVENT_CATEGORIES.NAVIGATION);
    if (currentIndex < controllers.length - 1) setCurrentIndex(currentIndex + 1);
  };

  const goPrev = () => {
    log.debug('Navigation: goPrev', { currentIndex }, EVENT_CATEGORIES.NAVIGATION);
    if (currentIndex > 0) setCurrentIndex(currentIndex - 1);
  };

  if (controllers.length === 0) {
    return (
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-8 text-center">
        <Monitor size={48} className="mx-auto text-gray-300 mb-4" />
        <h3 className="text-lg font-semibold text-theme-secondary mb-2">No Controllers</h3>
        <p className="text-gray-500">No controllers configured for this property</p>
      </div>
    );
  }

  const controller = controllers[currentIndex];
  const inspection = localInspections.find(i => i.controller_id === controller.id);
  const status = getStatus(controller.id);

  const progressItems = controllers.map(c => ({
    id: c.id,
    label: `Controller #${c.controller_number}${c.name ? ` - ${c.name}` : ''}`,
    status: getStatus(c.id),
  }));

  const getTranslatedCode = (fc: ControllerFailureCode) => {
    if (!fc.id || translations.length === 0) return fc.code;
    const t = translations.find(tr => tr.work_code_id === fc.id);
    return t?.translated_code || fc.code;
  };

  const getTranslatedDescription = (fc: ControllerFailureCode) => {
    if (!fc.id || translations.length === 0) return fc.description;
    const t = translations.find(tr => tr.work_code_id === fc.id);
    return t?.translated_description || fc.description;
  };

  const sortedCodes = [...failureCodes].sort((a, b) => {
    if (a.is_issue === b.is_issue) return 0;
    return a.is_issue ? 1 : -1;
  });

  return (
    <div className="space-y-3">
      <button onClick={() => { log.debug('Quick nav opened', { currentIndex }, EVENT_CATEGORIES.NAVIGATION); setShowQuickNav(true); }} className="w-full">
        <InspectionProgressBar
          items={progressItems}
          currentIndex={currentIndex}
          onItemTap={setCurrentIndex}
        />
      </button>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="bg-gray-50 border-b border-gray-200 px-4 py-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 min-w-0">
              <Monitor size={18} className="text-gray-500 flex-shrink-0" />
              <div className="min-w-0">
                <h3 className="font-semibold text-gray-800 text-sm truncate">
                  Controller #{controller.controller_number}
                  {controller.name && ` - ${controller.name}`}
                </h3>
                {controller.location && (
                  <p className="text-xs text-gray-500 truncate">{controller.location}</p>
                )}
              </div>
            </div>
            <div className="flex-shrink-0 ml-2">
              {status === 'good' ? (
                <span className="inline-flex items-center gap-1 px-2 py-1 bg-emerald-100 text-emerald-700 rounded-md text-xs font-medium">
                  <CheckCircle size={14} /> OK
                </span>
              ) : status === 'issues' ? (
                <span className="inline-flex items-center gap-1 px-2 py-1 bg-amber-100 text-amber-700 rounded-md text-xs font-medium">
                  <AlertTriangle size={14} /> Issues
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 px-2 py-1 bg-gray-100 text-gray-600 rounded-md text-xs font-medium">
                  <AlertTriangle size={14} /> Pending
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="p-3">
          <div className="grid grid-cols-1 gap-2">
            {sortedCodes.map(failureCode => {
              const isChecked = inspection?.failure_codes.includes(failureCode.code) || false;
              return (
                <button
                  key={failureCode.code}
                  onClick={() => handleFailureCodeToggle(controller.id, failureCode.code)}
                  className={`flex items-center gap-3 p-3 rounded-lg border-2 transition-all text-left active:scale-[0.98] ${
                    isChecked
                      ? failureCode.is_issue
                        ? 'border-red-400 bg-red-50'
                        : 'border-emerald-400 bg-emerald-50'
                      : 'border-gray-200 bg-white'
                  }`}
                >
                  <div className={`w-5 h-5 rounded border-2 flex items-center justify-center flex-shrink-0 ${
                    isChecked
                      ? failureCode.is_issue ? 'border-red-500 bg-red-500' : 'border-emerald-500 bg-emerald-500'
                      : 'border-gray-300'
                  }`}>
                    {isChecked && <CheckCircle size={14} className="text-white" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <span className="text-sm font-medium text-gray-900 block">{getTranslatedCode(failureCode)}</span>
                    <span className="text-xs text-gray-500 block truncate">{getTranslatedDescription(failureCode)}</span>
                  </div>
                </button>
              );
            })}
          </div>

          {status === 'issues' && (
            <div className="mt-3 space-y-3">
              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1.5">
                  Failure Notes <span className="text-red-500">*</span>
                </label>
                <textarea
                  value={inspection?.notes || ''}
                  onChange={(e) => handleNotesChange(controller.id, e.target.value)}
                  rows={3}
                  className="w-full px-3 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm resize-none"
                  placeholder="Describe the issues found..."
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-600 mb-1.5">Photos (optional)</label>
                <PhotoCapture
                  photoUrls={inspection?.photo_urls || []}
                  bucket={PHOTO_BUCKETS.INSPECTION}
                  pathPrefix={`controller_${controller.id}`}
                  onPhotosChange={(urls) => handlePhotosChange(controller.id, urls)}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="flex items-center gap-3">
        <button
          onClick={goPrev}
          disabled={currentIndex === 0}
          className="flex-1 flex items-center justify-center gap-2 py-3.5 bg-white border border-gray-300 rounded-xl text-gray-700 font-medium disabled:opacity-30 disabled:cursor-not-allowed active:bg-gray-100 transition-colors"
        >
          <ChevronLeft size={20} />
          <span>Prev</span>
        </button>
        <button
          onClick={() => { log.debug('Quick nav opened', { currentIndex }, EVENT_CATEGORIES.NAVIGATION); setShowQuickNav(true); }}
          className="p-3.5 bg-white border border-gray-300 rounded-xl text-gray-600 active:bg-gray-100 transition-colors"
          title="Jump to controller"
        >
          <List size={20} />
        </button>
        <button
          onClick={goNext}
          disabled={currentIndex === controllers.length - 1}
          className="flex-1 flex items-center justify-center gap-2 py-3.5 bg-blue-600 text-white rounded-xl font-medium disabled:opacity-30 disabled:cursor-not-allowed active:bg-blue-700 transition-colors"
        >
          <span>Next</span>
          <ChevronRight size={20} />
        </button>
      </div>

      <InspectionQuickNav
        items={progressItems}
        currentIndex={currentIndex}
        onSelect={(index) => { log.debug('Quick nav selected', { selectedIndex: index }, EVENT_CATEGORIES.NAVIGATION); setCurrentIndex(index); }}
        isOpen={showQuickNav}
        onClose={() => setShowQuickNav(false)}
        title="Jump to Controller"
      />
    </div>
  );
}
