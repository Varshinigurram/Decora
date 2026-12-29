import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import ProductCard from '../catalog/ProductCard';
import productService from '../../services/productService';
import { FEATURED_PRODUCTS } from '../../assets/furnitureMapping';

export default function FeaturedCollection() {
  const [products, setProducts] = useState(FEATURED_PRODUCTS.slice(0, 3));

  useEffect(() => {
    let isMounted = true;
    productService
      .getProducts({ featured: true, limit: 6 })
      .then((res) => {
        if (isMounted && res?.products && res.products.length > 0) {
          setProducts(res.products.slice(0, 3));
        }
      })
      .catch((err) => {
        console.warn('Featured collection using static fallback:', err?.message);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  return (
    <section className="py-14 sm:py-20 bg-white border-t border-sand/40">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
        {/* Section Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <p className="text-xs uppercase tracking-[0.18em] text-taupe font-medium">
              Signature Pieces
            </p>
            <h2 className="text-3xl sm:text-4xl font-serif font-semibold text-charcoal">
              Featured Furniture
            </h2>
          </div>

          <Link
            to="/catalog"
            className="text-sm font-medium text-forest hover:text-forest-dark inline-flex items-center gap-1.5 group"
          >
            <span>View Full Catalogue</span>
            <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
          </Link>
        </div>

        {/* 3-Column Featured Product Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
          {products.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      </div>
    </section>
  );
}
