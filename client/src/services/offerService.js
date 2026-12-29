import api from './api.js';

export const offerService = {
  /**
   * Public: retrieves all currently active published offers.
   */
  async getActiveOffers() {
    const res = await api.get('/offers');
    return res.data?.data?.offers || [];
  },

  /**
   * Public: retrieves one active offer by ID or offerId.
   */
  async getActiveOfferById(id) {
    const res = await api.get(`/offers/${encodeURIComponent(id)}`);
    return res.data?.data?.offer || null;
  },

  /**
   * Admin: lists all offers across all lifecycle states.
   */
  async getAdminOffers() {
    const res = await api.get('/admin/offers');
    return res.data?.data?.offers || [];
  },

  /**
   * Admin: creates a new offer.
   */
  async createOffer(payload) {
    const res = await api.post('/admin/offers', payload);
    return res.data?.data?.offer || null;
  },

  /**
   * Admin: updates an existing offer.
   */
  async updateOffer(id, payload) {
    const res = await api.put(`/admin/offers/${encodeURIComponent(id)}`, payload);
    return res.data?.data?.offer || null;
  },

  /**
   * Admin: transitions offer publicationStatus (draft, published, paused, archived).
   */
  async updateOfferStatus(id, publicationStatus) {
    const res = await api.patch(`/admin/offers/${encodeURIComponent(id)}/status`, {
      publicationStatus,
    });
    return res.data?.data?.offer || null;
  },
};

export default offerService;
