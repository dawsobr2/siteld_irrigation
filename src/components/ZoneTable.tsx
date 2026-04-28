import { useState, useEffect } from 'react';
import { ZoneFormData, ZoneType } from '../types/inspection';
import { Trash2, ChevronDown, ChevronUp, Plus, Image, X } from 'lucide-react';
import { supabase } from '../lib/supabase';

interface ZoneTableProps {
  zones: ZoneFormData[];
  controllerIndex: number;
  onAddZone: () => void;
  onUpdateZone: (index: number, zone: ZoneFormData) => void;
  onDeleteZone: (index: number) => void;
  workCodes: Array<{ code: string; description: string; is_default: boolean }>;
}

interface ZoneTypeOption {
  id: string;
  name: string;
}

export function ZoneTable({ zones, controllerIndex, onAddZone, onUpdateZone, onDeleteZone, workCodes }: ZoneTableProps) {
  const [expandedZone, setExpandedZone] = useState<number | null>(null);
  const [cameraZone, setCameraZone] = useState<number | null>(null);
  const [zoneTypes, setZoneTypes] = useState<ZoneTypeOption[]>([]);

  useEffect(() => {
    fetchZoneTypes();
  }, []);

  const fetchZoneTypes = async () => {
    try {
      const { data, error } = await supabase
        .from('zone_types')
        .select('*')
        .order('is_default', { ascending: false })
        .order('name');

      if (error) throw error;
      setZoneTypes(data || []);
    } catch (error) {
      console.error('Error fetching zone types:', error);
    }
  };

  const handlePhotoCapture = (zoneIndex: number, file: File) => {
    const zone = zones[zoneIndex];
    onUpdateZone(zoneIndex, {
      ...zone,
      photos: [...zone.photos, file],
    });
    setCameraZone(null);
  };

  const handleRemovePhoto = (zoneIndex: number, photoIndex: number) => {
    const zone = zones[zoneIndex];
    const newPhotos = zone.photos.filter((_, i) => i !== photoIndex);
    onUpdateZone(zoneIndex, { ...zone, photos: newPhotos });
  };

  return (
    <div className="space-y-2">
      <div>
        <div className="bg-gray-100 border-b border-gray-300 grid grid-cols-[50px_80px_140px_1fr_1fr] gap-2 px-3 py-2 rounded-t-lg">
          <div className="font-semibold text-gray-700 text-sm"></div>
          <div className="font-semibold text-gray-700 text-sm">Zone</div>
          <div className="font-semibold text-gray-700 text-sm">Type</div>
          <div className="font-semibold text-gray-700 text-sm">Work Codes</div>
          <div className="font-semibold text-gray-700 text-sm">Notes</div>
        </div>

        <div className="space-y-1">
          {zones.map((zone, index) => (
            <div key={zone.tempId} className="border border-gray-200 rounded">
              <div className="grid grid-cols-[50px_80px_140px_1fr_1fr] gap-2 px-3 py-2 items-center hover:bg-gray-50">
                <button
                  type="button"
                  onClick={() => setExpandedZone(expandedZone === index ? null : index)}
                  className="p-1 hover:bg-gray-200 rounded w-8 h-8 flex items-center justify-center"
                >
                  {expandedZone === index ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                </button>
                <div className="font-medium text-gray-800 text-sm">{zone.zone_number}</div>
                <select
                  value={zone.type}
                  onChange={(e) => onUpdateZone(index, { ...zone, type: e.target.value as ZoneType })}
                  className="px-2 py-2 border border-gray-300 rounded text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                >
                  {zoneTypes.map((type) => (
                    <option key={type.id} value={type.name}>
                      {type.name}
                    </option>
                  ))}
                </select>
                <select
                  value={zone.work_codes}
                  onChange={(e) => onUpdateZone(index, { ...zone, work_codes: e.target.value })}
                  className="px-3 py-2 border border-gray-300 rounded text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                >
                  {workCodes.map((wc) => (
                    <option key={wc.code} value={wc.code}>
                      {wc.code}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={zone.notes}
                  onChange={(e) => onUpdateZone(index, { ...zone, notes: e.target.value })}
                  className="px-3 py-2 border border-gray-300 rounded text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="Add notes..."
                />
              </div>

              {expandedZone === index && (
                <div className="bg-gray-50 px-3 py-4 border-t border-gray-200">
                  <div className="space-y-3">
                    <div>
                      <label className="block text-sm font-semibold text-gray-700 mb-2">
                        Photos for Zone {zone.zone_number}
                      </label>

                      {zone.photos.length > 0 && (
                        <div className="flex flex-wrap gap-2 mb-3">
                          {zone.photos.map((photo, photoIndex) => (
                            <div key={photoIndex} className="relative">
                              <img
                                src={URL.createObjectURL(photo)}
                                alt={`Zone ${zone.zone_number} photo ${photoIndex + 1}`}
                                className="w-20 h-20 object-cover rounded border border-gray-300"
                              />
                              <button
                                type="button"
                                onClick={() => handleRemovePhoto(index, photoIndex)}
                                className="absolute -top-2 -right-2 p-1 bg-red-600 text-white rounded-full hover:bg-red-700"
                              >
                                <X size={12} />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}

                      {cameraZone !== index ? (
                        <button
                          type="button"
                          onClick={() => setCameraZone(index)}
                          className="flex items-center gap-2 px-3 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                        >
                          <Image size={18} />
                          Take Photo
                        </button>
                      ) : (
                        <div className="space-y-2">
                          <input
                            type="file"
                            accept="image/*"
                            capture="environment"
                            onChange={(e) => {
                              const files = e.target.files;
                              if (files && files.length > 0) {
                                handlePhotoCapture(index, files[0]);
                              }
                            }}
                            className="w-full px-3 py-2 border border-gray-300 rounded text-sm"
                          />
                          <button
                            type="button"
                            onClick={() => setCameraZone(null)}
                            className="text-sm text-gray-600 hover:text-gray-800"
                          >
                            Cancel
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      <button
        type="button"
        onClick={onAddZone}
        className="flex items-center gap-2 px-3 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm"
      >
        <Plus size={16} />
        Add Zone
      </button>
    </div>
  );
}
