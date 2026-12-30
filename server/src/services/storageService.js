import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { AppError } from '../utils/apiError.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const STORAGE_ROOT_DIR = process.env.STORAGE_ROOT_DIR
  ? path.resolve(process.env.STORAGE_ROOT_DIR)
  : path.resolve(__dirname, '../../storage');

export const CONSULTATION_STORAGE_DIR = path.join(STORAGE_ROOT_DIR, 'consultations');
export const OFFER_STORAGE_DIR = path.join(STORAGE_ROOT_DIR, 'offers');
export const PRODUCT_STORAGE_DIR = path.join(STORAGE_ROOT_DIR, 'products');
export const MAX_CONSULTATION_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_OFFER_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_PRODUCT_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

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

function sanitizeOriginalFilename(name, fallbackName = 'image') {
  if (!name || typeof name !== 'string') return fallbackName;
  const base = path.basename(name).replace(/[^a-zA-Z0-9._-]/g, '_');
  return base.slice(0, 120) || fallbackName;
}

function resolveSafePathInDir(baseDir, storageKey) {
  if (!storageKey || typeof storageKey !== 'string' || !SAFE_STORAGE_KEY_REGEX.test(storageKey)) {
    throw AppError.badRequest('Invalid image identifier.', [], 'INVALID_IMAGE_KEY');
  }
  const safeName = path.basename(storageKey);
  const resolved = path.resolve(baseDir, safeName);
  if (!resolved.startsWith(baseDir + path.sep)) {
    throw AppError.badRequest('Invalid image storage path.', [], 'INVALID_IMAGE_PATH');
  }
  return resolved;
}

async function saveImageToDir(baseDir, file, maxBytes, fallbackName) {
  if (!file || !Buffer.isBuffer(file.buffer)) {
    throw AppError.badRequest('Invalid image upload payload.', [], 'INVALID_IMAGE');
  }
  if (file.buffer.length === 0) {
    throw AppError.badRequest('Uploaded image file is empty.', [], 'EMPTY_IMAGE');
  }
  if (file.buffer.length > maxBytes) {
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
  const targetPath = resolveSafePathInDir(baseDir, storageKey);

  await fs.promises.mkdir(baseDir, { recursive: true });
  await fs.promises.writeFile(targetPath, file.buffer, { flag: 'wx' });

  return {
    storageKey,
    originalName: sanitizeOriginalFilename(file.originalname, fallbackName),
    mimeType: detected.mimeType,
    sizeBytes: file.buffer.length,
    uploadedAt: new Date(),
  };
}

async function readImageFromDir(baseDir, storageKey, notFoundMessage) {
  const filePath = resolveSafePathInDir(baseDir, storageKey);
  try {
    return await fs.promises.readFile(filePath);
  } catch (err) {
    if (err.code === 'ENOENT') {
      throw AppError.notFound(notFoundMessage, 'IMAGE_NOT_FOUND');
    }
    throw err;
  }
}

async function deleteImageFromDir(baseDir, storageKey) {
  if (!storageKey || !SAFE_STORAGE_KEY_REGEX.test(storageKey)) {
    return;
  }
  const filePath = resolveSafePathInDir(baseDir, storageKey);
  try {
    await fs.promises.unlink(filePath);
  } catch (err) {
    if (err.code !== 'ENOENT') {
      console.warn('[Storage] Failed to clean up image:', err.message);
    }
  }
}

export const storageService = {
  async saveConsultationImage(file) {
    return saveImageToDir(CONSULTATION_STORAGE_DIR, file, MAX_CONSULTATION_IMAGE_BYTES, 'room-image');
  },

  async readConsultationImage(storageKey) {
    return readImageFromDir(
      CONSULTATION_STORAGE_DIR,
      storageKey,
      'Uploaded consultation image file was not found.'
    );
  },

  async deleteConsultationImage(storageKey) {
    return deleteImageFromDir(CONSULTATION_STORAGE_DIR, storageKey);
  },

  async saveOfferImage(file) {
    return saveImageToDir(OFFER_STORAGE_DIR, file, MAX_OFFER_IMAGE_BYTES, 'offer-banner');
  },

  async readOfferImage(storageKey) {
    return readImageFromDir(
      OFFER_STORAGE_DIR,
      storageKey,
      'Uploaded promotional offer image file was not found.'
    );
  },

  async deleteOfferImage(storageKey) {
    return deleteImageFromDir(OFFER_STORAGE_DIR, storageKey);
  },

  async saveProductImage(file) {
    return saveImageToDir(PRODUCT_STORAGE_DIR, file, MAX_PRODUCT_IMAGE_BYTES, 'product-image');
  },

  async readProductImage(storageKey) {
    return readImageFromDir(
      PRODUCT_STORAGE_DIR,
      storageKey,
      'Uploaded product image file was not found.'
    );
  },

  async deleteProductImage(storageKey) {
    return deleteImageFromDir(PRODUCT_STORAGE_DIR, storageKey);
  },

  extractProductStorageKey(imageUrl) {
    if (!imageUrl || typeof imageUrl !== 'string') return null;
    const prefix = '/api/v1/products/media/';
    if (!imageUrl.startsWith(prefix)) return null;
    const candidate = imageUrl.slice(prefix.length).split('?')[0].trim();
    return SAFE_STORAGE_KEY_REGEX.test(candidate) ? candidate : null;
  },
};
