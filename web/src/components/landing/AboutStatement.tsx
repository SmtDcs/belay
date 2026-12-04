import { WordFillText } from "@/components/motion/WordFillText";

export function AboutStatement() {
  return (
    <section className="relative z-10 px-5 py-28 sm:px-10 sm:py-40">
      <div className="mx-auto max-w-4xl space-y-5 text-center">
        <p className="text-[13px] font-medium tracking-[-0.01em] text-[#6e6e6e]">
          About Belay
        </p>
        <WordFillText
          as="h2"
          text="An open rescue protocol on Avalanche that protects Aave V3 positions before liquidation"
          className="text-[clamp(1.85rem,3.6vw,3.4rem)] font-medium leading-[1.02] tracking-[-0.04em]"
        />
      </div>
    </section>
  );
}
