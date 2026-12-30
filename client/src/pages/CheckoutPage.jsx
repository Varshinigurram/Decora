import React, { useState, useEffect, useMemo } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import { ShieldCheck, Truck, AlertCircle, Lock, ArrowLeft, CheckCircle, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { orderService } from '../services/orderService';
import Button from '../components/common/Button';
import PriceDisplay from '../components/common/PriceDisplay';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PIN_REGEX = /^[1-9][0-9]{5}$/;

export default function CheckoutPage() {
  const { user } = useAuth();
  const { items: cartItems, subtotal: cartSubtotal, refreshCart, hasUnavailableItems } = useCart();
  const { showToast } = useToast();
  const location = useLocation();
  const navigate = useNavigate();

  const buyNowItem = location.state?.buyNowItem || null;
  const isBuyNow = Boolean(buyNowItem);

  const checkoutItems = useMemo(() => {
    if (isBuyNow && buyNowItem) {
      const unit = Number(buyNowItem.unitPrice) || 0;
      const qty = Number(buyNowItem.quantity) || 1;
      return [{ ...buyNowItem, lineTotal: unit * qty }];
    }
    return cartItems;
  }, [isBuyNow, buyNowItem, cartItems]);

  const subtotal = useMemo(() => {
    if (isBuyNow && buyNowItem) {
      return (Number(buyNowItem.unitPrice) || 0) * (Number(buyNowItem.quantity) || 1);
    }
    return cartSubtotal;
  }, [isBuyNow, buyNowItem, cartSubtotal]);

  const [formData, setFormData] = useState({
    fullName: '',
    phone: '',
    email: '',
    addressLine: '',
    city: '',
    state: '',
    pinCode: '',
    instructions: '',
  });
  const [paymentMethod, setPaymentMethod] = useState('COD');
  const [codFeedback, setCodFeedback] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Stable idempotency key per checkout session to prevent duplicate orders on double-submit
  const [idempotencyKey] = useState(() =>
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID()
      : `ord-${Date.now()}-${Math.random().toString(36).slice(2)}`
  );

  useEffect(() => {
    if (user) {
      setFormData((prev) => ({
        ...prev,
        fullName: prev.fullName || user.fullName || '',
        email: prev.email || user.email || '',
      }));
    }
  }, [user]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (fieldErrors[name]) {
      setFieldErrors((prev) => ({ ...prev, [name]: '' }));
    }
    if (submitError) setSubmitError('');
  };

  const validate = () => {
    const errs = {};
    if (!formData.fullName.trim() || formData.fullName.trim().length < 2) {
      errs.fullName = 'Recipient full name is required.';
    }
    const digits = formData.phone.replace(/\D/g, '');
    if (!formData.phone.trim() || digits.length < 10 || digits.length > 15) {
      errs.phone = 'Please enter a valid 10-digit contact number.';
    }
    if (!formData.email.trim() || !EMAIL_REGEX.test(formData.email.trim())) {
      errs.email = 'Please provide a valid email address.';
    }
    if (!formData.addressLine.trim() || formData.addressLine.trim().length < 5) {
      errs.addressLine = 'Complete street delivery address is required.';
    }
    if (!formData.city.trim() || formData.city.trim().length < 2) {
      errs.city = 'City is required.';
    }
    if (!formData.state.trim() || formData.state.trim().length < 2) {
      errs.state = 'State is required.';
    }
    if (!PIN_REGEX.test(formData.pinCode.trim())) {
      errs.pinCode = 'Please enter a valid 6-digit Indian PIN code.';
    }

    setFieldErrors(errs);
    const firstInvalid = Object.keys(errs)[0] || null;
    if (firstInvalid) {
      const el = document.querySelector(`[name="${firstInvalid}"]`);
      if (el && typeof el.focus === 'function') {
        el.focus({ preventScroll: false });
      }
    }
    return Object.keys(errs).length === 0;
  };

  const handlePlaceOrder = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    if (!validate()) {
      const msg = 'Please complete all required delivery fields highlighted below before placing your order.';
      setSubmitError(msg);
      showToast({ type: 'error', message: msg });
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (!isBuyNow && hasUnavailableItems) {
      const msg = 'Please remove unavailable items from your cart before checking out.';
      setSubmitError(msg);
      showToast({ type: 'error', message: msg });
      return;
    }

    setIsSubmitting(true);
    setSubmitError('');

    try {
      const order = await orderService.createOrder({
        source: isBuyNow ? 'buy_now' : 'cart',
        buyNowItem: isBuyNow
          ? {
              productId: buyNowItem.productId,
              quantity: buyNowItem.quantity || 1,
              configuration: buyNowItem.configuration || {},
            }
          : null,
        deliveryAddress: {
          fullName: formData.fullName.trim(),
          phone: formData.phone.trim(),
          email: formData.email.trim().toLowerCase(),
          addressLine: formData.addressLine.trim(),
          city: formData.city.trim(),
          state: formData.state.trim(),
          pinCode: formData.pinCode.trim(),
          instructions: formData.instructions.trim(),
        },
        paymentMethod,
        idempotencyKey,
      });

      if (!isBuyNow) {
        await refreshCart();
      }

      showToast({
        type: 'success',
        message: `Order ${order.orderNumber} confirmed!`,
      });

      navigate(`/orders/confirmation/${order.orderNumber}`, {
        state: { order },
        replace: true,
      });
    } catch (err) {
      let msg = '';
      if (!err.response || err.code === 'ERR_NETWORK' || err.code === 'ECONNABORTED') {
        msg =
          'Network connection was interrupted while placing your order. Your cart and delivery details are preserved — click Place Order again to safely check or complete your order without creating a duplicate.';
      } else if (err.response.status === 401) {
        msg = 'Your session has expired. Please sign in again to place your order — your cart items are preserved.';
      } else {
        msg =
          err.response?.data?.errors?.[0]?.message ||
          err.response?.data?.message ||
          'Unable to complete your order. Please verify your details and try again.';
      }
      setSubmitError(msg);
      showToast({ type: 'error', message: msg });
    } finally {
      setIsSubmitting(false);
    }
  };

  if (checkoutItems.length === 0) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="text-2xl font-serif font-semibold text-charcoal">No Items to Checkout</h1>
        <p className="text-sm text-charcoal-muted">
          Your shopping cart is currently empty. Add furniture pieces before proceeding to checkout.
        </p>
        <Link to="/catalog" className="inline-block">
          <Button variant="primary" size="md">
            Browse Furniture Catalogue
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-10 space-y-8">
      <div className="flex items-center justify-between border-b border-sand/40 pb-5">
        <div>
          <Link
            to={isBuyNow ? `/catalog/${buyNowItem.productSlug || buyNowItem.productId}` : '/cart'}
            className="text-xs text-taupe hover:text-forest inline-flex items-center gap-1 mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{isBuyNow ? 'Back to Product' : 'Back to Cart'}</span>
          </Link>
          <h1 className="text-3xl sm:text-4xl font-serif font-semibold text-charcoal">
            Checkout
          </h1>
        </div>
        <span className="text-xs text-forest font-medium inline-flex items-center gap-1.5">
          <Lock className="w-3.5 h-3.5" />
          <span>Secure Studio Order</span>
        </span>
      </div>

      {submitError && (
        <div role="alert" className="p-4 bg-red-50 border border-red-200 rounded text-xs text-red-700 flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{submitError}</span>
        </div>
      )}

      <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start" noValidate>
        {/* Left: Delivery & Payment Form */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white border border-sand/50 rounded p-6 sm:p-8 shadow-subtle space-y-5">
            <h2 className="font-serif text-2xl font-semibold text-charcoal border-b border-sand/30 pb-3">
              Delivery Information
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label htmlFor="checkout-fullName" className="block text-xs uppercase tracking-wider text-taupe mb-1">
                  Recipient Full Name *
                </label>
                <input
                  id="checkout-fullName"
                  name="fullName"
                  type="text"
                  value={formData.fullName}
                  onChange={handleChange}
                  className={`w-full px-3.5 py-2.5 border rounded text-sm ${fieldErrors.fullName ? 'border-red-400' : 'border-sand'}`}
                />
                {fieldErrors.fullName && <p className="text-[11px] text-red-600 mt-1">{fieldErrors.fullName}</p>}
              </div>

              <div>
                <label htmlFor="checkout-phone" className="block text-xs uppercase tracking-wider text-taupe mb-1">
                  Contact Number *
                </label>
                <input
                  id="checkout-phone"
                  name="phone"
                  type="tel"
                  value={formData.phone}
                  onChange={handleChange}
                  placeholder="+91 98765 43210"
                  className={`w-full px-3.5 py-2.5 border rounded text-sm ${fieldErrors.phone ? 'border-red-400' : 'border-sand'}`}
                />
                {fieldErrors.phone && <p className="text-[11px] text-red-600 mt-1">{fieldErrors.phone}</p>}
              </div>

              <div>
                <label htmlFor="checkout-email" className="block text-xs uppercase tracking-wider text-taupe mb-1">
                  Email Address *
                </label>
                <input
                  id="checkout-email"
                  name="email"
                  type="email"
                  value={formData.email}
                  onChange={handleChange}
                  className={`w-full px-3.5 py-2.5 border rounded text-sm ${fieldErrors.email ? 'border-red-400' : 'border-sand'}`}
                />
                {fieldErrors.email && <p className="text-[11px] text-red-600 mt-1">{fieldErrors.email}</p>}
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="checkout-address" className="block text-xs uppercase tracking-wider text-taupe mb-1">
                  Delivery Address *
                </label>
                <textarea
                  id="checkout-address"
                  name="addressLine"
                  rows={2}
                  value={formData.addressLine}
                  onChange={handleChange}
                  placeholder="House/Flat No., Building, Street, Locality"
                  className={`w-full px-3.5 py-2.5 border rounded text-sm ${fieldErrors.addressLine ? 'border-red-400' : 'border-sand'}`}
                />
                {fieldErrors.addressLine && <p className="text-[11px] text-red-600 mt-1">{fieldErrors.addressLine}</p>}
              </div>

              <div>
                <label htmlFor="checkout-city" className="block text-xs uppercase tracking-wider text-taupe mb-1">
                  City *
                </label>
                <input
                  id="checkout-city"
                  name="city"
                  type="text"
                  value={formData.city}
                  onChange={handleChange}
                  className={`w-full px-3.5 py-2.5 border rounded text-sm ${fieldErrors.city ? 'border-red-400' : 'border-sand'}`}
                />
                {fieldErrors.city && <p className="text-[11px] text-red-600 mt-1">{fieldErrors.city}</p>}
              </div>

              <div>
                <label htmlFor="checkout-state" className="block text-xs uppercase tracking-wider text-taupe mb-1">
                  State *
                </label>
                <input
                  id="checkout-state"
                  name="state"
                  type="text"
                  value={formData.state}
                  onChange={handleChange}
                  className={`w-full px-3.5 py-2.5 border rounded text-sm ${fieldErrors.state ? 'border-red-400' : 'border-sand'}`}
                />
                {fieldErrors.state && <p className="text-[11px] text-red-600 mt-1">{fieldErrors.state}</p>}
              </div>

              <div>
                <label htmlFor="checkout-pinCode" className="block text-xs uppercase tracking-wider text-taupe mb-1">
                  PIN Code *
                </label>
                <input
                  id="checkout-pinCode"
                  name="pinCode"
                  type="text"
                  maxLength={6}
                  value={formData.pinCode}
                  onChange={handleChange}
                  placeholder="560001"
                  className={`w-full px-3.5 py-2.5 border rounded text-sm font-mono ${fieldErrors.pinCode ? 'border-red-400' : 'border-sand'}`}
                />
                {fieldErrors.pinCode && <p className="text-[11px] text-red-600 mt-1">{fieldErrors.pinCode}</p>}
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="checkout-instructions" className="block text-xs uppercase tracking-wider text-taupe mb-1">
                  Delivery Instructions (Optional)
                </label>
                <input
                  id="checkout-instructions"
                  name="instructions"
                  type="text"
                  value={formData.instructions}
                  onChange={handleChange}
                  placeholder="Service elevator access, preferred delivery hours, etc."
                  className="w-full px-3.5 py-2.5 border border-sand rounded text-sm"
                />
              </div>
            </div>
          </div>

          {/* Payment Method */}
          <div className="bg-white border border-sand/50 rounded p-6 sm:p-8 shadow-subtle space-y-4">
            <h2 className="font-serif text-2xl font-semibold text-charcoal border-b border-sand/30 pb-3">
              Payment Method
            </h2>

            <div className="space-y-3">
              <label
                onClick={() => {
                  setPaymentMethod('COD');
                  setCodFeedback(true);
                  setTimeout(() => setCodFeedback(false), 2500);
                }}
                className="flex items-start gap-3 p-4 rounded border-2 border-forest bg-ivory-subtle cursor-pointer transition-all"
              >
                <input
                  type="radio"
                  name="paymentMethod"
                  value="COD"
                  checked={paymentMethod === 'COD'}
                  onChange={() => setPaymentMethod('COD')}
                  className="mt-1 text-forest focus:ring-forest"
                />
                <div className="flex-1 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-charcoal">
                      Cash on Delivery (COD)
                    </span>
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-forest text-ivory text-[10px] font-semibold uppercase tracking-wider">
                      <CheckCircle className="w-3 h-3" />
                      <span>Selected</span>
                    </span>
                  </div>
                  <span className="text-xs text-charcoal-muted block">
                    Pay in cash or UPI upon white-glove delivery inspection. Payment status remains Pending until delivery.
                  </span>
                  {codFeedback && (
                    <span className="text-[11px] text-forest font-medium block pt-1">
                      Cash on Delivery confirmed — click &ldquo;Place Order (COD)&rdquo; below to complete your order.
                    </span>
                  )}
                </div>
              </label>

              <div className="flex items-start gap-3 p-4 rounded border border-sand/50 bg-ivory/60 opacity-60 cursor-not-allowed">
                <input
                  type="radio"
                  name="paymentMethod"
                  value="ONLINE"
                  disabled
                  className="mt-1"
                />
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium text-charcoal">
                      Online Payment (Cards / NetBanking)
                    </span>
                    <span className="text-[10px] uppercase tracking-wider px-2 py-0.5 bg-sand/50 text-charcoal rounded font-semibold">
                      Currently Unavailable
                    </span>
                  </div>
                  <span className="text-xs text-charcoal-muted block">
                    Online gateway integration is not configured in this environment. Please use Cash on Delivery.
                  </span>
                </div>
              </div>

              <div className="pt-2">
                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  className="w-full flex items-center justify-center gap-2"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Placing Order...</span>
                    </>
                  ) : (
                    <span>Confirm &amp; Place Order (COD)</span>
                  )}
                </Button>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Order Summary */}
        <div className="lg:col-span-5 bg-white border border-sand/50 rounded p-6 sm:p-7 shadow-subtle space-y-5 lg:sticky lg:top-28">
          <h2 className="font-serif text-2xl font-semibold text-charcoal border-b border-sand/40 pb-3">
            Order Summary ({checkoutItems.reduce((s, i) => s + (i.quantity || 1), 0)} items)
          </h2>

          <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
            {checkoutItems.map((item, idx) => {
              const opts = item.selectedOptions || {};
              const optionSummary = [opts.fabric?.name, opts.finish?.name, opts.size?.name]
                .filter(Boolean)
                .join(' · ');
              return (
                <div key={item.cartItemId || `${item.productId}-${idx}`} className="flex gap-3 pb-3 border-b border-sand/30 last:border-0">
                  <img
                    src={item.image || '/assets/placeholders/placeholder-product.svg'}
                    alt={item.name}
                    className="w-16 h-16 object-cover rounded border border-sand/40 shrink-0 bg-ivory-subtle"
                  />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-charcoal truncate">{item.name}</p>
                    {optionSummary && (
                      <p className="text-[11px] text-charcoal-muted line-clamp-2">{optionSummary}</p>
                    )}
                    <p className="text-[11px] font-mono text-taupe mt-0.5">Qty: {item.quantity || 1}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <PriceDisplay
                      amount={item.lineTotal ?? (item.unitPrice || 0) * (item.quantity || 1)}
                      size="sm"
                      className="font-semibold text-charcoal"
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="pt-3 border-t border-sand/40 space-y-2 text-sm">
            <div className="flex justify-between text-charcoal-muted">
              <span>Subtotal</span>
              <PriceDisplay amount={subtotal} size="sm" className="text-charcoal font-medium" />
            </div>
            <div className="flex justify-between text-charcoal-muted">
              <span className="inline-flex items-center gap-1.5">
                <Truck className="w-3.5 h-3.5 text-forest" />
                <span>Delivery Charges</span>
              </span>
              <span className="text-forest font-medium text-xs uppercase tracking-wider">₹0 (Complimentary)</span>
            </div>
            <div className="pt-3 border-t border-sand/40 flex justify-between items-baseline">
              <span className="font-semibold text-charcoal">Final Payable Amount</span>
              <PriceDisplay amount={subtotal} size="lg" className="font-serif font-bold text-charcoal" />
            </div>
          </div>

          <Button
            type="submit"
            variant="primary"
            size="lg"
            className="w-full flex items-center justify-center gap-2"
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Placing Order...</span>
              </>
            ) : (
              <span>Place Order (COD)</span>
            )}
          </Button>
          {isSubmitting && (
            <p role="status" className="text-xs text-forest text-center font-medium">
              Verifying stock and confirming your order. Please do not refresh this page.
            </p>
          )}

          <div className="flex items-center gap-2 text-[11px] text-charcoal-muted pt-1">
            <ShieldCheck className="w-4 h-4 text-forest shrink-0" />
            <span>Authoritative prices &amp; stock are verified on our server before order confirmation.</span>
          </div>
        </div>
      </form>
    </div>
  );
}
