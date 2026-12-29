import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import Button from '../common/Button';

export default function RoomPlannerSection() {
  return (
    <section className="py-14 sm:py-20 bg-white border-t border-sand/40">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-center">
          {/* Editorial Copy */}
          <div className="lg:col-span-6 space-y-5 order-2 lg:order-1">
            <p className="text-xs uppercase tracking-[0.18em] text-taupe font-medium">
              Spatial Room Planner
            </p>

            <h2 className="text-3xl sm:text-4xl font-serif font-semibold text-charcoal leading-tight">
              Customize Your Room.
            </h2>

            <p className="text-sm sm:text-base text-charcoal-muted leading-relaxed max-w-lg">
              Arrange furniture to scale, test proportions within your room dimensions, and plan a
              balanced layout before you commit.
            </p>

            <div className="pt-2">
              <Link to="/room-planner">
                <Button variant="primary" size="lg">
                  Start Designing <ArrowRight className="w-4 h-4 ml-2" />
                </Button>
              </Link>
            </div>
          </div>

          {/* Visual */}
          <div className="lg:col-span-6 order-1 lg:order-2">
            <div className="overflow-hidden rounded border border-sand/50 bg-ivory-subtle shadow-subtle">
              <img
                src="/assets/categories/cat-dining.svg"
                alt="Plan your room layout with scaled furniture placement"
                className="w-full aspect-[4/3] object-cover object-center"
                loading="lazy"
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
