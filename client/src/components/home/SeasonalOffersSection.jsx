import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Calendar } from 'lucide-react';
import Button from '../common/Button';
import offerService, { resolveOfferBannerSrc, FALLBACK_OFFER_BANNER } from '../../services/offerService';
import { formatINR } from '../../utils/formatters';

const OFFER_TYPE_LABELS = {
  seasonal: 'Seasonal Offer',
  festive: 'Festive Edition',
  clearance: 'Studio Clearance',
  special_promotion: 'Special Promotion',
};

function formatDate(dateVal) {
  if (!dateVal) return '';
  return new Date(dateVal).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function formatScopeSummary(offer) {
  if (!offer) return '';
  if (offer.applicableScope === 'all') return 'Valid across the full furniture catalogue';
  if (offer.applicableScope === 'categories') {
    return `Eligible categories: ${(offer.categories || []).join(', ')}`;
  }
  return `Valid on ${offer.productIds?.length || 0} selected piece(s)`;
}

export default function SeasonalOffersSection() {
  const [offers, setOffers] = useState([]);
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    let mounted = true;
    offerService
      .getActiveOffers()
      .then((data) => {
        if (mounted) {
          setOffers(Array.isArray(data) ? data.slice(0, 2) : []);
          setIsLoaded(true);
        }
      })
      .catch(() => {
        if (mounted) {
          setOffers([]);
          setIsLoaded(true);
        }
      });

    return () => {
      mounted = false;
    };
  }, []);

  if (!isLoaded || offers.length === 0) {
    return null;
  }

  return (
    <section
      className="py-14 sm:py-20 bg-ivory-subtle border-t border-sand/40"
      aria-labelledby="seasonal-offers-heading"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        {/* Section Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <p className="text-xs uppercase tracking-[0.18em] text-forest font-medium">
              Seasonal &amp; Festive Offers
            </p>
            <h2
              id="seasonal-offers-heading"
              className="text-3xl sm:text-4xl font-serif font-semibold text-charcoal"
            >
              Curated Studio Offers
            </h2>
          </div>
          <Link
            to="/catalog"
            className="text-sm font-medium text-forest hover:text-forest-dark inline-flex items-center gap-1.5 group"
          >
            <span>Browse Full Catalogue</span>
            <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>

        {/* Active Offers List (Max 2) */}
        <div className="space-y-6">
          {offers.map((offer) => (
            <div
              key={offer.offerId || offer.id}
              className="bg-white border border-sand/50 rounded overflow-hidden grid grid-cols-1 md:grid-cols-12 shadow-subtle"
            >
              <div className="md:col-span-5 aspect-video md:aspect-auto md:min-h-[240px] bg-ivory-subtle overflow-hidden">
                <img
                  src={resolveOfferBannerSrc(offer)}
                  alt={offer.title}
                  onError={(e) => {
                    e.currentTarget.src = FALLBACK_OFFER_BANNER;
                  }}
                  className="w-full h-full object-cover"
                />
              </div>

              <div className="md:col-span-7 p-6 sm:p-8 lg:p-10 flex flex-col justify-center space-y-4">
                <div className="flex flex-wrap items-center gap-2.5">
                  <span className="px-2.5 py-0.5 rounded bg-forest text-ivory text-[10px] font-semibold uppercase tracking-wider">
                    {OFFER_TYPE_LABELS[offer.offerType] || 'Seasonal Offer'}
                  </span>
                  <span className="px-2.5 py-0.5 rounded bg-sand-light border border-sand text-charcoal text-xs font-mono font-semibold">
                    {offer.discountType === 'percentage'
                      ? `${offer.discountValue}% Off Base Price`
                      : `${formatINR(offer.discountValue)} Off Base Price`}
                  </span>
                </div>

                <h3 className="font-serif text-2xl sm:text-3xl font-semibold text-charcoal leading-snug">
                  {offer.title}
                </h3>

                {offer.description && (
                  <p className="text-sm text-charcoal-muted leading-relaxed line-clamp-2">
                    {offer.description}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-taupe pt-1">
                  <span className="inline-flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-forest" />
                    Valid {formatDate(offer.startDate)} – {formatDate(offer.endDate)}
                  </span>
                  <span>{formatScopeSummary(offer)}</span>
                </div>

                <div className="pt-2">
                  <Link to={`/catalog?offer=${encodeURIComponent(offer.offerId)}`}>
                    <Button variant="primary" size="md" className="inline-flex items-center gap-2">
                      <span>Explore Eligible Pieces</span>
                      <ArrowRight className="w-4 h-4" />
                    </Button>
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
