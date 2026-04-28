import { useState, useRef, useEffect } from 'react';
import { X, Camera, ImagePlus, Save, AlertCircle, Plus, Trash2, MoreVertical, Loader2 } from 'lucide-react';
import { CameraCapture, CaptureMode } from './CameraCapture';
import { supabase } from '../lib/supabase';
import { ConfirmModal } from './ConfirmModal';
import { PHOTO_BUCKETS, uploadPhotoFile } from '../lib/photoUpload';
import { createLogger, EVENT_CATEGORIES } from '../lib/eventLog';

const log = createLogger('ZoneInspectionModal');

interface ZoneIssue {
  tempId: string;
  work_code: string;
  notes: string;
  photo_urls: string[];
}

interface Zone {
  id: string;
  zone_number: number;
  type: string;
  work_codes: string;
  notes: string;
  photo_urls: string[];
  issues?: ZoneIssue[];
}

interface WorkCodeTranslation {
  work_code_id: string;
  locale: string;
  translated_code: string;
  translated_description: string;
}

interface ZoneInspectionModalProps {
  controllerId: string;
  controllerNumber: number;
  controllerDescription: string;
  zones: Zone[];
  workCodes: Array<{ id?: string; code: string; description: string }>;
  translations?: WorkCodeTranslation[];
  onClose: () => void;
  onSave: (zones: Zone[]) => void;
  isSaving?: boolean;
}

export function ZoneInspectionModal({
  controllerId,
  controllerNumber,
  controllerDescription,
  zones,
  workCodes,
  translations = [],
  onClose,
  onSave,
  isSaving = false,
}: ZoneInspectionModalProps) {
  const [editedZones, setEditedZones] = useState<Zone[]>(
    [...zones].sort((a, b) => a.zone_number - b.zone_number).map(zone => {
      const existingIssues = zone.issues || [];
      const defaultWorkCode = workCodes.find(wc => wc.code.toLowerCase().includes('no issues'))?.code || workCodes[0]?.code || '';

      if (existingIssues.length === 0) {
        return {
          ...zone,
          issues: [{
            tempId: `issue-${zone.id}-${Date.now()}`,
            work_code: defaultWorkCode,
            notes: '',
            photo_urls: []
          }]
        };
      }

      return {
        ...zone,
        issues: existingIssues
      };
    })
  );
  const [activeCapture, setActiveCapture] = useState<{ zoneIndex: number; issueIndex?: number; mode: CaptureMode } | null>(null);
  const [missingWorkCodes, setMissingWorkCodes] = useState<Set<number>>(new Set());
  const [showError, setShowError] = useState(false);
  const [isSavingPhoto, setIsSavingPhoto] = useState<{ zoneIndex: number; issueIndex?: number } | null>(null);
  const [openMenuIndex, setOpenMenuIndex] = useState<number | null>(null);
  const zoneRefs = useRef<(HTMLDivElement | null)[]>([]);
  const [deleteZoneConfirm, setDeleteZoneConfirm] = useState<{ index: number; zoneNumber: number } | null>(null);
  const [defaultZoneType, setDefaultZoneType] = useState<string>('spray');

  useEffect(() => {
    log.info('Modal opened', { controllerNumber, zoneCount: zones.length }, EVENT_CATEGORIES.NAVIGATION);
  }, []);

  useEffect(() => {
    const fetchDefaultZoneType = async () => {
      try {
        const { data, error } = await supabase
          .from('zone_types')
          .select('name')
          .eq('is_default', true)
          .maybeSingle();

        if (error) throw error;
        log.debug('fetchDefaultZoneType result', { defaultZoneType: data?.name ?? null }, EVENT_CATEGORIES.DATA_LOAD);
        if (data) {
          setDefaultZoneType(data.name);
        }
      } catch (error) {
        log.error('Error fetching default zone type', { error: error instanceof Error ? error.message : String(error) }, EVENT_CATEGORIES.API_ERROR);
      }
    };

    fetchDefaultZoneType();
  }, []);

  const handleZoneChange = async (index: number, field: keyof Zone, value: any) => {
    log.debug('Zone change', { field, value, zoneIndex: index }, EVENT_CATEGORIES.USER_ACTION);
    const newZones = [...editedZones];
    newZones[index] = { ...newZones[index], [field]: value };
    setEditedZones(newZones);

    if (field === 'type' && newZones[index].id) {
      await supabase
        .from('zones')
        .update({ type: value })
        .eq('id', newZones[index].id);
    }
  };

  const handleAddIssue = (zoneIndex: number) => {
    log.debug('Issue add', { zoneIndex }, EVENT_CATEGORIES.USER_ACTION);
    const newZones = [...editedZones];
    const defaultWorkCode = workCodes.find(wc => wc.code.toLowerCase().includes('no issues'))?.code || workCodes[0]?.code || '';

    const newIssue: ZoneIssue = {
      tempId: `issue-${Date.now()}`,
      work_code: defaultWorkCode,
      notes: '',
      photo_urls: []
    };

    newZones[zoneIndex] = {
      ...newZones[zoneIndex],
      issues: [...(newZones[zoneIndex].issues || []), newIssue]
    };

    setEditedZones(newZones);
  };

  const handleRemoveIssue = (zoneIndex: number, issueIndex: number) => {
    log.debug('Issue remove', { zoneIndex, issueIndex }, EVENT_CATEGORIES.USER_ACTION);
    const newZones = [...editedZones];
    newZones[zoneIndex] = {
      ...newZones[zoneIndex],
      issues: newZones[zoneIndex].issues?.filter((_, i) => i !== issueIndex) || []
    };
    setEditedZones(newZones);
  };

  const handleIssueChange = (zoneIndex: number, issueIndex: number, field: keyof ZoneIssue, value: any) => {
    log.debug('Issue field change', { zoneIndex, issueIndex, field }, EVENT_CATEGORIES.USER_ACTION);
    const newZones = [...editedZones];
    const issues = [...(newZones[zoneIndex].issues || [])];
    issues[issueIndex] = { ...issues[issueIndex], [field]: value };
    newZones[zoneIndex] = { ...newZones[zoneIndex], issues };
    setEditedZones(newZones);
  };

  const handlePhotoCapture = async (file: File) => {
    if (!activeCapture) return;

    log.debug('Photo capture started', { zoneIndex: activeCapture.zoneIndex, issueIndex: activeCapture.issueIndex, mode: activeCapture.mode }, EVENT_CATEGORIES.PHOTO_UPLOAD);
    setIsSavingPhoto({ zoneIndex: activeCapture.zoneIndex, issueIndex: activeCapture.issueIndex });
    const { zoneIndex, issueIndex } = activeCapture;
    setActiveCapture(null);

    const localPreview = URL.createObjectURL(file);

    const addPreview = (zones: Zone[]) => {
      const newZones = [...zones];
      if (issueIndex !== undefined) {
        const issues = [...(newZones[zoneIndex].issues || [])];
        issues[issueIndex] = { ...issues[issueIndex], photo_urls: [...issues[issueIndex].photo_urls, localPreview] };
        newZones[zoneIndex] = { ...newZones[zoneIndex], issues };
      } else {
        newZones[zoneIndex] = { ...newZones[zoneIndex], photo_urls: [...newZones[zoneIndex].photo_urls, localPreview] };
      }
      return newZones;
    };

    setEditedZones(prev => addPreview(prev));

    try {
      const zone = editedZones[zoneIndex];
      const path = `zone_${zone.id}_${issueIndex !== undefined ? `issue${issueIndex}` : 'zone'}_${Date.now()}.jpg`;
      const publicUrl = await uploadPhotoFile(file, PHOTO_BUCKETS.INSPECTION, path);
      log.info('Photo uploaded successfully', { zoneIndex, issueIndex, path }, EVENT_CATEGORIES.PHOTO_UPLOAD);

      setEditedZones(prev => {
        const updated = [...prev];
        if (issueIndex !== undefined) {
          const issues = [...(updated[zoneIndex].issues || [])];
          issues[issueIndex] = { ...issues[issueIndex], photo_urls: issues[issueIndex].photo_urls.map(u => u === localPreview ? publicUrl : u) };
          updated[zoneIndex] = { ...updated[zoneIndex], issues };
        } else {
          updated[zoneIndex] = { ...updated[zoneIndex], photo_urls: updated[zoneIndex].photo_urls.map(u => u === localPreview ? publicUrl : u) };
        }
        return updated;
      });
    } catch (err) {
      log.error('Error uploading photo', { error: err instanceof Error ? err.message : String(err), zoneIndex, issueIndex }, EVENT_CATEGORIES.PHOTO_UPLOAD);
      setEditedZones(prev => {
        const reverted = [...prev];
        if (issueIndex !== undefined) {
          const issues = [...(reverted[zoneIndex].issues || [])];
          issues[issueIndex] = { ...issues[issueIndex], photo_urls: issues[issueIndex].photo_urls.filter(u => u !== localPreview) };
          reverted[zoneIndex] = { ...reverted[zoneIndex], issues };
        } else {
          reverted[zoneIndex] = { ...reverted[zoneIndex], photo_urls: reverted[zoneIndex].photo_urls.filter(u => u !== localPreview) };
        }
        return reverted;
      });
    } finally {
      setIsSavingPhoto(null);
    }
  };

  const handleRemovePhoto = (zoneIndex: number, photoIndex: number, issueIndex?: number) => {
    log.debug('Photo remove', { zoneIndex, photoIndex, issueIndex }, EVENT_CATEGORIES.USER_ACTION);
    const newZones = [...editedZones];

    if (issueIndex !== undefined) {
      const issues = [...(newZones[zoneIndex].issues || [])];
      issues[issueIndex] = {
        ...issues[issueIndex],
        photo_urls: issues[issueIndex].photo_urls.filter((_, i) => i !== photoIndex)
      };
      newZones[zoneIndex] = { ...newZones[zoneIndex], issues };
    } else {
      const newPhotoUrls = newZones[zoneIndex].photo_urls.filter((_, i) => i !== photoIndex);
      newZones[zoneIndex] = {
        ...newZones[zoneIndex],
        photo_urls: newPhotoUrls,
      };
    }

    setEditedZones(newZones);
  };

  const handleAddZone = async () => {
    const maxZoneNumber = editedZones.length > 0
      ? Math.max(...editedZones.map(z => z.zone_number))
      : 0;

    const { data, error } = await supabase
      .from('zones')
      .insert({
        controller_id: controllerId,
        zone_number: maxZoneNumber + 1,
        type: defaultZoneType,
        location: '',
      })
      .select()
      .single();

    if (data && !error) {
      log.info('Zone added', { zoneId: data.id, zoneNumber: data.zone_number, controllerId }, EVENT_CATEGORIES.USER_ACTION);
      const defaultWorkCode = workCodes.find(wc => wc.code.toLowerCase().includes('no issues'))?.code || workCodes[0]?.code || '';

      const newZone: Zone = {
        id: data.id,
        zone_number: data.zone_number,
        type: data.type,
        work_codes: '',
        notes: '',
        photo_urls: data.photo_urls || [],
        issues: [{
          tempId: `issue-${data.id}-${Date.now()}`,
          work_code: defaultWorkCode,
          notes: '',
          photo_urls: []
        }]
      };
      setEditedZones([...editedZones, newZone].sort((a, b) => a.zone_number - b.zone_number));
    }
  };

  const handleDeleteZone = async () => {
    if (!deleteZoneConfirm) return;

    const zone = editedZones[deleteZoneConfirm.index];

    if (zone.id) {
      const { error } = await supabase
        .from('zones')
        .delete()
        .eq('id', zone.id);

      if (error) {
        alert('Failed to delete zone: ' + error.message);
        return;
      }
    }

    log.info('Zone deleted', { zoneId: zone.id, zoneNumber: deleteZoneConfirm.zoneNumber }, EVENT_CATEGORIES.USER_ACTION);
    const newZones = editedZones.filter((_, i) => i !== deleteZoneConfirm.index);
    setEditedZones(newZones);
    setDeleteZoneConfirm(null);
  };

  const handleSave = async () => {
    log.info('Save initiated', { zoneCount: editedZones.length }, EVENT_CATEGORIES.SAVE_OPERATION);
    const missingCodes = new Set<number>();
    editedZones.forEach((zone, index) => {
      if ((!zone.issues || zone.issues.length === 0) && (!zone.work_codes || zone.work_codes.trim() === '')) {
        missingCodes.add(index);
      }
    });

    if (missingCodes.size > 0) {
      log.info('Validation failure', { missingWorkCodesCount: missingCodes.size }, EVENT_CATEGORIES.VALIDATION_ERROR);
      setMissingWorkCodes(missingCodes);
      setShowError(true);

      const firstMissingIndex = Array.from(missingCodes)[0];
      zoneRefs.current[firstMissingIndex]?.scrollIntoView({
        behavior: 'smooth',
        block: 'center'
      });

      setTimeout(() => setShowError(false), 5000);
      return;
    }

    setMissingWorkCodes(new Set());
    await onSave(editedZones);
    onClose();
  };

  useEffect(() => {
    if (missingWorkCodes.size > 0) {
      const timer = setTimeout(() => {
        setMissingWorkCodes(new Set());
      }, 5000);
      return () => clearTimeout(timer);
    }
  }, [missingWorkCodes]);

  const getTranslatedCode = (wc: { id?: string; code: string }) => {
    if (!wc.id || translations.length === 0) return wc.code;
    const t = translations.find(tr => tr.work_code_id === wc.id);
    return t?.translated_code || wc.code;
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black bg-opacity-50">
      <div className="bg-white rounded-2xl shadow-2xl max-w-6xl w-full max-h-[90vh] overflow-hidden flex flex-col">
        <div className="bg-gradient-to-r from-blue-600 to-blue-700 text-white p-6 flex justify-between items-center">
          <div>
            <h2 className="text-2xl font-bold">Controller #{controllerNumber}</h2>
            <p className="text-blue-100 mt-1">{controllerDescription}</p>
          </div>
          <div className="flex gap-3">
            <button
              onClick={handleAddZone}
              className="flex items-center gap-2 px-4 py-2 bg-white bg-opacity-20 hover:bg-opacity-30 rounded-lg transition-colors font-semibold"
            >
              <Plus size={20} />
              Add Zone
            </button>
            <button
              onClick={onClose}
              className="p-2 hover:bg-white hover:bg-opacity-20 rounded-lg transition-colors"
            >
              <X size={28} />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {showError && (
            <div className="mb-4 bg-red-50 border-2 border-red-400 rounded-xl p-4 flex items-start gap-3">
              <AlertCircle className="text-red-600 flex-shrink-0 mt-0.5" size={24} />
              <div>
                <h3 className="font-bold text-red-900 text-lg">Issues Required</h3>
                <p className="text-red-800 mt-1">Please add at least one issue to each zone before saving.</p>
              </div>
            </div>
          )}
          <div className="space-y-2">
            {editedZones.map((zone, zoneIndex) => {
              const isMissing = missingWorkCodes.has(zoneIndex);
              return (
                <div
                  key={zone.id}
                  ref={(el) => (zoneRefs.current[zoneIndex] = el)}
                  className={`rounded-lg p-3 border transition-all ${
                    isMissing
                      ? 'bg-red-50 border-red-500'
                      : 'bg-gray-50 border-gray-300'
                  }`}
                >
                  <div className="flex items-center gap-2 mb-2">
                    <div className="flex items-center justify-center h-10 w-12 bg-blue-600 text-white rounded font-bold text-lg flex-shrink-0">
                      {zone.zone_number}
                    </div>
                    <select
                      value={zone.type}
                      onChange={(e) => handleZoneChange(zoneIndex, 'type', e.target.value)}
                      className="px-2 py-2 text-sm border border-gray-300 rounded focus:ring-2 focus:ring-blue-500 focus:border-transparent capitalize"
                    >
                      <option value="rotor">Rotor</option>
                      <option value="spray">Spray</option>
                      <option value="drip">Drip</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => setOpenMenuIndex(openMenuIndex === zoneIndex ? null : zoneIndex)}
                      className="ml-auto p-2 hover:bg-gray-200 rounded"
                    >
                      <MoreVertical size={18} className="text-gray-600" />
                    </button>
                    {openMenuIndex === zoneIndex && (
                      <>
                        <div
                          className="fixed inset-0 z-10"
                          onClick={() => setOpenMenuIndex(null)}
                        />
                        <div className="absolute right-0 mt-2 w-40 bg-white rounded-lg shadow-lg border border-gray-200 py-1 z-20">
                          <button
                            onClick={() => {
                              setOpenMenuIndex(null);
                              setDeleteZoneConfirm({ index: zoneIndex, zoneNumber: zone.zone_number });
                            }}
                            className="w-full px-3 py-2 text-left text-red-600 hover:bg-red-50 flex items-center gap-2 text-sm"
                          >
                            <Trash2 size={14} />
                            Delete Zone
                          </button>
                        </div>
                      </>
                    )}
                  </div>

                  <div className="bg-white rounded border border-gray-200">
                    <table className="w-full">
                      <tbody>
                        {zone.issues && zone.issues.length > 0 && zone.issues.map((issue, issueIndex) => (
                          <tr key={issue.tempId} className="border-b border-gray-200 last:border-b-0">
                            <td className="p-2 w-1/3">
                              <select
                                value={issue.work_code}
                                onChange={(e) => handleIssueChange(zoneIndex, issueIndex, 'work_code', e.target.value)}
                                className="w-full px-2 py-2 text-sm border border-gray-300 rounded focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                              >
                                {workCodes.map((wc) => (
                                  <option key={wc.code} value={wc.code}>
                                    {getTranslatedCode(wc)}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td className="p-2 w-1/3">
                              <input
                                type="text"
                                value={issue.notes}
                                onChange={(e) => handleIssueChange(zoneIndex, issueIndex, 'notes', e.target.value)}
                                placeholder="Notes..."
                                className="w-full px-2 py-2 text-sm border border-gray-300 rounded focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                              />
                            </td>
                            <td className="p-2">
                              <div className="flex flex-wrap gap-1.5 items-center">
                                {issue.photo_urls.map((url, photoIdx) => (
                                  <div key={photoIdx} className="relative group">
                                    <img
                                      src={url}
                                      alt={`Photo ${photoIdx + 1}`}
                                      className="w-14 h-14 object-cover rounded border border-gray-300"
                                    />
                                    <button
                                      onClick={() => handleRemovePhoto(zoneIndex, photoIdx, issueIndex)}
                                      className="absolute -top-1 -right-1 bg-red-600 text-white rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition-opacity"
                                    >
                                      <X size={10} />
                                    </button>
                                    {isSavingPhoto?.zoneIndex === zoneIndex && isSavingPhoto?.issueIndex === issueIndex && photoIdx === issue.photo_urls.length - 1 && url.startsWith('blob:') && (
                                      <div className="absolute inset-0 bg-white/60 rounded flex items-center justify-center">
                                        <div className="w-4 h-4 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
                                      </div>
                                    )}
                                  </div>
                                ))}
                                <button
                                  type="button"
                                  onClick={() => setActiveCapture({ zoneIndex, issueIndex, mode: 'camera' })}
                                  disabled={isSavingPhoto?.zoneIndex === zoneIndex && isSavingPhoto?.issueIndex === issueIndex}
                                  className="w-14 h-14 flex items-center justify-center bg-gray-100 border-2 border-dashed border-gray-300 rounded hover:bg-gray-200 hover:border-gray-400 transition-colors disabled:opacity-50 flex-shrink-0"
                                  title="Take Photo"
                                >
                                  <Camera size={20} className="text-gray-400" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setActiveCapture({ zoneIndex, issueIndex, mode: 'gallery' })}
                                  disabled={isSavingPhoto?.zoneIndex === zoneIndex && isSavingPhoto?.issueIndex === issueIndex}
                                  className="w-14 h-14 flex items-center justify-center bg-gray-100 border-2 border-dashed border-gray-300 rounded hover:bg-gray-200 hover:border-gray-400 transition-colors disabled:opacity-50 flex-shrink-0"
                                  title="Upload from Gallery"
                                >
                                  <ImagePlus size={20} className="text-gray-400" />
                                </button>
                              </div>
                            </td>
                            <td className="p-2 w-10">
                              {zone.issues!.length > 1 && (
                                <button
                                  onClick={() => handleRemoveIssue(zoneIndex, issueIndex)}
                                  className="p-2 text-red-600 hover:bg-red-50 rounded transition-colors"
                                  title="Remove"
                                >
                                  <Trash2 size={16} />
                                </button>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>

                    <button
                      onClick={() => handleAddIssue(zoneIndex)}
                      className="w-full flex items-center justify-center gap-1 px-3 py-2 text-blue-600 hover:bg-blue-50 transition-colors text-sm font-medium border-t border-gray-200"
                    >
                      <Plus size={16} />
                      Add Issue
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="border-t border-gray-200 p-6 bg-gray-50">
          <div className="flex gap-3 justify-end">
            <button
              onClick={onClose}
              disabled={isSaving}
              className="px-6 py-3 border-2 border-gray-300 text-gray-700 rounded-lg hover:bg-gray-100 font-semibold disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={isSaving}
              className="flex items-center gap-2 px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 font-semibold shadow-md disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSaving ? (
                <>
                  <Loader2 size={20} className="animate-spin" />
                  Saving...
                </>
              ) : (
                <>
                  <Save size={20} />
                  Save Zones
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {activeCapture && (
        <CameraCapture
          onCapture={handlePhotoCapture}
          onClose={() => setActiveCapture(null)}
          mode={activeCapture.mode}
        />
      )}

      <ConfirmModal
        isOpen={deleteZoneConfirm !== null}
        title="Delete Zone"
        message={`Delete Zone ${deleteZoneConfirm?.zoneNumber}? This action cannot be undone.`}
        confirmText="Delete"
        cancelText="Cancel"
        variant="danger"
        onConfirm={handleDeleteZone}
        onCancel={() => setDeleteZoneConfirm(null)}
      />
    </div>
  );
}
