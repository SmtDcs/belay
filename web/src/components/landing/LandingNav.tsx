import Link from "next/link";

const NAV_LINKS = [
  { href: "#film", label: "Walkthrough", external: false },
  { href: "#how", label: "How", external: false },
  { href: "#safety", label: "Safety", external: false },
  {
    href: "https://github.com/SmtDcs/rescuebid",
    label: "GitHub",
    external: true,
  },
] as const;

export function LandingNav() {
  return (
    <header className="sticky top-0 z-20 border-b border-zinc-800/80 bg-[#07090d]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="flex shrink-0 items-center gap-2.5 rounded-lg transition hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-500 motion-reduce:transition-none"
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-rose-500/30 bg-rose-500/10 text-rose-400">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              className="h-4 w-4"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M12 3l7 3v5c0 4.97-3.05 9.15-7 10.5C8.05 20.15 5 15.97 5 11V6l7-3z"
              />
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M9.5 12.2l1.8 1.8 3.4-3.8"
              />
            </svg>
          </div>
          <span className="text-base font-semibold tracking-tight text-zinc-50 sm:text-lg">
            Belay
          </span>
        </Link>

        <nav
          aria-label="Primary"
          className="hidden items-center gap-6 text-sm font-medium text-zinc-300 sm:flex"
        >
          {NAV_LINKS.map((item) =>
            item.external ? (
              <a
                key={item.label}
                href={item.href}
                target="_blank"
                rel="noopener noreferrer"
                className="transition hover:text-white motion-reduce:transition-none"
              >
                {item.label}
              </a>
            ) : (
              <a
                key={item.label}
                href={item.href}
                className="transition hover:text-white motion-reduce:transition-none"
              >
                {item.label}
              </a>
            ),
          )}
        </nav>

        <div className="shrink-0">
          <Link
            href="/app"
            className="inline-flex items-center justify-center rounded-lg bg-rose-600 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-rose-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-500 motion-reduce:transition-none"
          >
            Open app
          </Link>
        </div>
      </div>
    </header>
  );
}
