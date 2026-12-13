import type { ReactNode } from 'react';

/** A row of stat tiles that wraps to fit the card. */
export function KpiRow({ children }: { children: ReactNode }) {
  return <div className="kpi-row">{children}</div>;
}

/**
 * Headline number. Contract: label (sentence case, no colon), value (already formatted,
 * auto-compact), optional sub line in secondary ink.
 */
export function StatTile({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="stat-tile">
      <div className="stat-tile__label">{label}</div>
      <div className="stat-tile__value">{value}</div>
      {sub && <div className="stat-tile__sub">{sub}</div>}
    </div>
  );
}
