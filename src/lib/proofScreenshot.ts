/* Proof screenshot storage — pure client-side, 100% local.
   Images are compressed to data URLs so they persist inside the snapshot
   (localStorage + projectSnapshot.json export/import) with zero network. */

import { safeObj, safeTrim } from '@/lib/strings';

export interface ProofAttachment {
  dataUrl: string;
  fileName: string;
  uploadedAt: string;
}

const MAX_INPUT_BYTES = 8 * 1024 * 1024; // reject files above 8 MB before decode

/* Draws the image onto a canvas capped at maxWidth and re-encodes it as a
   JPEG/WebP data URL at the given quality. Returns null when the file is
   unreadable or not a decodable image. */
export function compressImageFile(file: File, maxWidth = 1200, quality = 0.78): Promise<ProofAttachment | null> {
  if (!file.type || !/^image\/(png|jpe?g|webp)$/.test(file.type)) return Promise.resolve(null);
  if (file.size > MAX_INPUT_BYTES) return Promise.reject(new Error('size'));

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('read'));
    reader.onload = () => {
      const image = new Image();
      image.onerror = () => reject(new Error('decode'));
      image.onload = () => {
        try {
          const scale = Math.min(1, maxWidth / Math.max(image.width, 1));
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(image.width * scale));
          canvas.height = Math.max(1, Math.round(image.height * scale));
          const context = canvas.getContext('2d');
          if (!context) return resolve(null);
          context.drawImage(image, 0, 0, canvas.width, canvas.height);
          resolve({
            dataUrl: canvas.toDataURL('image/webp', quality),
            fileName: safeTrim(file.name) || 'screenshot',
            uploadedAt: new Date().toISOString(),
          });
        } catch {
          resolve(null);
        }
      };
      image.src = String(reader.result ?? '');
    };
    reader.readAsDataURL(file);
  });
}

/* Compress from a raw blob (clipboard paste path). */
export function compressImageBlob(blob: Blob, maxWidth?: number, quality?: number): Promise<ProofAttachment | null> {
  const name = blob instanceof File ? blob.name : 'pasted-screenshot.png';
  const file = blob instanceof File ? blob : new File([blob], name, { type: blob.type });
  return compressImageFile(file, maxWidth, quality);
}

export function parseProofAttachment(value: unknown): ProofAttachment | null {
  const saved = safeObj(value);
  const dataUrl = safeTrim(saved.dataUrl);
  if (!dataUrl.startsWith('data:image/')) return null;
  return {
    dataUrl,
    fileName: safeTrim(saved.fileName) || 'screenshot',
    uploadedAt: safeTrim(saved.uploadedAt),
  };
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes < 1024 * 1024) return Math.max(1, Math.round(bytes / 1024)) + ' KB';
  return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
}

export function dataUrlBytes(dataUrl: string): number {
  const base64 = dataUrl.split(',')[1] ?? '';
  return Math.round((base64.length * 3) / 4);
}
