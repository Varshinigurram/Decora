import React from 'react';
import { Link } from 'react-router-dom';

export default function Footer() {
  return (
    <footer className="bg-ivory border-t border-sand/40 pt-14 pb-10 mt-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10">
          {/* Col 1: About Décora */}
          <div className="space-y-3 md:col-span-5">
            <span className="font-serif text-2xl font-semibold tracking-wider text-charcoal block">
              DÉCORA
            </span>
            <p className="text-sm text-charcoal-muted leading-relaxed max-w-md">
              An interior design and bespoke furniture studio connecting calm living inspiration,
              customizable pieces, and thoughtful spatial planning.
            </p>
            <p className="text-xs text-taupe font-medium uppercase tracking-wider pt-1">
              Studio &amp; Workshop • All India
            </p>
          </div>

          {/* Col 2: Explore */}
          <div className="space-y-3 md:col-span-4">
            <h4 className="text-xs uppercase tracking-widest font-semibold text-charcoal">
              Explore
            </h4>
            <ul className="space-y-2.5 text-sm text-charcoal-muted">
              <li>
                <Link to="/catalog" className="hover:text-forest transition-colors">
                  Furniture Catalogue
                </Link>
              </li>
              <li>
                <Link to="/inspiration" className="hover:text-forest transition-colors">
                  Inspiration
                </Link>
              </li>
              <li>
                <Link to="/customizer" className="hover:text-forest transition-colors">
                  Furniture Customizer
                </Link>
              </li>
              <li>
                <Link to="/room-planner" className="hover:text-forest transition-colors">
                  Customize &amp; Arrange
                </Link>
              </li>
              <li>
                <Link to="/consultation" className="hover:text-forest transition-colors">
                  Design Consultation
                </Link>
              </li>
            </ul>
          </div>

          {/* Col 3: Contact */}
          <div className="space-y-3 md:col-span-3">
            <h4 className="text-xs uppercase tracking-widest font-semibold text-charcoal">
              Contact
            </h4>
            <ul className="space-y-2.5 text-sm text-charcoal-muted">
              <li>studio@decora.in</li>
              <li>+91 80 4123 8900</li>
              <li className="text-xs text-taupe pt-1">
                Bengaluru • Mumbai • New Delhi
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Copyright Strip */}
        <div className="mt-12 pt-8 border-t border-sand/40 flex flex-col sm:flex-row justify-between items-center text-xs text-charcoal-muted gap-4">
          <p>© {new Date().getFullYear()} Décora Studio. All rights reserved.</p>
          <div className="flex items-center space-x-6">
            <Link to="/admin" className="hover:text-charcoal transition-colors">
              Admin Portal
            </Link>
            <Link to="/consultation" className="hover:text-charcoal transition-colors">
              Consultation Policy
            </Link>
            <span className="text-charcoal-muted/80">Privacy &amp; Terms</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
