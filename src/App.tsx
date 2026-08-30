import React from 'react';
import { UrgencyBar } from './components/UrgencyBar';
import { Navbar } from './components/Navbar';
import { HeroSection } from './components/HeroSection';
import { FeaturesSection } from './components/FeaturesSection';
import { OrderForm } from './components/OrderForm';
import { Footer } from './components/Footer';

export const App: React.FC = () => {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col selection:bg-blue-600 selection:text-white" dir="rtl">
      {/* 1. Urgency Announcement Bar */}
      <UrgencyBar />

      {/* 2. Dedicated Glassmorphism Sticky Navbar with Centered Logo */}
      <Navbar />

      {/* Main Content Sections */}
      <main className="flex-grow">
        {/* 3. Premium Hero Section with High-Contrast Pricing Box & Glowing CTA */}
        <HeroSection />

        {/* 4. Refined Features Section with Soft-Shadow Cards */}
        <FeaturesSection />

        {/* 5. Checkout / Order Form Section */}
        <OrderForm />
      </main>

      {/* 6. Trust Badges and Footer */}
      <Footer />
    </div>
  );
};

export default App;
