import React from 'react';
import { UrgencyBar } from './components/UrgencyBar';
import { HeroSection } from './components/HeroSection';
import { FeaturesSection } from './components/FeaturesSection';
import { OrderForm } from './components/OrderForm';
import { Footer } from './components/Footer';

export const App: React.FC = () => {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col selection:bg-blue-600 selection:text-white" dir="rtl">
      {/* 1. Sticky Urgency Announcement Bar */}
      <UrgencyBar />

      {/* Main Content Sections */}
      <main className="flex-grow">
        {/* 2. Hero Section with Product Offer & CTA */}
        <HeroSection />

        {/* 3. 3 Core Value Propositions Features Section */}
        <FeaturesSection />

        {/* 4. Checkout / Order Form Section */}
        <OrderForm />
      </main>

      {/* 5. Trust Badges and Footer */}
      <Footer />
    </div>
  );
};

export default App;
