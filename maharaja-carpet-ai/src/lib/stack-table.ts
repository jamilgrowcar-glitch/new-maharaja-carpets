import type { CSSProperties } from "react";

/**
 * Column names for a `.stack-table` (see globals.css). When there is no room for all columns,
 * each row turns into a small card and these names appear above the values.
 * Use "" for a column that needs no name.
 */
export const stackLabels = (...names: string[]) =>
  Object.fromEntries(names.map((n, i) => [`--c${i + 1}`, n ? JSON.stringify(n) : "none"])) as CSSProperties;
