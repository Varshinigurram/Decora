import crypto from 'crypto';
import Cart from '../models/Cart.js';
import Product from '../models/Product.js';
import { pricingService } from './pricingService.js';
import { offerService } from './offerService.js';
import { AppError } from '../utils/apiError.js';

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

function configsMatch(a = {}, b = {}) {
  return (
    (a.fabricId || null) === (b.fabricId || null) &&
    (a.finishId || null) === (b.finishId || null) &&
    (a.sizeId || null) === (b.sizeId || null)
  );
}

async function hydrateCart(cartDoc) {
  const rawItems = cartDoc?.items || [];
  if (rawItems.length === 0) {
    return {
      items: [],
      subtotal: 0,
      deliveryCharge: 0,
      totalAmount: 0,
      totalQuantity: 0,
      hasUnavailableItems: false,
    };
  }

  const productIds = [...new Set(rawItems.map((it) => it.productId))];
  const [products, activeOffers] = await Promise.all([
    Product.find({ productId: { $in: productIds } }),
    offerService.getActiveOffers(),
  ]);

  const productMap = new Map(products.map((p) => [p.productId, p]));
  let subtotal = 0;
  let totalQuantity = 0;
  let hasUnavailableItems = false;

  const hydratedItems = rawItems.map((item) => {
    const product = productMap.get(item.productId);
    if (!product) {
      hasUnavailableItems = true;
      return {
        cartItemId: item.cartItemId,
        productId: item.productId,
        productSlug: item.productSlug,
        name: item.name,
        category: item.category,
        image: item.image,
        quantity: item.quantity,
        configuration: item.configuration,
        selectedOptions: item.selectedOptions,
        unitPrice: 0,
        lineTotal: 0,
        inStock: false,
        stockCount: 0,
        isAvailable: false,
        unavailableReason: 'Product is no longer available in the catalogue.',
      };
    }

    let unitPrice = Number(product.basePrice) || 0;
    let selectedOptions = item.selectedOptions || { fabric: null, finish: null, size: null };
    let appliedOffer = null;
    let priceBreakdown = {
      originalBasePrice: unitPrice,
      discountAmount: 0,
      discountedBasePrice: unitPrice,
      adjustmentsTotal: 0,
    };

    try {
      if (product.customizable) {
        const effConfig = normalizeConfig(product, item.configuration);
        const calc = pricingService.calculateConfiguredPrice(product, effConfig, activeOffers);
        unitPrice = calc.finalPrice;
        selectedOptions = calc.selectedOptions;
        appliedOffer = calc.appliedOffer;
        priceBreakdown = {
          originalBasePrice: calc.originalBasePrice,
          discountAmount: calc.discountAmount,
          discountedBasePrice: calc.discountedBasePrice,
          adjustmentsTotal:
            (calc.fabricAdjustment || 0) + (calc.finishAdjustment || 0) + (calc.sizeAdjustment || 0),
        };
      }
    } catch {
      // Preserve fallback if an option was removed
    }

    const isAvailable = Boolean(product.inStock && product.stockCount >= item.quantity);
    if (!isAvailable) {
      hasUnavailableItems = true;
    }

    const lineTotal = unitPrice * item.quantity;
    subtotal += lineTotal;
    totalQuantity += item.quantity;

    return {
      cartItemId: item.cartItemId,
      productId: product.productId,
      productSlug: product.slug,
      name: product.name,
      category: product.category,
      image: product.image,
      quantity: item.quantity,
      configuration: item.configuration,
      selectedOptions,
      appliedOffer,
      priceBreakdown,
      unitPrice,
      lineTotal,
      inStock: product.inStock,
      stockCount: product.stockCount,
      isAvailable,
      unavailableReason: !product.inStock
        ? 'Currently out of stock.'
        : product.stockCount < item.quantity
          ? `Only ${product.stockCount} available in stock.`
          : null,
    };
  });

  return {
    items: hydratedItems,
    subtotal,
    deliveryCharge: 0,
    totalAmount: subtotal,
    totalQuantity,
    hasUnavailableItems,
  };
}

export const cartService = {
  async getCart(userId) {
    let cart = await Cart.findOne({ userId });
    if (!cart) {
      cart = await Cart.create({ userId, items: [] });
    }
    return hydrateCart(cart);
  },

  async addItem(userId, { productId, quantity = 1, configuration = {} }) {
    const qty = Math.floor(Number(quantity));
    if (!Number.isFinite(qty) || qty < 1 || qty > 20) {
      throw AppError.badRequest('Quantity must be between 1 and 20.', [], 'INVALID_QUANTITY');
    }

    const [product, activeOffers] = await Promise.all([
      Product.findOne({ productId }),
      offerService.getActiveOffers(),
    ]);

    if (!product) {
      throw AppError.notFound(`Product '${productId}' not found.`, 'PRODUCT_NOT_FOUND');
    }

    if (!product.inStock || product.stockCount < 1) {
      throw AppError.badRequest(`${product.name} is currently out of stock.`, [], 'OUT_OF_STOCK');
    }

    const effectiveConfig = normalizeConfig(product, configuration);
    let selectedOptions = { fabric: null, finish: null, size: null };
    if (product.customizable) {
      const calc = pricingService.calculateConfiguredPrice(product, effectiveConfig, activeOffers);
      selectedOptions = calc.selectedOptions;
    }

    let cart = await Cart.findOne({ userId });
    if (!cart) {
      cart = new Cart({ userId, items: [] });
    }

    const existing = cart.items.find(
      (it) => it.productId === product.productId && configsMatch(it.configuration, effectiveConfig)
    );

    if (existing) {
      const nextQty = existing.quantity + qty;
      if (nextQty > 20) {
        throw AppError.badRequest('Maximum 20 units per configuration allowed in cart.', [], 'MAX_QUANTITY_EXCEEDED');
      }
      if (nextQty > product.stockCount) {
        throw AppError.badRequest(
          `Only ${product.stockCount} unit(s) of ${product.name} available in stock.`,
          [],
          'INSUFFICIENT_STOCK'
        );
      }
      existing.quantity = nextQty;
      existing.selectedOptions = selectedOptions;
      existing.image = product.image;
    } else {
      if (qty > product.stockCount) {
        throw AppError.badRequest(
          `Only ${product.stockCount} unit(s) of ${product.name} available in stock.`,
          [],
          'INSUFFICIENT_STOCK'
        );
      }
      cart.items.push({
        cartItemId: `citem-${crypto.randomUUID()}`,
        productId: product.productId,
        productSlug: product.slug,
        name: product.name,
        category: product.category,
        image: product.image,
        quantity: qty,
        configuration: effectiveConfig,
        selectedOptions,
        addedAt: new Date(),
      });
    }

    await cart.save();
    return hydrateCart(cart);
  },

  async updateItemQuantity(userId, cartItemId, quantity) {
    const qty = Math.floor(Number(quantity));
    if (!Number.isFinite(qty) || qty < 1 || qty > 20) {
      throw AppError.badRequest('Quantity must be between 1 and 20.', [], 'INVALID_QUANTITY');
    }

    const cart = await Cart.findOne({ userId });
    if (!cart) {
      throw AppError.notFound('Cart not found.', 'CART_NOT_FOUND');
    }

    const item = cart.items.find((it) => it.cartItemId === cartItemId);
    if (!item) {
      throw AppError.notFound('Cart item not found.', 'CART_ITEM_NOT_FOUND');
    }

    const product = await Product.findOne({ productId: item.productId });
    if (!product || !product.inStock || product.stockCount < qty) {
      const avail = product?.stockCount || 0;
      throw AppError.badRequest(
        avail > 0
          ? `Only ${avail} unit(s) of ${item.name} available in stock.`
          : `${item.name} is currently out of stock.`,
        [],
        'INSUFFICIENT_STOCK'
      );
    }

    item.quantity = qty;
    await cart.save();
    return hydrateCart(cart);
  },

  async removeItem(userId, cartItemId) {
    const cart = await Cart.findOne({ userId });
    if (!cart) {
      throw AppError.notFound('Cart not found.', 'CART_NOT_FOUND');
    }

    const initialLen = cart.items.length;
    cart.items = cart.items.filter((it) => it.cartItemId !== cartItemId);
    if (cart.items.length === initialLen) {
      throw AppError.notFound('Cart item not found.', 'CART_ITEM_NOT_FOUND');
    }

    await cart.save();
    return hydrateCart(cart);
  },

  async clearCart(userId) {
    let cart = await Cart.findOne({ userId });
    if (!cart) {
      cart = await Cart.create({ userId, items: [] });
    } else {
      cart.items = [];
      await cart.save();
    }
    return hydrateCart(cart);
  },
};
