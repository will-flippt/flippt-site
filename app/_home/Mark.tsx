/** The logo: a ticket stub with a rising price line, in neon (same art as app/icon.svg). */
export function Mark({ size = 40, className }: { size?: number; className?: string }) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <path d="M10 16h44v10a6 6 0 0 0 0 12v10H10V38a6 6 0 0 0 0-12z" fill="none" stroke="#2ef2ff" strokeWidth="3.5"
        strokeLinejoin="round" />
      <path d="M18 40l9-9 6 5 12-13" fill="none" stroke="#ff2e97" strokeWidth="4" strokeLinecap="round"
        strokeLinejoin="round" />
      <path d="M39 23h6v6" fill="none" stroke="#ff2e97" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
