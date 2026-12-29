import mongoose from 'mongoose';

export const OFFER_TYPES = ['seasonal', 'festive', 'clearance', 'special_promotion'];
export const DISCOUNT_TYPES = ['percentage', 'fixed'];
export const APPLICABLE_SCOPES = ['all', 'products', 'categories'];
export const PUBLICATION_STATUSES = ['draft', 'published', 'paused', 'archived'];
export const VALID_PRODUCT_CATEGORIES = ['Seating', 'Tables', 'Beds', 'Storage', 'Lighting', 'Decor'];

const offerSchema = new mongoose.Schema(
  {
    offerId: {
      type: String,
      required: [true, 'Offer ID is required'],
      unique: true,
      trim: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Offer title is required'],
      trim: true,
      maxlength: [140, 'Offer title cannot exceed 140 characters'],
    },
    description: {
      type: String,
      required: [true, 'Offer description is required'],
      trim: true,
      maxlength: [1000, 'Offer description cannot exceed 1000 characters'],
    },
    bannerImage: {
      type: String,
      trim: true,
      default: '/assets/branding/hero-architectural.svg',
    },
    offerType: {
      type: String,
      enum: OFFER_TYPES,
      default: 'seasonal',
    },
    discountType: {
      type: String,
      enum: DISCOUNT_TYPES,
      required: [true, 'Discount type is required'],
    },
    discountValue: {
      type: Number,
      required: [true, 'Discount value is required'],
      min: [1, 'Discount value must be greater than 0'],
    },
    applicableScope: {
      type: String,
      enum: APPLICABLE_SCOPES,
      required: [true, 'Applicable scope is required'],
      default: 'all',
    },
    productIds: [{ type: String, trim: true }],
    categories: [{ type: String, trim: true }],
    startDate: {
      type: Date,
      required: [true, 'Start date is required'],
    },
    endDate: {
      type: Date,
      required: [true, 'End date is required'],
    },
    publicationStatus: {
      type: String,
      enum: PUBLICATION_STATUSES,
      default: 'draft',
      index: true,
    },
  },
  {
    timestamps: true,
  }
);

// Compound indexes for active offer & date-range queries
offerSchema.index({ publicationStatus: 1, startDate: 1, endDate: 1 });
offerSchema.index({ applicableScope: 1, publicationStatus: 1 });

/**
 * Computes authoritative server-side effective status based on publicationStatus and dates.
 */
export function computeEffectiveStatus(offer, now = new Date()) {
  if (!offer) return 'Draft';
  const status = offer.publicationStatus;
  if (status === 'draft') return 'Draft';
  if (status === 'paused') return 'Paused';
  if (status === 'archived') return 'Archived';

  if (status === 'published') {
    const start = new Date(offer.startDate);
    const end = new Date(offer.endDate);
    if (now < start) return 'Scheduled';
    if (now > end) return 'Expired';
    return 'Active';
  }

  return 'Draft';
}

export function serializeOffer(doc, now = new Date()) {
  if (!doc) return null;
  const raw = doc.toObject ? doc.toObject() : { ...doc };
  const effectiveStatus = computeEffectiveStatus(raw, now);

  return {
    id: raw._id ? raw._id.toString() : raw.id,
    offerId: raw.offerId,
    title: raw.title,
    description: raw.description,
    bannerImage: raw.bannerImage || '/assets/branding/hero-architectural.svg',
    offerType: raw.offerType,
    discountType: raw.discountType,
    discountValue: raw.discountValue,
    applicableScope: raw.applicableScope,
    productIds: Array.isArray(raw.productIds) ? raw.productIds : [],
    categories: Array.isArray(raw.categories) ? raw.categories : [],
    startDate: raw.startDate,
    endDate: raw.endDate,
    publicationStatus: raw.publicationStatus,
    effectiveStatus,
    isActiveNow: effectiveStatus === 'Active',
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  };
}

const Offer = mongoose.model('Offer', offerSchema);

export default Offer;
