import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { Plus, CreditCard as Edit2, Trash2, X, Save, Grid3x3 } from 'lucide-react';
import { PhotoInput } from './PhotoInput';
import { PHOTO_BUCKETS, uploadPhotoFile, deleteExistingPhotos } from '../lib/photoUpload';

interface Zone {
  id: string;
  controller_id: string;
  zone_number: number;
  type: string;
  location: string;
  photo_url: string | null;
  created_at: string;
}

interface Controller {
  id: string;
  name: string;
}

interface ZoneTypeOption {
  id: string;
  name: string;
}

interface JobSiteZonesProps {
  jobSiteId: string;
  jobSiteName: string;
}

export function JobSiteZones({ jobSiteId, jobSiteName }: JobSiteZonesProps) {
  const [controllers, setControllers] = useState<Controller[]>([]);
  const [zones, setZones] = useState<Zone[]>([]);
  const [zoneTypes, setZoneTypes] = useState<ZoneTypeOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [selectedController, setSelectedController] = useState<string>('');
  const [formData, setFormData] = useState({
    controller_id: '',
    zone_number: '',
    type: '',
    location: '',
    photo: null as File | null
  });
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);

  useEffect(() => {
    loadData();
    fetchZoneTypes();
  }, [jobSiteId]);

  const fetchZoneTypes = async () => {
    try {
      const { data, error } = await supabase
        .from('zone_types')
        .select('*')
        .order('name');

      if (error) throw error;
      setZoneTypes(data || []);
    } catch (error) {
      console.error('Error fetching zone types:', error);
    }
  };

  const loadData = async () => {
    try {
      const { data: controllersData, error: controllersError } = await supabase
        .from('controllers')
        .select('id, name')
        .eq('job_site_id', jobSiteId)
        .order('name');

      if (controllersError) throw controllersError;
      setControllers(controllersData || []);

      if (controllersData && controllersData.length > 0) {
        setSelectedController(controllersData[0].id);
        await loadZones(controllersData[0].id);
      }
    } catch (err) {
      console.error('Error loading data:', err);
    } finally {
      setLoading(false);
    }
  };

  const loadZones = async (controllerId: string) => {
    try {
      const { data, error } = await supabase
        .from('zones')
        .select('*')
        .eq('controller_id', controllerId)
        .order('zone_number');

      if (error) throw error;
      setZones(data || []);
    } catch (err) {
      console.error('Error loading zones:', err);
    }
  };

  const handleControllerChange = async (controllerId: string) => {
    setSelectedController(controllerId);
    await loadZones(controllerId);
    resetForm();
  };

  const deleteZonePhoto = async (zoneId: string) => {
    try {
      await deleteExistingPhotos(PHOTO_BUCKETS.ZONE, `zones/${zoneId}`);
      await supabase.from('zones').update({ photo_url: null }).eq('id', zoneId);
      setPhotoPreview(null);
      setFormData(fd => ({ ...fd, photo: null }));
      await loadData();
    } catch (err) {
      console.error('Error deleting zone photo:', err);
      alert('Failed to delete photo');
    }
  };

  const uploadPhoto = async (zoneId: string, file: File): Promise<string | null> => {
    try {
      const fileExt = file.name.split('.').pop();
      const folder = `zones/${zoneId}`;
      await deleteExistingPhotos(PHOTO_BUCKETS.ZONE, folder);
      const path = `${folder}/photo.${fileExt}`;
      return await uploadPhotoFile(file, PHOTO_BUCKETS.ZONE, path);
    } catch (err) {
      console.error('Error uploading photo:', err);
      return null;
    }
  };

  const handleSave = async () => {
    const controllerId = editingId ? formData.controller_id : selectedController;

    if (!controllerId || !formData.zone_number || !formData.type.trim() || !formData.location.trim()) {
      alert('Please fill in all required fields');
      return;
    }

    const zoneNum = parseInt(formData.zone_number);
    if (isNaN(zoneNum) || zoneNum < 1) {
      alert('Zone number must be a positive number');
      return;
    }

    try {
      if (editingId) {
        let photoUrl = zones.find(z => z.id === editingId)?.photo_url;

        if (formData.photo) {
          const uploadedUrl = await uploadPhoto(editingId, formData.photo);
          if (uploadedUrl) photoUrl = uploadedUrl;
        }

        const { error } = await supabase
          .from('zones')
          .update({
            controller_id: controllerId,
            zone_number: zoneNum,
            type: formData.type.trim(),
            location: formData.location.trim(),
            photo_url: photoUrl
          })
          .eq('id', editingId);

        if (error) throw error;
      } else {
        const { data: newZone, error } = await supabase
          .from('zones')
          .insert({
            controller_id: controllerId,
            zone_number: zoneNum,
            type: formData.type.trim(),
            location: formData.location.trim()
          })
          .select()
          .single();

        if (error) throw error;

        if (formData.photo && newZone) {
          const photoUrl = await uploadPhoto(newZone.id, formData.photo);
          if (photoUrl) {
            await supabase
              .from('zones')
              .update({ photo_url: photoUrl })
              .eq('id', newZone.id);
          }
        }
      }

      resetForm();
      await loadZones(controllerId);
    } catch (err) {
      console.error('Error saving zone:', err);
      alert('Failed to save zone');
    }
  };

  const handleDelete = async (id: string, zoneNumber: number) => {
    if (!confirm(`Delete Zone ${zoneNumber}? This action cannot be undone.`)) {
      return;
    }

    try {
      const { error } = await supabase
        .from('zones')
        .delete()
        .eq('id', id);

      if (error) throw error;

      await deleteExistingPhotos(PHOTO_BUCKETS.ZONE, `zones/${id}`);

      await loadZones(selectedController);
    } catch (err) {
      console.error('Error deleting zone:', err);
      alert('Failed to delete zone');
    }
  };

  const startEdit = (zone: Zone) => {
    setEditingId(zone.id);
    setFormData({
      controller_id: zone.controller_id,
      zone_number: zone.zone_number.toString(),
      type: zone.type,
      location: zone.location,
      photo: null
    });
    setPhotoPreview(zone.photo_url);
    setIsAdding(false);
  };

  const resetForm = () => {
    setIsAdding(false);
    setEditingId(null);
    setFormData({ controller_id: '', zone_number: '', type: '', location: '', photo: null });
    setPhotoPreview(null);
  };

  if (loading) {
    return <div className="text-gray-500">Loading zones...</div>;
  }

  if (controllers.length === 0) {
    return (
      <div className="text-center py-12 bg-gray-50 rounded-lg">
        <Grid3x3 size={48} className="mx-auto text-gray-300 mb-4" />
        <h4 className="text-lg font-semibold text-theme-secondary mb-2">No controllers available</h4>
        <p className="text-gray-500">Add controllers first before managing zones</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold text-theme-primary">Zones for {jobSiteName}</h3>
          <p className="text-sm text-gray-600">Manage irrigation zones by controller</p>
        </div>
      </div>

      <div className="flex items-center gap-4">
        <label className="text-sm font-medium text-gray-700">Controller:</label>
        <select
          value={selectedController}
          onChange={(e) => handleControllerChange(e.target.value)}
          className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
        >
          {controllers.map((controller) => (
            <option key={controller.id} value={controller.id}>
              {controller.name}
            </option>
          ))}
        </select>
        {!isAdding && !editingId && selectedController && (
          <button
            onClick={() => {
              setIsAdding(true);
              setFormData({ ...formData, controller_id: selectedController });
            }}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors ml-auto"
          >
            <Plus size={18} />
            Add Zone
          </button>
        )}
      </div>

      {(isAdding || editingId) && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
          <h4 className="font-semibold text-gray-800 mb-4">
            {editingId ? 'Edit Zone' : 'New Zone'}
          </h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {editingId && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Controller *
                </label>
                <select
                  value={formData.controller_id}
                  onChange={(e) => setFormData({ ...formData, controller_id: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                >
                  {controllers.map((controller) => (
                    <option key={controller.id} value={controller.id}>
                      {controller.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Zone Number *
              </label>
              <input
                type="number"
                min="1"
                value={formData.zone_number}
                onChange={(e) => setFormData({ ...formData, zone_number: e.target.value })}
                placeholder="e.g., 1"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Zone Type *
              </label>
              <select
                value={formData.type}
                onChange={(e) => setFormData({ ...formData, type: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="">Select Type</option>
                {zoneTypes.map((type) => (
                  <option key={type.id} value={type.name}>
                    {type.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Location *
              </label>
              <input
                type="text"
                value={formData.location}
                onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                placeholder="e.g., Front Lawn South Side"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
          </div>
          <div className="mt-4">
            <PhotoInput
              label="Zone Photo"
              preview={photoPreview}
              placeholderIcon={<Grid3x3 size={24} className="text-gray-400" />}
              onFileChange={(file, preview) => {
                setFormData(fd => ({ ...fd, photo: file }));
                setPhotoPreview(preview);
              }}
              onDelete={editingId
                ? () => deleteZonePhoto(editingId)
                : () => { setPhotoPreview(null); setFormData(fd => ({ ...fd, photo: null })); }
              }
            />
          </div>
          <div className="flex gap-3 mt-4">
            <button
              onClick={handleSave}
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

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {zones.map((zone) => (
          <div
            key={zone.id}
            className="bg-white border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow"
          >
            {zone.photo_url ? (
              <img
                src={zone.photo_url}
                alt={`Zone ${zone.zone_number}`}
                className="w-full h-32 object-cover rounded-lg mb-3"
              />
            ) : (
              <div className="w-full h-32 bg-gray-100 rounded-lg flex items-center justify-center mb-3">
                <Grid3x3 size={40} className="text-gray-300" />
              </div>
            )}
            <div className="flex items-center justify-between mb-1">
              <h4 className="font-semibold text-gray-800">Zone {zone.zone_number}</h4>
            </div>
            <p className="text-xs text-blue-600 font-medium mb-1">{zone.type}</p>
            <p className="text-sm text-gray-600 mb-3">{zone.location}</p>
            <div className="flex gap-2">
              <button
                onClick={() => startEdit(zone)}
                className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-blue-50 text-blue-600 rounded-lg hover:bg-blue-100 transition-colors text-sm"
              >
                <Edit2 size={14} />
                Edit
              </button>
              <button
                onClick={() => handleDelete(zone.id, zone.zone_number)}
                className="flex-1 flex items-center justify-center gap-2 px-3 py-2 bg-red-50 text-red-600 rounded-lg hover:bg-red-100 transition-colors text-sm"
              >
                <Trash2 size={14} />
                Delete
              </button>
            </div>
          </div>
        ))}
      </div>

      {zones.length === 0 && !isAdding && selectedController && (
        <div className="text-center py-12 bg-gray-50 rounded-lg">
          <Grid3x3 size={48} className="mx-auto text-gray-300 mb-4" />
          <h4 className="text-lg font-semibold text-theme-secondary mb-2">No zones yet</h4>
          <p className="text-gray-500">Add zones for this controller</p>
        </div>
      )}
    </div>
  );
}
