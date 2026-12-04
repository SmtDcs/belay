"use client";

const STEPS = [
  {
    number: "01",
    title: "Set your rule.",
    description:
      "Pick when a rescue may start (trigger) and where it must leave you (target).",
  },
  {
    number: "02",
    title: "Cap what can be taken.",
    description:
      "Approve a limited amount of aWAVAX. Never unlimited, revocable any time.",
  },
  {
    number: "03",
    title: "Keepers rescue.",
    description:
      "The keeper's bonus starts at your minimum and grows toward your maximum as your health factor falls.",
  },
] as const;

export function AppIntro({
  compact,
  showPreviewButton,
  onEnablePreview,
}: {
  compact: boolean;
  showPreviewButton: boolean;
  onEnablePreview: () => void;
}) {
  if (compact) {
    return (
      <section className="border border-[#d5d5d5] bg-[#f7f7f7] p-4 sm:px-5 sm:py-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h1 className="font-serif text-xl leading-tight tracking-[-0.02em] text-[#2b2b2b] sm:text-2xl">
            Get rescued at 2%, not liquidated at 5%.
          </h1>
          <a
            href="#history"
            className="text-xs font-medium text-[#2b2b2b] underline decoration-[#d5d5d5] underline-offset-4 transition-colors hover:decoration-[#e41613]"
          >
            See a real rescue on Fuji ↓
          </a>
        </div>

        <div className="mt-3 grid grid-cols-1 gap-3 border-t border-[#d5d5d5] pt-3 sm:grid-cols-3">
          {STEPS.map((step) => (
            <div key={step.number} className="flex items-start gap-2 text-xs">
              <span className="font-mono text-[11px] font-semibold text-[#e41613]">
                {step.number}
              </span>
              <p className="leading-snug text-[#6e6e6e]">
                <span className="font-medium text-[#2b2b2b]">{step.title}</span>{" "}
                {step.description}
              </p>
            </div>
          ))}
        </div>
      </section>
    );
  }

  return (
    <section className="border border-[#d5d5d5] bg-white p-5 sm:p-6">
      <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#6e6e6e]">
        PRE-LIQUIDATION PROTECTION · AAVE V3 · AVALANCHE FUJI
      </p>

      <h1 className="mt-2 font-serif text-3xl leading-[1.08] tracking-[-0.02em] text-[#2b2b2b] sm:text-4xl">
        Get rescued at 2%, not liquidated at 5%.
      </h1>

      <p className="mt-3 max-w-3xl text-sm leading-relaxed text-[#6e6e6e]">
        When your Aave health factor falls to a level you choose, any keeper can
        repay part of your USDC debt and take a small, capped slice of your
        aWAVAX in return. Your position goes back to a safe health factor before
        Aave&apos;s liquidators can touch it.
      </p>

      <div className="mt-5 grid grid-cols-1 divide-y divide-[#d5d5d5] border border-[#d5d5d5] bg-[#f7f7f7] sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        {STEPS.map((step) => (
          <div key={step.number} className="p-4">
            <div className="flex items-baseline gap-2">
              <span className="font-mono text-[11px] font-semibold text-[#e41613]">
                {step.number}
              </span>
              <h2 className="text-xs font-medium text-[#2b2b2b]">
                {step.title}
              </h2>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-[#6e6e6e]">
              {step.description}
            </p>
          </div>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-4 text-xs">
        <a
          href="#history"
          className="font-medium text-[#2b2b2b] underline decoration-[#d5d5d5] underline-offset-4 transition-colors hover:decoration-[#e41613]"
        >
          See a real rescue on Fuji ↓
        </a>
        {showPreviewButton && (
          <button
            type="button"
            onClick={onEnablePreview}
            className="border border-[#2b2b2b] bg-white px-3 py-1.5 font-medium text-[#2b2b2b] transition-colors hover:bg-[#f2f2f2]"
          >
            Preview demo borrower
          </button>
        )}
      </div>
    </section>
  );
}
