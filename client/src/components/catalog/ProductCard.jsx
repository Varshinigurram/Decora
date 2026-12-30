import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Heart, ArrowRight } from 'lucide-react';
import PriceDisplay from '../common/PriceDisplay';
import Badge from '../common/Badge';
import { useWishlist } from '../../context/WishlistContext';

export default function ProductCard({
  product,
  isWishlisted: propIsWishlisted,
  onToggleWishlist,
}) {
  const { isInWishlist, toggleWishlist } = useWishlist();
  const isWishlisted = propIsWishlisted !== undefined ? propIsWishlisted : isInWishlist(product?.id);
  const [imgSrc, setImgSrc] = useState(product?.image || '/assets/placeholders/placeholder-product.svg');

  useEffect(() => {
    setImgSrc(product?.image || '/assets/placeholders/placeholder-product.svg');
  }, [product?.image]);

  const handleImageError = () => {
    setImgSrc(product?.fallback || '/assets/placeholders/placeholder-product.svg');
  };

  const handleWishlistClick = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (onToggleWishlist) {
      onToggleWishlist(product?.id);
    } else {
      toggleWishlist(product?.id);
    }
  };

  const shortDescription =
    product?.shortDescription ||
    product?.description ||
    (Array.isArray(product?.materials)
      ? product.materials.join(' · ')
      : product?.primaryMaterial || '');

  return (
    <div className="card-architectural group relative flex flex-col overflow-hidden bg-white">
      {/* 4:5 Portrait Image Container */}
      <Link
        to={`/catalog/${product?.id}`}
        className="relative aspect-[4/5] bg-ivory-subtle overflow-hidden border-b border-sand/30 block"
      >
        <img
          src={imgSrc}
          alt={product?.title || product?.name || 'Furniture Design'}
          onError={handleImageError}
          className="w-full h-full object-cover object-center transition-transform duration-500 ease-out group-hover:scale-105"
          loading="lazy"
        />

        {/* Discount Badge (only when an active offer applies) */}
        {product?.activeOffer && (
          <div className="absolute top-3 left-3 z-10 pointer-events-none">
            <Badge variant="forest" size="xs">
              {product.activeOffer.discountType === 'percentage'
                ? `${product.activeOffer.discountValue}% OFF`
                : `₹${product.activeOffer.discountAmount} OFF`}
            </Badge>
          </div>
        )}

        {/* Wishlist Heart Toggle */}
        <button
          type="button"
          onClick={handleWishlistClick}
          className="absolute top-3 right-3 p-2 bg-white/90 backdrop-blur-sm rounded-full text-charcoal-muted hover:text-accent-error shadow-sm transition-colors z-10"
          aria-label={isWishlisted ? `Remove ${product?.title || product?.name} from wishlist` : `Add ${product?.title || product?.name} to wishlist`}
          title={isWishlisted ? 'Saved in Wishlist' : 'Add to Wishlist'}
        >
          <Heart
            className={`w-4 h-4 transition-colors ${
              isWishlisted ? 'fill-accent-error text-accent-error' : ''
            }`}
          />
        </button>
      </Link>

      {/* Product Content Details */}
      <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between space-y-3">
        <div className="space-y-1.5">
          <span className="text-[11px] uppercase tracking-wider text-taupe font-medium block">
            {product?.category}
          </span>
          <Link to={`/catalog/${product?.id}`} className="block group-hover:text-forest transition-colors">
            <h3 className="font-serif text-lg sm:text-xl font-medium text-charcoal line-clamp-1">
              {product?.title || product?.name}
            </h3>
          </Link>
          {shortDescription && (
            <p className="text-xs text-charcoal-muted line-clamp-2 leading-relaxed">
              {shortDescription}
            </p>
          )}
        </div>

        <div className="space-y-3 pt-2 border-t border-sand/30">
          {/* Pricing Strip */}
          <div className="flex items-baseline justify-between gap-2">
            {product?.activeOffer ? (
              <div className="flex items-baseline gap-2 flex-wrap">
                <PriceDisplay
                  amount={product.activeOffer.discountedBasePrice}
                  size="md"
                  className="font-semibold text-forest"
                />
                <span className="text-xs text-taupe line-through font-mono">
                  <PriceDisplay amount={product?.basePrice} size="sm" />
                </span>
              </div>
            ) : (
              <PriceDisplay amount={product?.basePrice} size="md" className="font-semibold" />
            )}

            {product?.customizable && (
              <span className="text-[11px] text-forest font-medium">Customizable</span>
            )}
          </div>

          <Link
            to={`/catalog/${product?.id}`}
            className="w-full py-2 px-3 bg-ivory-subtle hover:bg-forest hover:text-ivory text-charcoal border border-sand/60 hover:border-forest text-xs font-medium tracking-wide rounded transition-colors flex items-center justify-center gap-1.5"
          >
            <span>View Details</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}
