import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import Button from '../common/Button';

export default function ConsultationCTA() {
  return (
    <section className="py-14 sm:py-20 border-t border-sand/40">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="bg-forest text-ivory rounded p-8 sm:p-12 lg:p-14 shadow-subtle flex flex-col md:flex-row md:items-center justify-between gap-8">
          <div className="max-w-xl space-y-3">
            <p className="text-xs uppercase tracking-[0.18em] text-sand font-medium">
              Interior Consultation
            </p>
            <h2 className="text-3xl sm:text-4xl font-serif font-semibold text-ivory leading-tight">
              Need Help Designing Your Space?
            </h2>
            <p className="text-sm sm:text-base text-sand/90 leading-relaxed">
              Share your room photos, dimensions, and preferences with our design team for
              personalized layout and material recommendations.
            </p>
          </div>

          <div className="shrink-0">
            <Link to="/consultation">
              <Button variant="primary" size="lg" className="bg-sand text-charcoal hover:bg-white">
                Book a Consultation <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
