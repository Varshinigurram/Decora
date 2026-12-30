import Product, { serializeProduct } from '../models/Product.js';
import Consultation from '../models/Consultation.js';
import DesignBoard from '../models/DesignBoard.js';
import User from '../models/User.js';
import { consultationService } from './consultationService.js';
import { storageService } from './storageService.js';
import { AppError } from '../utils/apiError.js';
import mongoose from 'mongoose';

export const adminService = {
  /**
   * Retrieves high-level administrative platform metrics.
   */
  async getDashboardStats() {
    const [totalProducts, pendingConsultations, registeredUsers, activeDesignBoards] = await Promise.all([
      Product.countDocuments(),
      Consultation.countDocuments({ status: { $in: ['New', 'Under Review'] } }),
      User.countDocuments({ role: 'customer' }),
      DesignBoard.countDocuments(),
    ]);

    return {
      totalProducts,
      pendingConsultations,
      registeredUsers,
      activeDesignBoards,
    };
  },

  /**
   * Retrieves consultations for administration with optional status filter.
   */
  async getConsultations(query) {
    return consultationService.getAllConsultations(query);
  },

  /**
   * Updates consultation status in pipeline.
   */
  async updateConsultationStatus(id, updateData) {
    return consultationService.updateStatus(id, updateData);
  },

  /**
   * Retrieves the uploaded room image binary for an admin-reviewed consultation.
   */
  async getConsultationImage(id) {
    if (!mongoose.Types.ObjectId.isValid(id)) {
      throw AppError.notFound(`Consultation '${id}' not found.`, 'NOT_FOUND');
    }

    const consultation = await Consultation.findById(id).select('image');
    if (!consultation) {
      throw AppError.notFound(`Consultation '${id}' not found.`, 'NOT_FOUND');
    }

    if (!consultation.image?.storageKey) {
      throw AppError.notFound('No image was uploaded for this consultation.', 'IMAGE_NOT_FOUND');
    }

    const buffer = await storageService.readConsultationImage(consultation.image.storageKey);
    return {
      buffer,
      mimeType: consultation.image.mimeType,
      originalName: consultation.image.originalName,
    };
  },

  /**
   * Updates product operational fields (inStock, stockCount, featured) and pricing details.
   */
  async updateProduct(productIdOrId, updates) {
    const isObjectId = mongoose.Types.ObjectId.isValid(productIdOrId);
    const filter = isObjectId ? { _id: productIdOrId } : { productId: productIdOrId };

    const product = await Product.findOne(filter);
    if (!product) {
      throw AppError.notFound(`Product '${productIdOrId}' not found.`, 'PRODUCT_NOT_FOUND');
    }

    if (updates.inStock !== undefined) product.inStock = Boolean(updates.inStock);
    if (updates.stockCount !== undefined) {
      const parsedStock = Number(updates.stockCount);
      if (!Number.isFinite(parsedStock) || parsedStock < 0) {
        throw AppError.badRequest('Stock count must be a non-negative number.');
      }
      product.stockCount = Math.round(parsedStock);
    }
    if (updates.featured !== undefined) product.featured = Boolean(updates.featured);

    if (updates.basePrice !== undefined) {
      const parsedBasePrice = Number(updates.basePrice);
      if (!Number.isFinite(parsedBasePrice) || parsedBasePrice < 0) {
        throw AppError.badRequest('Base price must be a non-negative number.');
      }
      product.basePrice = Math.round(parsedBasePrice);
    }

    if (updates.customizationOptions && typeof updates.customizationOptions === 'object') {
      const groups = ['fabrics', 'finishes', 'sizes'];
      for (const group of groups) {
        const incomingList = updates.customizationOptions[group];
        const existingList = product.customizationOptions?.[group];
        if (!Array.isArray(incomingList) || !Array.isArray(existingList)) continue;

        for (const optUpdate of incomingList) {
          if (!optUpdate?.id || optUpdate.delta === undefined) continue;
          const parsedDelta = Number(optUpdate.delta);
          if (!Number.isFinite(parsedDelta)) {
            throw AppError.badRequest(`Invalid price delta for ${group} option '${optUpdate.id}'.`);
          }
          const targetOpt = existingList.find((o) => o.id === optUpdate.id);
          if (targetOpt) {
            targetOpt.delta = Math.round(parsedDelta);
          }
        }
      }
      product.markModified('customizationOptions');
    }

    await product.save();
    return serializeProduct(product);
  },

  async _findProductByIdOrObjectId(productIdOrId) {
    const filter = mongoose.Types.ObjectId.isValid(productIdOrId)
      ? { $or: [{ productId: productIdOrId }, { _id: productIdOrId }] }
      : { productId: productIdOrId };

    const product = await Product.findOne(filter);
    if (!product) {
      throw AppError.notFound(`Product '${productIdOrId}' not found.`, 'PRODUCT_NOT_FOUND');
    }
    return product;
  },

  async uploadProductImage(productIdOrId, file, { setAsPrimary = false } = {}) {
    if (!file) {
      throw AppError.badRequest('Please select a JPG, JPEG, PNG, or WEBP image file.', [], 'MISSING_IMAGE');
    }

    const product = await this._findProductByIdOrObjectId(productIdOrId);
    const saved = await storageService.saveProductImage(file);
    const mediaUrl = `/api/v1/products/media/${saved.storageKey}`;

    const existingGallery = Array.isArray(product.gallery) ? [...product.gallery] : [];
    if (product.image && !existingGallery.includes(product.image)) {
      existingGallery.unshift(product.image);
    }

    const makePrimary = setAsPrimary === true || setAsPrimary === 'true';
    if (makePrimary || !product.image) {
      product.image = mediaUrl;
      product.gallery = [mediaUrl, ...existingGallery.filter((url) => url !== mediaUrl)];
    } else {
      product.gallery = [...existingGallery.filter((url) => url !== mediaUrl), mediaUrl];
    }

    await product.save();
    return serializeProduct(product);
  },

  async setPrimaryProductImage(productIdOrId, imageUrl) {
    if (!imageUrl || typeof imageUrl !== 'string') {
      throw AppError.badRequest('A valid image URL is required.', [], 'INVALID_IMAGE_URL');
    }

    const product = await this._findProductByIdOrObjectId(productIdOrId);
    const existingGallery = Array.isArray(product.gallery) ? [...product.gallery] : [];
    const isKnown = product.image === imageUrl || existingGallery.includes(imageUrl);

    if (!isKnown) {
      throw AppError.badRequest('Selected image does not belong to this product.', [], 'IMAGE_NOT_IN_GALLERY');
    }

    product.image = imageUrl;
    product.gallery = [imageUrl, ...existingGallery.filter((url) => url !== imageUrl)];

    await product.save();
    return serializeProduct(product);
  },

  async removeProductImage(productIdOrId, imageUrl) {
    if (!imageUrl || typeof imageUrl !== 'string') {
      throw AppError.badRequest('A valid image URL is required.', [], 'INVALID_IMAGE_URL');
    }

    const product = await this._findProductByIdOrObjectId(productIdOrId);
    const existingGallery = Array.isArray(product.gallery) ? [...product.gallery] : [];

    if (product.image !== imageUrl && !existingGallery.includes(imageUrl)) {
      throw AppError.notFound('Image not found on this product.', 'IMAGE_NOT_FOUND');
    }

    const nextGallery = existingGallery.filter((url) => url !== imageUrl);
    if (nextGallery.length === 0 && product.image === imageUrl) {
      throw AppError.badRequest(
        'Cannot remove the only remaining product image. Upload or set another image first.',
        [],
        'LAST_IMAGE_PROTECTED'
      );
    }

    product.gallery = nextGallery;
    if (product.image === imageUrl) {
      product.image = nextGallery[0] || product.fallback || '/assets/placeholders/placeholder-product.svg';
    }

    await product.save();

    // Safely delete uploaded media file only if no product still references it
    const storageKey = storageService.extractProductStorageKey(imageUrl);
    if (storageKey) {
      const remainingRefs = await Product.countDocuments({
        $or: [{ image: imageUrl }, { gallery: imageUrl }],
      });
      if (remainingRefs === 0) {
        await storageService.deleteProductImage(storageKey);
      }
    }

    return serializeProduct(product);
  },
};
