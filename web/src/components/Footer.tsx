import Link from "next/link";
import { fujiConfig, isFlashRescueDeployed, isRescueBidDeployed } from "@/config/abis";
import { getAddressUrl } from "@/lib/format";

export function Footer() {
  return (
    <footer className="mt-auto border-t border-[#e5e5e5] bg-white">
      <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-3 px-4 py-5 text-xs text-[#6e6e6e] sm:px-6">
        <p>Belay · Avalanche Fuji · Aave V3 · LFJ V2.2</p>
        <div className="flex flex-wrap items-center gap-4">
          <Link
            href="/"
            className="font-medium text-[#2b2b2b] transition-colors hover:text-[#e41613]"
          >
            Intro
          </Link>
          {isRescueBidDeployed && (
            <a
              href={getAddressUrl(fujiConfig.rescueBid)}
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-[#2b2b2b] underline decoration-[#d5d5d5] underline-offset-4 transition-colors hover:decoration-[#e41613]"
            >
              RescueBid ↗
            </a>
          )}
          {isFlashRescueDeployed && (
            <a
              href={getAddressUrl(fujiConfig.flashRescue)}
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-[#2b2b2b] underline decoration-[#d5d5d5] underline-offset-4 transition-colors hover:decoration-[#e41613]"
            >
              FlashRescue ↗
            </a>
          )}
          <a
            href="https://github.com/SmtDcs/rescuebid"
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-[#2b2b2b] underline decoration-[#d5d5d5] underline-offset-4 transition-colors hover:decoration-[#e41613]"
          >
            GitHub ↗
          </a>
        </div>
      </div>
    </footer>
  );
}
