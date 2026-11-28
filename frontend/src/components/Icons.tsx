import type { Row } from "../api";

type P = { className?: string; size?: number };

export function BundleIcon({ className, size = 22 }: P) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <rect x="3" y="13" width="18" height="6" rx="1.5" fill="currentColor" opacity=".55" />
      <rect x="4" y="8" width="16" height="6" rx="1.5" fill="currentColor" opacity=".8" />
      <rect x="5" y="3.5" width="14" height="5.5" rx="1.5" fill="currentColor" />
      <path d="M12 3.5v15.5" stroke="var(--gold)" strokeWidth="1.6" strokeDasharray="1.6 1.4" />
    </svg>
  );
}

export function NoteIcon({ className, size = 22 }: P) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <rect x="2" y="6" width="20" height="12" rx="2" fill="currentColor" />
      <circle cx="12" cy="12" r="3.4" fill="var(--paper)" opacity=".9" />
      <path d="M10.6 10.6h2.8M10.6 11.9h2.8M11.2 10.6c1.6 0 1.6 2.6 0 2.6l1.9 1.6" stroke="currentColor" strokeWidth=".9" fill="none" strokeLinecap="round" />
    </svg>
  );
}

export function ThreadIcon({ className, size = 22 }: P) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <rect x="6" y="3" width="12" height="2.6" rx="1" fill="currentColor" />
      <rect x="6" y="18.4" width="12" height="2.6" rx="1" fill="currentColor" />
      <rect x="7.6" y="5.6" width="8.8" height="12.8" fill="currentColor" opacity=".55" />
      <path d="M7.6 8h8.8M7.6 10.4h8.8M7.6 12.8h8.8M7.6 15.2h8.8" stroke="var(--gold)" strokeWidth="1.1" />
      <path d="M16.4 14c3 0 4 2 3.4 4.4" stroke="currentColor" strokeWidth="1.2" fill="none" strokeLinecap="round" />
    </svg>
  );
}

export function RowIcon({ type, size }: { type: Row["type"]; size?: number }) {
  if (type === "delivery") return <BundleIcon size={size} />;
  if (type === "payment") return <NoteIcon size={size} />;
  return <ThreadIcon size={size} />;
}

export function MicIcon({ size = 40 }: P) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <rect x="8.5" y="2.5" width="7" height="12" rx="3.5" fill="currentColor" />
      <path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5v3.5M8.5 21h7" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinecap="round" />
    </svg>
  );
}

export function StopIcon({ size = 34 }: P) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <rect x="6" y="6" width="12" height="12" rx="2.5" fill="currentColor" />
    </svg>
  );
}

export function CheckIcon({ size = 18, className }: P) {
  return (
    <svg className={className} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path className="check-path" d="M5 12.5l4.5 4.5L19 7.5" stroke="currentColor" strokeWidth="3" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function PlayIcon({ size = 16 }: P) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M7 4.5v15l12.5-7.5z" fill="currentColor" />
    </svg>
  );
}

export function Spinner({ size = 18 }: P) {
  return (
    <svg className="spinner" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="3" fill="none" strokeDasharray="40 20" strokeLinecap="round" />
    </svg>
  );
}

export function LockIcon({ size = 30 }: P) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <rect x="5" y="10.5" width="14" height="10" rx="2.5" fill="currentColor" />
      <path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" />
    </svg>
  );
}
