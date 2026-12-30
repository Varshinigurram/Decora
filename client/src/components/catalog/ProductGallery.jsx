import React, { useState, useEffect, useMemo } from 'react';
import { Maximize2, ChevronLeft, ChevronRight } from 'lucide-react';

export default function ProductGallery({
  primaryImage = '',
  images = [],
  fallback = '/assets/placeholders/placeholder-product.svg',
  productName = 'Furniture Piece',
}) {
  const galleryImages = useMemo(() => {
    const ordered = [];
    if (primaryImage) ordered.push(primaryImage);
    if (Array.isArray(images)) {
      for (const img of images) {
        if (img && !ordered.includes(img)) {
          ordered.push(img);
        }
      }
    }
    return ordered.length > 0 ? ordered : [fallback];
  }, [primaryImage, images, fallback]);

  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [isZoomed, setIsZoomed] = useState(false);
  const [imageErrorMap, setImageErrorMap] = useState({});

  useEffect(() => {
    setActiveImageIndex(0);
    setImageErrorMap({});
  }, [galleryImages]);

  const activeSrc = imageErrorMap[activeImageIndex]
    ? fallback
    : galleryImages[activeImageIndex] || fallback;

  const handleImageError = (index) => {
    setImageErrorMap((prev) => ({ ...prev, [index]: true }));
  };

  const handlePrev = () => {
    setActiveImageIndex((prev) => (prev === 0 ? galleryImages.length - 1 : prev - 1));
  };

  const handleNext = () => {
    setActiveImageIndex((prev) => (prev === galleryImages.length - 1 ? 0 : prev + 1));
  };

  return (
    <div className="space-y-4">
      {/* Main Staged Visual Stage (4:5 Ratio) */}
      <div
        className="relative aspect-[4/5] bg-ivory-subtle border border-sand/50 rounded overflow-hidden group shadow-elevated"
        onMouseEnter={() => setIsZoomed(true)}
        onMouseLeave={() => setIsZoomed(false)}
      >
        <img
          src={activeSrc}
          alt={`${productName} view ${activeImageIndex + 1}`}
          onError={() => handleImageError(activeImageIndex)}
          className={`w-full h-full object-cover object-center transition-transform duration-700 ease-out ${
            isZoomed ? 'scale-108' : 'scale-100'
          }`}
        />

        {/* Subtle Architectural Zoom Hint */}
        <div className="absolute bottom-3 right-3 p-2 bg-white/90 backdrop-blur-sm rounded-full text-charcoal shadow-sm opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
          <Maximize2 className="w-3.5 h-3.5" />
        </div>

        {/* Angle Badge & Arrows (Multi-image galleries only) */}
        {galleryImages.length > 1 && (
          <>
            <div className="absolute top-3 left-3 px-2.5 py-1 bg-white/90 backdrop-blur-sm rounded text-[10px] uppercase tracking-wider text-taupe font-semibold border border-sand/40">
              View {activeImageIndex + 1} of {galleryImages.length}
            </div>
            <button
              type="button"
              onClick={handlePrev}
              aria-label="Previous product image"
              className="absolute left-3 top-1/2 -translate-y-1/2 p-2 bg-white/90 hover:bg-white rounded-full text-charcoal shadow-subtle border border-sand/40 opacity-85 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleNext}
              aria-label="Next product image"
              className="absolute right-3 top-1/2 -translate-y-1/2 p-2 bg-white/90 hover:bg-white rounded-full text-charcoal shadow-subtle border border-sand/40 opacity-85 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </>
        )}
      </div>

      {/* Thumbnails Row */}
      {galleryImages.length > 1 && (
        <div className="flex gap-3 overflow-x-auto pb-1">
          {galleryImages.map((img, idx) => {
            const isSelected = idx === activeImageIndex;
            const thumbSrc = imageErrorMap[idx] ? fallback : img;
            return (
              <button
                key={`${img}-${idx}`}
                type="button"
                onClick={() => setActiveImageIndex(idx)}
                className={`relative w-20 h-24 rounded overflow-hidden border-2 transition-all flex-shrink-0 bg-ivory-subtle ${
                  isSelected
                    ? 'border-forest shadow-sm ring-1 ring-forest'
                    : 'border-sand/50 opacity-70 hover:opacity-100 hover:border-sand'
                }`}
                aria-label={`Select view ${idx + 1}`}
                aria-current={isSelected ? 'true' : 'false'}
              >
                <img
                  src={thumbSrc}
                  alt={`${productName} thumbnail ${idx + 1}`}
                  onError={() => handleImageError(idx)}
                  className="w-full h-full object-cover object-center"
                />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
