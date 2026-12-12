/** One CSV field (RFC 4180): quoted when it holds anything but plain word characters, inner quotes doubled */
export const csvField = (value: unknown) => {
  const s = value === undefined || value === null ? "" : String(value)
  return /^[A-Za-z0-9_.:/-]*$/.test(s) ? s : `"${s.replace(/"/g, '""')}"`
}

/** A CSV file: one header row, one row per record, "\n" between rows and at the end */
export const csv = (columns: string[], rows: Record<string, unknown>[]) =>
  [columns.join(","), ...rows.map((r) => columns.map((c) => csvField(r[c])).join(","))].join("\n") + "\n"
