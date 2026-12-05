export function table(header: string[], rows: string[][]): string {
  const widths = header.map((it, column) =>
    Math.max(it.length, ...rows.map((row) => row[column]?.length ?? 0)),
  );
  return [header, ...rows].map((row) => line(row, widths)).join("\n");
}

function line(cells: string[], widths: number[]): string {
  return cells
    .map((it, column) => it.padEnd(widths[column] ?? 0))
    .join("  ")
    .trimEnd();
}
