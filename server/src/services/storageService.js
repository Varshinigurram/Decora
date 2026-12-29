import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { AppError } from '../utils/apiError.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const CONSULTATION_STORAGE_DIR = path.resolve(__dirname, '../../storage/consultations');
export const MAX_CONSULTATION_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

const SAFE_STORAGE_KEY_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.(jpg|png|webp)$/i;

/**
 * Validates actual image binary signature (magic bytes) rather than trusting
 * client-supplied MIME types or filenames.
 *
 * @param {Buffer} buffer
 * @returns {{ ext: 'jpg' | 'png' | 'webp', mimeType: string } | null}
 */
export function detectImageType(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) {
    return null;
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { ext: 'jpg', mimeType: 'image/jpeg' };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { ext: 'png', mimeType: 'image/png' };
  }

  // WEBP: "RIFF" + 4 bytes + "WEBP"
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { ext: 'webp', mimeType: 'image/webp' };
  }

  return null;
}

function sanitizeOriginalFilename(name) {
  if (!name || typeof name !== 'string') return 'room-image';
  const base = path.basename(name).replace(/[^a-zA-Z0-9._-]/g, '_');
  return base.slice(0, 120) || 'room-image';
}

function resolveSafeStoragePath(storageKey) {
  if (!storageKey || typeof storageKey !== 'string' || !SAFE_STORAGE_KEY_REGEX.test(storageKey)) {
    throw AppError.badRequest('Invalid image identifier.', [], 'INVALID_IMAGE_KEY');
  }
  const safeName = path.basename(storageKey);
  const resolved = path.resolve(CONSULTATION_STORAGE_DIR, safeName);
  if (!resolved.startsWith(CONSULTATION_STORAGE_DIR + path.sep)) {
    throw AppError.badRequest('Invalid image storage path.', [], 'INVALID_IMAGE_PATH');
  }
  return resolved;
}

export const storageService = {
  /**
   * Validates and persists a consultation room image to local storage outside public directories.
   */
  async saveConsultationImage(file) {
    if (!file || !Buffer.isBuffer(file.buffer)) {
      throw AppError.badRequest('Invalid image upload payload.', [], 'INVALID_IMAGE');
    }

    if (file.buffer.length === 0) {
      throw AppError.badRequest('Uploaded image file is empty.', [], 'EMPTY_IMAGE');
    }

    if (file.buffer.length > MAX_CONSULTATION_IMAGE_BYTES) {
      throw AppError.badRequest('Image size cannot exceed 5 MB.', [], 'FILE_TOO_LARGE');
    }

    const detected = detectImageType(file.buffer);
    if (!detected) {
      throw AppError.badRequest(
        'Unsupported or malformed image file. Allowed formats: JPG, JPEG, PNG, WEBP.',
        [],
        'UNSUPPORTED_IMAGE_TYPE'
      );
    }

    const storageKey = `${crypto.randomUUID()}.${detected.ext}`;
    const targetPath = resolveSafeStoragePath(storageKey);

    await fs.promises.mkdir(CONSULTATION_STORAGE_DIR, { recursive: true });
    await fs.promises.writeFile(targetPath, file.buffer, { flag: 'wx' });

    return {
      storageKey,
      originalName: sanitizeOriginalFilename(file.originalname),
      mimeType: detected.mimeType,
      sizeBytes: file.buffer.length,
      uploadedAt: new Date(),
    };
  },

  /**
   * Reads a stored consultation image buffer by validated storageKey.
   */
  async readConsultationImage(storageKey) {
    const filePath = resolveSafeStoragePath(storageKey);
    try {
      const buffer = await fs.promises.readFile(filePath);
      return buffer;
    } catch (err) {
      if (err.code === 'ENOENT') {
        throw AppError.notFound('Uploaded consultation image file was not found.', 'IMAGE_NOT_FOUND');
      }
      throw err;
    }
  },

  /**
   * Deletes a stored consultation image (used for compensating cleanup on failure).
   */
  async deleteConsultationImage(storageKey) {
    if (!storageKey || !SAFE_STORAGE_KEY_REGEX.test(storageKey)) {
      return;
    }
    const filePath = resolveSafeStoragePath(storageKey);
    try {
      await fs.promises.unlink(filePath);
    } catch (err) {
      if (err.code !== 'ENOENT') {
        console.warn('[Storage] Failed to clean up consultation image:', err.message);
      }
    }
  },
};
