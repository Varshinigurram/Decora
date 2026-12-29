import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import Button from '../common/Button';
import { HERO_ASSET } from '../../assets/furnitureMapping';

export default function HeroSection() {
  return (
    <section className="py-12 sm:py-16 lg:py-24">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
          {/* Editorial Copy */}
          <div className="lg:col-span-6 space-y-6">
            <p className="text-xs uppercase tracking-[0.2em] text-taupe font-medium">
              Décora Studio
            </p>

            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-serif font-semibold text-charcoal leading-[1.1] tracking-tight">
              Spaces That Feel Like You.
            </h1>

            <p className="text-base sm:text-lg text-charcoal-muted leading-relaxed max-w-xl">
              Discover beautiful furniture, personalize every detail, and create spaces that
              reflect your style.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <Link to="/catalog">
                <Button variant="primary" size="lg">
                  Explore Furniture <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
              </Link>
              <Link to="/inspiration">
                <Button variant="secondary" size="lg">
                  Get Inspired
                </Button>
              </Link>
            </div>
          </div>

          {/* Framed Interior Visual */}
          <div className="lg:col-span-6">
            <div className="overflow-hidden rounded border border-sand/50 bg-white shadow-subtle">
              <img
                src={HERO_ASSET.image}
                alt={HERO_ASSET.alt}
                className="w-full aspect-video object-cover object-center"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
