import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Tag, Calendar, Sparkles } from 'lucide-react';
import Button from '../common/Button';
import offerService, { resolveOfferBannerSrc, FALLBACK_OFFER_BANNER } from '../../services/offerService';
import { formatINR } from '../../utils/formatters';

const OFFER_TYPE_LABELS = {
  seasonal: 'Seasonal Collection',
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
  if (offer.applicableScope === 'all') return 'Applicable across the full furniture collection';
  if (offer.applicableScope === 'categories') {
    return `Eligible categories: ${(offer.categories || []).join(', ')}`;
  }
  return `Valid on ${offer.productIds?.length || 0} curated piece(s)`;
}

export default function SeasonalOffersSection() {
  const [offers, setOffers] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let mounted = true;
    async function load() {
      try {
        setIsLoading(true);
        setError('');
        const data = await offerService.getActiveOffers();
        if (mounted) setOffers(data);
      } catch (err) {
        if (mounted) {
          setError('Unable to load seasonal promotions right now.');
          setOffers([]);
        }
      } finally {
        if (mounted) setIsLoading(false);
      }
    }
    load();
    return () => {
      mounted = false;
    };
  }, []);

  return (
    <section className="py-16 sm:py-20 bg-ivory-subtle border-y border-sand/40" aria-labelledby="seasonal-offers-heading">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        {/* Section Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-2">
            <span className="text-xs uppercase tracking-widest text-forest font-semibold flex items-center gap-1.5">
              <Tag className="w-3.5 h-3.5" />
              Seasonal &amp; Festive Promotions
            </span>
            <h2 id="seasonal-offers-heading" className="text-3xl sm:text-4xl font-serif font-semibold text-charcoal">
              Curated Studio Offers
            </h2>
          </div>
          <Link to="/catalog" className="text-xs uppercase tracking-wider font-semibold text-forest hover:underline inline-flex items-center gap-1.5">
            <span>Browse Full Catalog</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* Loading State */}
        {isLoading ? (
          <div className="bg-white border border-sand/40 rounded overflow-hidden grid grid-cols-1 md:grid-cols-12 animate-pulse">
            <div className="md:col-span-5 h-64 bg-sand/20" />
            <div className="md:col-span-7 p-8 space-y-4">
              <div className="h-4 bg-sand/30 rounded w-32" />
              <div className="h-8 bg-sand/40 rounded w-2/3" />
              <div className="h-16 bg-sand/20 rounded w-full" />
              <div className="h-10 bg-sand/30 rounded w-40" />
            </div>
          </div>
        ) : error || offers.length === 0 ? (
          /* Graceful Empty State */
          <div className="bg-white border border-sand/40 rounded p-8 sm:p-10 flex flex-col md:flex-row md:items-center justify-between gap-6 shadow-subtle">
            <div className="space-y-2 max-w-xl">
              <span className="text-[11px] uppercase tracking-widest text-taupe font-semibold flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-forest" />
                Seasonal Calendar
              </span>
              <h3 className="font-serif text-2xl font-semibold text-charcoal">
                No Active Seasonal Offers Right Now
              </h3>
              <p className="text-sm text-charcoal-muted leading-relaxed">
                {error
                  ? error
                  : 'Our studio announces limited-time seasonal and festive offers periodically. Explore our permanent collection or customize bespoke pieces anytime.'}
              </p>
            </div>
            <Link to="/catalog" className="shrink-0">
              <Button variant="secondary" size="md" className="inline-flex items-center gap-2">
                <span>Explore Collection</span>
                <ArrowRight className="w-4 h-4" />
              </Button>
            </Link>
          </div>
        ) : (
          /* Active Offers Showcase */
          <div className="space-y-6">
            {offers.map((offer) => (
              <div
                key={offer.offerId || offer.id}
                className="bg-white border border-sand/50 rounded overflow-hidden grid grid-cols-1 md:grid-cols-12 shadow-subtle"
              >
                <div className="md:col-span-5 aspect-video md:aspect-auto md:min-h-[260px] bg-ivory-subtle overflow-hidden">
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

                  <p className="text-sm text-charcoal-muted leading-relaxed">
                    {offer.description}
                  </p>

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
                        <span>Explore Offers</span>
                        <ArrowRight className="w-4 h-4" />
                      </Button>
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
