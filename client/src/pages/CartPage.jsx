import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ShoppingBag, Trash2, Plus, Minus, ArrowRight, AlertCircle, RefreshCw } from 'lucide-react';
import { useCart } from '../context/CartContext';
import Button from '../components/common/Button';
import PriceDisplay from '../components/common/PriceDisplay';
import EmptyState from '../components/common/EmptyState';

export default function CartPage() {
  const navigate = useNavigate();
  const {
    items,
    subtotal,
    totalAmount,
    totalQuantity,
    hasUnavailableItems,
    isLoading,
    updateQuantity,
    removeFromCart,
  } = useCart();

  const [busyItemId, setBusyItemId] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');

  const handleQtyChange = async (item, delta) => {
    const nextQty = item.quantity + delta;
    if (nextQty < 1 || nextQty > 20) return;
    setErrorMsg('');
    setBusyItemId(item.cartItemId);
    try {
      await updateQuantity(item.cartItemId, nextQty);
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Unable to update item quantity.');
    } finally {
      setBusyItemId(null);
    }
  };

  const handleRemove = async (cartItemId) => {
    setErrorMsg('');
    setBusyItemId(cartItemId);
    try {
      await removeFromCart(cartItemId);
    } catch (err) {
      setErrorMsg(err.response?.data?.message || 'Unable to remove item.');
    } finally {
      setBusyItemId(null);
    }
  };

  if (isLoading && items.length === 0) {
    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16 flex flex-col items-center justify-center space-y-4">
        <RefreshCw className="w-7 h-7 animate-spin text-forest" />
        <p className="text-xs uppercase tracking-widest text-taupe font-medium">Loading Shopping Cart...</p>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <EmptyState
          title="Your Shopping Cart is Empty"
          message="Explore our handcrafted furniture collection or customize a piece to begin your order."
          actionLabel="Explore Furniture Catalogue"
          onAction={() => navigate('/catalog')}
        />
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-sand/40 pb-6">
        <div>
          <p className="text-xs uppercase tracking-widest text-taupe font-semibold flex items-center gap-1.5">
            <ShoppingBag className="w-3.5 h-3.5 text-forest" />
            <span>Studio Order Bag</span>
          </p>
          <h1 className="text-3xl sm:text-4xl font-serif font-semibold text-charcoal mt-1">
            Shopping Cart ({totalQuantity || items.reduce((s, i) => s + i.quantity, 0)})
          </h1>
        </div>
        <Link to="/catalog" className="text-xs font-medium text-forest hover:underline">
          Continue Browsing Furniture →
        </Link>
      </div>

      {errorMsg && (
        <div role="alert" className="p-3.5 bg-red-50 border border-red-200 rounded text-xs text-red-700 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {hasUnavailableItems && (
        <div className="p-3.5 bg-amber-50 border border-amber-200 rounded text-xs text-amber-900 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 text-amber-700" />
          <span>One or more items in your cart are currently unavailable or exceed available stock. Please adjust or remove them before checkout.</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Cart Items List */}
        <div className="lg:col-span-8 space-y-4">
          {items.map((item) => {
            const opts = item.selectedOptions || {};
            const optionLabels = [
              opts.fabric?.name,
              opts.finish?.name,
              opts.size?.name,
            ].filter(Boolean);

            return (
              <div
                key={item.cartItemId}
                className="bg-white border border-sand/50 rounded p-4 sm:p-5 shadow-subtle flex flex-col sm:flex-row gap-5"
              >
                <Link
                  to={`/catalog/${item.productSlug || item.productId}`}
                  className="w-full sm:w-28 aspect-[4/3] sm:aspect-square bg-ivory-subtle rounded overflow-hidden border border-sand/40 shrink-0"
                >
                  <img
                    src={item.image || '/assets/placeholders/placeholder-product.svg'}
                    alt={item.name}
                    onError={(e) => {
                      e.currentTarget.src = '/assets/placeholders/placeholder-product.svg';
                    }}
                    className="w-full h-full object-cover"
                  />
                </Link>

                <div className="flex-1 min-w-0 flex flex-col justify-between space-y-3">
                  <div className="flex items-start justify-between gap-4">
                    <div className="space-y-1 min-w-0">
                      <span className="text-[10px] uppercase tracking-widest text-taupe font-semibold">
                        {item.category}
                      </span>
                      <Link
                        to={`/catalog/${item.productSlug || item.productId}`}
                        className="block font-serif text-xl font-medium text-charcoal hover:text-forest transition-colors truncate"
                      >
                        {item.name}
                      </Link>
                      {optionLabels.length > 0 && (
                        <div className="flex flex-wrap items-center gap-2 pt-1 text-xs text-charcoal-muted">
                          {opts.fabric && (
                            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 bg-ivory-subtle rounded border border-sand/40">
                              {opts.fabric.colorHex && (
                                <span
                                  className="w-2.5 h-2.5 rounded-full border border-sand"
                                  style={{ backgroundColor: opts.fabric.colorHex }}
                                />
                              )}
                              <span>{opts.fabric.name}</span>
                            </span>
                          )}
                          {opts.finish && (
                            <span className="inline-flex items-center gap-1.5 px-2 py-0.5 bg-ivory-subtle rounded border border-sand/40">
                              {opts.finish.colorHex && (
                                <span
                                  className="w-2.5 h-2.5 rounded-full border border-sand"
                                  style={{ backgroundColor: opts.finish.colorHex }}
                                />
                              )}
                              <span>{opts.finish.name}</span>
                            </span>
                          )}
                          {opts.size && (
                            <span className="px-2 py-0.5 bg-ivory-subtle rounded border border-sand/40 font-mono text-[11px]">
                              {opts.size.name}
                            </span>
                          )}
                        </div>
                      )}
                      {item.unavailableReason && (
                        <p className="text-xs text-red-700 font-medium pt-1">
                          {item.unavailableReason}
                        </p>
                      )}
                    </div>

                    <div className="text-right shrink-0">
                      <PriceDisplay amount={item.lineTotal} size="md" className="font-semibold text-charcoal" />
                      {item.quantity > 1 && (
                        <span className="block text-[11px] text-taupe font-mono">
                          <PriceDisplay amount={item.unitPrice} size="xs" /> each
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="pt-3 border-t border-sand/30 flex items-center justify-between">
                    <div className="inline-flex items-center border border-sand/60 rounded bg-ivory-subtle">
                      <button
                        type="button"
                        onClick={() => handleQtyChange(item, -1)}
                        disabled={busyItemId === item.cartItemId || item.quantity <= 1}
                        className="p-1.5 text-charcoal hover:bg-white disabled:opacity-40 transition-colors"
                        aria-label="Decrease quantity"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="px-3 text-xs font-mono font-semibold text-charcoal">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleQtyChange(item, 1)}
                        disabled={busyItemId === item.cartItemId || item.quantity >= 20 || (item.stockCount && item.quantity >= item.stockCount)}
                        className="p-1.5 text-charcoal hover:bg-white disabled:opacity-40 transition-colors"
                        aria-label="Increase quantity"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleRemove(item.cartItemId)}
                      disabled={busyItemId === item.cartItemId}
                      className="text-xs text-charcoal-muted hover:text-red-700 inline-flex items-center gap-1 transition-colors"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Remove</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Summary Card */}
        <div className="lg:col-span-4 bg-white border border-sand/50 rounded p-6 shadow-subtle space-y-5 lg:sticky lg:top-28">
          <h2 className="font-serif text-2xl font-semibold text-charcoal border-b border-sand/40 pb-3">
            Order Summary
          </h2>

          <div className="space-y-2.5 text-sm">
            <div className="flex justify-between text-charcoal-muted">
              <span>Subtotal</span>
              <PriceDisplay amount={subtotal} size="sm" className="text-charcoal font-medium" />
            </div>
            <div className="flex justify-between text-charcoal-muted">
              <span>White-Glove Delivery</span>
              <span className="text-forest font-medium text-xs uppercase tracking-wider">Complimentary</span>
            </div>
            <div className="pt-3 border-t border-sand/40 flex justify-between items-baseline">
              <span className="font-semibold text-charcoal">Total Payable</span>
              <PriceDisplay amount={totalAmount} size="lg" className="font-serif font-bold text-charcoal" />
            </div>
          </div>

          <Button
            variant="primary"
            size="lg"
            className="w-full flex items-center justify-center gap-2"
            disabled={hasUnavailableItems || items.length === 0}
            onClick={() => navigate('/checkout')}
          >
            <span>Proceed to Checkout</span>
            <ArrowRight className="w-4 h-4" />
          </Button>

          <p className="text-[11px] text-charcoal-muted leading-relaxed">
            Final pricing and stock availability are verified with our studio server upon order placement. Cash on Delivery (COD) supported.
          </p>
        </div>
      </div>
    </div>
  );
}
