/** Text that starts like a formula is quoted, so a spreadsheet cannot run it. */
export const cell = (v: string | number) => (typeof v === "number" ? String(v) : `"${(/^[=+\-@\t\r]/.test(v) ? `'${v}` : v).replace(/"/g, '""')}"`)
/** Saves rows as a file that Excel opens. The first mark tells Excel that the text is UTF-8. */
export const download = (name: string, rows: (string | number)[][]) => {
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob(["\uFEFF" + rows.map((r) => r.map(cell).join(",")).join("\r\n")], { type: "text/csv" }))
  a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
