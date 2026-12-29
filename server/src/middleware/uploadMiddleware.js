import multer from 'multer';
import { AppError } from '../utils/apiError.js';
import { MAX_CONSULTATION_IMAGE_BYTES } from '../services/storageService.js';

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_CONSULTATION_IMAGE_BYTES,
    files: 1,
  },
  fileFilter: (req, file, cb) => {
    if (!file.mimetype || !ALLOWED_MIME_TYPES.has(file.mimetype.toLowerCase())) {
      return cb(
        AppError.badRequest(
          'Unsupported image format. Please upload a JPG, JPEG, PNG, or WEBP image.',
          [],
          'UNSUPPORTED_IMAGE_TYPE'
        )
      );
    }
    cb(null, true);
  },
});

/**
 * Middleware for optional single room image upload on consultation submission.
 * Supports both multipart/form-data (with or without image) and application/json.
 */
export function uploadConsultationImage(req, res, next) {
  const contentType = req.headers['content-type'] || '';
  if (!contentType.includes('multipart/form-data')) {
    return next();
  }

  upload.single('image')(req, res, (err) => {
    if (!err) {
      return next();
    }

    if (err instanceof AppError) {
      return next(err);
    }

    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return next(AppError.badRequest('Image size cannot exceed 5 MB.', [], 'FILE_TOO_LARGE'));
      }
      if (err.code === 'LIMIT_FILE_COUNT' || err.code === 'LIMIT_UNEXPECTED_FILE') {
        return next(
          AppError.badRequest(
            'Only one room image may be uploaded under the "image" field.',
            [],
            'INVALID_UPLOAD_FIELD'
          )
        );
      }
      return next(AppError.badRequest(err.message || 'Invalid multipart upload.', [], 'UPLOAD_ERROR'));
    }

    return next(AppError.badRequest('Malformed multipart upload request.', [], 'UPLOAD_ERROR'));
  });
}
