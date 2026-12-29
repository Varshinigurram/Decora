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
};
