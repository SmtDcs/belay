export function Footer() {
  return (
    <footer className="mt-auto border-t border-zinc-800/80 bg-[#07090d]">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-5 text-xs text-zinc-400 sm:px-6">
        <p>Built for the 4Vision × Team1 Türkiye DeFi Hackathon</p>
        <a
          href="https://github.com/SmtDcs/rescuebid"
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-zinc-300 underline decoration-zinc-700 underline-offset-2 transition hover:text-white"
        >
          github.com/SmtDcs/rescuebid ↗
        </a>
      </div>
    </footer>
  );
}
