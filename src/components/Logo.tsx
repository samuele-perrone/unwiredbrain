export function Logo({ className = "w-7 h-7" }: { className?: string }) {
  return (
    <svg viewBox="0 0 200 200" className={className} aria-hidden="true">
      <circle cx="100" cy="100" r="96" fill="none" stroke="currentColor" strokeWidth="7" />
      <path
        d="M10 131 H60 q6 0 6 6 V156 M77 156 V137 q0 -6 6 -6 H118 q6 0 6 6 V156 M135 156 V137 q0 -6 6 -6 H190"
        fill="none"
        stroke="currentColor"
        strokeWidth="7"
        strokeLinejoin="round"
      />
      <rect x="54" y="154" width="34" height="46" rx="2" fill="currentColor" />
      <rect x="113" y="154" width="34" height="46" rx="2" fill="currentColor" />
    </svg>
  );
}

export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <span className={`font-display font-light leading-[0.9] ${className}`}>
      unwired
      <br />
      brain
    </span>
  );
}
