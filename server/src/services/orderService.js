import crypto from 'crypto';
import mongoose from 'mongoose';
import Order, { serializeOrder } from '../models/Order.js';
import Cart from '../models/Cart.js';
import Product from '../models/Product.js';
import User from '../models/User.js';
import { pricingService } from './pricingService.js';
import { offerService } from './offerService.js';
import { AppError } from '../utils/apiError.js';

export const DEFAULT_DELIVERY_CHARGE = 0;

export const VALID_ADMIN_TRANSITIONS = {
  Pending: ['Confirmed', 'Processing', 'Cancelled'],
  Confirmed: ['Processing', 'Shipped', 'Cancelled'],
  Processing: ['Shipped', 'Cancelled'],
  Shipped: ['Delivered'],
  Delivered: [],
  Cancelled: [],
};

function generateOrderNumber() {
  const datePart = new Date().toISOString().slice(0, 10).replace(/-/g, '');
  const randPart = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `DEC-ORD-${datePart}-${randPart}`;
}

function normalizeConfig(product, config = {}) {
  if (!product?.customizable) {
    return { fabricId: null, finishId: null, sizeId: null };
  }
  const hasAny = config && (config.fabricId || config.finishId || config.sizeId);
  if (hasAny) {
    return {
      fabricId: config.fabricId || null,
      finishId: config.finishId || null,
      sizeId: config.sizeId || null,
    };
  }
  const { fabrics = [], finishes = [], sizes = [] } = product.customizationOptions || {};
  const defaultFab = fabrics.find((f) => f.delta === 0) || fabrics[0] || null;
  const defaultFin = finishes.find((f) => f.delta === 0) || finishes[0] || null;
  const defaultSize = sizes.find((s) => s.delta === 0) || sizes[0] || null;
  return {
    fabricId: defaultFab?.id || null,
    finishId: defaultFin?.id || null,
    sizeId: defaultSize?.id || null,
  };
}

async function restoreStockForItems(items = []) {
  for (const item of items) {
    if (!item?.productId || !item?.quantity) continue;
    await Product.updateOne(
      { productId: item.productId },
      { $inc: { stockCount: item.quantity }, $set: { inStock: true } }
    );
  }
}

export const orderService = {
  async createOrder(userId, payload) {
    const {
      source = 'cart',
      buyNowItem = null,
      deliveryAddress,
      paymentMethod = 'COD',
      idempotencyKey = null,
    } = payload;

    // 1. Validate Payment Method (COD supported; Online not yet configured)
    if (paymentMethod === 'ONLINE') {
      throw AppError.badRequest(
        'Online payment is currently unavailable. Please select Cash on Delivery (COD).',
        [],
        'PAYMENT_METHOD_UNAVAILABLE'
      );
    }
    if (paymentMethod !== 'COD') {
      throw AppError.badRequest('Unsupported payment method.', [], 'INVALID_PAYMENT_METHOD');
    }

    // 2. Idempotency check to prevent duplicate orders on repeated checkout clicks
    const cleanIdempotencyKey =
      typeof idempotencyKey === 'string' && idempotencyKey.trim()
        ? idempotencyKey.trim().slice(0, 128)
        : null;

    if (cleanIdempotencyKey) {
      const existingOrder = await Order.findOne({
        userId,
        idempotencyKey: cleanIdempotencyKey,
      });
      if (existingOrder) {
        return { order: serializeOrder(existingOrder), idempotentReplay: true };
      }
    }

    // 3. Load customer & source items
    const user = await User.findById(userId);
    if (!user) {
      throw AppError.unauthorized('Authenticated user account not found.');
    }

    let requestedItems = [];
    if (source === 'buy_now') {
      if (!buyNowItem || !buyNowItem.productId) {
        throw AppError.badRequest('Buy Now item details are required.', [], 'MISSING_BUY_NOW_ITEM');
      }
      requestedItems = [buyNowItem];
    } else {
      const cart = await Cart.findOne({ userId });
      if (!cart || !Array.isArray(cart.items) || cart.items.length === 0) {
        throw AppError.badRequest('Your shopping cart is empty.', [], 'CART_EMPTY');
      }
      requestedItems = cart.items;
    }

    // 4. Authoritatively validate products, customization options, and calculate prices
    const activeOffers = await offerService.getActiveOffers();
    const orderItems = [];
    let subtotal = 0;

    for (const rawItem of requestedItems) {
      const qty = Math.floor(Number(rawItem.quantity));
      if (!Number.isFinite(qty) || qty < 1 || qty > 20) {
        throw AppError.badRequest('Item quantity must be between 1 and 20.', [], 'INVALID_QUANTITY');
      }

      const product = await Product.findOne({ productId: rawItem.productId });
      if (!product) {
        throw AppError.notFound(
          `Product '${rawItem.productId}' is no longer available.`,
          'PRODUCT_NOT_FOUND'
        );
      }

      if (!product.inStock || product.stockCount < qty) {
        throw AppError.conflict(
          !product.inStock || product.stockCount === 0
            ? `${product.name} is currently out of stock.`
            : `Only ${product.stockCount} unit(s) of ${product.name} available in stock.`,
          'INSUFFICIENT_STOCK'
        );
      }

      let unitPrice = Number(product.basePrice) || 0;
      let selectedOptions = { fabric: null, finish: null, size: null };
      let effectiveConfig = normalizeConfig(product, rawItem.configuration);
      let appliedOfferSnapshot = null;
      let priceBreakdownSnapshot = {
        originalBasePrice: unitPrice,
        discountAmount: 0,
        discountedBasePrice: unitPrice,
        adjustmentsTotal: 0,
      };

      if (product.customizable) {
        const calc = pricingService.calculateConfiguredPrice(product, effectiveConfig, activeOffers);
        unitPrice = calc.finalPrice;
        selectedOptions = calc.selectedOptions;
        if (calc.appliedOffer) {
          appliedOfferSnapshot = {
            offerId: calc.appliedOffer.offerId,
            title: calc.appliedOffer.title,
            discountType: calc.appliedOffer.discountType,
            discountValue: calc.appliedOffer.discountValue,
            discountAmount: calc.discountAmount,
          };
        }
        priceBreakdownSnapshot = {
          originalBasePrice: calc.originalBasePrice,
          discountAmount: calc.discountAmount,
          discountedBasePrice: calc.discountedBasePrice,
          adjustmentsTotal:
            (calc.fabricAdjustment || 0) + (calc.finishAdjustment || 0) + (calc.sizeAdjustment || 0),
        };
      }

      const lineTotal = unitPrice * qty;
      subtotal += lineTotal;

      orderItems.push({
        productId: product.productId,
        productSlug: product.slug,
        name: product.name,
        category: product.category,
        image: product.image,
        quantity: qty,
        unitPrice,
        lineTotal,
        configuration: effectiveConfig,
        selectedOptions,
        appliedOffer: appliedOfferSnapshot,
        priceBreakdown: priceBreakdownSnapshot,
      });
    }

    // 5. Atomic stock deduction with compensating rollback
    const decrementedItems = [];
    try {
      for (const item of orderItems) {
        const updatedProd = await Product.findOneAndUpdate(
          {
            productId: item.productId,
            inStock: true,
            stockCount: { $gte: item.quantity },
          },
          { $inc: { stockCount: -item.quantity } },
          { new: true }
        );

        if (!updatedProd) {
          throw AppError.conflict(
            `Insufficient stock for ${item.name}. Please review your cart.`,
            'INSUFFICIENT_STOCK'
          );
        }

        if (updatedProd.stockCount <= 0) {
          await Product.updateOne(
            { _id: updatedProd._id, stockCount: { $lte: 0 } },
            { $set: { inStock: false } }
          );
        }

        decrementedItems.push(item);
      }
    } catch (stockErr) {
      await restoreStockForItems(decrementedItems);
      throw stockErr;
    }

    const deliveryCharge = DEFAULT_DELIVERY_CHARGE;
    const totalAmount = subtotal + deliveryCharge;

    // 6. Create Order document (compensating stock rollback on any failure)
    let createdOrder;
    try {
      const orderPayload = {
        orderNumber: generateOrderNumber(),
        userId,
        ...(cleanIdempotencyKey ? { idempotencyKey: cleanIdempotencyKey } : {}),
        customerSnapshot: {
          fullName: user.fullName,
          email: user.email,
          phone: deliveryAddress.phone,
        },
        deliveryAddress: {
          fullName: deliveryAddress.fullName,
          phone: deliveryAddress.phone,
          email: deliveryAddress.email,
          addressLine: deliveryAddress.addressLine,
          city: deliveryAddress.city,
          state: deliveryAddress.state,
          pinCode: deliveryAddress.pinCode,
          instructions: deliveryAddress.instructions || '',
        },
        items: orderItems,
        pricing: {
          subtotal,
          deliveryCharge,
          totalAmount,
          currency: 'INR',
        },
        payment: {
          method: 'COD',
          status: 'Pending',
        },
        status: 'Pending',
        statusHistory: [
          {
            status: 'Pending',
            note: 'Order placed with Cash on Delivery (COD).',
            updatedBy: 'customer',
            updatedAt: new Date(),
          },
        ],
        source,
      };

      createdOrder = await Order.create(orderPayload);
    } catch (createErr) {
      await restoreStockForItems(decrementedItems);
      if (createErr?.code === 11000 && cleanIdempotencyKey) {
        const existing = await Order.findOne({ userId, idempotencyKey: cleanIdempotencyKey });
        if (existing) {
          return { order: serializeOrder(existing), idempotentReplay: true };
        }
      }
      throw createErr;
    }

    // 7. Clear cart only after confirmed order creation when source === 'cart'
    if (source === 'cart') {
      await Cart.updateOne({ userId }, { $set: { items: [] } });
    }

    return { order: serializeOrder(createdOrder), idempotentReplay: false };
  },

  async getMyOrders(userId) {
    const orders = await Order.find({ userId }).sort({ createdAt: -1 });
    return orders.map(serializeOrder);
  },

  async getOrderById(userId, idOrNumber, isAdmin = false) {
    const filter = mongoose.Types.ObjectId.isValid(idOrNumber)
      ? { $or: [{ _id: idOrNumber }, { orderNumber: idOrNumber }] }
      : { orderNumber: idOrNumber };

    const order = await Order.findOne(filter);
    if (!order) {
      throw AppError.notFound('Order not found.', 'ORDER_NOT_FOUND');
    }

    if (!isAdmin && order.userId.toString() !== userId.toString()) {
      throw AppError.forbidden('You do not have permission to view this order.');
    }

    return serializeOrder(order);
  },

  async cancelOrder(userId, idOrNumber) {
    const filter = mongoose.Types.ObjectId.isValid(idOrNumber)
      ? { $or: [{ _id: idOrNumber }, { orderNumber: idOrNumber }] }
      : { orderNumber: idOrNumber };

    const order = await Order.findOne(filter);
    if (!order) {
      throw AppError.notFound('Order not found.', 'ORDER_NOT_FOUND');
    }

    if (order.userId.toString() !== userId.toString()) {
      throw AppError.forbidden('You do not have permission to cancel this order.');
    }

    if (!['Pending', 'Confirmed'].includes(order.status)) {
      throw AppError.badRequest(
        `Orders in '${order.status}' status can no longer be cancelled.`,
        [],
        'ORDER_NOT_CANCELLABLE'
      );
    }

    await restoreStockForItems(order.items);

    order.status = 'Cancelled';
    order.statusHistory.push({
      status: 'Cancelled',
      note: 'Cancelled by customer.',
      updatedBy: 'customer',
      updatedAt: new Date(),
    });

    await order.save();
    return serializeOrder(order);
  },

  async adminListOrders({ status, search } = {}) {
    const filter = {};
    if (status && status !== 'All') {
      filter.status = status;
    }
    if (search && typeof search === 'string' && search.trim()) {
      const q = search.trim();
      filter.$or = [
        { orderNumber: { $regex: q, $options: 'i' } },
        { 'customerSnapshot.fullName': { $regex: q, $options: 'i' } },
        { 'customerSnapshot.email': { $regex: q, $options: 'i' } },
      ];
    }

    const orders = await Order.find(filter).sort({ createdAt: -1 }).limit(100);
    return orders.map(serializeOrder);
  },

  async adminUpdateOrderStatus(idOrNumber, { status, note = '' }) {
    const filter = mongoose.Types.ObjectId.isValid(idOrNumber)
      ? { $or: [{ _id: idOrNumber }, { orderNumber: idOrNumber }] }
      : { orderNumber: idOrNumber };

    const order = await Order.findOne(filter);
    if (!order) {
      throw AppError.notFound('Order not found.', 'ORDER_NOT_FOUND');
    }

    const allowedNext = VALID_ADMIN_TRANSITIONS[order.status] || [];
    if (!allowedNext.includes(status)) {
      throw AppError.badRequest(
        `Invalid status transition from '${order.status}' to '${status}'.`,
        [],
        'INVALID_STATUS_TRANSITION'
      );
    }

    if (status === 'Cancelled') {
      await restoreStockForItems(order.items);
    }

    if (status === 'Delivered' && order.payment?.method === 'COD') {
      order.payment.status = 'Paid';
    }

    order.status = status;
    order.statusHistory.push({
      status,
      note: note?.trim() || `Status updated to ${status} by administrator.`,
      updatedBy: 'admin',
      updatedAt: new Date(),
    });

    await order.save();
    return serializeOrder(order);
  },
};
