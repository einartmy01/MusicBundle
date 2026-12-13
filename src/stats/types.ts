import type { ComponentType } from 'react';
import type { Settings } from '@/core/settings';
import type { Capability, Play } from '@/core/types';

/** Everything a stat may need besides the plays themselves. */
export interface StatContext {
  /** Capabilities of the whole loaded dataset (not just the filtered slice). */
  capabilities: ReadonlySet<Capability>;
  settings: Settings;
}

/** What the card is showing. Stats with `table: true` render a DataTable when it's 'table'. */
export type StatView = 'chart' | 'table';

/** Grid footprint: one column, two columns, or the full row. */
export type StatSpan = 'normal' | 'wide' | 'full';

/**
 * A dashboard stat. `compute` is pure (plays in, plain data out, no React, no DOM), so it
 * is unit-testable and can move into a Web Worker later. `View` only renders the result.
 */
export interface StatModule<R> {
  /** Unique, kebab-case. Used as React key and (later) in URLs and saved layouts. */
  id: string;
  title: string;
  /** One short line under the title, e.g. "By listening time". */
  description?: string;
  /** Capabilities the dataset must have. Unmet: the card explains what's missing, or is hidden. */
  requires?: readonly Capability[];
  /** What to do when `requires` isn't met. Default 'explain'. Use 'hide' when absence is normal (e.g. no podcasts). */
  whenMissing?: 'explain' | 'hide';
  span?: StatSpan;
  compute: (plays: readonly Play[], ctx: StatContext) => R;
  /** True when the result has nothing to show for the current filters; the card renders an empty state. */
  isEmpty?: (result: R) => boolean;
  /**
   * The View can render a table twin of its chart. The card then shows a Chart/Table switch
   * and passes `view`. Every chart should have one (values readable without hovering).
   */
  table?: boolean;
  View: ComponentType<{ result: R; ctx: StatContext; view: StatView }>;
}

/** Identity helper that keeps compute's return type and View's props in sync. */
export function defineStat<R>(module: StatModule<R>): StatModule<R> {
  return module;
}

/**
 * The registry holds stats with different result types. `any` is confined to this alias:
 * each module is still checked against its own R by defineStat.
 */
export type AnyStatModule = StatModule<any>;
