const SAFETY_ITEMS = [
  {
    title: "No admin",
    description: "No owner, no pause, no upgrades.",
  },
  {
    title: "Holds nothing",
    description:
      "Collateral goes from your position to the keeper in one transaction.",
  },
  {
    title: "Capped",
    description: "Never more than your approval and per-rescue cap.",
  },
  {
    title: "Only helps",
    description:
      "Every rescue must raise your health factor and stop at your target.",
  },
  {
    title: "Pays on real repayment",
    description: "Reward is computed from what Aave actually repaid.",
  },
  {
    title: "Aave's prices",
    description: "Same Chainlink oracle Aave uses. No extra price to attack.",
  },
] as const;

export function SafetySection() {
  return (
    <section
      id="safety"
      className="scroll-mt-20 border-t border-zinc-800/70 py-20 sm:py-24"
    >
      <div className="mx-auto max-w-6xl space-y-10 px-4 sm:px-6">
        <div className="space-y-2.5">
          <p className="font-mono text-xs font-medium uppercase tracking-wider text-emerald-400">
            SAFETY
          </p>
          <h2 className="text-2xl font-semibold tracking-tight text-zinc-50 sm:text-3xl">
            Nobody can take more than you allowed.
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {SAFETY_ITEMS.map((item) => (
            <div
              key={item.title}
              className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-5"
            >
              <h3 className="text-base font-semibold text-zinc-100">
                {item.title}
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-zinc-300">
                {item.description}
              </p>
            </div>
          ))}
        </div>

        <p className="font-mono text-xs leading-relaxed text-zinc-300">
          15 fork tests + 3 Aave tests · two AI audit rounds, all findings
          fixed ·{" "}
          <a
            href="https://github.com/SmtDcs/rescuebid#81-security-and-risks"
            target="_blank"
            rel="noopener noreferrer"
            className="text-emerald-400 underline decoration-emerald-500/40 underline-offset-4 transition hover:text-emerald-300"
          >
            Security notes ↗
          </a>
        </p>
      </div>
    </section>
  );
}
