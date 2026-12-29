import api from './api.js';

export const FALLBACK_OFFER_BANNER = '/assets/branding/hero-architectural.svg';

/**
 * Resolves a displayable URL for an offer's promotional banner image,
 * mapping relative `/api/v1/...` paths to the configured backend origin.
 */
export function resolveOfferBannerSrc(offer) {
  if (!offer) return FALLBACK_OFFER_BANNER;
  const candidate = offer.image?.url || offer.bannerImage || FALLBACK_OFFER_BANNER;
  if (candidate.startsWith('/api/')) {
    const baseUrl = api.defaults?.baseURL || 'http://localhost:5000/api/v1';
    const origin = baseUrl.replace(/\/api\/v1\/?$/, '');
    return `${origin}${candidate}`;
  }
  return candidate;
}

function buildOfferFormData(payload, file) {
  const form = new FormData();
  for (const [key, val] of Object.entries(payload)) {
    if (val === undefined || val === null) continue;
    if (Array.isArray(val)) {
      form.append(key, JSON.stringify(val));
    } else {
      form.append(key, String(val));
    }
  }
  if (file) {
    form.append('image', file);
  }
  return form;
}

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
   * Admin: creates a new offer (with optional promotional image file).
   */
  async createOffer(payload, imageFile = null) {
    if (imageFile) {
      const form = buildOfferFormData(payload, imageFile);
      const res = await api.post('/admin/offers', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return res.data?.data?.offer || null;
    }
    const res = await api.post('/admin/offers', payload);
    return res.data?.data?.offer || null;
  },

  /**
   * Admin: updates an existing offer (with optional image replacement or removal).
   */
  async updateOffer(id, payload, imageFile = null) {
    if (imageFile || payload.removeImage) {
      const form = buildOfferFormData(payload, imageFile);
      const res = await api.put(`/admin/offers/${encodeURIComponent(id)}`, form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return res.data?.data?.offer || null;
    }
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

  /**
   * Admin: removes an uploaded offer image.
   */
  async removeOfferImage(id) {
    const res = await api.delete(`/admin/offers/${encodeURIComponent(id)}/image`);
    return res.data?.data?.offer || null;
  },

  /**
   * Admin: deletes an offer record.
   */
  async deleteOffer(id) {
    const res = await api.delete(`/admin/offers/${encodeURIComponent(id)}`);
    return res.data?.data || null;
  },
};

export default offerService;
