export function getBucket(platform: App.Platform | undefined): R2Bucket {
  if (!platform?.env?.BUCKET) {
    throw new Error('R2 binding "BUCKET" is not available on platform.env');
  }
  return platform.env.BUCKET;
}

export function extFromMime(mime: string): string {
  switch (mime) {
    case 'image/jpeg':
      return 'jpg';
    case 'image/png':
      return 'png';
    case 'application/pdf':
      return 'pdf';
    default:
      return 'bin';
  }
}

export function uploadKey(userId: string, documentId: string, ext: string): string {
  return `uploads/${userId}/${documentId}.${ext}`;
}

export function derivedKey(documentId: string, page: number): string {
  return `derived/${documentId}/page-${page}.png`;
}

export async function putUpload(
  bucket: R2Bucket,
  key: string,
  body: ArrayBuffer | Uint8Array,
  contentType: string
): Promise<void> {
  await bucket.put(key, body, { httpMetadata: { contentType } });
}

export async function getObject(bucket: R2Bucket, key: string): Promise<R2ObjectBody | null> {
  return bucket.get(key);
}

export async function deleteObject(bucket: R2Bucket, key: string): Promise<void> {
  await bucket.delete(key);
}

export async function putDerived(
  bucket: R2Bucket,
  documentId: string,
  page: number,
  body: ArrayBuffer | Uint8Array
): Promise<string> {
  const key = derivedKey(documentId, page);
  await bucket.put(key, body, { httpMetadata: { contentType: 'image/png' } });
  return key;
}
