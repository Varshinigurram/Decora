import mongoose from 'mongoose';

export const ORDER_STATUSES = [
  'Pending',
  'Confirmed',
  'Processing',
  'Shipped',
  'Delivered',
  'Cancelled',
];

export const PAYMENT_METHODS = ['COD', 'ONLINE'];
export const PAYMENT_STATUSES = ['Pending', 'Paid', 'Failed', 'Refunded'];

const orderItemSchema = new mongoose.Schema(
  {
    productId: { type: String, required: true, trim: true },
    productSlug: { type: String, trim: true },
    name: { type: String, required: true, trim: true },
    category: { type: String, trim: true },
    image: { type: String, trim: true },
    quantity: { type: Number, required: true, min: 1, max: 20 },
    unitPrice: { type: Number, required: true, min: 0 },
    lineTotal: { type: Number, required: true, min: 0 },
    configuration: {
      fabricId: { type: String, default: null },
      finishId: { type: String, default: null },
      sizeId: { type: String, default: null },
    },
    selectedOptions: {
      type: mongoose.Schema.Types.Mixed,
      default: { fabric: null, finish: null, size: null },
    },
    appliedOffer: {
      offerId: { type: String, trim: true },
      title: { type: String, trim: true },
      discountType: { type: String, trim: true },
      discountValue: { type: Number },
      discountAmount: { type: Number },
    },
    priceBreakdown: {
      originalBasePrice: { type: Number },
      discountAmount: { type: Number, default: 0 },
      discountedBasePrice: { type: Number },
      adjustmentsTotal: { type: Number, default: 0 },
    },
  },
  { _id: false }
);

const statusHistorySchema = new mongoose.Schema(
  {
    status: { type: String, enum: ORDER_STATUSES, required: true },
    note: { type: String, trim: true },
    updatedBy: { type: String, trim: true },
    updatedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const orderSchema = new mongoose.Schema(
  {
    orderNumber: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    idempotencyKey: {
      type: String,
      trim: true,
    },
    customerSnapshot: {
      fullName: { type: String, required: true, trim: true },
      email: { type: String, required: true, trim: true, lowercase: true },
      phone: { type: String, required: true, trim: true },
    },
    deliveryAddress: {
      fullName: { type: String, required: true, trim: true },
      phone: { type: String, required: true, trim: true },
      email: { type: String, required: true, trim: true, lowercase: true },
      addressLine: { type: String, required: true, trim: true },
      city: { type: String, required: true, trim: true },
      state: { type: String, required: true, trim: true },
      pinCode: { type: String, required: true, trim: true },
      instructions: { type: String, trim: true, default: '' },
    },
    items: {
      type: [orderItemSchema],
      required: true,
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0,
        message: 'Order must contain at least one item.',
      },
    },
    pricing: {
      subtotal: { type: Number, required: true, min: 0 },
      deliveryCharge: { type: Number, required: true, min: 0, default: 0 },
      totalAmount: { type: Number, required: true, min: 0 },
      currency: { type: String, default: 'INR' },
    },
    payment: {
      method: { type: String, enum: PAYMENT_METHODS, default: 'COD' },
      status: { type: String, enum: PAYMENT_STATUSES, default: 'Pending' },
    },
    status: {
      type: String,
      enum: ORDER_STATUSES,
      default: 'Pending',
      index: true,
    },
    statusHistory: {
      type: [statusHistorySchema],
      default: [],
    },
    source: {
      type: String,
      enum: ['cart', 'buy_now'],
      default: 'cart',
    },
  },
  { timestamps: true }
);

orderSchema.index(
  { userId: 1, idempotencyKey: 1 },
  { unique: true, sparse: true }
);
orderSchema.index({ createdAt: -1 });
orderSchema.index({ status: 1, createdAt: -1 });

export function serializeOrder(doc) {
  if (!doc) return null;
  const raw = doc.toObject ? doc.toObject() : { ...doc };
  return {
    id: raw._id ? raw._id.toString() : raw.id,
    orderNumber: raw.orderNumber,
    userId: raw.userId ? raw.userId.toString() : null,
    customerSnapshot: raw.customerSnapshot,
    deliveryAddress: raw.deliveryAddress,
    items: raw.items || [],
    pricing: raw.pricing,
    payment: raw.payment,
    status: raw.status,
    statusHistory: raw.statusHistory || [],
    source: raw.source,
    createdAt: raw.createdAt,
    updatedAt: raw.updatedAt,
  };
}

const Order = mongoose.model('Order', orderSchema);
export default Order;
