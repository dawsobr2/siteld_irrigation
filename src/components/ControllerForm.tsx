import { useState, useEffect } from 'react';
import { ControllerFormData, ZoneFormData } from '../types/inspection';
import { ZoneInspectionForm } from './ZoneInspectionForm';
import { CameraCapture, CaptureMode } from './CameraCapture';
import { Plus, Trash2, ChevronDown, ChevronUp, Camera, ImagePlus } from 'lucide-react';
import { supabase } from '../lib/supabase';

interface ControllerFormProps {
  controller: ControllerFormData;
  controllerIndex: number;
  onUpdate: (controller: ControllerFormData) => void;
  onDelete: () => void;
}

export function ControllerForm({ controller, controllerIndex, onUpdate, onDelete }: ControllerFormProps) {
  const [isExpanded, setIsExpanded] = useState(true);
  const [captureMode, setCaptureMode] = useState<CaptureMode | null>(null);
  const [defaultZoneType, setDefaultZoneType] = useState('spray');

  useEffect(() => {
    fetchDefaultZoneType();
  }, []);

  const fetchDefaultZoneType = async () => {
    try {
      const { data, error } = await supabase
        .from('zone_types')
        .select('name')
        .eq('is_default', true)
        .maybeSingle();

      if (error) throw error;
      if (data) {
        setDefaultZoneType(data.name);
      }
    } catch (error) {
      console.error('Error fetching default zone type:', error);
    }
  };

  const handleAddZone = () => {
    const newZone: ZoneFormData = {
      tempId: `zone-${Date.now()}`,
      zone_number: controller.zones.length + 1,
      type: defaultZoneType,
      work_codes: 'no issues found',
      notes: '',
      photos: [],
      photo_urls: [],
      issues: [],
    };
    onUpdate({ ...controller, zones: [...controller.zones, newZone] });
  };

  const handleUpdateZone = (index: number, updatedZone: ZoneFormData) => {
    const newZones = [...controller.zones];
    newZones[index] = updatedZone;
    onUpdate({ ...controller, zones: newZones });
  };

  const handleDeleteZone = (index: number) => {
    const newZones = controller.zones.filter((_, i) => i !== index);
    onUpdate({ ...controller, zones: newZones });
  };

  const handlePhotoCapture = (photoDataUrl: string) => {
    const base64Data = photoDataUrl.split(',')[1];
    const byteCharacters = atob(base64Data);
    const byteNumbers = new Array(byteCharacters.length);
    for (let i = 0; i < byteCharacters.length; i++) {
      byteNumbers[i] = byteCharacters.charCodeAt(i);
    }
    const byteArray = new Uint8Array(byteNumbers);
    const blob = new Blob([byteArray], { type: 'image/jpeg' });
    const file = new File([blob], 'photo.jpg', { type: 'image/jpeg' });
    onUpdate({ ...controller, photo: file });
    setCaptureMode(null);
  };

  const handleRemovePhoto = () => {
    onUpdate({ ...controller, photo: null });
  };

  return (
    <div className="bg-gray-50 rounded-lg p-4 border border-gray-300">
      <div className="flex justify-between items-center mb-4">
        <button
          type="button"
          onClick={() => setIsExpanded(!isExpanded)}
          className="flex items-center gap-2 text-lg font-semibold text-theme-primary"
        >
          {isExpanded ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
          Controller {controllerIndex + 1}
        </button>
        <button
          type="button"
          onClick={onDelete}
          className="text-red-600 hover:text-red-700"
        >
          <Trash2 size={20} />
        </button>
      </div>

      {isExpanded && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Description
              </label>
              <input
                type="text"
                value={controller.description}
                onChange={(e) => onUpdate({ ...controller, description: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Location
              </label>
              <input
                type="text"
                value={controller.location}
                onChange={(e) => onUpdate({ ...controller, location: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Notes
            </label>
            <textarea
              value={controller.notes}
              onChange={(e) => onUpdate({ ...controller, notes: e.target.value })}
              rows={2}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Controller Photo
            </label>

            {controller.photo && (
              <div className="relative inline-block mb-2">
                <img
                  src={URL.createObjectURL(controller.photo)}
                  alt="Controller"
                  className="w-32 h-32 object-cover rounded border border-gray-300"
                />
                <button
                  type="button"
                  onClick={handleRemovePhoto}
                  className="absolute -top-2 -right-2 p-1 bg-red-600 text-white rounded-full hover:bg-red-700"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            )}

            {!controller.photo && !captureMode && (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setCaptureMode('camera')}
                  className="flex items-center gap-2 px-3 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors"
                >
                  <Camera size={18} />
                  Camera
                </button>
                <button
                  type="button"
                  onClick={() => setCaptureMode('gallery')}
                  className="flex items-center gap-2 px-3 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors"
                >
                  <ImagePlus size={18} />
                  Gallery
                </button>
              </div>
            )}

            {captureMode && (
              <CameraCapture
                onCapture={handlePhotoCapture}
                onClose={() => setCaptureMode(null)}
                mode={captureMode}
              />
            )}
          </div>

          <div className="border-t border-gray-300 pt-4">
            <div className="flex justify-between items-center mb-3">
              <h4 className="font-semibold text-gray-800">Zones</h4>
              <button
                type="button"
                onClick={handleAddZone}
                className="flex items-center gap-1 px-3 py-1.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 text-sm"
              >
                <Plus size={16} />
                Add Zone
              </button>
            </div>

            <div className="space-y-3">
              {controller.zones.map((zone, index) => (
                <ZoneInspectionForm
                  key={zone.tempId}
                  zone={zone}
                  onUpdate={(updatedZone) => handleUpdateZone(index, updatedZone)}
                  onDelete={() => handleDeleteZone(index)}
                />
              ))}

              {controller.zones.length === 0 && (
                <p className="text-gray-500 text-sm text-center py-4">
                  No zones added yet. Click "Add Zone" to get started.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
