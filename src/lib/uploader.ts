export type UploadStatus =
  | 'queued'
  | 'uploading'
  | 'processing'
  | 'done'
  | 'failed';

export interface UploadItem {
  id: string;
  file: File;
  progress: number; // 0..1
  status: UploadStatus;
  documentId: string | null;
  error: string | null;
}

export interface UploadResult {
  document_id: string;
  status: string;
}

export interface ErrorBody {
  error?: string;
  message?: string;
}

export function uploadOne(
  file: File,
  onProgress: (p: number) => void
): Promise<UploadResult> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', '/api/documents');
    xhr.upload.addEventListener('progress', (e) => {
      if (e.lengthComputable) onProgress(e.loaded / e.total);
    });
    xhr.onerror = () => reject(new Error('network_error'));
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          resolve(JSON.parse(xhr.responseText));
        } catch {
          reject(new Error('invalid_response'));
        }
      } else {
        try {
          const body = JSON.parse(xhr.responseText) as ErrorBody;
          reject(new Error(body.error || body.message || `http_${xhr.status}`));
        } catch {
          reject(new Error(`http_${xhr.status}`));
        }
      }
    };
    const fd = new FormData();
    fd.append('file', file);
    xhr.send(fd);
  });
}
