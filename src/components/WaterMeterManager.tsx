import { useState } from 'react';
import { Plus, Save, X, Trash2, CreditCard as Edit, Gauge, Shield, MapPin, Loader } from 'lucide-react';
import type { GPSLocation } from '../lib/googleMaps';

export interface WaterMeter {
  id?: string;
  size: string;
  meter_number: string;
  location: string;
  is_rpz: boolean;
  gps_location: GPSLocation | null;
  notes: string;
}

interface WaterMeterManagerProps {
  meters: WaterMeter[];
  onChange: (meters: WaterMeter[]) => void;
}

const SIZE_OPTIONS = [
  '3/4"', '1"', '1.5"', '2"', '2.5"', '3"', '4"', '6"', '8"', '10"', '12"'
];

export function WaterMeterManager({ meters, onChange }: WaterMeterManagerProps) {
  const [isAdding, setIsAdding] = useState(false);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [formData, setFormData] = useState({
    size: '1"',
    meter_number: '',
    location: '',
    is_rpz: false,
    gps_location: null as GPSLocation | null,
    notes: ''
  });

  const handleAdd = () => {
    setIsAdding(true);
    setEditingIndex(null);
    setFormData({ size: '1"', meter_number: '', location: '', is_rpz: false, notes: '' });
  };

  const handleEdit = (index: number) => {
    const meter = meters[index];
    setEditingIndex(index);
    setIsAdding(false);
    setFormData({
      size: meter.size,
      meter_number: meter.meter_number,
      location: meter.location || '',
      is_rpz: meter.is_rpz || false,
      gps_location: meter.gps_location || null,
      notes: meter.notes || ''
    });
  };

  const handleSave = () => {
    if (!formData.meter_number.trim()) {
      alert('Please enter a meter number');
      return;
    }

    const newMeter: WaterMeter = {
      size: formData.size,
      meter_number: formData.meter_number.trim(),
      location: formData.location.trim(),
      is_rpz: formData.is_rpz,
      gps_location: formData.gps_location,
      notes: formData.notes.trim()
    };

    if (editingIndex !== null) {
      const existing = meters[editingIndex];
      if (existing.id) {
        newMeter.id = existing.id;
      }
      const updated = [...meters];
      updated[editingIndex] = newMeter;
      onChange(updated);
      setEditingIndex(null);
    } else {
      onChange([...meters, newMeter]);
      setIsAdding(false);
    }

    setFormData({ size: '1"', meter_number: '', location: '', is_rpz: false, notes: '' });
  };

  const handleCancel = () => {
    setIsAdding(false);
    setEditingIndex(null);
    setFormData({ size: '1"', meter_number: '', location: '', is_rpz: false, notes: '' });
  };

  const [isGettingGPS, setIsGettingGPS] = useState(false);

  const handleSetGPS = () => {
    if (!navigator.geolocation) {
      alert('Geolocation is not supported by your browser');
      return;
    }
    setIsGettingGPS(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setFormData({
          ...formData,
          gps_location: {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude
          }
        });
        setIsGettingGPS(false);
      },
      (error) => {
        console.error('Error getting location:', error);
        alert('Failed to get GPS location. Please ensure location permissions are enabled.');
        setIsGettingGPS(false);
      }
    );
  };

  const handleDelete = (index: number) => {
    if (!confirm('Remove this water meter?')) return;
    const updated = meters.filter((_, i) => i !== index);
    onChange(updated);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Gauge size={18} className="text-blue-600" />
          <h4 className="text-sm font-semibold text-gray-800">Water Meters</h4>
        </div>
        {!isAdding && editingIndex === null && (
          <button
            type="button"
            onClick={handleAdd}
            className="flex items-center gap-1.5 px-3 py-1.5 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            <Plus size={14} />
            Add Meter
          </button>
        )}
      </div>

      {(isAdding || editingIndex !== null) && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
          <h5 className="text-sm font-semibold text-gray-800 mb-3">
            {editingIndex !== null ? 'Edit Water Meter' : 'New Water Meter'}
          </h5>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">
                Size *
              </label>
              <select
                value={formData.size}
                onChange={(e) => setFormData({ ...formData, size: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                {SIZE_OPTIONS.map(size => (
                  <option key={size} value={size}>{size}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">
                Meter Number *
              </label>
              <input
                type="text"
                value={formData.meter_number}
                onChange={(e) => setFormData({ ...formData, meter_number: e.target.value })}
                placeholder="e.g., WM-001"
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">
                Location
              </label>
              <input
                type="text"
                value={formData.location}
                onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                placeholder="e.g., Front of building, near gate"
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">
                Notes
              </label>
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
            <label className="block text-xs font-medium text-gray-700 mb-1">
              GPS Location
            </label>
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
          <div className="flex gap-2 mt-3">
            <button
              type="button"
              onClick={handleSave}
              className="flex items-center gap-1.5 px-3 py-1.5 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              <Save size={14} />
              Save
            </button>
            <button
              type="button"
              onClick={handleCancel}
              className="flex items-center gap-1.5 px-3 py-1.5 text-sm bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors"
            >
              <X size={14} />
              Cancel
            </button>
          </div>
        </div>
      )}

      {meters.length === 0 ? (
        <p className="text-sm text-gray-500 py-2">No water meters added yet.</p>
      ) : (
        <div className="space-y-2">
          {meters.map((meter, index) => (
            <div
              key={meter.id || index}
              className="flex items-center justify-between bg-white border border-gray-200 rounded-lg p-3"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-blue-50 rounded-lg flex items-center justify-center">
                  <Gauge size={18} className="text-blue-600" />
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-sm font-medium text-gray-800">
                      {meter.meter_number}
                    </span>
                    <span className="text-xs px-2 py-0.5 bg-gray-100 text-gray-600 rounded">
                      {meter.size}
                    </span>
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
                  type="button"
                  onClick={() => handleEdit(index)}
                  className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                >
                  <Edit size={14} />
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(index)}
                  className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
