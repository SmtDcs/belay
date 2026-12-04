import Link from "next/link";
import { WordFillText } from "@/components/motion/WordFillText";

export function LandingFooter() {
  return (
    <footer className="relative z-10 mt-auto border-t border-[#d5d5d5] bg-[#f2f2f2] px-5 pt-24 pb-8 sm:px-12 sm:pt-32">
      <div className="mx-auto flex max-w-3xl flex-col items-center space-y-8 text-center">
        <WordFillText
          as="h2"
          text="Keep your Aave position open on Avalanche Fuji."
          className="text-[clamp(2rem,3.75vw,3.5rem)] font-medium leading-[1.0] tracking-[-0.04em]"
        />

        <div className="flex flex-wrap items-center justify-center gap-6">
          <Link
            href="/app"
            className="rounded-none bg-[#2b2b2b] px-8 py-4 text-[13px] font-medium tracking-[-0.01em] text-white transition-colors duration-300 hover:bg-[#1a1a1a]"
          >
            Launch App
          </Link>
          <a
            href="https://github.com/SmtDcs/rescuebid"
            target="_blank"
            rel="noopener noreferrer"
            className="belay-link text-[14px]"
          >
            GitHub
          </a>
        </div>

        {/* 36x36 hairline icon tiles matching Tresmares footer */}
        <div className="flex items-center gap-3 pt-4">
          <a
            href="https://github.com/SmtDcs/rescuebid"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="GitHub repository"
            className="flex h-9 w-9 items-center justify-center border border-[#d5d5d5] text-[#2b2b2b] transition-colors duration-300 hover:border-transparent hover:bg-[#2b2b2b]/[0.05]"
          >
            <svg viewBox="0 0 24 24" fill="currentColor" className="h-4 w-4">
              <path d="M12 2C6.48 2 2 6.58 2 12.23c0 4.52 2.87 8.35 6.84 9.7.5.1.68-.22.68-.49 0-.24-.01-.89-.01-1.74-2.78.62-3.37-1.37-3.37-1.37-.45-1.18-1.11-1.49-1.11-1.49-.91-.64.07-.63.07-.63 1 .07 1.53 1.06 1.53 1.06.89 1.56 2.34 1.11 2.91.85.09-.66.35-1.11.63-1.36-2.22-.26-4.56-1.14-4.56-5.06 0-1.12.39-2.03 1.03-2.75-.1-.26-.45-1.3.1-2.71 0 0 .84-.27 2.75 1.05A9.35 9.35 0 0 1 12 6.96c.85 0 1.71.12 2.51.35 1.91-1.32 2.75-1.05 2.75-1.05.55 1.41.2 2.45.1 2.71.64.72 1.03 1.63 1.03 2.75 0 3.93-2.34 4.8-4.57 5.05.36.32.68.94.68 1.9 0 1.37-.01 2.48-.01 2.81 0 .27.18.6.69.49A10.22 10.22 0 0 0 22 12.23C22 6.58 17.52 2 12 2Z" />
            </svg>
          </a>
          <a
            href="https://testnet.snowtrace.io/address/0x28a8e7c3a02649dc466fea66c1b6f755b417f6b4"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Snowtrace contract"
            className="flex h-9 w-9 items-center justify-center border border-[#d5d5d5] text-[#2b2b2b] transition-colors duration-300 hover:border-transparent hover:bg-[#2b2b2b]/[0.05]"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              className="h-4 w-4"
            >
              <path d="M7 17L17 7M9 7h8v8" />
            </svg>
          </a>
        </div>
      </div>

      <div className="mx-auto mt-20 flex max-w-[1320px] flex-col items-center justify-between gap-4 border-t border-[#d5d5d5] pt-6 text-[11px] text-[#6e6e6e] sm:flex-row">
        <div className="flex flex-wrap items-center gap-6">
          <Link href="/app" className="transition-colors hover:text-[#2b2b2b]">
            App
          </Link>
          <a
            href="https://testnet.snowtrace.io/address/0x28a8e7c3a02649dc466fea66c1b6f755b417f6b4"
            target="_blank"
            rel="noopener noreferrer"
            className="transition-colors hover:text-[#2b2b2b]"
          >
            RescueBid
          </a>
          <a
            href="https://testnet.snowtrace.io/address/0xa1f0cdf04082ba9d7b7cc6767bb24208604b97ac"
            target="_blank"
            rel="noopener noreferrer"
            className="transition-colors hover:text-[#2b2b2b]"
          >
            FlashRescue
          </a>
          <a
            href="https://github.com/SmtDcs/rescuebid"
            target="_blank"
            rel="noopener noreferrer"
            className="transition-colors hover:text-[#2b2b2b]"
          >
            GitHub
          </a>
          <a
            href="https://github.com/SmtDcs/rescuebid/blob/main/LICENSE"
            target="_blank"
            rel="noopener noreferrer"
            className="transition-colors hover:text-[#2b2b2b]"
          >
            MIT License
          </a>
        </div>
        <p>Belay · Avalanche Fuji · Aave V3 · LFJ V2.2</p>
      </div>
    </footer>
  );
}
