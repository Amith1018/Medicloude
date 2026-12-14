import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { authApi } from '@/services/endpoints';
import LandingNavbar from '@/components/landing/LandingNavbar';
import HeroSection from '@/components/landing/HeroSection';
import PlatformStatsSection from '@/components/landing/PlatformStatsSection';
import FeaturesSection from '@/components/landing/FeaturesSection';
import SolutionsSection from '@/components/landing/SolutionsSection';
import HowItWorksSection from '@/components/landing/HowItWorksSection';
import SecuritySection from '@/components/landing/SecuritySection';
import CtaAndFooterSection from '@/components/landing/CtaAndFooterSection';

export default function LandingPage() {
  const hospitalsQuery = useQuery({
    queryKey: ['landing-public-hospitals'],
    queryFn: () => authApi.publicHospitals(),
    retry: false,
  });

  const hospitals = hospitalsQuery.data?.data || [];

  return (
    <div className="min-h-screen bg-white text-slate-900 selection:bg-blue-600/15 selection:text-blue-800">
      <LandingNavbar />
      <main>
        <HeroSection hospitalsCount={hospitals.length} />
        <PlatformStatsSection hospitals={hospitals} />
        <FeaturesSection />
        <SolutionsSection />
        <HowItWorksSection />
        <SecuritySection />
        <CtaAndFooterSection />
      </main>
    </div>
  );
}
