import React from 'react';
import HeroSection from '../components/home/HeroSection';
import InspirationPreview from '../components/home/InspirationPreview';
import FeaturedCollection from '../components/home/FeaturedCollection';
import CustomizerPromo from '../components/home/CustomizerPromo';
import RoomPlannerSection from '../components/home/RoomPlannerSection';
import SeasonalOffersSection from '../components/home/SeasonalOffersSection';
import ConsultationCTA from '../components/home/ConsultationCTA';

export default function HomePage() {
  return (
    <div className="space-y-0">
      {/* Editorial Hero */}
      <HeroSection />

      {/* Explore by Style */}
      <InspirationPreview />

      {/* Featured Furniture */}
      <FeaturedCollection />

      {/* Furniture Customization */}
      <CustomizerPromo />

      {/* Room Planning */}
      <RoomPlannerSection />

      {/* Seasonal & Festive Offers (auto-hides when none active) */}
      <SeasonalOffersSection />

      {/* Design Consultation */}
      <ConsultationCTA />
    </div>
  );
}
