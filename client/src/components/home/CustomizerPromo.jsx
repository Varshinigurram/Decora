import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import Button from '../common/Button';

export default function CustomizerPromo() {
  const materialSwatches = [
    { name: 'Cream Bouclé', hex: '#F6F3ED' },
    { name: 'Belgian Linen', hex: '#D8C8B5' },
    { name: 'Olive Velvet', hex: '#35483D' },
    { name: 'Smoked Walnut', hex: '#6B543D' },
  ];

  return (
    <section className="py-14 sm:py-20 border-t border-sand/40">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
          {/* Visual */}
          <div className="lg:col-span-6">
            <div className="overflow-hidden rounded border border-sand/50 bg-white shadow-subtle">
              <img
                src="/assets/categories/cat-living.svg"
                alt="Customizable furniture upholstery and solid wood finishes"
                className="w-full aspect-[4/3] object-cover object-center"
                loading="lazy"
              />
            </div>
          </div>

          {/* Editorial Copy */}
          <div className="lg:col-span-6 space-y-5">
            <p className="text-xs uppercase tracking-[0.18em] text-taupe font-medium">
              Furniture Customization
            </p>

            <h2 className="text-3xl sm:text-4xl font-serif font-semibold text-charcoal leading-tight">
              Make It Yours.
            </h2>

            <p className="text-sm sm:text-base text-charcoal-muted leading-relaxed max-w-lg">
              Choose from curated upholstery fabrics, solid wood finishes, and tailored sizes on
              eligible furniture—with transparent pricing updated as you configure.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-1">
              {materialSwatches.map((swatch) => (
                <div key={swatch.name} className="flex items-center gap-2">
                  <span
                    className="w-5 h-5 rounded-full border border-sand shrink-0"
                    style={{ backgroundColor: swatch.hex }}
                  />
                  <span className="text-xs text-charcoal-muted">{swatch.name}</span>
                </div>
              ))}
            </div>

            <div className="pt-2">
              <Link to="/customizer">
                <Button variant="primary" size="lg">
                  Customize Your Furniture <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
