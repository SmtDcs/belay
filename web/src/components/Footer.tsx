export function Footer() {
  return (
    <footer className="mt-auto border-t border-[#d5d5d5] bg-[#f2f2f2]">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-5 text-xs text-[#6e6e6e] sm:px-6">
        <p>Belay · Avalanche Fuji</p>
        <a
          href="https://github.com/SmtDcs/rescuebid"
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-[#2b2b2b] underline decoration-[#d5d5d5] underline-offset-4 transition-colors hover:decoration-[#e41613]"
        >
          github.com/SmtDcs/rescuebid ↗
        </a>
      </div>
    </footer>
  );
}
