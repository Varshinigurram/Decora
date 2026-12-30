import { cartService } from '../services/cartService.js';
import { apiResponse } from '../utils/apiResponse.js';

export const cartController = {
  async getCart(req, res, next) {
    try {
      const cart = await cartService.getCart(req.user.id);
      return apiResponse.success(res, cart, 'Shopping cart retrieved successfully.');
    } catch (err) {
      next(err);
    }
  },

  async addItem(req, res, next) {
    try {
      const cart = await cartService.addItem(req.user.id, req.body);
      return apiResponse.success(res, cart, 'Item added to shopping cart.');
    } catch (err) {
      next(err);
    }
  },

  async updateItemQuantity(req, res, next) {
    try {
      const cart = await cartService.updateItemQuantity(
        req.user.id,
        req.params.cartItemId,
        req.body.quantity
      );
      return apiResponse.success(res, cart, 'Cart item quantity updated.');
    } catch (err) {
      next(err);
    }
  },

  async removeItem(req, res, next) {
    try {
      const cart = await cartService.removeItem(req.user.id, req.params.cartItemId);
      return apiResponse.success(res, cart, 'Item removed from shopping cart.');
    } catch (err) {
      next(err);
    }
  },

  async clearCart(req, res, next) {
    try {
      const cart = await cartService.clearCart(req.user.id);
      return apiResponse.success(res, cart, 'Shopping cart cleared.');
    } catch (err) {
      next(err);
    }
  },
};
