/**
 * Image type detection for uploads.
 *
 * The declared Content-Type and the filename both come from the client, so
 * neither can decide what gets written to a public bucket. These helpers work
 * from the file's leading bytes instead.
 */

/** Accepted types, mapped to the one extension we will write for each. */
export const ALLOWED_IMAGE_TYPES: Readonly<Record<string, string>> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

/**
 * Returns the MIME type implied by the file's magic number, or null when the
 * bytes do not match a format we accept.
 *
 * SVG is deliberately absent. It is XML that can carry script, the bucket is
 * public, and a stored SVG would then be a stored-XSS vector.
 */
export function sniffImageType(bytes: Uint8Array): string | null {
  if (bytes.length < 12) return null;
  const b = bytes;

  // JPEG: FF D8 FF
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 &&
    b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a
  ) {
    return 'image/png';
  }

  // GIF: "GIF8"
  if (b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x38) return 'image/gif';

  // WebP: "RIFF" .... "WEBP"
  if (
    b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 &&
    b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50
  ) {
    return 'image/webp';
  }

  return null;
}

/** Extension to store for a sniffed type, or null when the type is not allowed. */
export function extensionForType(mime: string | null): string | null {
  if (!mime) return null;
  return ALLOWED_IMAGE_TYPES[mime] ?? null;
}
