import { useState } from 'react';
import { Camera, ImagePlus, X } from 'lucide-react';
import { CameraCapture, CaptureMode } from './CameraCapture';
import { uploadPhotoFile, PhotoBucket } from '../lib/photoUpload';

interface PhotoCaptureProps {
  photoUrls: string[];
  bucket: PhotoBucket;
  pathPrefix: string;
  onPhotosChange: (urls: string[]) => void;
}

export function PhotoCapture({
  photoUrls,
  bucket,
  pathPrefix,
  onPhotosChange,
}: PhotoCaptureProps) {
  const [captureMode, setCaptureMode] = useState<CaptureMode | null>(null);
  const [uploading, setUploading] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const handleCapture = async (file: File) => {
    setCaptureMode(null);

    const localPreview = URL.createObjectURL(file);
    setPreviewUrl(localPreview);
    const optimisticUrls = [...photoUrls, localPreview];
    onPhotosChange(optimisticUrls);

    setUploading(true);
    try {
      const path = `${pathPrefix}_${Date.now()}.jpg`;
      const publicUrl = await uploadPhotoFile(file, bucket, path);

      const finalUrls = optimisticUrls.map(u => (u === localPreview ? publicUrl : u));
      onPhotosChange(finalUrls);
      setPreviewUrl(null);
    } catch (err) {
      console.error('Photo upload failed:', err);
      onPhotosChange(photoUrls);
      setPreviewUrl(null);
    } finally {
      setUploading(false);
    }
  };

  const handleRemove = (url: string) => {
    onPhotosChange(photoUrls.filter(u => u !== url));
  };

  return (
    <>
      <div className="flex flex-wrap gap-2">
        {photoUrls.map((url, index) => (
          <div key={index} className="relative">
            <img
              src={url}
              alt={`Photo ${index + 1}`}
              className="w-20 h-20 object-cover rounded-lg border border-gray-300"
            />
            <button
              type="button"
              onClick={() => handleRemove(url)}
              disabled={url === previewUrl && uploading}
              className="absolute -top-2 -right-2 p-1 bg-red-600 text-white rounded-full transition-opacity disabled:opacity-30"
            >
              <X size={12} />
            </button>
            {url === previewUrl && uploading && (
              <div className="absolute inset-0 bg-white/60 rounded-lg flex items-center justify-center">
                <div className="w-4 h-4 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
              </div>
            )}
          </div>
        ))}
        <button
          type="button"
          onClick={() => setCaptureMode('camera')}
          disabled={uploading}
          className="w-20 h-20 border-2 border-dashed border-gray-300 rounded-lg flex flex-col items-center justify-center hover:border-blue-500 hover:bg-blue-50 transition-colors disabled:opacity-50 active:scale-95"
        >
          <Camera size={20} className="text-gray-400 mb-0.5" />
          <span className="text-[10px] text-gray-500">Camera</span>
        </button>
        <button
          type="button"
          onClick={() => setCaptureMode('gallery')}
          disabled={uploading}
          className="w-20 h-20 border-2 border-dashed border-gray-300 rounded-lg flex flex-col items-center justify-center hover:border-blue-500 hover:bg-blue-50 transition-colors disabled:opacity-50 active:scale-95"
        >
          <ImagePlus size={20} className="text-gray-400 mb-0.5" />
          <span className="text-[10px] text-gray-500">Gallery</span>
        </button>
      </div>

      {captureMode && (
        <CameraCapture
          onCapture={handleCapture}
          onClose={() => setCaptureMode(null)}
          mode={captureMode}
        />
      )}
    </>
  );
}
