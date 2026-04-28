import { useState } from 'react';
import { X, Save, Camera, ImagePlus } from 'lucide-react';
import { CameraCapture, CaptureMode } from './CameraCapture';
import { supabase } from '../lib/supabase';
import { PHOTO_BUCKETS, uploadPhotoFile, deleteExistingPhotos } from '../lib/photoUpload';

interface Controller {
  id?: string;
  controller_number: number;
  description: string;
  location: string;
  photo_url?: string | null;
}

interface ControllerFormModalProps {
  controller?: Controller;
  existingNumbers: number[];
  onClose: () => void;
  onSave: (controller: Controller) => void;
  onPhotoUpdate?: (photoUrl: string | null) => void;
}

export function ControllerFormModal({
  controller,
  existingNumbers,
  onClose,
  onSave,
  onPhotoUpdate,
}: ControllerFormModalProps) {
  const [formData, setFormData] = useState<Controller>(
    controller || {
      controller_number: Math.max(0, ...existingNumbers) + 1,
      description: '',
      location: '',
      photo_url: null,
    }
  );
  const [error, setError] = useState<string>('');
  const [captureMode, setCaptureMode] = useState<CaptureMode | null>(null);
  const [isUpdatingPhoto, setIsUpdatingPhoto] = useState(false);

  const isEditing = !!controller;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (!formData.description.trim()) {
      setError('Description is required');
      return;
    }

    if (!formData.location.trim()) {
      setError('Location is required');
      return;
    }

    if (!isEditing && existingNumbers.includes(formData.controller_number)) {
      setError('Controller number already exists');
      return;
    }

    if (formData.controller_number < 1) {
      setError('Controller number must be at least 1');
      return;
    }

    onSave(formData);
  };

  const handlePhotoCapture = async (file: File) => {
    setCaptureMode(null);
    setIsUpdatingPhoto(true);
    try {
      const fileExt = file.name.split('.').pop();
      const folder = controller?.id ? `controllers/${controller.id}` : `controllers/new_${Date.now()}`;
      await deleteExistingPhotos(PHOTO_BUCKETS.CONTROLLER, folder);
      const publicUrl = await uploadPhotoFile(file, PHOTO_BUCKETS.CONTROLLER, `${folder}/photo.${fileExt}`);
      setFormData(fd => ({ ...fd, photo_url: publicUrl }));

      if (controller?.id && onPhotoUpdate) {
        await supabase.from('controllers').update({ photo_url: publicUrl }).eq('id', controller.id);
        onPhotoUpdate(publicUrl);
      }
    } catch (err) {
      console.error('Error uploading photo:', err);
    } finally {
      setIsUpdatingPhoto(false);
    }
  };

  const handlePhotoRemove = async () => {
    setFormData({ ...formData, photo_url: null });

    if (controller?.id && onPhotoUpdate) {
      setIsUpdatingPhoto(true);
      const { error } = await supabase
        .from('controllers')
        .update({ photo_url: null })
        .eq('id', controller.id);

      if (!error) {
        onPhotoUpdate(null);
      }
      setIsUpdatingPhoto(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black bg-opacity-50">
      <div className="bg-white rounded-2xl shadow-2xl max-w-2xl w-full">
        <div className="bg-gradient-to-r from-green-600 to-green-700 text-white p-6 flex justify-between items-center rounded-t-2xl">
          <h2 className="text-2xl font-bold">
            {isEditing ? 'Edit Controller' : 'Add Controller'}
          </h2>
          <button
            onClick={onClose}
            className="p-2 hover:bg-white hover:bg-opacity-20 rounded-lg transition-colors"
          >
            <X size={28} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-6">
          {error && (
            <div className="bg-red-50 border-2 border-red-500 text-red-700 px-4 py-3 rounded-lg">
              {error}
            </div>
          )}

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              Controller Number *
            </label>
            <input
              type="number"
              required
              min="1"
              value={formData.controller_number}
              onChange={(e) =>
                setFormData({ ...formData, controller_number: parseInt(e.target.value) || 1 })
              }
              disabled={isEditing}
              className="w-full px-4 py-3 text-lg border border-gray-300 rounded-xl focus:ring-2 focus:ring-green-500 focus:border-transparent disabled:bg-gray-100 disabled:cursor-not-allowed"
            />
            {isEditing && (
              <p className="text-sm text-gray-600 mt-1">
                Controller number cannot be changed
              </p>
            )}
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              Description *
            </label>
            <input
              type="text"
              required
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="e.g., Front entrance controller"
              className="w-full px-4 py-3 text-lg border border-gray-300 rounded-xl focus:ring-2 focus:ring-green-500 focus:border-transparent"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              Location *
            </label>
            <input
              type="text"
              required
              value={formData.location}
              onChange={(e) => setFormData({ ...formData, location: e.target.value })}
              placeholder="e.g., Main gate area"
              className="w-full px-4 py-3 text-lg border border-gray-300 rounded-xl focus:ring-2 focus:ring-green-500 focus:border-transparent"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              Controller Photo {isUpdatingPhoto && <span className="text-blue-600">(Saving...)</span>}
            </label>
            {formData.photo_url ? (
              <div className="relative">
                <img
                  src={formData.photo_url}
                  alt="Controller"
                  className="w-full h-48 object-cover rounded-xl border-2 border-gray-300"
                />
                <button
                  type="button"
                  onClick={handlePhotoRemove}
                  disabled={isUpdatingPhoto}
                  className="absolute top-2 right-2 bg-red-600 text-white p-2 rounded-lg hover:bg-red-700 shadow-lg disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <X size={20} />
                </button>
              </div>
            ) : (
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setCaptureMode('camera')}
                  disabled={isUpdatingPhoto}
                  className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-gray-700 text-white rounded-xl hover:bg-gray-800 font-medium border-2 border-dashed border-gray-400 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <Camera size={20} />
                  Camera
                </button>
                <button
                  type="button"
                  onClick={() => setCaptureMode('gallery')}
                  disabled={isUpdatingPhoto}
                  className="flex-1 flex items-center justify-center gap-2 px-4 py-3 bg-gray-700 text-white rounded-xl hover:bg-gray-800 font-medium border-2 border-dashed border-gray-400 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <ImagePlus size={20} />
                  Gallery
                </button>
              </div>
            )}
          </div>

          <div className="flex gap-3 justify-end pt-4">
            <button
              type="button"
              onClick={onClose}
              className="px-6 py-3 border-2 border-gray-300 text-gray-700 rounded-lg hover:bg-gray-100 font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="flex items-center gap-2 px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 font-semibold shadow-md"
            >
              <Save size={20} />
              {isEditing ? 'Update' : 'Create'} Controller
            </button>
          </div>
        </form>
      </div>

      {captureMode && (
        <CameraCapture
          onCapture={handlePhotoCapture}
          onClose={() => setCaptureMode(null)}
          mode={captureMode}
        />
      )}
    </div>
  );
}
