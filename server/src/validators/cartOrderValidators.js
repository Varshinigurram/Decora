import { AppError } from '../utils/apiError.js';
import { ORDER_STATUSES, PAYMENT_METHODS } from '../models/Order.js';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE_REGEX = /^[0-9+\-\s()]{10,16}$/;
const PIN_CODE_REGEX = /^[1-9][0-9]{5}$/;

export const cartOrderValidators = {
  validateAddToCart(req, res, next) {
    const { productId, quantity = 1 } = req.body || {};
    const errors = [];

    if (!productId || typeof productId !== 'string' || !productId.trim()) {
      errors.push({ field: 'productId', message: 'Valid productId is required.' });
    }

    const qty = Number(quantity);
    if (!Number.isInteger(qty) || qty < 1 || qty > 20) {
      errors.push({ field: 'quantity', message: 'Quantity must be a whole number between 1 and 20.' });
    }

    if (errors.length > 0) {
      return next(AppError.badRequest('Invalid cart item payload.', errors, 'VALIDATION_ERROR'));
    }
    next();
  },

  validateUpdateCartQty(req, res, next) {
    const qty = Number(req.body?.quantity);
    if (!Number.isInteger(qty) || qty < 1 || qty > 20) {
      return next(
        AppError.badRequest('Invalid quantity.', [
          { field: 'quantity', message: 'Quantity must be a whole number between 1 and 20.' },
        ], 'VALIDATION_ERROR')
      );
    }
    next();
  },

  validateCreateOrder(req, res, next) {
    const { deliveryAddress = {}, paymentMethod = 'COD', source = 'cart' } = req.body || {};
    const errors = [];

    if (!['cart', 'buy_now'].includes(source)) {
      errors.push({ field: 'source', message: 'Invalid order source.' });
    }

    if (!PAYMENT_METHODS.includes(paymentMethod)) {
      errors.push({ field: 'paymentMethod', message: 'Unsupported payment method.' });
    }

    if (!deliveryAddress || typeof deliveryAddress !== 'object') {
      return next(
        AppError.badRequest('Delivery address is required.', [
          { field: 'deliveryAddress', message: 'Delivery address object is required.' },
        ], 'VALIDATION_ERROR')
      );
    }

    if (!deliveryAddress.fullName || String(deliveryAddress.fullName).trim().length < 2) {
      errors.push({ field: 'fullName', message: 'Recipient full name is required.' });
    }
    if (!deliveryAddress.email || !EMAIL_REGEX.test(String(deliveryAddress.email).trim())) {
      errors.push({ field: 'email', message: 'Please provide a valid email address.' });
    }
    const cleanDigits = String(deliveryAddress.phone || '').replace(/\D/g, '');
    if (!deliveryAddress.phone || !PHONE_REGEX.test(String(deliveryAddress.phone).trim()) || cleanDigits.length < 10) {
      errors.push({ field: 'phone', message: 'Please provide a valid contact number (at least 10 digits).' });
    }
    if (!deliveryAddress.addressLine || String(deliveryAddress.addressLine).trim().length < 5) {
      errors.push({ field: 'addressLine', message: 'Complete street delivery address is required.' });
    }
    if (!deliveryAddress.city || String(deliveryAddress.city).trim().length < 2) {
      errors.push({ field: 'city', message: 'City is required.' });
    }
    if (!deliveryAddress.state || String(deliveryAddress.state).trim().length < 2) {
      errors.push({ field: 'state', message: 'State is required.' });
    }
    if (!deliveryAddress.pinCode || !PIN_CODE_REGEX.test(String(deliveryAddress.pinCode).trim())) {
      errors.push({ field: 'pinCode', message: 'Please enter a valid 6-digit Indian PIN code.' });
    }

    if (errors.length > 0) {
      return next(AppError.badRequest('Please fix the highlighted checkout fields.', errors, 'VALIDATION_ERROR'));
    }

    next();
  },

  validateAdminOrderStatus(req, res, next) {
    const { status } = req.body || {};
    if (!status || !ORDER_STATUSES.includes(status)) {
      return next(
        AppError.badRequest('Invalid order status.', [
          { field: 'status', message: `Status must be one of: ${ORDER_STATUSES.join(', ')}.` },
        ], 'VALIDATION_ERROR')
      );
    }
    next();
  },
};
