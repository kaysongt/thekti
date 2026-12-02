export type MarkingItem = { key: string; label: string; max: number };

/** Use the published question weights and essay criteria for this exact paper. */
export function markingItems(markdown: string): MarkingItem[] {
  const short = markdown.match(/^## Section B\b([\s\S]*?)(?=^## )/m)?.[1];
  const essayStart = markdown.search(/^## Section C[^\n]*Essay\b/m);
  const essay = essayStart < 0 ? "" : markdown.slice(essayStart).split(/\n## /, 1)[0];
  if (!short || !essay || markdown.includes("[FROM BOOK]")) return [];
  const max = Number(short.match(/(\d+) points each/i)?.[1]);
  const questions = [...short.matchAll(/^\*\*(B\d+)\.\*\*/gm)].map(([, key]) => ({ key, label: key, max }));
  const criteria = [...essay.matchAll(/^\|\s*([^|\n]+?)\s*\|\s*(\d+)\s*\|\s*$/gm)].map(([, label, points], i) => ({
    key: `essay-${i + 1}`, label: label.trim(), max: Number(points),
  }));
  const items = [...questions, ...criteria];
  return questions.length && criteria.length && items.every(item => item.max > 0) &&
    items.reduce((sum, item) => sum + item.max, 0) === 60 ? items : [];
}

export function markedBreakdown(items: MarkingItem[], form: FormData) {
  const lines: string[] = [];
  let total = 0;
  for (const item of items) {
    const entry = form.get(`mark-${item.key}`);
    if (typeof entry !== "string" || !/^\d+$/.test(entry) || Number(entry) > item.max) return null;
    total += Number(entry);
    lines.push(`${item.label}: ${entry}/${item.max}`);
  }
  return { total, description: lines.join("\n") };
}
