import crypto from 'crypto';
import mongoose from 'mongoose';
import Offer, {
  OFFER_TYPES,
  DISCOUNT_TYPES,
  APPLICABLE_SCOPES,
  PUBLICATION_STATUSES,
  VALID_PRODUCT_CATEGORIES,
  computeEffectiveStatus,
  serializeOffer,
} from '../models/Offer.js';
import Product from '../models/Product.js';
import { AppError } from '../utils/apiError.js';

function generateOfferId(title) {
  const slug = String(title || 'offer')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 28);
  const suffix = crypto.randomBytes(3).toString('hex');
  return `offer-${slug || 'promo'}-${suffix}`;
}

async function validateOfferInput(payload, existingOffer = null) {
  const title = payload.title !== undefined ? String(payload.title).trim() : existingOffer?.title;
  const description =
    payload.description !== undefined ? String(payload.description).trim() : existingOffer?.description;
  const bannerImage =
    payload.bannerImage !== undefined
      ? String(payload.bannerImage).trim() || '/assets/branding/hero-architectural.svg'
      : existingOffer?.bannerImage || '/assets/branding/hero-architectural.svg';
  const offerType = payload.offerType !== undefined ? payload.offerType : existingOffer?.offerType || 'seasonal';
  const discountType =
    payload.discountType !== undefined ? payload.discountType : existingOffer?.discountType;
  const discountValue =
    payload.discountValue !== undefined ? Number(payload.discountValue) : existingOffer?.discountValue;
  const applicableScope =
    payload.applicableScope !== undefined
      ? payload.applicableScope
      : existingOffer?.applicableScope || 'all';
  const publicationStatus =
    payload.publicationStatus !== undefined
      ? payload.publicationStatus
      : existingOffer?.publicationStatus || 'draft';

  const startDateRaw = payload.startDate !== undefined ? payload.startDate : existingOffer?.startDate;
  const endDateRaw = payload.endDate !== undefined ? payload.endDate : existingOffer?.endDate;

  if (!title || title.length < 3) {
    throw AppError.badRequest('Offer title must be at least 3 characters long.', [], 'VALIDATION_ERROR');
  }
  if (!description || description.length < 10) {
    throw AppError.badRequest('Offer description must be at least 10 characters long.', [], 'VALIDATION_ERROR');
  }
  if (!OFFER_TYPES.includes(offerType)) {
    throw AppError.badRequest(`Invalid offerType. Allowed: ${OFFER_TYPES.join(', ')}`, [], 'VALIDATION_ERROR');
  }
  if (!DISCOUNT_TYPES.includes(discountType)) {
    throw AppError.badRequest(
      `Invalid discountType. Allowed: ${DISCOUNT_TYPES.join(', ')}`,
      [],
      'VALIDATION_ERROR'
    );
  }
  if (!Number.isFinite(discountValue) || discountValue <= 0) {
    throw AppError.badRequest('Discount value must be greater than 0.', [], 'VALIDATION_ERROR');
  }
  if (discountType === 'percentage' && discountValue > 100) {
    throw AppError.badRequest('Percentage discount cannot exceed 100%.', [], 'VALIDATION_ERROR');
  }
  if (!APPLICABLE_SCOPES.includes(applicableScope)) {
    throw AppError.badRequest(
      `Invalid applicableScope. Allowed: ${APPLICABLE_SCOPES.join(', ')}`,
      [],
      'VALIDATION_ERROR'
    );
  }
  if (!PUBLICATION_STATUSES.includes(publicationStatus)) {
    throw AppError.badRequest(
      `Invalid publicationStatus. Allowed: ${PUBLICATION_STATUSES.join(', ')}`,
      [],
      'VALIDATION_ERROR'
    );
  }

  const startDate = new Date(startDateRaw);
  const endDate = new Date(endDateRaw);
  if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
    throw AppError.badRequest('Valid startDate and endDate are required.', [], 'VALIDATION_ERROR');
  }
  if (endDate <= startDate) {
    throw AppError.badRequest('Offer endDate must be later than startDate.', [], 'VALIDATION_ERROR');
  }

  let productIds = [];
  let categories = [];
  let eligibleProducts = [];

  if (applicableScope === 'products') {
    const rawIds = payload.productIds !== undefined ? payload.productIds : existingOffer?.productIds || [];
    if (!Array.isArray(rawIds) || rawIds.length === 0) {
      throw AppError.badRequest('At least one productId is required when scope is "products".', [], 'VALIDATION_ERROR');
    }
    const cleanedIds = rawIds.map((id) => String(id).trim()).filter(Boolean);
    const uniqueIds = [...new Set(cleanedIds)];
    if (uniqueIds.length !== cleanedIds.length) {
      throw AppError.badRequest('Duplicate product references are not allowed in an offer.', [], 'VALIDATION_ERROR');
    }
    eligibleProducts = await Product.find({ productId: { $in: uniqueIds } }).select('productId basePrice');
    if (eligibleProducts.length !== uniqueIds.length) {
      const foundSet = new Set(eligibleProducts.map((p) => p.productId));
      const missing = uniqueIds.filter((id) => !foundSet.has(id));
      throw AppError.badRequest(`Invalid product IDs: ${missing.join(', ')}`, [], 'INVALID_PRODUCT_REFERENCE');
    }
    productIds = uniqueIds;
  } else if (applicableScope === 'categories') {
    const rawCats = payload.categories !== undefined ? payload.categories : existingOffer?.categories || [];
    if (!Array.isArray(rawCats) || rawCats.length === 0) {
      throw AppError.badRequest('At least one category is required when scope is "categories".', [], 'VALIDATION_ERROR');
    }
    const uniqueCats = [...new Set(rawCats.map((c) => String(c).trim()).filter(Boolean))];
    const invalidCats = uniqueCats.filter((c) => !VALID_PRODUCT_CATEGORIES.includes(c));
    if (invalidCats.length > 0) {
      throw AppError.badRequest(`Invalid categories: ${invalidCats.join(', ')}`, [], 'VALIDATION_ERROR');
    }
    categories = uniqueCats;
    eligibleProducts = await Product.find({ category: { $in: categories } }).select('productId basePrice');
  } else {
    eligibleProducts = await Product.find({}).select('productId basePrice');
  }

  // Fixed discounts must not exceed the minimum eligible product base price
  if (discountType === 'fixed' && eligibleProducts.length > 0) {
    const minBasePrice = Math.min(...eligibleProducts.map((p) => Number(p.basePrice) || 0));
    if (discountValue > minBasePrice) {
      throw AppError.badRequest(
        `Fixed discount (₹${discountValue}) cannot exceed the lowest eligible product base price (₹${minBasePrice}).`,
        [],
        'DISCOUNT_EXCEEDS_BASE_PRICE'
      );
    }
  }

  return {
    title,
    description,
    bannerImage,
    offerType,
    discountType,
    discountValue: Math.round(discountValue),
    applicableScope,
    productIds,
    categories,
    startDate,
    endDate,
    publicationStatus,
  };
}

async function findOfferByIdOrOfferId(idOrOfferId) {
  if (mongoose.Types.ObjectId.isValid(idOrOfferId)) {
    const byId = await Offer.findById(idOrOfferId);
    if (byId) return byId;
  }
  return Offer.findOne({ offerId: idOrOfferId });
}

export const offerService = {
  /**
   * Returns all currently active published offers (server-time evaluated).
   */
  async getActiveOffers(now = new Date()) {
    const offers = await Offer.find({
      publicationStatus: 'published',
      startDate: { $lte: now },
      endDate: { $gte: now },
    }).sort({ startDate: -1, createdAt: -1 });

    return offers.map((o) => serializeOffer(o, now));
  },

  /**
   * Retrieves one active offer by ID or offerId (public endpoint).
   */
  async getActiveOfferById(idOrOfferId, now = new Date()) {
    const offer = await findOfferByIdOrOfferId(idOrOfferId);
    if (!offer || computeEffectiveStatus(offer, now) !== 'Active') {
      throw AppError.notFound('Active offer not found.', 'OFFER_NOT_FOUND');
    }
    return serializeOffer(offer, now);
  },

  /**
   * Checks if a product is eligible for a given offer.
   */
  isProductEligibleForOffer(product, offer) {
    if (!product || !offer) return false;
    const pid = product.productId || product.id;
    if (offer.applicableScope === 'all') return true;
    if (offer.applicableScope === 'products') {
      return Array.isArray(offer.productIds) && offer.productIds.includes(pid);
    }
    if (offer.applicableScope === 'categories') {
      return Array.isArray(offer.categories) && offer.categories.includes(product.category);
    }
    return false;
  },

  /**
   * Calculates promotional discount amount on basePrice only (non-negative clamp).
   */
  computeDiscountForBasePrice(basePrice, offer) {
    const safeBase = Math.max(0, Number(basePrice) || 0);
    if (!offer || safeBase === 0) return 0;

    let rawDiscount = 0;
    if (offer.discountType === 'percentage') {
      rawDiscount = Math.round((safeBase * Number(offer.discountValue || 0)) / 100);
    } else if (offer.discountType === 'fixed') {
      rawDiscount = Math.round(Number(offer.discountValue || 0));
    }

    return Math.max(0, Math.min(safeBase, rawDiscount));
  },

  /**
   * Deterministically selects the single best active offer for a product (no stacking).
   */
  resolveBestOfferForProduct(product, activeOffers = []) {
    if (!product || !Array.isArray(activeOffers) || activeOffers.length === 0) {
      return null;
    }

    const basePrice = Math.max(0, Number(product.basePrice) || 0);
    const eligible = activeOffers.filter((offer) => this.isProductEligibleForOffer(product, offer));
    if (eligible.length === 0) return null;

    let bestOffer = null;
    let bestDiscount = -1;

    for (const offer of eligible) {
      const discount = this.computeDiscountForBasePrice(basePrice, offer);
      if (
        discount > bestDiscount ||
        (discount === bestDiscount &&
          bestOffer &&
          (new Date(offer.startDate) > new Date(bestOffer.startDate) ||
            (new Date(offer.startDate).getTime() === new Date(bestOffer.startDate).getTime() &&
              String(offer.offerId) < String(bestOffer.offerId))))
      ) {
        bestDiscount = discount;
        bestOffer = offer;
      }
    }

    if (!bestOffer || bestDiscount <= 0) return null;

    const discountedBasePrice = Math.max(0, basePrice - bestDiscount);

    return {
      offerId: bestOffer.offerId,
      title: bestOffer.title,
      offerType: bestOffer.offerType,
      discountType: bestOffer.discountType,
      discountValue: bestOffer.discountValue,
      discountAmount: bestDiscount,
      originalBasePrice: basePrice,
      discountedBasePrice,
      startDate: bestOffer.startDate,
      endDate: bestOffer.endDate,
    };
  },

  /**
   * Admin: lists all offers across all lifecycle states.
   */
  async listAllOffers(now = new Date()) {
    const offers = await Offer.find({}).sort({ createdAt: -1 });
    return offers.map((o) => serializeOffer(o, now));
  },

  /**
   * Admin: creates a new promotional offer.
   */
  async createOffer(payload) {
    const validated = await validateOfferInput(payload, null);
    const offerId = payload.offerId ? String(payload.offerId).trim() : generateOfferId(validated.title);

    const existingId = await Offer.findOne({ offerId });
    if (existingId) {
      throw AppError.conflict(`Offer with ID '${offerId}' already exists.`, 'DUPLICATE_OFFER_ID');
    }

    const offer = await Offer.create({
      offerId,
      ...validated,
    });

    return serializeOffer(offer);
  },

  /**
   * Admin: updates an existing offer.
   */
  async updateOffer(idOrOfferId, payload) {
    const offer = await findOfferByIdOrOfferId(idOrOfferId);
    if (!offer) {
      throw AppError.notFound(`Offer '${idOrOfferId}' not found.`, 'OFFER_NOT_FOUND');
    }

    const validated = await validateOfferInput(payload, offer);
    Object.assign(offer, validated);
    await offer.save();

    return serializeOffer(offer);
  },

  /**
   * Admin: transitions publicationStatus (draft, published, paused, archived).
   */
  async updateOfferStatus(idOrOfferId, publicationStatus) {
    if (!PUBLICATION_STATUSES.includes(publicationStatus)) {
      throw AppError.badRequest(
        `Invalid publicationStatus. Allowed: ${PUBLICATION_STATUSES.join(', ')}`,
        [],
        'VALIDATION_ERROR'
      );
    }

    const offer = await findOfferByIdOrOfferId(idOrOfferId);
    if (!offer) {
      throw AppError.notFound(`Offer '${idOrOfferId}' not found.`, 'OFFER_NOT_FOUND');
    }

    // Re-validate before publishing so incomplete drafts cannot be published
    if (publicationStatus === 'published') {
      await validateOfferInput({ publicationStatus }, offer);
    }

    offer.publicationStatus = publicationStatus;
    await offer.save();
    return serializeOffer(offer);
  },
};
