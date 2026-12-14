export function LogoMark({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 512 512" aria-hidden="true" className={className}>
      <defs>
        <linearGradient id="gp-mark-bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#3aa62b" />
          <stop offset="1" stopColor="#1d5a15" />
        </linearGradient>
      </defs>
      <rect width="512" height="512" rx="116" fill="url(#gp-mark-bg)" />
      <ellipse cx="248" cy="398" rx="132" ry="30" fill="#143b0f" opacity="0.55" />
      <rect x="200" y="96" width="30" height="306" rx="15" fill="#ffffff" />
      <path d="M228 104 L372 160 L228 216 Z" fill="#fcef48" stroke="#fcef48" strokeWidth="14" strokeLinejoin="round" />
      <circle cx="334" cy="370" r="30" fill="#ffffff" />
    </svg>
  );
}

export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <LogoMark className="h-8 w-8 shrink-0" />
      <span className="font-display text-xl font-bold tracking-tight">
        Golf<span className="text-brand-500">Personalities</span>
      </span>
    </span>
  );
}
