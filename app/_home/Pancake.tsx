/** The logo: a pancake stack with syrup and butter (same art as app/icon.svg). */
export function Pancake({ size = 40, className }: { size?: number; className?: string }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <rect x="4" y="43" width="56" height="17" rx="8.5" fill="#b8671f" />
      <rect x="4" y="43" width="56" height="11" rx="5.5" fill="#e9a94b" />
      <rect x="4" y="28" width="56" height="17" rx="8.5" fill="#b8671f" />
      <rect x="4" y="28" width="56" height="11" rx="5.5" fill="#e9a94b" />
      <rect x="4" y="13" width="56" height="19" rx="9.5" fill="#b8671f" />
      <ellipse cx="32" cy="18" rx="28" ry="12" fill="#f5c469" />
      <path d="M13 17c0-5 8-8 19-8s19 3 19 8c0 3-1 4-1 7v11a4 4 0 0 1-8 0v-7c0-3-5-3-5 0v17a4.5 4.5 0 0 1-9 0V28c0-3-4-3-4-1v3a4 4 0 0 1-8 0v-6c0-3-3-4-3-7z" fill="#7a3510" />
      <path d="M32 6l12 5.5v5L32 22l-12-5.5v-5z" fill="#f0cf3c" />
      <path d="M32 6l12 5.5L32 17l-12-5.5z" fill="#fff08a" />
    </svg>
  );
}
