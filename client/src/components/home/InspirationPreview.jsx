import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { INSPIRATION_STORIES } from '../../assets/furnitureMapping';

export default function InspirationPreview() {
  const styles = INSPIRATION_STORIES.slice(0, 3);

  return (
    <section className="py-14 sm:py-20 border-t border-sand/40">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        {/* Section Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <p className="text-xs uppercase tracking-[0.18em] text-taupe font-medium">
              Interior Inspiration
            </p>
            <h2 className="text-3xl sm:text-4xl font-serif font-semibold text-charcoal">
              Explore by Style
            </h2>
          </div>

          <Link
            to="/inspiration"
            className="text-sm font-medium text-forest hover:text-forest-dark inline-flex items-center gap-1.5 group"
          >
            <span>Explore All Inspiration</span>
            <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>

        {/* 3-Column Image-Led Style Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8">
          {styles.map((story) => (
            <Link
              key={story.id}
              to={`/inspiration/${story.id}`}
              className="group block bg-white border border-sand/50 rounded overflow-hidden shadow-subtle hover:shadow-elevated transition-shadow duration-300"
            >
              <div className="aspect-[4/3] bg-ivory-subtle overflow-hidden border-b border-sand/30">
                <img
                  src={story.image}
                  alt={story.title}
                  className="w-full h-full object-cover object-center transition-transform duration-500 ease-out group-hover:scale-105"
                  loading="lazy"
                />
              </div>

              <div className="p-5 space-y-1.5">
                <span className="text-[11px] uppercase tracking-widest text-taupe font-medium block">
                  {story.style}
                </span>
                <h3 className="font-serif text-xl sm:text-2xl font-medium text-charcoal group-hover:text-forest transition-colors">
                  {story.title}
                </h3>
                <p className="text-xs text-charcoal-muted line-clamp-2 leading-relaxed">
                  {story.subtitle || story.designerNote}
                </p>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}
