import { orderService } from '../services/orderService.js';
import { apiResponse } from '../utils/apiResponse.js';

export const orderController = {
  async createOrder(req, res, next) {
    try {
      const idempotencyKey = req.headers['idempotency-key'] || req.body?.idempotencyKey || null;
      const result = await orderService.createOrder(req.user.id, {
        ...req.body,
        idempotencyKey,
      });

      return apiResponse.success(
        res,
        result.idempotentReplay ? 200 : 201,
        result.idempotentReplay ? 'Order already placed.' : 'Order placed successfully.',
        { order: result.order }
      );
    } catch (err) {
      next(err);
    }
  },

  async getMyOrders(req, res, next) {
    try {
      const orders = await orderService.getMyOrders(req.user.id);
      return apiResponse.success(res, { orders }, 'Orders retrieved successfully.');
    } catch (err) {
      next(err);
    }
  },

  async getOrderById(req, res, next) {
    try {
      const isAdmin = req.user?.role === 'admin';
      const order = await orderService.getOrderById(req.user.id, req.params.id, isAdmin);
      return apiResponse.success(res, { order }, 'Order retrieved successfully.');
    } catch (err) {
      next(err);
    }
  },

  async cancelOrder(req, res, next) {
    try {
      const order = await orderService.cancelOrder(req.user.id, req.params.id);
      return apiResponse.success(res, { order }, 'Order cancelled successfully.');
    } catch (err) {
      next(err);
    }
  },
};
