/** Text and attribute values in XML */
export const escapeXml = (value: unknown) =>
  String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[c]!)

/** `<g:name>value</g:name>`, or nothing for an empty value */
export const g = (name: string, value: unknown) => (value === undefined || value === null || value === "" ? "" : `<g:${name}>${escapeXml(value)}</g:${name}>`)

/** "12000.00 IDR" */
export const money = (m: { amount: number; currency: string }) => `${m.amount.toFixed(2)} ${m.currency}`
