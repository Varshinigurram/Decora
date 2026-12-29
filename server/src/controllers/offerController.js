import { offerService } from '../services/offerService.js';
import { apiResponse } from '../utils/apiResponse.js';

export const offerController = {
  /**
   * GET /api/v1/offers
   * Public: lists currently active published offers.
   */
  async getActiveOffers(req, res, next) {
    try {
      const offers = await offerService.getActiveOffers();
      return apiResponse.success(res, { offers }, 'Active offers retrieved successfully.');
    } catch (error) {
      next(error);
    }
  },

  /**
   * GET /api/v1/offers/:id
   * Public: retrieves one currently active offer by ID or offerId.
   */
  async getActiveOfferById(req, res, next) {
    try {
      const offer = await offerService.getActiveOfferById(req.params.id);
      return apiResponse.success(res, { offer }, 'Active offer retrieved successfully.');
    } catch (error) {
      next(error);
    }
  },

  /**
   * GET /api/v1/offers/:id/image
   * Serves uploaded promotional banner image for active offers (or any lifecycle state for Admins).
   */
  async getOfferImage(req, res, next) {
    try {
      const isAdmin = req.user?.role === 'admin';
      const { buffer, mimeType, originalName, isActive } = await offerService.getOfferImageBinary(
        req.params.id,
        { isAdmin }
      );
      res.setHeader('Content-Type', mimeType);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', isActive ? 'public, max-age=300' : 'private, no-store');
      res.setHeader('Content-Disposition', `inline; filename="${originalName}"`);
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
      return res.status(200).send(buffer);
    } catch (error) {
      next(error);
    }
  },
};
