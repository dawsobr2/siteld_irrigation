import { useState, useEffect } from 'react';
import { Droplets, CheckCircle, AlertTriangle, ChevronDown, ChevronRight, Plus, Trash2 } from 'lucide-react';
import { PhotoCapture } from './PhotoCapture';
import { PHOTO_BUCKETS } from '../lib/photoUpload';

interface WorkCode {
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

interface ZoneIssueFormProps {
  zone: Zone;
  controllerNumber: number;
  inspection: ZoneInspection;
  workCodes: WorkCode[];
  onInspectionChange: (zoneId: string, inspection: ZoneInspection) => void;
  isExpanded?: boolean;
  onExpandedChange?: (zoneId: string, expanded: boolean) => void;
}

export function ZoneIssueForm({
  zone,
  controllerNumber,
  inspection,
  workCodes,
  onInspectionChange,
  isExpanded: externalIsExpanded,
  onExpandedChange,
}: ZoneIssueFormProps) {
  const [localInspection, setLocalInspection] = useState<ZoneInspection>(inspection);
  const [internalIsExpanded, setInternalIsExpanded] = useState(false);

  const isExpanded = externalIsExpanded ?? internalIsExpanded;
  const setIsExpanded = (expanded: boolean) => {
    if (onExpandedChange) {
      onExpandedChange(zone.id, expanded);
    } else {
      setInternalIsExpanded(expanded);
    }
  };

  useEffect(() => {
    setLocalInspection(inspection);
  }, [inspection]);

  const getDefaultWorkCode = () =>
    workCodes.find(wc => !wc.is_issue)?.code || workCodes[0]?.code || '';

  const handleAddIssue = () => {
    const newIssue: ZoneIssueEntry = {
      tempId: `issue-${Date.now()}-${Math.random().toString(36).slice(2)}`,
      work_code: getDefaultWorkCode(),
      notes: '',
      photo_urls: [],
    };
    const updated = {
      ...localInspection,
      issues: [...localInspection.issues, newIssue],
    };
    setLocalInspection(updated);
    onInspectionChange(zone.id, updated);
  };

  const handleRemoveIssue = (issueIndex: number) => {
    const updated = {
      ...localInspection,
      issues: localInspection.issues.filter((_, i) => i !== issueIndex),
    };
    setLocalInspection(updated);
    onInspectionChange(zone.id, updated);
  };

  const handleIssueChange = (issueIndex: number, field: keyof ZoneIssueEntry, value: any) => {
    const newIssues = [...localInspection.issues];
    newIssues[issueIndex] = { ...newIssues[issueIndex], [field]: value };
    const updated = { ...localInspection, issues: newIssues };
    setLocalInspection(updated);
    onInspectionChange(zone.id, updated);
  };

  const handlePhotosChange = (issueIndex: number, urls: string[]) => {
    handleIssueChange(issueIndex, 'photo_urls', urls);
  };

  const getInspectionStatus = () => {
    if (localInspection.issues.length === 0) return 'pending';
    const hasAnyIssue = localInspection.issues.some(issue => {
      const wc = workCodes.find(w => w.code === issue.work_code);
      return wc?.is_issue;
    });
    return hasAnyIssue ? 'issues' : 'good';
  };

  const status = getInspectionStatus();

  return (
    <div className="bg-white rounded-xl shadow-sm border border-gray-200 overflow-hidden">
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full bg-gray-50 border-b border-gray-200 p-4 flex items-center justify-between hover:bg-gray-100 transition-colors"
      >
        <div className="flex items-center gap-3">
          {isExpanded ? <ChevronDown size={20} className="text-gray-600" /> : <ChevronRight size={20} className="text-gray-600" />}
          <Droplets size={20} className="text-gray-600" />
          <div className="text-left">
            <h3 className="font-semibold text-gray-800">
              Controller #{controllerNumber} - Zone #{zone.zone_number}
            </h3>
            <p className="text-sm text-gray-600 capitalize">
              {zone.type} {zone.location && `- ${zone.location}`}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {status === 'good' ? (
            <div className="flex items-center gap-2 px-3 py-1 bg-green-100 text-green-800 rounded-lg">
              <CheckCircle size={16} />
              <span className="text-sm font-medium">No Issues</span>
            </div>
          ) : status === 'pending' ? (
            <div className="flex items-center gap-2 px-3 py-1 bg-gray-100 text-gray-800 rounded-lg">
              <AlertTriangle size={16} />
              <span className="text-sm font-medium">Inspection Required</span>
            </div>
          ) : (
            <div className="flex items-center gap-2 px-3 py-1 bg-yellow-100 text-yellow-800 rounded-lg">
              <AlertTriangle size={16} />
              <span className="text-sm font-medium">
                {localInspection.issues.filter(i => {
                  const wc = workCodes.find(w => w.code === i.work_code);
                  return wc?.is_issue;
                }).length} Issue{localInspection.issues.filter(i => {
                  const wc = workCodes.find(w => w.code === i.work_code);
                  return wc?.is_issue;
                }).length !== 1 ? 's' : ''} Found
              </span>
            </div>
          )}
        </div>
      </button>

      {isExpanded && (
        <div className="p-4">
          <div className="space-y-3">
            {localInspection.issues.map((issue, issueIndex) => {
              const selectedWc = workCodes.find(w => w.code === issue.work_code);
              const isIssueType = selectedWc?.is_issue;

              return (
                <div
                  key={issue.tempId}
                  className={`rounded-lg border p-4 transition-colors ${
                    isIssueType ? 'border-amber-300 bg-amber-50' : 'border-gray-200 bg-gray-50'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div className="flex-1 space-y-3">
                      <div>
                        <label className="block text-xs font-medium text-gray-500 mb-1">Work Code</label>
                        <select
                          value={issue.work_code}
                          onChange={(e) => handleIssueChange(issueIndex, 'work_code', e.target.value)}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                        >
                          {workCodes.map((wc) => (
                            <option key={wc.code} value={wc.code}>
                              {wc.code}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-gray-500 mb-1">Notes</label>
                        <textarea
                          value={issue.notes}
                          onChange={(e) => handleIssueChange(issueIndex, 'notes', e.target.value)}
                          rows={2}
                          className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm resize-vertical"
                          placeholder="Add notes for this work code..."
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-medium text-gray-500 mb-1">Photos</label>
                        <PhotoCapture
                          photoUrls={issue.photo_urls}
                          bucket={PHOTO_BUCKETS.INSPECTION}
                          pathPrefix={`zone_${zone.id}_issue${issueIndex}`}
                          onPhotosChange={(urls) => handlePhotosChange(issueIndex, urls)}
                        />
                      </div>
                    </div>

                    {localInspection.issues.length > 1 && (
                      <button
                        onClick={() => handleRemoveIssue(issueIndex)}
                        className="p-2 text-red-500 hover:bg-red-50 rounded-lg transition-colors flex-shrink-0 mt-5"
                        title="Remove"
                      >
                        <Trash2 size={18} />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <button
            onClick={handleAddIssue}
            className="w-full mt-3 flex items-center justify-center gap-2 px-4 py-2.5 border-2 border-dashed border-gray-300 text-gray-600 rounded-lg hover:border-blue-400 hover:text-blue-600 hover:bg-blue-50 transition-colors text-sm font-medium"
          >
            <Plus size={16} />
            Add Work Code
          </button>
        </div>
      )}
    </div>
  );
}
