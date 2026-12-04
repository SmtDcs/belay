import { SmoothScroll } from "@/components/motion/SmoothScroll";
import { MountainCanvas } from "@/components/motion/MountainCanvas";
import { LandingNav } from "@/components/landing/LandingNav";
import { HeroSection } from "@/components/landing/HeroSection";
import { AboutStatement } from "@/components/landing/AboutStatement";
import { KpiGridSection } from "@/components/landing/KpiGridSection";
import { MechanismIntro } from "@/components/landing/MechanismIntro";
import { PinnedShowcase } from "@/components/landing/PinnedShowcase";
import { SimulatorSection } from "@/components/landing/SimulatorSection";
import { SecuritySection } from "@/components/landing/SecuritySection";
import { LandingFooter } from "@/components/landing/LandingFooter";

export default function Home() {
  return (
    <SmoothScroll>
      <div className="relative flex min-h-screen flex-col overflow-x-clip bg-white text-[#2b2b2b]">
        <MountainCanvas />
        <LandingNav />
        <main className="relative z-10 flex-1">
          <HeroSection />
          <AboutStatement />
          <KpiGridSection />
          <MechanismIntro />
          <PinnedShowcase />
          <SimulatorSection />
          <SecuritySection />
        </main>
        <LandingFooter />
      </div>
    </SmoothScroll>
  );
}
