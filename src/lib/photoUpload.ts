import { supabase } from './supabase';

export const PHOTO_BUCKETS = {
  INSPECTION: 'inspection-photos',
  CONTROLLER: 'controller-photos',
  ZONE: 'zone-photos',
  DOUBLE_CHECK: 'double-check-photos',
  WATER_METER: 'water-meter-photos',
} as const;

export type PhotoBucket = typeof PHOTO_BUCKETS[keyof typeof PHOTO_BUCKETS];

export async function uploadPhotoFile(
  file: File,
  bucket: PhotoBucket,
  path: string
): Promise<string> {
  const { error } = await supabase.storage
    .from(bucket)
    .upload(path, file, { upsert: true });

  if (error) throw error;

  const { data } = supabase.storage.from(bucket).getPublicUrl(path);
  return data.publicUrl;
}

export async function deleteExistingPhotos(
  bucket: PhotoBucket,
  folder: string
): Promise<void> {
  const { data: existingFiles } = await supabase.storage
    .from(bucket)
    .list(folder);

  if (existingFiles && existingFiles.length > 0) {
    await supabase.storage
      .from(bucket)
      .remove(existingFiles.map(f => `${folder}/${f.name}`));
  }
}

export function buildSinglePhotoPath(
  folder: string,
  id: string,
  fileExt: string
): string {
  return `${folder}/${id}/photo.${fileExt}`;
}

export function buildTimestampedPhotoPath(
  prefix: string,
  id: string
): string {
  return `${prefix}_${id}_${Date.now()}.jpg`;
}

export function dataUrlToBlob(dataUrl: string): Blob {
  const base64Data = dataUrl.split(',')[1];
  const byteCharacters = atob(base64Data);
  const byteNumbers = new Uint8Array(byteCharacters.length);
  for (let i = 0; i < byteCharacters.length; i++) {
    byteNumbers[i] = byteCharacters.charCodeAt(i);
  }
  return new Blob([byteNumbers], { type: 'image/jpeg' });
}

export async function uploadDataUrlToStorage(
  dataUrl: string,
  bucket: PhotoBucket,
  path: string
): Promise<string> {
  const blob = dataUrlToBlob(dataUrl);
  const file = new File([blob], path.split('/').pop() || 'photo.jpg', { type: 'image/jpeg' });
  return uploadPhotoFile(file, bucket, path);
}
