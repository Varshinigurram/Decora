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
};
