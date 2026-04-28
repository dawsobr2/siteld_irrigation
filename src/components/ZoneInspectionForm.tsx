import { useState } from 'react';
import { ZoneFormData, ZoneType, ZoneIssueFormData } from '../types/inspection';
import { CameraCapture, CaptureMode } from './CameraCapture';
import { Trash2, Camera, ImagePlus, Plus } from 'lucide-react';

interface ZoneInspectionFormProps {
  zone: ZoneFormData;
  onUpdate: (zone: ZoneFormData) => void;
  onDelete: () => void;
  workCodes: Array<{ code: string; description: string }>;
}

const ZONE_TYPES: ZoneType[] = ['rotor', 'spray', 'drip'];

export function ZoneInspectionForm({ zone, onUpdate, onDelete, workCodes }: ZoneInspectionFormProps) {
  const [activeCapture, setActiveCapture] = useState<{ issueId: string; mode: CaptureMode } | null>(null);

  const addIssue = () => {
    const newIssue: ZoneIssueFormData = {
      tempId: `issue-${Date.now()}`,
      work_code: workCodes.length > 0 ? workCodes[0].code : '',
      notes: '',
      photos: [],
      photo_urls: []
    };

    onUpdate({
      ...zone,
      issues: [...zone.issues, newIssue]
    });
  };

  const updateIssue = (issueIndex: number, updatedIssue: ZoneIssueFormData) => {
    const newIssues = [...zone.issues];
    newIssues[issueIndex] = updatedIssue;
    onUpdate({ ...zone, issues: newIssues });
  };

  const removeIssue = (issueIndex: number) => {
    onUpdate({
      ...zone,
      issues: zone.issues.filter((_, i) => i !== issueIndex)
    });
  };

  const handlePhotoCapture = (issueIndex: number, photoDataUrl: string) => {
    const base64Data = photoDataUrl.split(',')[1];
    const byteCharacters = atob(base64Data);
    const byteNumbers = new Array(byteCharacters.length);
    for (let i = 0; i < byteCharacters.length; i++) {
      byteNumbers[i] = byteCharacters.charCodeAt(i);
    }
    const byteArray = new Uint8Array(byteNumbers);
    const blob = new Blob([byteArray], { type: 'image/jpeg' });
    const file = new File([blob], 'photo.jpg', { type: 'image/jpeg' });
    const newIssues = [...zone.issues];
    newIssues[issueIndex] = {
      ...newIssues[issueIndex],
      photos: [...newIssues[issueIndex].photos, file]
    };
    onUpdate({ ...zone, issues: newIssues });
    setActiveCapture(null);
  };

  const handleRemovePhoto = (issueIndex: number, photoIndex: number) => {
    const newIssues = [...zone.issues];
    newIssues[issueIndex] = {
      ...newIssues[issueIndex],
      photos: newIssues[issueIndex].photos.filter((_, i) => i !== photoIndex)
    };
    onUpdate({ ...zone, issues: newIssues });
  };

  return (
    <div className="bg-white rounded-lg p-4 shadow-sm border border-gray-200">
      <div className="flex justify-between items-start mb-4">
        <div>
          <h4 className="text-md font-semibold text-gray-800">Zone {zone.zone_number}</h4>
          <p className="text-sm text-gray-600 capitalize">{zone.type}</p>
        </div>
        <button
          type="button"
          onClick={onDelete}
          className="text-red-600 hover:text-red-700"
        >
          <Trash2 size={18} />
        </button>
      </div>

      <div className="space-y-4">
        {zone.issues.length === 0 ? (
          <div className="text-center py-4 text-gray-500">
            <p className="mb-2">No issues recorded</p>
          </div>
        ) : (
          zone.issues.map((issue, issueIndex) => (
            <div key={issue.tempId} className="p-3 bg-gray-50 rounded-lg border border-gray-200">
              <div className="flex justify-between items-start mb-3">
                <h5 className="text-sm font-medium text-gray-700">Issue {issueIndex + 1}</h5>
                <button
                  type="button"
                  onClick={() => removeIssue(issueIndex)}
                  className="text-red-600 hover:text-red-700"
                  title="Remove Issue"
                >
                  <Trash2 size={16} />
                </button>
              </div>

              <div className="space-y-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Work Code
                  </label>
                  <select
                    value={issue.work_code}
                    onChange={(e) => updateIssue(issueIndex, { ...issue, work_code: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                  >
                    {workCodes.map((wc) => (
                      <option key={wc.code} value={wc.code}>
                        {wc.code} - {wc.description}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Notes
                  </label>
                  <textarea
                    value={issue.notes}
                    onChange={(e) => updateIssue(issueIndex, { ...issue, notes: e.target.value })}
                    rows={2}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                    placeholder="Describe the issue..."
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Photos
                  </label>

                  {issue.photos.length > 0 && (
                    <div className="flex flex-wrap gap-2 mb-2">
                      {issue.photos.map((photo, photoIndex) => (
                        <div key={photoIndex} className="relative">
                          <img
                            src={URL.createObjectURL(photo)}
                            alt={`Issue ${issueIndex + 1} photo ${photoIndex + 1}`}
                            className="w-20 h-20 object-cover rounded border border-gray-300"
                          />
                          <button
                            type="button"
                            onClick={() => handleRemovePhoto(issueIndex, photoIndex)}
                            className="absolute -top-2 -right-2 p-1 bg-red-600 text-white rounded-full hover:bg-red-700"
                          >
                            <Trash2 size={12} />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {activeCapture?.issueId === issue.tempId ? (
                    <CameraCapture
                      onCapture={(photoUrl) => handlePhotoCapture(issueIndex, photoUrl)}
                      onClose={() => setActiveCapture(null)}
                      mode={activeCapture.mode}
                    />
                  ) : (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setActiveCapture({ issueId: issue.tempId, mode: 'camera' })}
                        className="flex items-center gap-2 px-3 py-2 bg-white text-gray-700 rounded-lg hover:bg-gray-100 transition-colors border border-gray-300 text-sm"
                      >
                        <Camera size={16} />
                        Camera
                      </button>
                      <button
                        type="button"
                        onClick={() => setActiveCapture({ issueId: issue.tempId, mode: 'gallery' })}
                        className="flex items-center gap-2 px-3 py-2 bg-white text-gray-700 rounded-lg hover:bg-gray-100 transition-colors border border-gray-300 text-sm"
                      >
                        <ImagePlus size={16} />
                        Gallery
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))
        )}

        <button
          type="button"
          onClick={addIssue}
          className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
        >
          <Plus size={18} />
          Add Issue
        </button>
      </div>
    </div>
  );
}
