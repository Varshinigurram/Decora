import { adminService } from '../services/adminService.js';
import { productService } from '../services/productService.js';
import { offerService } from '../services/offerService.js';
import { orderService } from '../services/orderService.js';
import { ApiResponse } from '../utils/apiResponse.js';

export const adminController = {
  async getDashboardStats(req, res, next) {
    try {
      const stats = await adminService.getDashboardStats();
      return ApiResponse.success(res, 200, 'Admin dashboard statistics retrieved successfully', stats);
    } catch (err) {
      next(err);
    }
  },

  async getConsultations(req, res, next) {
    try {
      const consultations = await adminService.getConsultations(req.query);
      return ApiResponse.success(res, 200, 'Consultations retrieved successfully', { consultations });
    } catch (err) {
      next(err);
    }
  },

  async updateConsultationStatus(req, res, next) {
    try {
      const updated = await adminService.updateConsultationStatus(req.params.id, req.cleanStatusUpdate);
      return ApiResponse.success(res, 200, 'Consultation status updated successfully', updated);
    } catch (err) {
      next(err);
    }
  },

  async getConsultationImage(req, res, next) {
    try {
      const { buffer, mimeType, originalName } = await adminService.getConsultationImage(req.params.id);
      res.setHeader('Content-Type', mimeType);
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'private, no-store');
      res.setHeader('Content-Disposition', `inline; filename="${originalName || 'room-image'}"`);
      res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
      return res.status(200).send(buffer);
    } catch (err) {
      next(err);
    }
  },

  async getProducts(req, res, next) {
    try {
      const result = await productService.getProducts({ ...req.query, limit: req.query.limit || 48 });
      return ApiResponse.success(res, 200, 'Products retrieved for administration', result);
    } catch (err) {
      next(err);
    }
  },

  async updateProduct(req, res, next) {
    try {
      const updated = await adminService.updateProduct(req.params.id, req.body);
      return ApiResponse.success(res, 200, 'Product updated successfully', updated);
    } catch (err) {
      next(err);
    }
  },

  async uploadProductImage(req, res, next) {
    try {
      const updated = await adminService.uploadProductImage(req.params.id, req.file || null, {
        setAsPrimary: req.body?.setAsPrimary,
      });
      return ApiResponse.success(res, 200, 'Product image uploaded successfully', updated);
    } catch (err) {
      next(err);
    }
  },

  async setPrimaryProductImage(req, res, next) {
    try {
      const updated = await adminService.setPrimaryProductImage(req.params.id, req.body?.imageUrl);
      return ApiResponse.success(res, 200, 'Primary product image updated successfully', updated);
    } catch (err) {
      next(err);
    }
  },

  async removeProductImage(req, res, next) {
    try {
      const updated = await adminService.removeProductImage(req.params.id, req.body?.imageUrl);
      return ApiResponse.success(res, 200, 'Product image removed successfully', updated);
    } catch (err) {
      next(err);
    }
  },

  async getOffers(req, res, next) {
    try {
      const offers = await offerService.listAllOffers();
      return ApiResponse.success(res, 200, 'Offers retrieved successfully', { offers });
    } catch (err) {
      next(err);
    }
  },

  async createOffer(req, res, next) {
    try {
      const offer = await offerService.createOffer(req.body, req.file || null);
      return ApiResponse.success(res, 201, 'Offer created successfully', { offer });
    } catch (err) {
      next(err);
    }
  },

  async updateOffer(req, res, next) {
    try {
      const offer = await offerService.updateOffer(req.params.id, req.body, req.file || null);
      return ApiResponse.success(res, 200, 'Offer updated successfully', { offer });
    } catch (err) {
      next(err);
    }
  },

  async updateOfferStatus(req, res, next) {
    try {
      const { publicationStatus } = req.body || {};
      const offer = await offerService.updateOfferStatus(req.params.id, publicationStatus);
      return ApiResponse.success(res, 200, 'Offer status updated successfully', { offer });
    } catch (err) {
      next(err);
    }
  },

  async uploadOfferImage(req, res, next) {
    try {
      const offer = await offerService.uploadOfferImage(req.params.id, req.file || null);
      return ApiResponse.success(res, 200, 'Offer image uploaded successfully', { offer });
    } catch (err) {
      next(err);
    }
  },

  async removeOfferImage(req, res, next) {
    try {
      const offer = await offerService.removeOfferImage(req.params.id);
      return ApiResponse.success(res, 200, 'Offer image removed successfully', { offer });
    } catch (err) {
      next(err);
    }
  },

  async deleteOffer(req, res, next) {
    try {
      const result = await offerService.deleteOffer(req.params.id);
      return ApiResponse.success(res, 200, 'Offer deleted successfully', result);
    } catch (err) {
      next(err);
    }
  },

  async getOrders(req, res, next) {
    try {
      const orders = await orderService.adminListOrders({
        status: req.query.status,
        search: req.query.search,
      });
      return ApiResponse.success(res, 200, 'Orders retrieved successfully', { orders });
    } catch (err) {
      next(err);
    }
  },

  async updateOrderStatus(req, res, next) {
    try {
      const order = await orderService.adminUpdateOrderStatus(req.params.id, {
        status: req.body.status,
        note: req.body.note,
      });
      return ApiResponse.success(res, 200, 'Order status updated successfully', { order });
    } catch (err) {
      next(err);
    }
  },
};
