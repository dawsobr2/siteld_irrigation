import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { logAudit, AUDIT_ACTIONS, AUDIT_ENTITIES, computeChanges } from '../lib/auditLog';
import { Plus, CreditCard as Edit2, Trash2, X, Save, Camera, MapPin, ChevronDown, ChevronUp } from 'lucide-react';
import { ConfirmModal } from './ConfirmModal';
import { PhotoInput } from './PhotoInput';
import { PHOTO_BUCKETS, uploadPhotoFile, deleteExistingPhotos } from '../lib/photoUpload';
import { MiniMapPreview } from './MiniMapPreview';
import type { GPSLocation } from '../lib/googleMaps';

interface DoubleCheck {
  id: string;
  job_site_id: string;
  description: string;
  size: number;
  gps_location: GPSLocation | null;
  photo_url: string | null;
  notes: string | null;
  created_at: string;
}

interface JobSiteDoubleChecksProps {
  jobSiteId: string;
  jobSiteName: string;
  onDataChange?: () => void;
}

const SIZE_OPTIONS = [
  1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5, 5.5, 6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10, 10.5, 11, 11.5, 12
];

export function JobSiteDoubleChecks({ jobSiteId, jobSiteName, onDataChange }: JobSiteDoubleChecksProps) {
  const [doubleChecks, setDoubleChecks] = useState<DoubleCheck[]>([]);
  const [loading, setLoading] = useState(true);
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [expandedDoubleCheck, setExpandedDoubleCheck] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    description: '',
    size: '1',
    gps_location: null as GPSLocation | null,
    notes: '',
    photo: null as File | null
  });
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<{ id: string; description: string } | null>(null);

  useEffect(() => {
    loadDoubleChecks();
  }, [jobSiteId]);

  const loadDoubleChecks = async () => {
    try {
      const { data, error } = await supabase
        .from('double_checks')
        .select('*')
        .eq('job_site_id', jobSiteId)
        .order('created_at');

      if (error) throw error;
      setDoubleChecks(data || []);
    } catch (err) {
      console.error('Error loading double checks:', err);
    } finally {
      setLoading(false);
    }
  };

  const uploadPhoto = async (doubleCheckId: string, file: File): Promise<string | null> => {
    try {
      const fileExt = file.name.split('.').pop();
      const path = `${doubleCheckId}-${Date.now()}.${fileExt}`;
      return await uploadPhotoFile(file, PHOTO_BUCKETS.DOUBLE_CHECK, path);
    } catch (err) {
      console.error('Error uploading photo:', err);
      alert('Failed to upload photo');
      return null;
    }
  };

  const deleteDoubleCheckPhoto = async (doubleCheckId: string) => {
    try {
      await deleteExistingPhotos(PHOTO_BUCKETS.DOUBLE_CHECK, doubleCheckId);
      await supabase.from('double_checks').update({ photo_url: null }).eq('id', doubleCheckId);
      setPhotoPreview(null);
      setFormData(fd => ({ ...fd, photo: null }));
      await loadDoubleChecks();
    } catch (err) {
      console.error('Error deleting double check photo:', err);
      alert('Failed to delete photo');
    }
  };

  const handleSaveDoubleCheck = async () => {
    if (!formData.description.trim()) {
      alert('Please fill in all required fields');
      return;
    }

    const size = parseFloat(formData.size);
    if (isNaN(size) || size < 1 || size > 12) {
      alert('Invalid size selected');
      return;
    }

    try {
      if (editingId) {
        let photoUrl = doubleChecks.find(dc => dc.id === editingId)?.photo_url;

        if (formData.photo) {
          const uploadedUrl = await uploadPhoto(editingId, formData.photo);
          if (uploadedUrl) photoUrl = uploadedUrl;
        }

        const { error } = await supabase
          .from('double_checks')
          .update({
            description: formData.description.trim(),
            size: size,
            gps_location: formData.gps_location,
            notes: formData.notes.trim() || null,
            photo_url: photoUrl
          })
          .eq('id', editingId);

        if (error) throw error;
        const editedDC = doubleChecks.find(dc => dc.id === editingId);
        logAudit({
          action: AUDIT_ACTIONS.UPDATE,
          entityType: AUDIT_ENTITIES.DOUBLE_CHECK,
          entityId: editingId,
          entityLabel: formData.description.trim(),
          parentEntityType: AUDIT_ENTITIES.PROPERTY,
          parentEntityId: jobSiteId,
          parentEntityLabel: jobSiteName,
          details: computeChanges(
            { description: editedDC?.description, size: editedDC?.size, notes: editedDC?.notes, photo_url: editedDC?.photo_url },
            { description: formData.description.trim(), size, notes: formData.notes.trim() || null, photo_url: photoUrl }
          ),
          pageContext: 'double_checks',
        });
      } else {
        const { data: newDoubleCheck, error } = await supabase
          .from('double_checks')
          .insert({
            job_site_id: jobSiteId,
            description: formData.description.trim(),
            size: size,
            gps_location: formData.gps_location,
            notes: formData.notes.trim() || null
          })
          .select()
          .single();

        if (error) throw error;

        if (formData.photo && newDoubleCheck) {
          const photoUrl = await uploadPhoto(newDoubleCheck.id, formData.photo);
          if (photoUrl) {
            await supabase
              .from('double_checks')
              .update({ photo_url: photoUrl })
              .eq('id', newDoubleCheck.id);
          }
        }
        logAudit({
          action: AUDIT_ACTIONS.CREATE,
          entityType: AUDIT_ENTITIES.DOUBLE_CHECK,
          entityId: newDoubleCheck.id,
          entityLabel: formData.description.trim(),
          parentEntityType: AUDIT_ENTITIES.PROPERTY,
          parentEntityId: jobSiteId,
          parentEntityLabel: jobSiteName,
          details: { description: formData.description.trim(), size },
          pageContext: 'double_checks',
        });
      }

      resetForm();
      await loadDoubleChecks();
      onDataChange?.();
    } catch (err) {
      console.error('Error saving double check:', err);
      alert('Failed to save double check');
    }
  };

  const handleDeleteDoubleCheck = async (id: string, description?: string) => {
    try {
      const { error } = await supabase
        .from('double_checks')
        .delete()
        .eq('id', id);

      if (error) throw error;

      logAudit({
        action: AUDIT_ACTIONS.DELETE,
        entityType: AUDIT_ENTITIES.DOUBLE_CHECK,
        entityId: id,
        entityLabel: description || id,
        parentEntityType: AUDIT_ENTITIES.PROPERTY,
        parentEntityId: jobSiteId,
        parentEntityLabel: jobSiteName,
        pageContext: 'double_checks',
      });
      await loadDoubleChecks();
      onDataChange?.();
    } catch (err) {
      console.error('Error deleting double check:', err);
      alert(`Failed to delete double check: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const startEditDoubleCheck = (doubleCheck: DoubleCheck) => {
    setEditingId(doubleCheck.id);
    setFormData({
      description: doubleCheck.description,
      size: doubleCheck.size.toString(),
      gps_location: doubleCheck.gps_location || null,
      notes: doubleCheck.notes || '',
      photo: null
    });
    setPhotoPreview(doubleCheck.photo_url);
    setIsAdding(false);
  };

  const resetForm = () => {
    setIsAdding(false);
    setEditingId(null);
    setFormData({
      description: '',
      size: '1',
      gps_location: null,
      notes: '',
      photo: null
    });
    setPhotoPreview(null);
  };

  const toggleDoubleCheck = (doubleCheckId: string) => {
    setExpandedDoubleCheck(expandedDoubleCheck === doubleCheckId ? null : doubleCheckId);
  };

  const handleSetGPS = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setFormData({
            ...formData,
            gps_location: {
              latitude: position.coords.latitude,
              longitude: position.coords.longitude
            }
          });
        },
        (error) => {
          console.error('Error getting location:', error);
          alert('Failed to get GPS location. Please ensure location permissions are enabled.');
        }
      );
    } else {
      alert('Geolocation is not supported by your browser');
    }
  };

  const handleDeleteGPS = () => {
    setFormData({ ...formData, gps_location: null });
  };

  const openMap = (location: GPSLocation) => {
    const url = `https://www.google.com/maps?q=${location.latitude},${location.longitude}`;
    window.open(url, '_blank');
  };

  if (loading) {
    return <div className="p-4">Loading double checks...</div>;
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold text-theme-primary">
          Double Checks - {jobSiteName}
        </h3>
        <button
          onClick={() => {
            setEditingId(null);
            setFormData({
              description: '',
              size: '1',
              gps_location: null,
              notes: '',
              photo: null
            });
            setPhotoPreview(null);
            setIsAdding(true);
          }}
          className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
        >
          <Plus size={18} />
          Add Double Check
        </button>
      </div>

      {(isAdding || editingId) && (
        <div className="bg-gray-50 p-4 rounded-lg border-2 border-blue-200">
          <h4 className="font-semibold text-gray-800 mb-4">
            {editingId ? 'Edit Double Check' : 'New Double Check'}
          </h4>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Description *
              </label>
              <input
                type="text"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                placeholder="e.g., Main Line Backflow"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Size (inches) *
              </label>
              <select
                value={formData.size}
                onChange={(e) => setFormData({ ...formData, size: e.target.value })}
                className="w-full p-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                {SIZE_OPTIONS.map(size => (
                  <option key={size} value={size}>
                    {size}"
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <div className="flex gap-4">
                <div className="flex-1">
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    GPS Coordinates
                  </label>
                  {formData.gps_location ? (
                    <div className="space-y-2">
                      <div className="text-sm text-gray-600">
                        <div className="flex items-center gap-2">
                          <MapPin size={16} className="text-green-600" />
                          <span>Lat: {formData.gps_location.latitude.toFixed(6)}</span>
                        </div>
                        <div className="flex items-center gap-2 mt-1">
                          <MapPin size={16} className="text-green-600" />
                          <span>Lng: {formData.gps_location.longitude.toFixed(6)}</span>
                        </div>
                      </div>
                      <button
                        onClick={handleSetGPS}
                        className="flex items-center gap-2 px-3 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm"
                      >
                        <MapPin size={16} />
                        Update GPS Location
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={handleSetGPS}
                      className="flex items-center gap-2 px-3 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm"
                    >
                      <MapPin size={16} />
                      Set GPS Location
                    </button>
                  )}
                </div>
                {formData.gps_location && (
                  <div className="flex-1">
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Location Map
                    </label>
                    <MiniMapPreview
                      latitude={formData.gps_location.latitude}
                      longitude={formData.gps_location.longitude}
                    />
                  </div>
                )}
              </div>
            </div>

            <div className="md:col-span-2">
              <PhotoInput
                label="Double Check Photo"
                preview={photoPreview}
                onFileChange={(file, preview) => {
                  setFormData(fd => ({ ...fd, photo: file }));
                  setPhotoPreview(preview);
                }}
                onDelete={editingId
                  ? () => deleteDoubleCheckPhoto(editingId)
                  : () => { setPhotoPreview(null); setFormData(fd => ({ ...fd, photo: null })); }
                }
              />
            </div>
          </div>

          <div className="mt-4 border-t border-gray-200 pt-4">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Notes
            </label>
            <textarea
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              rows={4}
              className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-vertical"
              placeholder="Add any additional notes or observations about this double check..."
            />
          </div>

          <div className="flex gap-3 mt-4">
            <button
              onClick={handleSaveDoubleCheck}
              className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
            >
              <Save size={18} />
              Save
            </button>
            <button
              onClick={resetForm}
              className="flex items-center gap-2 px-4 py-2 bg-gray-400 text-white rounded-lg hover:bg-gray-500 transition-colors"
            >
              <X size={18} />
              Cancel
            </button>
          </div>
        </div>
      )}

      <div className="space-y-3">
        {doubleChecks.map((doubleCheck) => (
          <div
            key={doubleCheck.id}
            className="bg-white border border-gray-200 rounded-lg overflow-hidden"
          >
            <div className="p-4 flex items-center justify-between hover:bg-gray-50">
              <div className="flex items-center gap-4 flex-1">
                <button
                  onClick={() => toggleDoubleCheck(doubleCheck.id)}
                  className="p-1 hover:bg-gray-200 rounded transition-colors"
                >
                  {expandedDoubleCheck === doubleCheck.id ? (
                    <ChevronUp size={20} className="text-gray-600" />
                  ) : (
                    <ChevronDown size={20} className="text-gray-600" />
                  )}
                </button>
                {doubleCheck.photo_url ? (
                  <img
                    src={doubleCheck.photo_url}
                    alt={doubleCheck.description}
                    className="w-16 h-16 object-cover rounded-lg border border-gray-300"
                  />
                ) : (
                  <div className="w-16 h-16 bg-gray-200 rounded-lg flex items-center justify-center">
                    <Camera size={24} className="text-gray-400" />
                  </div>
                )}
                <div className="flex-1">
                  <h4 className="font-semibold text-gray-800">{doubleCheck.description}</h4>
                  <p className="text-sm text-gray-600">Size: {doubleCheck.size}"</p>
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    startEditDoubleCheck(doubleCheck);
                  }}
                  className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                >
                  <Edit2 size={18} />
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    setDeleteConfirm({ id: doubleCheck.id, description: doubleCheck.description });
                  }}
                  className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                >
                  <Trash2 size={18} />
                </button>
              </div>
            </div>

            {expandedDoubleCheck === doubleCheck.id && (
              <div className="border-t border-gray-200 bg-gray-50 p-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <h5 className="text-sm font-semibold text-gray-700 mb-1">Description</h5>
                    <p className="text-gray-600">{doubleCheck.description}</p>
                  </div>
                  <div>
                    <h5 className="text-sm font-semibold text-gray-700 mb-1">Size</h5>
                    <p className="text-gray-600">{doubleCheck.size} inches</p>
                  </div>
                  {doubleCheck.gps_location && (
                    <div className="md:col-span-2">
                      <h5 className="text-sm font-semibold text-gray-700 mb-1">GPS Location</h5>
                      <div className="flex items-center gap-2">
                        <p className="text-gray-600">
                          {doubleCheck.gps_location.latitude.toFixed(6)}, {doubleCheck.gps_location.longitude.toFixed(6)}
                        </p>
                        <button
                          onClick={() => openMap(doubleCheck.gps_location!)}
                          className="flex items-center gap-1 px-2 py-1 bg-green-600 text-white rounded text-xs hover:bg-green-700 transition-colors"
                        >
                          <MapPin size={14} />
                          View Map
                        </button>
                      </div>
                    </div>
                  )}
                  {doubleCheck.notes && (
                    <div className="md:col-span-2">
                      <h5 className="text-sm font-semibold text-gray-700 mb-1">Notes</h5>
                      <p className="text-gray-600 whitespace-pre-wrap">{doubleCheck.notes}</p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      <ConfirmModal
        isOpen={deleteConfirm !== null}
        title="Delete Double Check"
        message={deleteConfirm ? `Are you sure you want to delete "${deleteConfirm.description}"? This action cannot be undone.` : ''}
        onConfirm={async () => {
          if (deleteConfirm) {
            await handleDeleteDoubleCheck(deleteConfirm.id, deleteConfirm.description);
            setDeleteConfirm(null);
          }
        }}
        onCancel={() => setDeleteConfirm(null)}
      />
    </div>
  );
}
