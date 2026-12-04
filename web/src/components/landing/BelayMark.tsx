export function BelayMark({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      {/* Alpine peak silhouette */}
      <path
        d="M2.5 19.5L9.8 5.5L14.2 13L16.8 9.2L21.5 19.5H2.5Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="miter"
      />
      {/* Belay anchor & safety line */}
      <line
        x1="9.8"
        y1="5.5"
        x2="9.8"
        y2="19.5"
        stroke="#e41613"
        strokeWidth="1.6"
        className="transition-opacity duration-300 group-hover:opacity-100"
      />
      <circle cx="9.8" cy="5.5" r="1.6" fill="#e41613" />
    </svg>
  );
}
