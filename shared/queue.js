const entry = (id, order, manual = false) => ({
  id,
  uid: crypto.randomUUID(),
  order,
  manual,
});
export function queue(ids = [], index = 0) {
  return {
    items: ids.map((id, i) => entry(id, i)),
    index,
    shuffle: false,
    repeat: 0,
    position: 0,
  };
}
export function edit(q, op, value, rand = Math.random) {
  let { items, index } = q;
  const current = items[index];
  const move = (i) => {
    q.index = i;
    q.position = 0;
    return "load";
  };
  switch (op) {
    case "next":
    case "ended":
      if (!current) return;
      if (op === "ended" && q.repeat === 1) return move(index);
      if (items[index + 1]) return move(index + 1);
      if (q.repeat === 2) return move(0);
      q.position = 0;
      return "stop";
    case "prev":
      if (current) return move(q.position > 4 ? index : Math.max(0, index - 1));
      break;
    case "select":
      if (items[value]) return move(value);
      break;
    case "insert":
    case "append":
      items.splice(
        op === "insert" ? index + 1 : items.length,
        0,
        entry(value, items.length, true),
      );
      if (!current) return "prepare";
      break;
    case "remove":
      if (!items[value]) break;
      items.splice(value, 1);
      if (current === undefined) break;
      if (index === value) {
        q.position = 0;
        q.index = Math.max(0, Math.min(index, items.length - 1));
        return value < items.length ? "load" : "prepare";
      }
      q.index = items.indexOf(current);
      break;
    case "clear":
      items.splice(index + 1);
      break;
    case "up":
    case "down": {
      const to = value + (op === "up" ? -1 : 1);
      if (items[to] && items[value]) {
        items[value].manual = true;
        items.splice(to, 0, ...items.splice(value, 1));
        q.index = items.indexOf(current);
      }
      break;
    }
    case "repeat":
      q.repeat = (q.repeat + 1) % 3;
      break;
    case "shuffle": {
      q.shuffle = !q.shuffle;
      const slots = items
        .map((e, i) => (i > index && !e.manual ? i : -1))
        .filter((i) => i >= 0);
      const pool = slots.map((i) => items[i]).sort((a, b) => a.order - b.order);
      if (q.shuffle)
        for (let i = pool.length - 1; i > 0; i--) {
          const k = Math.floor(rand() * (i + 1));
          [pool[i], pool[k]] = [pool[k], pool[i]];
        }
      slots.forEach((i, j) => {
        items[i] = pool[j];
      });
    }
  }
}
