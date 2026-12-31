/**
 * Two-dimensional neighbours for a grid that is laid out row by row.
 *
 * The store only knows a flat, sectioned list. The grid is the page's own
 * layout, so it computes which cell sits left, right, above or below.
 */

export const COLUMNS = 8;

export type Arrow = "ArrowLeft" | "ArrowRight" | "ArrowUp" | "ArrowDown";

export type Rows = readonly (readonly string[])[];

export function isArrow(key: string): key is Arrow {
  return key === "ArrowLeft" || key === "ArrowRight" || key === "ArrowUp" || key === "ArrowDown";
}

/** Each section starts a new row, exactly as the CSS grid per section does. */
export function toRows(
  sections: readonly { readonly items: readonly { readonly id: string }[] }[],
  columns = COLUMNS,
): Rows {
  const rows: string[][] = [];
  for (const section of sections) {
    for (let at = 0; at < section.items.length; at += columns) {
      rows.push(section.items.slice(at, at + columns).map((item) => item.id));
    }
  }
  return rows;
}

export interface Step {
  readonly id: string;
  /** Column to return to when moving through shorter rows. */
  readonly column: number;
}

/**
 * Left and right walk the reading order and wrap to the neighbouring row. Up and
 * down keep the column, clamped to the shorter row, and remember it through
 * `goal` so a trip over a short row comes back to where it started.
 */
export function step(
  rows: Rows,
  from: string | null,
  arrow: Arrow,
  goal: { readonly id: string; readonly column: number } | null,
): Step | null {
  const first = rows[0]?.[0];
  if (first == null) return null;
  const at = from == null ? null : locate(rows, from);
  if (at == null) return { id: first, column: 0 };
  const row = rows[at.row] ?? [];

  if (arrow === "ArrowLeft" || arrow === "ArrowRight") {
    const delta = arrow === "ArrowLeft" ? -1 : 1;
    const column = at.column + delta;
    if (column >= 0 && column < row.length) return pick(rows, at.row, column);
    const nextRow = rows[at.row + delta];
    if (nextRow == null) return pick(rows, at.row, at.column);
    return pick(rows, at.row + delta, delta === 1 ? 0 : nextRow.length - 1);
  }

  const targetRow = at.row + (arrow === "ArrowUp" ? -1 : 1);
  const target = rows[targetRow];
  if (target == null) return pick(rows, at.row, at.column);
  const wanted = goal != null && goal.id === from ? goal.column : at.column;
  const cell = pick(rows, targetRow, Math.min(wanted, target.length - 1));
  return cell == null ? null : { id: cell.id, column: wanted };
}

function locate(rows: Rows, id: string): { row: number; column: number } | null {
  for (let row = 0; row < rows.length; row += 1) {
    const column = rows[row]?.indexOf(id) ?? -1;
    if (column >= 0) return { row, column };
  }
  return null;
}

function pick(rows: Rows, row: number, column: number): Step | null {
  const id = rows[row]?.[column];
  return id == null ? null : { id, column };
}
