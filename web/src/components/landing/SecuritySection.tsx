import { fujiConfig } from "@/config/abis";
import { getAddressUrl, shortenAddress } from "@/lib/format";
import { WordFillText } from "@/components/motion/WordFillText";
import { Reveal } from "@/components/motion/Reveal";

const GUARANTEES = [
  {
    code: "01",
    title: "No admin",
    description:
      "No owner, no pause switch, no upgrade proxy. Treasury and fee are immutable.",
  },
  {
    code: "02",
    title: "Zero custody",
    description:
      "Collateral moves from borrower to keeper in one atomic transaction. Contract holds zero balance.",
  },
  {
    code: "03",
    title: "Hard approval cap",
    description:
      "Never takes more than your aWAVAX approval or per-rescue seize cap. Revoke any time.",
  },
  {
    code: "04",
    title: "Target-bounded",
    description:
      "Every rescue must raise health factor and stop within 1% of your target.",
  },
  {
    code: "05",
    title: "Actual repayment math",
    description:
      "Seized collateral is computed from what Aave actually repaid, never from keeper input.",
  },
  {
    code: "06",
    title: "Aave Chainlink oracle",
    description:
      "Uses the same Chainlink AVAX/USD oracle Aave liquidations use. No extra price feed.",
  },
] as const;

export function SecuritySection() {
  return (
    <section
      id="security"
      className="relative z-10 scroll-mt-20 border-t border-[#d5d5d5] bg-[#f7f7f7] px-5 py-24 sm:px-10 sm:py-36"
    >
      <div className="mx-auto max-w-[1320px]">
        <div className="mx-auto max-w-4xl space-y-5 text-center">
          <p className="text-[13px] font-medium tracking-[-0.01em] text-[#6e6e6e]">
            Security &amp; guarantees
          </p>
          <WordFillText
            as="h2"
            text="No owner, no proxy, zero custody. Every rescue is bounded on chain."
            className="text-[clamp(1.85rem,3.6vw,3.4rem)] font-medium leading-[1.02] tracking-[-0.04em]"
          />
        </div>

        <div className="mt-16 grid grid-cols-1 border-t border-l border-[#d5d5d5] sm:grid-cols-2 lg:grid-cols-3">
          {GUARANTEES.map((item, idx) => (
            <Reveal key={item.code} delay={idx * 60}>
              <div className="group flex h-full flex-col justify-between border-r border-b border-[#d5d5d5] bg-[#f2f2f2] p-7 transition-colors duration-500 hover:bg-white sm:p-8">
                <span
                  aria-hidden="true"
                  className="h-1.5 w-1.5 bg-[#d5d5d5] transition-colors duration-300 group-hover:bg-[#e41613]"
                />
                <div className="mt-10 space-y-2">
                  <h3 className="text-[18px] font-medium tracking-[-0.02em] text-[#2b2b2b]">
                    {item.title}
                  </h3>
                  <p className="text-[14px] leading-relaxed text-[#555555]">
                    {item.description}
                  </p>
                </div>
              </div>
            </Reveal>
          ))}
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-between gap-4 text-[13px] text-[#6e6e6e]">
          <p>
            Contracts{" "}
            <a
              href={getAddressUrl(fujiConfig.belay)}
              target="_blank"
              rel="noopener noreferrer"
              className="font-mono text-[12px] text-[#2b2b2b] underline decoration-[#d5d5d5] underline-offset-4 transition-colors hover:decoration-[#e41613]"
            >
              Belay {shortenAddress(fujiConfig.belay)}
            </a>{" "}
            ·{" "}
            <a
              href={getAddressUrl(fujiConfig.flashRescue)}
              target="_blank"
              rel="noopener noreferrer"
              className="font-mono text-[12px] text-[#2b2b2b] underline decoration-[#d5d5d5] underline-offset-4 transition-colors hover:decoration-[#e41613]"
            >
              FlashRescue {shortenAddress(fujiConfig.flashRescue)}
            </a>{" "}
            verified · 28 Fuji fork tests · Aave V3 + LFJ V2.2
          </p>
          <a
            href="https://github.com/SmtDcs/belay#81-security-and-risks"
            target="_blank"
            rel="noopener noreferrer"
            className="belay-link text-[13px]"
          >
            Security notes ↗
          </a>
        </div>
      </div>
    </section>
  );
}
