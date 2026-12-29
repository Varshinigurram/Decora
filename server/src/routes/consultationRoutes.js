import { Router } from 'express';
import { consultationController } from '../controllers/consultationController.js';
import { consultationValidators } from '../validators/consultationValidators.js';
import { authenticateJWT, optionalAuthenticateJWT } from '../middleware/authMiddleware.js';
import { uploadConsultationImage } from '../middleware/uploadMiddleware.js';

const router = Router();

// Public consultation submission (supports optional image upload & optional user attachment)
router.post(
  '/',
  optionalAuthenticateJWT,
  uploadConsultationImage,
  consultationValidators.validateSubmit,
  consultationController.submitConsultation
);

// Authenticated user inquiries
router.get('/my-consultations', authenticateJWT, consultationController.getMyConsultations);

export default router;
