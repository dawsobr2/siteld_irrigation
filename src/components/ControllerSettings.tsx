import { useState, useEffect } from 'react';
import { Plus, CreditCard as Edit, Trash2, Save, X, MapPin, ChevronDown, Star } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { logAudit, AUDIT_ACTIONS, AUDIT_ENTITIES, computeChanges } from '../lib/auditLog';
import { WaterScheduleManager, WaterSchedule } from './WaterScheduleManager';

interface Manufacturer {
  id: string;
  name: string;
  created_at: string;
}

interface ZoneType {
  id: string;
  name: string;
  is_default: boolean;
  created_at: string;
}

export function ControllerSettings() {
  const [manufacturers, setManufacturers] = useState<Manufacturer[]>([]);
  const [zoneTypes, setZoneTypes] = useState<ZoneType[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingManufacturerId, setEditingManufacturerId] = useState<string | null>(null);
  const [isAddingManufacturer, setIsAddingManufacturer] = useState(false);
  const [manufacturerFormData, setManufacturerFormData] = useState({ name: '' });
  const [editingZoneTypeId, setEditingZoneTypeId] = useState<string | null>(null);
  const [isAddingZoneType, setIsAddingZoneType] = useState(false);
  const [zoneTypeFormData, setZoneTypeFormData] = useState({ name: '', is_default: false });

  const [waterSchedule, setWaterSchedule] = useState<WaterSchedule>({ programs: [] });
  const [gpsLocation, setGpsLocation] = useState<{ latitude: number; longitude: number } | null>(null);
  const [isGettingLocation, setIsGettingLocation] = useState(false);

  const [isManufacturersExpanded, setIsManufacturersExpanded] = useState(false);

  useEffect(() => {
    fetchManufacturers();
    fetchZoneTypes();
  }, []);

  const fetchManufacturers = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase
        .from('controller_manufacturers')
        .select('*')
        .order('name');

      if (error) throw error;
      setManufacturers(data || []);
    } catch (error) {
      console.error('Error fetching manufacturers:', error);
      alert('Failed to load manufacturers');
    } finally {
      setLoading(false);
    }
  };

  const fetchZoneTypes = async () => {
    try {
      const { data, error } = await supabase
        .from('zone_types')
        .select('*')
        .order('is_default', { ascending: false })
        .order('name');

      if (error) throw error;
      console.log('Fetched zone types:', data);
      setZoneTypes(data || []);
    } catch (error) {
      console.error('Error fetching zone types:', error);
      alert('Failed to load zone types');
    }
  };

  const handleAddManufacturer = () => {
    setIsAddingManufacturer(true);
    setManufacturerFormData({ name: '' });
  };

  const handleEditManufacturer = (manufacturer: Manufacturer) => {
    setEditingManufacturerId(manufacturer.id);
    setManufacturerFormData({ name: manufacturer.name });
  };

  const handleCancelManufacturer = () => {
    setIsAddingManufacturer(false);
    setEditingManufacturerId(null);
    setManufacturerFormData({ name: '' });
  };

  const handleSaveManufacturer = async () => {
    if (!manufacturerFormData.name.trim()) {
      alert('Please enter a manufacturer name');
      return;
    }

    try {
      if (isAddingManufacturer) {
        const { data, error } = await supabase
          .from('controller_manufacturers')
          .insert([manufacturerFormData])
          .select('id')
          .single();

        if (error) throw error;
        logAudit({
          action: AUDIT_ACTIONS.CREATE,
          entityType: AUDIT_ENTITIES.MANUFACTURER,
          entityId: data?.id,
          entityLabel: manufacturerFormData.name,
          details: { name: manufacturerFormData.name },
          pageContext: 'controller-settings',
        });
      } else if (editingManufacturerId) {
        const { error } = await supabase
          .from('controller_manufacturers')
          .update(manufacturerFormData)
          .eq('id', editingManufacturerId);

        if (error) throw error;
        const origMfr = manufacturers.find(m => m.id === editingManufacturerId);
        logAudit({
          action: AUDIT_ACTIONS.UPDATE,
          entityType: AUDIT_ENTITIES.MANUFACTURER,
          entityId: editingManufacturerId,
          entityLabel: manufacturerFormData.name,
          details: computeChanges({ name: origMfr?.name }, { name: manufacturerFormData.name }),
          pageContext: 'controller-settings',
        });
      }

      await fetchManufacturers();
      handleCancelManufacturer();
    } catch (error: any) {
      console.error('Error saving manufacturer:', error);
      if (error.code === '23505') {
        alert('A manufacturer with this name already exists');
      } else {
        alert('Failed to save manufacturer');
      }
    }
  };

  const handleDeleteManufacturer = async (id: string, name: string) => {
    if (!confirm(`Are you sure you want to delete the manufacturer "${name}"?`)) {
      return;
    }

    try {
      const { error } = await supabase
        .from('controller_manufacturers')
        .delete()
        .eq('id', id);

      if (error) throw error;
      logAudit({
        action: AUDIT_ACTIONS.DELETE,
        entityType: AUDIT_ENTITIES.MANUFACTURER,
        entityId: id,
        entityLabel: name,
        pageContext: 'controller-settings',
      });
      await fetchManufacturers();
    } catch (error) {
      console.error('Error deleting manufacturer:', error);
      alert('Failed to delete manufacturer');
    }
  };

  const handleAddZoneType = () => {
    setIsAddingZoneType(true);
    setZoneTypeFormData({ name: '', is_default: false });
  };

  const handleEditZoneType = (zoneType: ZoneType) => {
    setEditingZoneTypeId(zoneType.id);
    setZoneTypeFormData({ name: zoneType.name, is_default: zoneType.is_default });
  };

  const handleCancelZoneType = () => {
    setIsAddingZoneType(false);
    setEditingZoneTypeId(null);
    setZoneTypeFormData({ name: '', is_default: false });
  };

  const handleSaveZoneType = async () => {
    if (!zoneTypeFormData.name.trim()) {
      alert('Please enter a zone type name');
      return;
    }

    try {
      if (isAddingZoneType) {
        const { data, error } = await supabase
          .from('zone_types')
          .insert([zoneTypeFormData])
          .select('id')
          .single();

        if (error) throw error;
        logAudit({
          action: AUDIT_ACTIONS.CREATE,
          entityType: AUDIT_ENTITIES.ZONE_TYPE,
          entityId: data?.id,
          entityLabel: zoneTypeFormData.name,
          details: { name: zoneTypeFormData.name, is_default: zoneTypeFormData.is_default },
          pageContext: 'controller-settings',
        });
      } else if (editingZoneTypeId) {
        const { error } = await supabase
          .from('zone_types')
          .update(zoneTypeFormData)
          .eq('id', editingZoneTypeId);

        if (error) throw error;
        const origZT = zoneTypes.find(z => z.id === editingZoneTypeId);
        logAudit({
          action: AUDIT_ACTIONS.UPDATE,
          entityType: AUDIT_ENTITIES.ZONE_TYPE,
          entityId: editingZoneTypeId,
          entityLabel: zoneTypeFormData.name,
          details: computeChanges(
            { name: origZT?.name, is_default: origZT?.is_default },
            { name: zoneTypeFormData.name, is_default: zoneTypeFormData.is_default }
          ),
          pageContext: 'controller-settings',
        });
      }

      await fetchZoneTypes();
      handleCancelZoneType();
    } catch (error: any) {
      console.error('Error saving zone type:', error);
      if (error.code === '23505') {
        alert('A zone type with this name already exists');
      } else {
        alert('Failed to save zone type: ' + (error.message || 'Unknown error'));
      }
    }
  };

  const handleDeleteZoneType = async (id: string, name: string) => {
    if (!confirm(`Are you sure you want to delete the zone type "${name}"?`)) {
      return;
    }

    try {
      const { error } = await supabase
        .from('zone_types')
        .delete()
        .eq('id', id);

      if (error) throw error;
      logAudit({
        action: AUDIT_ACTIONS.DELETE,
        entityType: AUDIT_ENTITIES.ZONE_TYPE,
        entityId: id,
        entityLabel: name,
        pageContext: 'controller-settings',
      });
      await fetchZoneTypes();
    } catch (error) {
      console.error('Error deleting zone type:', error);
      alert('Failed to delete zone type');
    }
  };

  const handleSetDefaultZoneType = async (id: string) => {
    try {
      console.log('Setting default zone type:', id);

      // Check user role first
      const { data: profile, error: profileError } = await supabase
        .from('user_profiles')
        .select('role')
        .eq('id', (await supabase.auth.getUser()).data.user?.id)
        .single();

      console.log('User profile:', profile, 'Error:', profileError);

      if (profileError || !profile) {
        throw new Error('Failed to get user profile');
      }

      if (profile.role.toLowerCase() !== 'admin') {
        throw new Error('Only admins can set default zone types');
      }

      // Set this zone type as default (trigger will clear others automatically)
      console.log('Setting new default...');
      const { data, error } = await supabase
        .from('zone_types')
        .update({ is_default: true })
        .eq('id', id)
        .select();

      console.log('Set default result:', { data, error });

      if (error) {
        console.error('Update error:', error);
        throw error;
      }

      if (!data || data.length === 0) {
        throw new Error('No rows were updated. Please check your permissions.');
      }

      console.log('Update successful:', data);
      const zt = zoneTypes.find(z => z.id === id);
      logAudit({
        action: AUDIT_ACTIONS.UPDATE,
        entityType: AUDIT_ENTITIES.ZONE_TYPE,
        entityId: id,
        entityLabel: zt?.name || '',
        details: { is_default: true },
        pageContext: 'controller-settings',
      });
      await fetchZoneTypes();
      console.log('Zone types refreshed');
    } catch (error: any) {
      console.error('Error setting default zone type:', error);
      alert('Failed to set default zone type: ' + (error.message || 'Unknown error'));
    }
  };

  const getCurrentLocation = () => {
    setIsGettingLocation(true);
    if (!navigator.geolocation) {
      alert('Geolocation is not supported by your browser');
      setIsGettingLocation(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setGpsLocation({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        });
        setIsGettingLocation(false);
      },
      (error) => {
        console.error('Error getting location:', error);
        alert('Failed to get location. Please ensure location permissions are enabled.');
        setIsGettingLocation(false);
      }
    );
  };

  const clearLocation = () => {
    setGpsLocation(null);
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <p className="text-gray-600">Loading controller settings...</p>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto space-y-8">
      <div className="bg-white rounded-xl shadow-sm border border-gray-200">
        <div className="px-6 py-4 border-b border-gray-200">
          <h2 className="text-2xl font-bold text-theme-primary">Controller Default Settings</h2>
          <p className="text-sm text-gray-600 mt-1">Configure default settings for new controllers</p>
        </div>

        <div className="p-6 space-y-6">
          <WaterScheduleManager
            schedule={waterSchedule}
            onChange={setWaterSchedule}
          />

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-3">
              GPS Location
            </label>
            {gpsLocation ? (
              <div className="p-4 bg-blue-50 rounded-lg border border-blue-200">
                <div className="flex items-start justify-between">
                  <div className="flex items-start gap-3">
                    <MapPin className="text-blue-600 mt-0.5" size={20} />
                    <div>
                      <p className="text-sm font-medium text-gray-800">Location Set</p>
                      <p className="text-xs text-gray-600 mt-1">
                        Latitude: {gpsLocation.latitude.toFixed(6)}
                      </p>
                      <p className="text-xs text-gray-600">
                        Longitude: {gpsLocation.longitude.toFixed(6)}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={clearLocation}
                    className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                    title="Clear location"
                  >
                    <X size={18} />
                  </button>
                </div>
              </div>
            ) : (
              <button
                onClick={getCurrentLocation}
                disabled={isGettingLocation}
                className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <MapPin size={18} />
                {isGettingLocation ? 'Getting Location...' : 'Get Current Location'}
              </button>
            )}
          </div>

          <div className="flex justify-end pt-4 border-t border-gray-200">
            <button
              className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              Save Default Settings
            </button>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200">
        <div className="px-6 py-4 border-b border-gray-200">
          <div className="flex items-center justify-between">
            <div className="flex-1">
              <h2 className="text-2xl font-bold text-theme-primary">Controller Properties</h2>
              <p className="text-sm text-gray-600 mt-1">Manage additional properties collected for controllers</p>
            </div>
            <button
              onClick={() => setIsManufacturersExpanded(!isManufacturersExpanded)}
              className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
            >
              <ChevronDown
                size={24}
                className={`transform transition-transform ${isManufacturersExpanded ? 'rotate-180' : ''}`}
              />
            </button>
          </div>
        </div>

        {isManufacturersExpanded && (
          <div className="p-6">
            <h3 className="text-lg font-semibold text-theme-primary mb-4">Manufacturers</h3>
            <div className="mb-4 flex justify-end">
              {!isAddingManufacturer && (
                <button
                  onClick={handleAddManufacturer}
                  className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                >
                  <Plus size={18} />
                  Add Manufacturer
                </button>
              )}
            </div>

            {isAddingManufacturer && (
              <div className="mb-4 p-4 bg-blue-50 rounded-lg border border-blue-200">
                <h3 className="text-lg font-semibold text-theme-primary mb-3">Add New Manufacturer</h3>
                <div className="space-y-3">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Manufacturer Name *
                    </label>
                    <input
                      type="text"
                      value={manufacturerFormData.name}
                      onChange={(e) => setManufacturerFormData({ name: e.target.value })}
                      placeholder="e.g., Hunter Industries"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={handleSaveManufacturer}
                      className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                    >
                      <Save size={18} />
                      Save
                    </button>
                    <button
                      onClick={handleCancelManufacturer}
                      className="flex items-center gap-2 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors"
                    >
                      <X size={18} />
                      Cancel
                    </button>
                  </div>
                </div>
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-gray-200">
                    <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">Manufacturer Name</th>
                    <th className="text-right py-3 px-4 text-sm font-semibold text-gray-700">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {manufacturers.length === 0 ? (
                    <tr>
                      <td colSpan={2} className="text-center py-8 text-gray-500">
                        No manufacturers found. Add your first manufacturer to get started.
                      </td>
                    </tr>
                  ) : (
                    manufacturers.map((manufacturer) => (
                      <tr key={manufacturer.id} className="border-b border-gray-100 hover:bg-gray-50">
                        {editingManufacturerId === manufacturer.id ? (
                          <>
                            <td className="py-3 px-4">
                              <input
                                type="text"
                                value={manufacturerFormData.name}
                                onChange={(e) => setManufacturerFormData({ name: e.target.value })}
                                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                              />
                            </td>
                            <td className="py-3 px-4">
                              <div className="flex items-center justify-end gap-2">
                                <button
                                  onClick={handleSaveManufacturer}
                                  className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                                  title="Save"
                                >
                                  <Save size={18} />
                                </button>
                                <button
                                  onClick={handleCancelManufacturer}
                                  className="p-2 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
                                  title="Cancel"
                                >
                                  <X size={18} />
                                </button>
                              </div>
                            </td>
                          </>
                        ) : (
                          <>
                            <td className="py-3 px-4 text-sm font-medium text-gray-800">
                              {manufacturer.name}
                            </td>
                            <td className="py-3 px-4">
                              <div className="flex items-center justify-end gap-2">
                                <button
                                  onClick={() => handleEditManufacturer(manufacturer)}
                                  className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                                  title="Edit"
                                >
                                  <Edit size={18} />
                                </button>
                                <button
                                  onClick={() => handleDeleteManufacturer(manufacturer.id, manufacturer.name)}
                                  className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                  title="Delete"
                                >
                                  <Trash2 size={18} />
                                </button>
                              </div>
                            </td>
                          </>
                        )}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="border-t border-gray-200 pt-6 mt-8">
              <h3 className="text-lg font-semibold text-theme-primary mb-4">Zone Types</h3>
              <div className="mb-4 flex justify-end">
                {!isAddingZoneType && (
                  <button
                    onClick={handleAddZoneType}
                    className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                  >
                    <Plus size={18} />
                    Add Zone Type
                  </button>
                )}
              </div>

              {isAddingZoneType && (
                <div className="mb-4 p-4 bg-blue-50 rounded-lg border border-blue-200">
                  <h3 className="text-lg font-semibold text-theme-primary mb-3">Add New Zone Type</h3>
                  <div className="space-y-3">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">
                        Zone Type Name *
                      </label>
                      <input
                        type="text"
                        value={zoneTypeFormData.name}
                        onChange={(e) => setZoneTypeFormData({ ...zoneTypeFormData, name: e.target.value })}
                        placeholder="e.g., Rotor"
                        className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        id="is_default_new_zone"
                        checked={zoneTypeFormData.is_default}
                        onChange={(e) => setZoneTypeFormData({ ...zoneTypeFormData, is_default: e.target.checked })}
                        className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500"
                      />
                      <label htmlFor="is_default_new_zone" className="text-sm text-gray-700">
                        Set as default zone type
                      </label>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={handleSaveZoneType}
                        className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                      >
                        <Save size={18} />
                        Save
                      </button>
                      <button
                        onClick={handleCancelZoneType}
                        className="flex items-center gap-2 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors"
                      >
                        <X size={18} />
                        Cancel
                      </button>
                    </div>
                  </div>
                </div>
              )}

              <div className="overflow-x-auto mb-8">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-gray-200">
                      <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">Zone Type Name</th>
                      <th className="text-center py-3 px-4 text-sm font-semibold text-gray-700">Default</th>
                      <th className="text-right py-3 px-4 text-sm font-semibold text-gray-700">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {zoneTypes.length === 0 ? (
                      <tr>
                        <td colSpan={3} className="text-center py-8 text-gray-500">
                          No zone types found. Add your first zone type to get started.
                        </td>
                      </tr>
                    ) : (
                      zoneTypes.map((zoneType) => (
                        <tr key={zoneType.id} className="border-b border-gray-100 hover:bg-gray-50">
                          {editingZoneTypeId === zoneType.id ? (
                            <>
                              <td className="py-3 px-4">
                                <input
                                  type="text"
                                  value={zoneTypeFormData.name}
                                  onChange={(e) => setZoneTypeFormData({ ...zoneTypeFormData, name: e.target.value })}
                                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                                />
                              </td>
                              <td className="py-3 px-4 text-center">
                                <input
                                  type="checkbox"
                                  checked={zoneTypeFormData.is_default}
                                  onChange={(e) => setZoneTypeFormData({ ...zoneTypeFormData, is_default: e.target.checked })}
                                  className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500"
                                />
                              </td>
                              <td className="py-3 px-4">
                                <div className="flex items-center justify-end gap-2">
                                  <button
                                    onClick={handleSaveZoneType}
                                    className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                                    title="Save"
                                  >
                                    <Save size={18} />
                                  </button>
                                  <button
                                    onClick={handleCancelZoneType}
                                    className="p-2 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
                                    title="Cancel"
                                  >
                                    <X size={18} />
                                  </button>
                                </div>
                              </td>
                            </>
                          ) : (
                            <>
                              <td className="py-3 px-4 text-sm font-medium text-gray-800">
                                {zoneType.name}
                              </td>
                              <td className="py-3 px-4 text-center">
                                <button
                                  type="button"
                                  onClick={() => handleSetDefaultZoneType(zoneType.id)}
                                  className={`p-1 rounded transition-colors ${
                                    zoneType.is_default
                                      ? 'text-yellow-500 cursor-default'
                                      : 'text-gray-300 hover:text-yellow-500 cursor-pointer'
                                  }`}
                                  title={zoneType.is_default ? 'Default zone type' : 'Set as default'}
                                  disabled={zoneType.is_default}
                                >
                                  <Star size={18} fill={zoneType.is_default ? 'currentColor' : 'none'} />
                                </button>
                              </td>
                              <td className="py-3 px-4">
                                <div className="flex items-center justify-end gap-2">
                                  <button
                                    onClick={() => handleEditZoneType(zoneType)}
                                    className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                                    title="Edit"
                                  >
                                    <Edit size={18} />
                                  </button>
                                  <button
                                    onClick={() => handleDeleteZoneType(zoneType.id, zoneType.name)}
                                    className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-transparent"
                                    title={zoneType.is_default ? "Cannot delete default zone type" : "Delete"}
                                    disabled={zoneType.is_default}
                                  >
                                    <Trash2 size={18} />
                                  </button>
                                </div>
                              </td>
                            </>
                          )}
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="border-t border-gray-200 pt-6 mt-8">
              <h3 className="text-lg font-semibold text-theme-primary mb-4">Additional Controller Fields</h3>
              <div className="space-y-3 bg-gray-50 rounded-lg p-4">
                <div className="flex items-center justify-between py-2 px-3 bg-white rounded border border-gray-200">
                  <div>
                    <p className="font-medium text-gray-800">Model</p>
                    <p className="text-sm text-gray-600">Controller model number or name</p>
                  </div>
                  <span className="text-xs px-2 py-1 bg-green-100 text-green-700 rounded-full">Active</span>
                </div>
                <div className="flex items-center justify-between py-2 px-3 bg-white rounded border border-gray-200">
                  <div>
                    <p className="font-medium text-gray-800">Serial Number</p>
                    <p className="text-sm text-gray-600">Controller serial number</p>
                  </div>
                  <span className="text-xs px-2 py-1 bg-green-100 text-green-700 rounded-full">Active</span>
                </div>
              </div>
              <p className="text-sm text-gray-600 mt-4">
                These fields will be available when adding or editing controllers at properties.
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
