export function csvEncode(
  rows: Record<string, unknown>[],
  fields = Object.keys(rows[0] ?? {}),
): string {
  const cell = (v: unknown) => {
    const s = v === null || v === undefined ? "" : String(v);
    return /[",\r\n]/.test(s) ? '"' + s.replaceAll('"', '""') + '"' : s;
  };
  return (
    [fields, ...rows.map((r) => fields.map((k) => r[k]))]
      .map((row) => row.map(cell).join(","))
      .join("\r\n") + "\r\n"
  );
}
