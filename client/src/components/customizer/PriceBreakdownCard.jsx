import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Heart, RotateCcw, Check, Sparkles, Compass, AlertCircle, FolderPlus, ShoppingBag } from 'lucide-react';
import PriceDisplay from '../common/PriceDisplay';
import Button from '../common/Button';
import AddToBoardModal from '../designBoards/AddToBoardModal';
import { useWishlist } from '../../context/WishlistContext';
import { useCart } from '../../context/CartContext';
import { useAuthGate } from '../../context/AuthGateContext';
import { useToast } from '../../context/ToastContext';
import { formatINR } from '../../utils/formatters';
import { calculateConfiguredPrice } from '../../utils/pricingEngine';

export default function PriceBreakdownCard({
  product,
  pricingResult,
  onReset,
  isDirty = false,
}) {
  const navigate = useNavigate();
  const { isInWishlist, toggleWishlist, addToWishlist } = useWishlist();
  const { addToCart } = useCart();
  const { requireAuth } = useAuthGate();
  const { showToast } = useToast();
  const [savedFeedback, setSavedFeedback] = useState(false);
  const [cartFeedback, setCartFeedback] = useState(false);
  const [isAddingToCart, setIsAddingToCart] = useState(false);
  const [cartError, setCartError] = useState('');

  const inWishlist = product ? isInWishlist(product.id) : false;

  const basePrice = pricingResult?.originalBasePrice ?? pricingResult?.basePrice ?? 0;
  const discountAmount = pricingResult?.discountAmount ?? 0;
  const discountedBasePrice = pricingResult?.discountedBasePrice ?? basePrice;
  const appliedOffer = pricingResult?.appliedOffer || null;
  const fabricDelta = pricingResult?.fabricAdjustment ?? pricingResult?.fabricDelta ?? 0;
  const finishDelta = pricingResult?.finishAdjustment ?? pricingResult?.finishDelta ?? 0;
  const sizeDelta = pricingResult?.sizeAdjustment ?? pricingResult?.sizeDelta ?? 0;
  const totalPrice = pricingResult?.finalPrice ?? pricingResult?.totalPrice ?? 0;
  const selectedFabric = pricingResult?.selectedOptions?.fabric || pricingResult?.selectedFabric;
  const selectedFinish = pricingResult?.selectedOptions?.finish || pricingResult?.selectedFinish;
  const selectedSize = pricingResult?.selectedOptions?.size || pricingResult?.selectedSize;
  const isValid = pricingResult?.isValid ?? true;
  const errors = pricingResult?.errors || [];

  // Design Board Snapshot state
  const [isAddToBoardOpen, setIsAddToBoardOpen] = useState(false);
  const [boardSnapshot, setBoardSnapshot] = useState(null);

  const handleOpenAddToBoard = () => {
    if (!product) return;

    const allowed = requireAuth({
      title: 'Save to a Design Board',
      description: 'Sign in or create an account to save this custom configuration to a design board.',
    });
    if (!allowed) return;

    // Strict recalculation using pricingEngine to guarantee exact additive unit pricing
    const currentConfig = {
      fabricId: selectedFabric?.id || null,
      finishId: selectedFinish?.id || null,
      sizeId: selectedSize?.id || null,
    };

    const calculated = calculateConfiguredPrice(product, currentConfig);
    const configuredUnitPrice = calculated?.finalPrice ?? totalPrice;

    const snapshot = {
      boardItemId: `bitem-${Date.now()}-${Math.floor(Math.random() * 10000)}`,
      productId: product.id,
      productSlug: product.slug || product.id,
      name: product.name,
      category: product.category,
      image: product.image,
      quantity: 1,
      unitPrice: configuredUnitPrice,
      isCustomized: Boolean(calculated && !calculated.isStandardBaseline),
      configuration: currentConfig,
      selectedOptions: {
        fabric: selectedFabric || null,
        finish: selectedFinish || null,
        size: selectedSize || null,
      },
      dimensions: product.dimensions || null,
      appliedOffer: calculated?.appliedOffer
        ? {
            offerId: calculated.appliedOffer.offerId,
            title: calculated.appliedOffer.title,
            discountType: calculated.appliedOffer.discountType,
            discountValue: calculated.appliedOffer.discountValue,
            discountAmount: calculated.discountAmount || 0,
          }
        : null,
      priceBreakdown: {
        originalBasePrice: calculated?.originalBasePrice ?? basePrice,
        discountAmount: calculated?.discountAmount ?? 0,
        discountedBasePrice: calculated?.discountedBasePrice ?? basePrice,
        adjustmentsTotal:
          (calculated?.fabricAdjustment || 0) +
          (calculated?.finishAdjustment || 0) +
          (calculated?.sizeAdjustment || 0),
      },
      addedAt: new Date().toISOString(),
    };

    setBoardSnapshot(snapshot);
    setIsAddToBoardOpen(true);
  };

  const handleSaveConfiguration = () => {
    if (!product) return;
    const allowed = requireAuth(
      {
        title: 'Save Your Favourites',
        description: 'Sign in or create an account to save furniture pieces to your personal wishlist.',
        pendingAction: { type: 'wishlist_add', productId: product.id },
      },
      () => {
        addToWishlist(product.id);
        setSavedFeedback(true);
        setTimeout(() => {
          setSavedFeedback(false);
        }, 2800);
      }
    );
    if (!allowed) return;
  };

  const handleNavigateRoomPlanner = () => {
    navigate('/room-planner', {
      state: {
        configuredProduct: {
          id: product?.id,
          name: product?.name,
          category: product?.category,
          dimensions: product?.dimensions,
          price: totalPrice,
          configuration: {
            fabric: selectedFabric?.name,
            finish: selectedFinish?.name,
            size: selectedSize?.name,
          },
        },
      },
    });
  };

  const formatDeltaRow = (label, option, delta) => {
    if (!option) return null;

    return (
      <div className="flex items-center justify-between py-1.5 text-xs border-b border-sand/30 last:border-0">
        <div className="flex flex-col pr-2">
          <span className="text-charcoal font-medium">{label}</span>
          <span className="text-[11px] text-charcoal-muted truncate max-w-[170px]">
            {option.name}
          </span>
        </div>
        <div className="text-right shrink-0">
          {delta === 0 ? (
            <span className="text-taupe text-[11px] font-medium">Included (Base)</span>
          ) : delta > 0 ? (
            <span className="text-forest font-medium font-mono">+{formatINR(delta)}</span>
          ) : (
            <span className="text-amber-800 font-medium font-mono">-{formatINR(Math.abs(delta))}</span>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="card-architectural p-6 bg-white space-y-6">
      <div className="border-b border-sand/40 pb-3 flex items-center justify-between">
        <div>
          <span className="text-[10px] uppercase tracking-widest text-taupe font-semibold block">
            Pricing Engine
          </span>
          <h3 className="font-serif text-xl font-semibold text-charcoal">
            Bespoke Price Breakdown
          </h3>
        </div>
        {isDirty && (
          <button
            type="button"
            onClick={onReset}
            className="inline-flex items-center gap-1 text-xs text-taupe hover:text-forest transition-colors py-1 px-2 rounded hover:bg-ivory-subtle"
            title="Reset options to baseline defaults"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
        )}
      </div>

      {/* Itemized Calculation Ledger */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs py-1.5 border-b border-sand/30">
          <span className="text-charcoal-muted">Original Base Price:</span>
          <PriceDisplay amount={basePrice} size="sm" />
        </div>

        {appliedOffer && discountAmount > 0 && (
          <>
            <div className="flex items-center justify-between text-xs py-1.5 border-b border-sand/30 text-forest">
              <div className="flex flex-col pr-2">
                <span className="font-medium">Promotional Offer</span>
                <span className="text-[11px] truncate max-w-[170px]">{appliedOffer.title}</span>
              </div>
              <span className="font-mono font-semibold shrink-0">-{formatINR(discountAmount)}</span>
            </div>
            <div className="flex items-center justify-between text-xs py-1.5 border-b border-sand/30 font-medium text-charcoal">
              <span>Discounted Base Price:</span>
              <PriceDisplay amount={discountedBasePrice} size="sm" className="text-forest font-semibold" />
            </div>
          </>
        )}

        {selectedFabric && formatDeltaRow('Upholstery Fabric', selectedFabric, fabricDelta)}
        {selectedFinish && formatDeltaRow('Timber Finish', selectedFinish, finishDelta)}
        {selectedSize && formatDeltaRow('Architectural Scale', selectedSize, sizeDelta)}
      </div>

      {/* Validation alert if invalid */}
      {!isValid && errors.length > 0 && (
        <div className="p-3 bg-red-50 border border-red-200 rounded text-xs text-red-800 flex items-start gap-2">
          <AlertCircle className="w-4 h-4 shrink-0 text-red-600 mt-0.5" />
          <div>
            <span className="font-medium">Configuration Error:</span>
            <ul className="list-disc list-inside mt-0.5 space-y-0.5">
              {errors.map((err, i) => (
                <li key={i}>{err}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* Final Estimated Price Banner */}
      <div className="bg-ivory-subtle border border-sand/50 rounded p-4 space-y-1">
        <div className="flex items-baseline justify-between">
          <span className="text-xs uppercase tracking-wider text-charcoal-muted font-medium">
            Total Estimated Price:
          </span>
          <span className="text-[11px] text-taupe">Incl. of all taxes</span>
        </div>
        <div className="flex items-baseline justify-between pt-1">
          <PriceDisplay amount={totalPrice} size="xl" className="text-charcoal font-serif font-bold text-2xl" />
          <span className="text-[11px] text-forest font-medium flex items-center gap-1">
            <Sparkles className="w-3 h-3" /> Made to Order
          </span>
        </div>
      </div>

      {/* Craftsmanship & Delivery Notice */}
      <p className="text-[11px] text-charcoal-muted leading-relaxed">
        Estimated lead time for bespoke configuration: <strong className="text-charcoal">3–4 weeks</strong>. Includes white-glove architectural delivery and assembly across India.
      </p>

      {/* CTAs */}
      <div className="space-y-2.5 pt-1">
        {cartError && (
          <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded px-3 py-2">{cartError}</p>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <Button
            variant="primary"
            size="md"
            className="w-full flex items-center justify-center gap-2 shadow-subtle"
            disabled={!isValid || !product?.inStock || isAddingToCart}
            onClick={async () => {
              if (!product || isAddingToCart) return;
              const allowed = requireAuth({
                title: 'Sign In to Add to Cart',
                description: 'Sign in or create an account to add your configured furniture to the shopping cart.',
              });
              if (!allowed) return;
              setCartError('');
              setIsAddingToCart(true);
              try {
                await addToCart({
                  productId: product.id,
                  quantity: 1,
                  configuration: {
                    fabricId: selectedFabric?.id || null,
                    finishId: selectedFinish?.id || null,
                    sizeId: selectedSize?.id || null,
                  },
                });
                setCartFeedback(true);
                showToast({ type: 'success', message: `${product.name} added to your cart.` });
                setTimeout(() => setCartFeedback(false), 2500);
              } catch (err) {
                const msg = err.response?.data?.message || 'Unable to add item to cart.';
                setCartError(msg);
                showToast({ type: 'error', message: msg });
              } finally {
                setIsAddingToCart(false);
              }
            }}
          >
            <ShoppingBag className="w-4 h-4" />
            <span>
              {!product?.inStock
                ? 'Out of Stock'
                : isAddingToCart
                ? 'Adding...'
                : cartFeedback
                ? 'Added!'
                : 'Add to Cart'}
            </span>
          </Button>

          <Button
            variant="secondary"
            size="md"
            className="w-full flex items-center justify-center gap-2"
            disabled={!isValid || !product?.inStock}
            onClick={() => {
              if (!product) return;
              requireAuth(
                {
                  title: 'Sign In to Checkout',
                  description: 'Sign in or create an account to purchase this configured piece.',
                },
                () => {
                  navigate('/checkout', {
                    state: {
                      buyNowItem: {
                        productId: product.id,
                        productSlug: product.slug || product.id,
                        name: product.name,
                        image: product.image,
                        quantity: 1,
                        unitPrice: totalPrice,
                        configuration: {
                          fabricId: selectedFabric?.id || null,
                          finishId: selectedFinish?.id || null,
                          sizeId: selectedSize?.id || null,
                        },
                        selectedOptions: {
                          fabric: selectedFabric || null,
                          finish: selectedFinish || null,
                          size: selectedSize || null,
                        },
                      },
                    },
                  });
                }
              );
            }}
          >
            <span>Buy Now</span>
          </Button>
        </div>

        <Button
          variant="secondary"
          size="md"
          className="w-full flex items-center justify-center gap-2"
          onClick={handleOpenAddToBoard}
          disabled={!isValid}
        >
          <FolderPlus className="w-4 h-4" />
          <span>Add to Design Board</span>
        </Button>

        <Button
          variant="secondary"
          size="md"
          className="w-full flex items-center justify-center gap-2"
          onClick={handleSaveConfiguration}
        >
          {savedFeedback ? (
            <>
              <Check className="w-4 h-4 text-forest" />
              <span>Configuration Saved!</span>
            </>
          ) : (
            <>
              <Heart className={`w-4 h-4 ${inWishlist ? 'fill-current text-forest' : ''}`} />
              <span>{inWishlist ? 'Update in Wishlist' : 'Save to Wishlist'}</span>
            </>
          )}
        </Button>

        <Button
          variant="secondary"
          size="md"
          className="w-full flex items-center justify-center gap-2"
          onClick={handleNavigateRoomPlanner}
          title="Place, customize and arrange furniture to create your ideal space."
        >
          <Compass className="w-4 h-4 text-forest shrink-0" />
          <span>Customize &amp; Arrange</span>
        </Button>
      </div>

      {/* Add To Design Board Modal */}
      <AddToBoardModal
        isOpen={isAddToBoardOpen}
        onClose={() => setIsAddToBoardOpen(false)}
        itemPayload={boardSnapshot}
        product={product}
      />
    </div>
  );
}
