/**
 * Rows of every grid table in a Markdown document. A row spans several lines
 * and ends at a `+----+` border; each cell's lines are joined by "\n".
 */
export function gridRows(markdown) {
  const rows = [];
  let cells = null;

  for (const line of markdown.split(/\r?\n/)) {
    if (!line.startsWith('|')) {
      if (cells) rows.push(cells);
      cells = null;
      continue;
    }

    const parts = line
      .trim()
      .replace(/^\||\|$/g, '')
      .split(/(?<!\\)\|/)
      .map((part) => part.replace(/\\\|/g, '|').trim());

    cells = cells
      ? cells.map((cell, index) => `${cell}\n${parts[index] ?? ''}`)
      : parts;
  }

  if (cells) rows.push(cells);
  return rows;
}
