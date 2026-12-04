import { CostComparison } from "@/components/landing/CostComparison";
import { FactsStrip } from "@/components/landing/FactsStrip";
import { FinalCta } from "@/components/landing/FinalCta";
import { HeroSection } from "@/components/landing/HeroSection";
import { HowSection } from "@/components/landing/HowSection";
import { LandingFooter } from "@/components/landing/LandingFooter";
import { LandingNav } from "@/components/landing/LandingNav";
import { SafetySection } from "@/components/landing/SafetySection";
import { ScrollFilm } from "@/components/landing/ScrollFilm";

export default function Home() {
  return (
    <div className="flex min-h-screen flex-col overflow-x-clip bg-[#07090d] text-zinc-100">
      <LandingNav />
      <main className="flex-1">
        <HeroSection />
        <ScrollFilm />
        <HowSection />
        <CostComparison />
        <SafetySection />
        <FactsStrip />
        <FinalCta />
      </main>
      <LandingFooter />
    </div>
  );
}
