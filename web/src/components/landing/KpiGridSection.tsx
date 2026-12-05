import Link from "next/link";
import { Reveal } from "@/components/motion/Reveal";

interface KpiItem {
  value: string;
  label: string;
  detail: string;
}

const COL_ONE: readonly KpiItem[] = [
  {
    value: "0.5–2%",
    label: "Keeper rescue reward",
    detail: "Scales linearly from trigger to HF 1.00",
  },
  {
    value: "5–9%",
    label: "Aave liquidation penalty avoided",
    detail: "5% Fuji / WETH.e · 9% Avalanche mainnet WAVAX",
  },
  {
    value: "1.45",
    label: "Fuji health factor after rescue",
    detail: "Recovered from 1.09 with $0 keeper USDC via LFJ V2.2",
  },
];

const COL_TWO: readonly KpiItem[] = [
  {
    value: "$110M",
    label: "Active Aave V3 loans on Avalanche",
    detail: "Unprotected by automated tools today",
  },
  {
    value: "0",
    label: "Admin keys, proxies, or custody",
    detail: "Permissionless contracts verified on Routescan (Snowtrace)",
  },
  {
    value: "10%",
    label: "Treasury share of keeper bonus",
    detail: "Immutable protocol fee on successful rescues",
  },
];

function KpiCard({ item, delay }: { item: KpiItem; delay: number }) {
  return (
    <Reveal delay={delay}>
      <div className="flex min-h-[240px] flex-col justify-between border border-[#d5d5d5] bg-white p-6 transition-colors duration-500 hover:bg-[#f7f7f7] sm:min-h-[300px] sm:p-7">
        <p className="font-serif text-[clamp(3.25rem,5vw,4.75rem)] leading-[0.95] tracking-[-0.04em] text-[#e41613] tabular-nums">
          {item.value}
        </p>
        <div className="space-y-1.5">
          <p className="text-[17px] font-medium leading-[1.25] tracking-[-0.02em] text-[#2b2b2b] sm:text-[18px]">
            {item.label}
          </p>
          <p className="text-[13px] leading-snug text-[#6e6e6e]">
            {item.detail}
          </p>
        </div>
      </div>
    </Reveal>
  );
}

export function KpiGridSection() {
  return (
    <section className="relative z-10 border-t border-[#d5d5d5]/70 bg-white px-5 py-24 sm:px-10 sm:py-36">
      <div className="mx-auto grid max-w-[1320px] grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-16">
        <div className="self-start space-y-6 lg:sticky lg:top-32 lg:col-span-4">
          <p className="text-[20px] leading-[1.28] tracking-[-0.02em] text-[#2b2b2b] sm:text-[23px]">
            When an Aave position falls below 1.00, liquidators take collateral
            with a 5–9% penalty. Belay lets borrowers set a trigger so
            permissionless keepers step in earlier at a fraction of the cost.
          </p>
          <div>
            <Link href="/app" className="belay-link text-[14px]">
              Launch App
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-0 lg:col-span-8">
          <div className="flex flex-col space-y-4 sm:space-y-0 sm:[&>*:not(:first-child)]:-mt-px">
            {COL_ONE.map((item, idx) => (
              <KpiCard key={item.label} item={item} delay={idx * 70} />
            ))}
          </div>

          <div className="flex flex-col space-y-4 sm:mt-24 sm:space-y-0 sm:-ml-px sm:[&>*:not(:first-child)]:-mt-px">
            {COL_TWO.map((item, idx) => (
              <KpiCard key={item.label} item={item} delay={idx * 70 + 100} />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
