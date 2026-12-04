import { WordFillText } from "@/components/motion/WordFillText";

export function MechanismIntro() {
  return (
    <section className="relative z-10 bg-white px-5 py-24 sm:px-10 sm:py-36">
      <div className="mx-auto max-w-4xl space-y-5 text-center">
        <p className="text-[13px] font-medium tracking-[-0.01em] text-[#6e6e6e]">
          How it works
        </p>
        <WordFillText
          as="h2"
          text="Four stages from open loan to on-chain rescue, bounded strictly by the borrower's rule"
          className="text-[clamp(1.85rem,3.6vw,3.4rem)] font-medium leading-[1.02] tracking-[-0.04em]"
        />
      </div>
    </section>
  );
}
