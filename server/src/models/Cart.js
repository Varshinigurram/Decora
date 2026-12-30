import mongoose from 'mongoose';

const cartItemSchema = new mongoose.Schema(
  {
    cartItemId: { type: String, required: true, trim: true },
    productId: { type: String, required: true, trim: true },
    productSlug: { type: String, trim: true },
    name: { type: String, required: true, trim: true },
    category: { type: String, trim: true },
    image: { type: String, trim: true },
    quantity: { type: Number, required: true, min: 1, max: 20, default: 1 },
    configuration: {
      fabricId: { type: String, default: null },
      finishId: { type: String, default: null },
      sizeId: { type: String, default: null },
    },
    selectedOptions: {
      type: mongoose.Schema.Types.Mixed,
      default: { fabric: null, finish: null, size: null },
    },
    addedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const cartSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true,
    },
    items: {
      type: [cartItemSchema],
      default: [],
    },
  },
  { timestamps: true }
);

const Cart = mongoose.model('Cart', cartSchema);
export default Cart;
