// Home shelf rules (brief P2-6): a shelf with fewer than `min` playable items
// is hidden, and no item appears in more than two shelves on one screen.
// Shelves are processed in order, so earlier shelves keep their items.
export function arrange(
  shelves,
  { min = 6, maxPerItem = 2, playable = (t) => t != null } = {},
) {
  const used = new Map();
  const out = [];
  for (const shelf of shelves) {
    const items = shelf.items.filter(
      (t) => playable(t) && (used.get(t.id) || 0) < maxPerItem,
    );
    const unique = [...new Map(items.map((t) => [t.id, t])).values()];
    if (unique.length < (shelf.min ?? min)) continue;
    for (const t of unique) used.set(t.id, (used.get(t.id) || 0) + 1);
    out.push({ ...shelf, items: unique });
  }
  return out;
}
