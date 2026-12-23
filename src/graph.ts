import type { Text } from './locale';
export type Shape = 'rect' | 'diamond' | 'pill' | 'circle';
export type Point = { x: number; y: number };
export type Block = Point & { id: string; label: string; shape: Shape; color: number };
export type Link = { from: string; to: string; label: string; arrow: string };
export type Graph = { direction: string; nodes: Block[]; edges: Link[]; comments: string[] };
export type Selection = { kind: 'node'; id: string } | { kind: 'edge'; index: number };
export const templates = (t: Text) => ({
  empty: 'flowchart TD\n',
  flow: `flowchart TD
    A(["${t.start}"])
    B["${t.review}"]
    C{"${t.approved}"}
    D["${t.publish}"]
    E["${t.revise}"]
    F(["${t.done}"])

    A --> B
    B --> C
    C -->|${t.yes}| D
    C -->|${t.no}| E
    D --> F
    E --> F`,
  seq: `sequenceDiagram
    Alice->>Bob: ${t.start}
    Bob-->>Alice: ${t.done}`,
  class: 'classDiagram\n    Document <|-- Diagram\n    Diagram : +render()',
  state:
    'stateDiagram-v2\n    [*] --> Draft\n    Draft --> Review\n    Review --> Published\n    Review --> Draft\n    Published --> [*]',
  pie: `pie
    "${t.yes}" : 70
    "${t.no}" : 30`,
  mind: `mindmap
  root((${t.start}))
    ${t.revise}
    ${t.publish}`
});
const delimiters: Record<Shape, [string, string]> = {
  pill: ['([', '])'],
  circle: ['((', '))'],
  rect: ['[', ']'],
  diamond: ['{', '}']
};
const shapes = Object.keys(delimiters) as Shape[];
function decode(s: string) {
  return s.replace(/#(34|124|35|60|62|96);/g, (_, n) => String.fromCodePoint(Number(n)));
}
function escape(s: string) {
  return s.replace(/["|#<>\x60]/g, (c) => '#' + c.charCodeAt(0) + ';').replace(/[\n\r]/g, ' ');
}

// Не переписываем незнакомый синтаксис. Для него остаётся полный рендерер Mermaid.
export function parse(source: string): Graph | null {
  const lines = source
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);
  const comments = lines.filter((l) => l.startsWith('%%') && !l.startsWith('%% mc-pos '));
  if (comments.some((l) => l.startsWith('%%{'))) return null;
  const content = lines.filter((l) => !l.startsWith('%%'));
  const direction = /^(?:flowchart|graph)\s+(TD|TB|LR|RL|BT)\s*;?$/.exec(content.shift() ?? '')?.[1];
  if (!direction || content.length > 1000) return null;
  const nodes = new Map<string, Block>();
  const edges: Link[] = [];
  for (let line of content) {
    line = line.replace(/;$/, '').trim();
    let prev: Link | undefined;
    while (true) {
      const id = /^[a-zA-Z_]\w*/.exec(line)?.[0];
      if (!id || /^(end|subgraph|style|classDef|linkStyle|class|click|direction)$/.test(id))
        return null;
      line = line.slice(id.length).trim();
      const shape = shapes.find((s) => line.startsWith(delimiters[s][0]));
      let label = id;
      if (shape) {
        const [left, right] = delimiters[shape];
        line = line.slice(left.length);
        const quoted = line.startsWith('"');
        const end = line.indexOf(quoted ? '"' + right : right, quoted ? 1 : 0);
        if (end < 0) return null;
        const raw = line.slice(quoted ? 1 : 0, end);
        if (/["<>\x60]/.test(raw) || (!quoted && /[[\](){}]/.test(raw))) return null;
        label = decode(raw);
        line = line.slice(end + right.length + Number(quoted)).trim();
      }
      if (!nodes.has(id) || shape)
        nodes.set(id, { id, shape: shape ?? 'rect', label, x: 0, y: 0, color: 0 });
      if (nodes.size > 240 || edges.length > 1000) return null;
      if (prev) {
        if (prev.from === id) return null;
        prev.to = id;
        edges.push(prev);
      }
      if (!line) break;
      const arrow = /^(-->|---|-\.->|==>)(?:\s*\|([^|]*)\|)?\s*/.exec(line);
      if (!arrow || /[<>"]/.test(arrow[2] ?? '')) return null;
      prev = { from: id, to: '', arrow: arrow[1], label: decode(arrow[2] ?? '') };
      line = line.slice(arrow[0].length);
    }
  }
  const graph = { direction, nodes: [...nodes.values()], edges, comments };
  layout(graph);
  for (const line of lines.filter((l) => l.startsWith('%% mc-pos '))) {
    const m = /^%% mc-pos (\w+) (-?\d+) (-?\d+) ([0-4])$/.exec(line);
    if (!m || Math.max(Math.abs(+m[2]), Math.abs(+m[3])) > 100000) return null;
    const n = nodes.get(m[1]);
    if (n) Object.assign(n, { x: +m[2], y: +m[3], color: +m[4] });
  }
  return graph;
}
function layout(g: Graph) {
  const horizontal = ['LR', 'RL'].includes(g.direction);
  const sign = ['RL', 'BT'].includes(g.direction) ? -1 : 1;
  const rank = new Map<string, number>();
  const pending = new Set(g.nodes.map((n) => n.id));
  while (pending.size) {
    let advanced = false;
    for (const id of pending) {
      const parents = g.edges.filter((e) => e.to === id).map((e) => e.from);
      if (parents.every((p) => rank.has(p))) {
        rank.set(id, Math.max(-1, ...parents.map((p) => rank.get(p)!)) + 1);
        pending.delete(id);
        advanced = true;
      }
    }
    if (!advanced) {
      const first = [...pending][0];
      rank.set(first, rank.size);
      pending.delete(first);
    }
  }
  const groups = new Map<number, Block[]>();
  for (const n of g.nodes) {
    const level = rank.get(n.id)!;
    const group = groups.get(level) ?? [];
    group.push(n);
    groups.set(level, group);
  }
  for (const [level, group] of groups)
    group.forEach((n, i) => {
      const main = level * (horizontal ? 275 : 130) * sign;
      const cross = (i - (group.length - 1) / 2) * (horizontal ? 165 : 290);
      n.x = horizontal ? main : cross;
      n.y = horizontal ? cross : main;
    });
}
export function serialize(g: Graph) {
  const lines = [...g.comments, 'flowchart ' + g.direction];
  for (const n of g.nodes) {
    const [l, r] = delimiters[n.shape];
    lines.push(`    ${n.id}${l}"${escape(n.label)}"${r}`);
  }
  for (const e of g.edges)
    lines.push(`    ${e.from} ${e.arrow}${e.label ? '|' + escape(e.label) + '|' : ''} ${e.to}`);
  for (const n of g.nodes)
    lines.push(`    %% mc-pos ${n.id} ${Math.round(n.x)} ${Math.round(n.y)} ${n.color}`);
  return lines.join('\n');
}
export function remove(g: Graph, sel: Selection) {
  if (sel.kind === 'node') {
    g.nodes = g.nodes.filter((n) => n.id !== sel.id);
    g.edges = g.edges.filter((e) => e.from !== sel.id && e.to !== sel.id);
  } else g.edges.splice(sel.index, 1);
}
export function size(n: Block) {
  const w = Math.min(440, Math.max(146, 32 + Array.from(n.label).length * 10));
  switch (n.shape) {
    case 'diamond':
      return { w: w + 38, h: 92 };
    case 'circle': {
      const d = Math.min(120, Math.max(76, 20 + n.label.length * 10));
      return { w: d, h: d };
    }
    default:
      return { w, h: 54 };
  }
}
export function bounds(g: Graph) {
  const xs = g.nodes.flatMap((n) => [n.x - size(n).w / 2, n.x + size(n).w / 2]);
  const ys = g.nodes.flatMap((n) => [n.y - size(n).h / 2, n.y + size(n).h / 2]);
  if (!xs.length) return { x: -350, y: -250, w: 700, h: 500 };
  const x = Math.min(...xs) - 52,
    y = Math.min(...ys) - 42;
  return { x, y, w: Math.max(...xs) + 52 - x, h: Math.max(...ys) + 42 - y };
}
export function path(a: Block, b: Block) {
  const dx = b.x - a.x,
    dy = b.y - a.y;
  const vert = Math.abs(dy) > Math.abs(dx) * 0.58;
  const dir = Math.sign(vert ? dy : dx) || 1;
  const x = a.x + (vert ? 0 : (dir * size(a).w) / 2),
    y = a.y + (vert ? (dir * size(a).h) / 2 : 0);
  const u = b.x - (vert ? 0 : dir * (size(b).w / 2 + 2)),
    v = b.y - (vert ? dir * (size(b).h / 2 + 2) : 0);
  const mid = { x: (x + u) / 2, y: (y + v) / 2 };
  return {
    ...mid,
    d: vert
      ? `M${x} ${y} C${x} ${mid.y} ${u} ${mid.y} ${u} ${v}`
      : `M${x} ${y} C${mid.x} ${y} ${mid.x} ${v} ${u} ${v}`
  };
}
