import { useState, useEffect } from 'react';
import { Droplets, CheckCircle, AlertTriangle, ChevronLeft, ChevronRight, List, Plus, Trash2 } from 'lucide-react';
import { PhotoCapture } from './PhotoCapture';
import { PHOTO_BUCKETS } from '../lib/photoUpload';
import { InspectionProgressBar, InspectionQuickNav, ItemStatus } from './InspectionProgressBar';
import { createLogger, EVENT_CATEGORIES } from '../lib/eventLog';

const log = createLogger('ZonesInspectionForm');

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

interface Zone {
  id: string;
  zone_number: number;
  type: string;
  location: string;
}

interface Controller {
  id: string;
  name: string;
  controller_number: number;
  location: string;
  zones: Zone[];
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

interface FlatZone {
  zone: Zone;
  controllerNumber: number;
  controllerId: string;
}

interface ZonesInspectionFormProps {
  controllers: Controller[];
  inspections: ZoneInspection[];
  workCodes: WorkCode[];
  onInspectionsChange: (inspections: ZoneInspection[]) => void;
  expandedControllers?: Set<string>;
  onExpandedControllersChange?: (expanded: Set<string>) => void;
  expandedZones?: Set<string>;
  onExpandedZonesChange?: (expanded: Set<string>) => void;
  translations?: WorkCodeTranslation[];
}

export function ZonesInspectionForm({
  controllers,
  inspections,
  workCodes,
  onInspectionsChange,
  translations = [],
}: ZonesInspectionFormProps) {
  const [localInspections, setLocalInspections] = useState<ZoneInspection[]>(inspections);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [showQuickNav, setShowQuickNav] = useState(false);

  const flatZones: FlatZone[] = controllers.flatMap(c =>
    c.zones.map(z => ({
      zone: z,
      controllerNumber: c.controller_number,
      controllerId: c.id,
    }))
  );

  useEffect(() => {
    const allZones = controllers.flatMap(c => c.zones);
    log.info('Component initialized', { zoneCount: allZones.length, controllerCount: controllers.length }, EVENT_CATEGORIES.WORKFLOW);
    setLocalInspections(prev => {
      return allZones.map(zone => {
        const existing = prev.find(i => i.zone_id === zone.id);
        if (existing) return existing;
        return {
          zone_id: zone.id,
          issues: [{
            tempId: `issue-${zone.id}-${Date.now()}`,
            work_code: '',
            notes: '',
            photo_urls: [],
          }],
        };
      });
    });
  }, [controllers, workCodes]);

  const getStatus = (zoneId: string): ItemStatus => {
    const inspection = localInspections.find(i => i.zone_id === zoneId);
    if (!inspection || inspection.issues.length === 0) return 'pending';
    const allSelected = inspection.issues.every(issue => issue.work_code !== '');
    if (!allSelected) return 'pending';
    const hasIssue = inspection.issues.some(issue => {
      const wc = workCodes.find(w => w.code === issue.work_code);
      return wc?.is_issue;
    });
    return hasIssue ? 'issues' : 'good';
  };

  const handleAddIssue = (zoneId: string) => {
    log.info('Issue added', { zoneId }, EVENT_CATEGORIES.USER_ACTION);
    const newIssue: ZoneIssueEntry = {
      tempId: `issue-${Date.now()}-${Math.random().toString(36).slice(2)}`,
      work_code: '',
      notes: '',
      photo_urls: [],
    };
    const updated = localInspections.map(insp =>
      insp.zone_id === zoneId
        ? { ...insp, issues: [...insp.issues, newIssue] }
        : insp
    );
    setLocalInspections(updated);
    onInspectionsChange(updated);
  };

  const handleRemoveIssue = (zoneId: string, issueIndex: number) => {
    log.info('Issue removed', { zoneId, issueIndex }, EVENT_CATEGORIES.USER_ACTION);
    const updated = localInspections.map(insp =>
      insp.zone_id === zoneId
        ? { ...insp, issues: insp.issues.filter((_, i) => i !== issueIndex) }
        : insp
    );
    setLocalInspections(updated);
    onInspectionsChange(updated);
  };

  const handleIssueFieldChange = (zoneId: string, issueIndex: number, field: keyof ZoneIssueEntry, value: any) => {
    if (field === 'work_code') {
      log.debug('Failure code toggled', { itemId: zoneId, code: value, isAdding: !!value, isRemoving: !value }, EVENT_CATEGORIES.USER_ACTION);
    } else if (field === 'notes') {
      log.debug('Notes changed', { itemId: zoneId, notesLength: (value as string).length }, EVENT_CATEGORIES.USER_ACTION);
    }
    const updated = localInspections.map(insp => {
      if (insp.zone_id !== zoneId) return insp;
      const newIssues = [...insp.issues];
      newIssues[issueIndex] = { ...newIssues[issueIndex], [field]: value };
      return { ...insp, issues: newIssues };
    });
    setLocalInspections(updated);
    onInspectionsChange(updated);
  };

  const handlePhotosChange = (zoneId: string, issueIndex: number, urls: string[]) => {
    log.debug('Photos changed', { itemId: zoneId, photoCount: urls.length }, EVENT_CATEGORIES.PHOTO_UPLOAD);
    const updated = localInspections.map(insp => {
      if (insp.zone_id !== zoneId) return insp;
      const newIssues = [...insp.issues];
      newIssues[issueIndex] = { ...newIssues[issueIndex], photo_urls: urls };
      return { ...insp, issues: newIssues };
    });
    setLocalInspections(updated);
    onInspectionsChange(updated);
  };

  const goNext = () => {
    log.debug('Navigation: goNext', { currentIndex }, EVENT_CATEGORIES.NAVIGATION);
    if (currentIndex < flatZones.length - 1) setCurrentIndex(currentIndex + 1);
  };

  const goPrev = () => {
    log.debug('Navigation: goPrev', { currentIndex }, EVENT_CATEGORIES.NAVIGATION);
    if (currentIndex > 0) setCurrentIndex(currentIndex - 1);
  };

  const totalZones = flatZones.length;

  if (controllers.length === 0 || totalZones === 0) {
    return (
      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-8 text-center">
        <Droplets size={48} className="mx-auto text-gray-300 mb-4" />
        <h3 className="text-lg font-semibold text-theme-secondary mb-2">No Zones</h3>
        <p className="text-gray-500">No zones configured for this property</p>
      </div>
    );
  }

  const current = flatZones[currentIndex];
  const inspection = localInspections.find(i => i.zone_id === current.zone.id);
  const status = getStatus(current.zone.id);

  const progressItems = flatZones.map(fz => ({
    id: fz.zone.id,
    label: `C#${fz.controllerNumber} Z#${fz.zone.zone_number} - ${fz.zone.type}`,
    status: getStatus(fz.zone.id),
  }));

  const getTranslatedCode = (wc: WorkCode) => {
    if (!wc.id || translations.length === 0) return wc.code;
    const t = translations.find(tr => tr.work_code_id === wc.id);
    return t?.translated_code || wc.code;
  };

  const issueWorkCodes = workCodes.filter(wc => wc.is_issue);
  const nonIssueWorkCodes = workCodes.filter(wc => !wc.is_issue);
  const sortedWorkCodes = [...nonIssueWorkCodes, ...issueWorkCodes];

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
              <Droplets size={18} className="text-blue-500 flex-shrink-0" />
              <div className="min-w-0">
                <h3 className="font-semibold text-gray-800 text-sm truncate">
                  C#{current.controllerNumber} - Zone #{current.zone.zone_number}
                </h3>
                <p className="text-xs text-gray-500 truncate capitalize">
                  {current.zone.type}{current.zone.location && ` - ${current.zone.location}`}
                </p>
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

        <div className="p-3 space-y-2">
          {inspection?.issues.map((issue, issueIndex) => {
            const selectedWc = workCodes.find(w => w.code === issue.work_code);
            const isIssueType = selectedWc?.is_issue;

            return (
              <div
                key={issue.tempId}
                className={`rounded-lg border p-3 transition-colors ${
                  isIssueType ? 'border-amber-300 bg-amber-50' : 'border-gray-200 bg-gray-50'
                }`}
              >
                <div className="flex items-start gap-2">
                  <div className="flex-1 space-y-2">
                    <select
                      value={issue.work_code}
                      onChange={(e) => handleIssueFieldChange(current.zone.id, issueIndex, 'work_code', e.target.value)}
                      className={`w-full px-3 py-2 border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm ${
                        issue.work_code === '' ? 'border-amber-400 bg-amber-50 text-gray-500' : 'border-gray-300'
                      }`}
                    >
                      <option value="" disabled>-- Select Work Code --</option>
                      {sortedWorkCodes.map((wc) => (
                        <option key={wc.code} value={wc.code}>
                          {getTranslatedCode(wc)} {wc.is_issue ? '(Issue)' : ''}
                        </option>
                      ))}
                    </select>

                    {isIssueType && (
                      <>
                        <textarea
                          value={issue.notes}
                          onChange={(e) => handleIssueFieldChange(current.zone.id, issueIndex, 'notes', e.target.value)}
                          rows={2}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm resize-none"
                          placeholder="Describe the issue..."
                        />

                        <PhotoCapture
                          photoUrls={issue.photo_urls}
                          bucket={PHOTO_BUCKETS.INSPECTION}
                          pathPrefix={`zone_${current.zone.id}_issue${issueIndex}`}
                          onPhotosChange={(urls) => handlePhotosChange(current.zone.id, issueIndex, urls)}
                        />
                      </>
                    )}
                  </div>

                  {(inspection?.issues.length || 0) > 1 && (
                    <button
                      onClick={() => handleRemoveIssue(current.zone.id, issueIndex)}
                      className="p-1.5 text-red-500 hover:bg-red-50 rounded-lg transition-colors flex-shrink-0"
                    >
                      <Trash2 size={16} />
                    </button>
                  )}
                </div>
              </div>
            );
          })}

          <button
            onClick={() => handleAddIssue(current.zone.id)}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 border-2 border-dashed border-gray-300 text-gray-600 rounded-lg hover:border-blue-400 hover:text-blue-600 hover:bg-blue-50 transition-colors text-sm font-medium active:scale-[0.98]"
          >
            <Plus size={16} />
            Add Work Code
          </button>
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
          title="Jump to zone"
        >
          <List size={20} />
        </button>
        <button
          onClick={goNext}
          disabled={currentIndex === flatZones.length - 1}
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
        title="Jump to Zone"
      />
    </div>
  );
}
