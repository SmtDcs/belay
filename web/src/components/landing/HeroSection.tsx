import Link from "next/link";

export function HeroSection() {
  return (
    <section className="relative z-10 flex min-h-[100dvh] flex-col justify-between px-5 pt-28 pb-10 sm:px-10 sm:pt-36 sm:pb-14">
      <div className="my-auto w-full max-w-[1320px] self-center py-8 sm:py-12">
        <h1 className="pl-[4vw] text-[clamp(4rem,11vw,10.5rem)] font-medium leading-[0.78] tracking-[-0.045em] text-[#2b2b2b] sm:pl-[7vw]">
          <span className="belay-hero-line belay-hero-line-1 block">Stay</span>
          <span className="belay-hero-line belay-hero-line-2 block pl-[5vw] sm:pl-[4.5vw]">
            above
          </span>
          <span className="belay-hero-line belay-hero-line-3 block pl-[10vw] sm:pl-[9vw]">
            one
          </span>
        </h1>
      </div>

      <div className="belay-hero-fade mx-auto flex w-full max-w-[1320px] flex-col justify-between gap-8 sm:flex-row sm:items-end">
        <a
          href="#walkthrough"
          className="hidden text-[13px] font-medium tracking-[-0.01em] text-[#6e6e6e] transition-colors hover:text-[#2b2b2b] sm:inline-block"
        >
          Scroll
        </a>

        <div className="max-w-sm space-y-5 sm:mr-[6vw]">
          <p className="text-[19px] leading-[1.25] tracking-[-0.02em] text-[#2b2b2b] sm:text-[22px]">
            Automated pre-liquidation protection for Aave V3 borrowers on
            Avalanche.
          </p>
          <div className="flex flex-wrap items-center gap-6 text-[14px]">
            <Link href="/app" className="belay-link">
              Launch App
            </Link>
            <a
              href="#walkthrough"
              className="belay-link text-[#6e6e6e] hover:text-[#2b2b2b]"
            >
              See how it works
            </a>
          </div>
        </div>
      </div>
    </section>
  );
}
