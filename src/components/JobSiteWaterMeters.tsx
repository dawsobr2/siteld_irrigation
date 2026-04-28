import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { Plus, CreditCard as Edit2, Trash2, X, Save, Gauge, Shield, MapPin, Loader, Camera, AlertTriangle } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { ConfirmModal } from './ConfirmModal';
import { PhotoInput } from './PhotoInput';
import { PHOTO_BUCKETS, uploadPhotoFile, deleteExistingPhotos } from '../lib/photoUpload';
import { logAudit, AUDIT_ACTIONS, AUDIT_ENTITIES, computeChanges } from '../lib/auditLog';
import { submitAutoBugReport } from '../lib/autoBugReport';
import type { GPSLocation } from '../lib/googleMaps';

interface WaterMeter {
  id: string;
  job_site_id: string;
  size: string;
  meter_number: string;
  location: string;
  is_rpz: boolean;
  gps_location: GPSLocation | null;
  photo_url: string | null;
  notes: string | null;
  created_at: string;
}

interface JobSiteWaterMetersProps {
  jobSiteId: string;
  jobSiteName: string;
  onDataChange?: () => void;
}

const SIZE_OPTIONS = [
  '3/4"', '1"', '1.5"', '2"', '2.5"', '3"', '4"', '6"', '8"', '10"', '12"'
];

export function JobSiteWaterMeters({ jobSiteId, onDataChange }: JobSiteWaterMetersProps) {
  const { t } = useTranslation('common');
  const [meters, setMeters] = useState<WaterMeter[]>([]);
  const [loading, setLoading] = useState(true);
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formData, setFormData] = useState({
    size: '1"',
    meter_number: '',
    location: '',
    is_rpz: false,
    gps_location: null as GPSLocation | null,
    notes: '',
    photo: null as File | null,
  });
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [isGettingGPS, setIsGettingGPS] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<{ id: string; label: string } | null>(null);

  useEffect(() => {
    loadMeters();
  }, [jobSiteId]);

  const loadMeters = async () => {
    try {
      const { data, error } = await supabase
        .from('water_meters')
        .select('*')
        .eq('job_site_id', jobSiteId)
        .order('created_at');

      if (error) throw error;
      setMeters(data || []);
    } catch (err) {
      console.error('Error loading water meters:', err);
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setFormData({ size: '1"', meter_number: '', location: '', is_rpz: false, gps_location: null, notes: '', photo: null });
    setPhotoPreview(null);
    setSaveError(null);
    setIsAdding(false);
    setEditingId(null);
  };

  const handleAdd = () => {
    resetForm();
    setIsAdding(true);
  };

  const handleEdit = (meter: WaterMeter) => {
    setEditingId(meter.id);
    setIsAdding(false);
    setFormData({
      size: meter.size,
      meter_number: meter.meter_number,
      location: meter.location || '',
      is_rpz: meter.is_rpz || false,
      gps_location: meter.gps_location || null,
      notes: meter.notes || '',
      photo: null,
    });
    setPhotoPreview(meter.photo_url);
  };

  const uploadPhoto = async (meterId: string, file: File): Promise<string | null> => {
    try {
      const fileExt = file.name.split('.').pop();
      const path = `${meterId}-${Date.now()}.${fileExt}`;
      return await uploadPhotoFile(file, PHOTO_BUCKETS.WATER_METER, path);
    } catch (err) {
      console.error('Error uploading photo:', err);
      alert('Failed to upload photo');
      return null;
    }
  };

  const deleteMeterPhoto = async (meterId: string) => {
    try {
      await deleteExistingPhotos(PHOTO_BUCKETS.WATER_METER, meterId);
      await supabase.from('water_meters').update({ photo_url: null }).eq('id', meterId);
      setPhotoPreview(null);
      setFormData(fd => ({ ...fd, photo: null }));
      await loadMeters();
    } catch (err) {
      console.error('Error deleting water meter photo:', err);
      alert('Failed to delete photo');
    }
  };

  const handleSave = async () => {
    if (!formData.meter_number.trim()) {
      alert(t('waterMeters.meterNumberRequired'));
      return;
    }

    setSaving(true);
    setSaveError(null);
    try {
      const payload = {
        size: formData.size,
        meter_number: formData.meter_number.trim(),
        location: formData.location.trim() || '',
        is_rpz: formData.is_rpz,
        gps_location: formData.gps_location,
        notes: formData.notes.trim() || null,
      };

      if (editingId) {
        let photoUrl = meters.find(m => m.id === editingId)?.photo_url;

        if (formData.photo) {
          const uploadedUrl = await uploadPhoto(editingId, formData.photo);
          if (uploadedUrl) photoUrl = uploadedUrl;
        }

        const { error } = await supabase
          .from('water_meters')
          .update({ ...payload, photo_url: photoUrl })
          .eq('id', editingId);
        if (error) throw error;
        const editingMeter = meters.find(m => m.id === editingId);
        logAudit({
          action: AUDIT_ACTIONS.UPDATE,
          entityType: AUDIT_ENTITIES.WATER_METER,
          entityId: editingId,
          entityLabel: payload.meter_number,
          parentEntityType: AUDIT_ENTITIES.PROPERTY,
          parentEntityId: jobSiteId,
          details: computeChanges(
            { size: editingMeter?.size, meter_number: editingMeter?.meter_number, location: editingMeter?.location, is_rpz: editingMeter?.is_rpz, notes: editingMeter?.notes, photo_url: editingMeter?.photo_url },
            { size: payload.size, meter_number: payload.meter_number, location: payload.location, is_rpz: payload.is_rpz, notes: payload.notes, photo_url: photoUrl }
          ),
          pageContext: 'job-sites',
        });
      } else {
        const { data: newMeter, error } = await supabase
          .from('water_meters')
          .insert({ ...payload, job_site_id: jobSiteId })
          .select()
          .single();
        if (error) throw error;

        if (formData.photo && newMeter) {
          const photoUrl = await uploadPhoto(newMeter.id, formData.photo);
          if (photoUrl) {
            await supabase
              .from('water_meters')
              .update({ photo_url: photoUrl })
              .eq('id', newMeter.id);
          }
        }
        if (newMeter) {
          logAudit({
            action: AUDIT_ACTIONS.CREATE,
            entityType: AUDIT_ENTITIES.WATER_METER,
            entityId: newMeter.id,
            entityLabel: payload.meter_number,
            parentEntityType: AUDIT_ENTITIES.PROPERTY,
            parentEntityId: jobSiteId,
            details: { size: payload.size, meter_number: payload.meter_number, location: payload.location, is_rpz: payload.is_rpz },
            pageContext: 'job-sites',
          });
        }
      }

      resetForm();
      await loadMeters();
      onDataChange?.();
    } catch (err: unknown) {
      console.error('Error saving water meter:', err);
      const message = err instanceof Error ? err.message : String(err);
      setSaveError(message);
      const errorPayload = {
        size: formData.size,
        meter_number: formData.meter_number.trim(),
        location: formData.location.trim(),
        is_rpz: formData.is_rpz,
      };
      logAudit({
        action: editingId ? AUDIT_ACTIONS.UPDATE : AUDIT_ACTIONS.CREATE,
        entityType: AUDIT_ENTITIES.WATER_METER,
        entityLabel: `FAILED: ${formData.meter_number.trim()}`,
        parentEntityType: AUDIT_ENTITIES.PROPERTY,
        parentEntityId: jobSiteId,
        details: {
          error: message,
          online: navigator.onLine,
          payload: errorPayload,
        },
        pageContext: 'job-sites',
      });
      submitAutoBugReport({
        title: `Water meter save failed: ${formData.meter_number.trim()}`,
        description: [
          `Action: ${editingId ? 'Update' : 'Create'} water meter`,
          `Meter: ${formData.meter_number.trim()}`,
          `Property ID: ${jobSiteId}`,
          `Online: ${navigator.onLine}`,
          `Error: ${message}`,
        ].join('\n'),
        errorDetails: {
          error: message,
          stack: err instanceof Error ? err.stack : undefined,
          online: navigator.onLine,
          editingId,
          jobSiteId,
          payload: errorPayload,
          timestamp: new Date().toISOString(),
          url: window.location.href,
        },
        pageContext: 'job-sites',
        priority: 'high',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteConfirm) return;
    try {
      const { error } = await supabase
        .from('water_meters')
        .delete()
        .eq('id', deleteConfirm.id);
      if (error) throw error;
      logAudit({
        action: AUDIT_ACTIONS.DELETE,
        entityType: AUDIT_ENTITIES.WATER_METER,
        entityId: deleteConfirm.id,
        entityLabel: deleteConfirm.label,
        parentEntityType: AUDIT_ENTITIES.PROPERTY,
        parentEntityId: jobSiteId,
        pageContext: 'job-sites',
      });
      setDeleteConfirm(null);
      await loadMeters();
      onDataChange?.();
    } catch (err) {
      console.error('Error deleting water meter:', err);
    }
  };

  const handleSetGPS = () => {
    if (!navigator.geolocation) {
      alert('Geolocation is not supported by your browser');
      return;
    }
    setIsGettingGPS(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setFormData((prev) => ({
          ...prev,
          gps_location: {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          },
        }));
        setIsGettingGPS(false);
      },
      () => {
        alert('Failed to get GPS location. Please ensure location permissions are enabled.');
        setIsGettingGPS(false);
      }
    );
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16">
        <Loader size={24} className="animate-spin text-gray-400" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold text-theme-primary">Water Meters</h3>
        {!isAdding && !editingId && (
          <button
            onClick={handleAdd}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm"
          >
            <Plus size={16} />
            Add Water Meter
          </button>
        )}
      </div>

      {(isAdding || editingId) && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
          <h4 className="text-sm font-semibold text-gray-800 mb-3">
            {editingId ? 'Edit Water Meter' : 'New Water Meter'}
          </h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Size *</label>
              <select
                value={formData.size}
                onChange={(e) => setFormData({ ...formData, size: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                {SIZE_OPTIONS.map((size) => (
                  <option key={size} value={size}>{size}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Meter Number *</label>
              <input
                type="text"
                value={formData.meter_number}
                onChange={(e) => setFormData({ ...formData, meter_number: e.target.value })}
                placeholder="e.g., WM-001"
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Location</label>
              <input
                type="text"
                value={formData.location}
                onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                placeholder="e.g., Front of building, near gate"
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Notes</label>
              <input
                type="text"
                value={formData.notes}
                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                placeholder="Optional notes"
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
          </div>
          <label className="flex items-center gap-2.5 mt-3 p-2.5 rounded-lg border border-gray-200 bg-white cursor-pointer hover:bg-gray-50 transition-colors">
            <input
              type="checkbox"
              checked={formData.is_rpz}
              onChange={(e) => setFormData({ ...formData, is_rpz: e.target.checked })}
              className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500"
            />
            <Shield size={16} className="text-blue-600" />
            <div>
              <span className="text-xs font-medium text-gray-800">RPZ (Reduced Pressure Zone)</span>
              <p className="text-xs text-gray-500">This meter has an RPZ backflow prevention assembly</p>
            </div>
          </label>
          <div className="mt-3">
            <label className="block text-xs font-medium text-gray-700 mb-1">GPS Location</label>
            {formData.gps_location ? (
              <div className="flex items-center gap-3 p-2.5 rounded-lg border border-green-200 bg-green-50">
                <MapPin size={16} className="text-green-600 shrink-0" />
                <div className="text-xs text-gray-700 flex-1">
                  <span>{formData.gps_location.latitude.toFixed(6)}, {formData.gps_location.longitude.toFixed(6)}</span>
                </div>
                <button
                  type="button"
                  onClick={handleSetGPS}
                  disabled={isGettingGPS}
                  className="text-xs px-2 py-1 bg-blue-600 text-white rounded hover:bg-blue-700 transition-colors disabled:opacity-50"
                >
                  Update
                </button>
                <button
                  type="button"
                  onClick={() => setFormData({ ...formData, gps_location: null })}
                  className="text-xs px-2 py-1 bg-gray-200 text-gray-700 rounded hover:bg-gray-300 transition-colors"
                >
                  Remove
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleSetGPS}
                disabled={isGettingGPS}
                className="flex items-center gap-1.5 px-3 py-2 text-xs bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50"
              >
                {isGettingGPS ? (
                  <Loader size={14} className="animate-spin" />
                ) : (
                  <MapPin size={14} />
                )}
                {isGettingGPS ? 'Getting Location...' : 'Set GPS Location'}
              </button>
            )}
          </div>
          <div className="mt-3">
            <PhotoInput
              label="Water Meter Photo"
              preview={photoPreview}
              onFileChange={(file, preview) => {
                setFormData(fd => ({ ...fd, photo: file }));
                setPhotoPreview(preview);
              }}
              onDelete={editingId
                ? () => deleteMeterPhoto(editingId)
                : () => { setPhotoPreview(null); setFormData(fd => ({ ...fd, photo: null })); }
              }
            />
          </div>
          {saveError && (
            <div className="mt-3 flex items-start gap-2.5 p-3 bg-red-50 border border-red-200 rounded-lg">
              <AlertTriangle size={16} className="text-red-500 shrink-0 mt-0.5" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-red-800">{t('waterMeters.saveFailed')}</p>
                <p className="text-xs text-red-600 mt-0.5 break-words">{saveError}</p>
              </div>
              <button
                onClick={() => setSaveError(null)}
                className="p-0.5 text-red-400 hover:text-red-600 transition-colors shrink-0"
              >
                <X size={14} />
              </button>
            </div>
          )}
          <div className="flex gap-2 mt-4">
            <button
              onClick={handleSave}
              disabled={saving}
              className="flex items-center gap-1.5 px-4 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50"
            >
              <Save size={14} />
              {saving ? t('status.saving') : t('actions.save')}
            </button>
            <button
              onClick={resetForm}
              className="flex items-center gap-1.5 px-4 py-2 text-sm bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors"
            >
              <X size={14} />
              {t('actions.cancel')}
            </button>
          </div>
        </div>
      )}

      {meters.length === 0 && !isAdding ? (
        <div className="text-center py-12 bg-gray-50 rounded-lg border border-gray-200">
          <Gauge size={32} className="mx-auto text-gray-300 mb-2" />
          <p className="text-sm font-medium text-gray-600">No water meters</p>
          <p className="text-xs text-gray-400 mt-1">Add a water meter to this property</p>
        </div>
      ) : (
        <div className="space-y-2">
          {meters.map((meter) => (
            <div
              key={meter.id}
              className="flex items-center justify-between bg-white border border-gray-200 rounded-lg p-3 hover:border-gray-300 transition-colors"
            >
              <div className="flex items-center gap-3">
                {meter.photo_url ? (
                  <img
                    src={meter.photo_url}
                    alt={meter.meter_number}
                    className="w-12 h-12 object-cover rounded-lg border border-gray-300"
                  />
                ) : (
                  <div className="w-12 h-12 bg-blue-50 rounded-lg flex items-center justify-center">
                    <Gauge size={18} className="text-blue-600" />
                  </div>
                )}
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-medium text-gray-800">{meter.meter_number}</span>
                    <span className="text-xs px-2 py-0.5 bg-gray-100 text-gray-600 rounded">{meter.size}</span>
                    {meter.is_rpz && (
                      <span className="text-xs px-2 py-0.5 bg-blue-100 text-blue-700 rounded flex items-center gap-1">
                        <Shield size={10} />
                        RPZ
                      </span>
                    )}
                  </div>
                  {meter.location && (
                    <p className="text-xs text-gray-500 mt-0.5">{meter.location}</p>
                  )}
                  {meter.gps_location && (
                    <a
                      href={`https://www.google.com/maps?q=${meter.gps_location.latitude},${meter.gps_location.longitude}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center gap-1 text-xs text-blue-600 hover:text-blue-800 mt-0.5"
                    >
                      <MapPin size={10} />
                      {meter.gps_location.latitude.toFixed(6)}, {meter.gps_location.longitude.toFixed(6)}
                    </a>
                  )}
                  {meter.notes && (
                    <p className="text-xs text-gray-400 mt-0.5">{meter.notes}</p>
                  )}
                </div>
              </div>
              <div className="flex gap-1">
                <button
                  onClick={() => handleEdit(meter)}
                  className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                  title="Edit"
                >
                  <Edit2 size={14} />
                </button>
                <button
                  onClick={() => setDeleteConfirm({ id: meter.id, label: meter.meter_number })}
                  className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                  title="Delete"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <ConfirmModal
        isOpen={deleteConfirm !== null}
        title="Delete Water Meter"
        message={`Are you sure you want to delete water meter "${deleteConfirm?.label}"? This action cannot be undone.`}
        confirmText="Delete"
        cancelText="Cancel"
        variant="danger"
        onConfirm={handleDelete}
        onCancel={() => setDeleteConfirm(null)}
      />
    </div>
  );
}
