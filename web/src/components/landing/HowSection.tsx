const STEPS = [
  {
    number: "01",
    title: "Approve a cap",
    description:
      "Let RescueBid move a limited amount of your aWAVAX. Revoke any time.",
  },
  {
    number: "02",
    title: "Set your rule",
    description: "Trigger (e.g. 1.20), target (e.g. 1.45), reward (0.5–2%).",
  },
  {
    number: "03",
    title: "Keepers race",
    description:
      "The reward rises as your health factor falls, so the first keeper acts early.",
  },
] as const;

export function HowSection() {
  return (
    <section
      id="how"
      className="scroll-mt-20 border-t border-zinc-800/70 py-20 sm:py-24"
    >
      <div className="mx-auto max-w-6xl space-y-10 px-4 sm:px-6">
        <div className="space-y-2.5">
          <p className="font-mono text-xs font-medium uppercase tracking-wider text-rose-400">
            HOW IT WORKS
          </p>
          <h2 className="text-2xl font-semibold tracking-tight text-zinc-50 sm:text-3xl">
            Three steps. You set the limits.
          </h2>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
          {STEPS.map((step) => (
            <div
              key={step.number}
              className="rounded-2xl border border-zinc-800 bg-zinc-900/40 p-6"
            >
              <p className="font-mono text-xs font-medium tabular-nums text-zinc-400">
                {step.number}
              </p>
              <h3 className="mt-3 text-lg font-semibold text-zinc-100">
                {step.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-zinc-300">
                {step.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
