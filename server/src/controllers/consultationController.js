import { consultationService } from '../services/consultationService.js';
import { storageService } from '../services/storageService.js';
import { ApiResponse } from '../utils/apiResponse.js';

export const consultationController = {
  async submitConsultation(req, res, next) {
    let savedImageMeta = null;
    try {
      const userId = req.user?._id || null;
      if (req.file) {
        savedImageMeta = await storageService.saveConsultationImage(req.file);
      }

      const data = await consultationService.submitConsultation(
        userId,
        req.cleanConsultationData,
        savedImageMeta
      );
      return ApiResponse.success(res, 201, 'Consultation request submitted successfully', data);
    } catch (err) {
      if (savedImageMeta?.storageKey) {
        await storageService.deleteConsultationImage(savedImageMeta.storageKey);
      }
      next(err);
    }
  },

  async getMyConsultations(req, res, next) {
    try {
      const data = await consultationService.getMyConsultations(req.user._id);
      return ApiResponse.success(res, 200, 'Your consultations retrieved successfully', { consultations: data });
    } catch (err) {
      next(err);
    }
  },
};
