import { useEffect, useRef, useState, useMemo, type PointerEvent, type ReactNode } from 'react';
import {
  Check,
  Circle,
  Diamond,
  Maximize,
  Minus,
  MousePointer2,
  MoveUpRight,
  Plus,
  RectangleHorizontal,
  Trash2,
  X
} from 'lucide-react';
import {
  bounds,
  path,
  remove,
  serialize,
  size,
  type Point,
  type Graph,
  type Shape,
  type Selection,
  type Block
} from './graph';
import type { Text } from './locale';

type Tool = Shape | 'link' | 'select';
const tools = {
  select: MousePointer2,
  rect: RectangleHorizontal,
  diamond: Diamond,
  pill: RectangleHorizontal,
  circle: Circle,
  link: MoveUpRight
};
const colors = ['#d5815a', '#73916b', '#7398b4', '#ab8ac0', '#c5a052'];
export function IconButton({
  title,
  action,
  active,
  disabled,
  children
}: {
  title: string;
  action: () => void;
  active?: boolean;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      className={'icon ' + (active ? 'active' : '')}
      title={title}
      aria-label={title}
      disabled={disabled}
      onClick={action}
    >
      {children}
    </button>
  );
}
export function Tools({ t, tool, onTool }: { t: Text; tool: Tool; onTool: (tool: Tool) => void }) {
  return (
    <div className="tools float">
      {(Object.keys(tools) as Tool[]).map((k) => {
        const Icon = tools[k];
        return (
          <IconButton title={t[k]} key={k} action={() => onTool(k)} active={tool === k}>
            {k === 'pill' ? (
              <svg viewBox="0 0 24 24">
                <rect
                  x="2"
                  y="6"
                  width="20"
                  height="12"
                  rx="6"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                />
              </svg>
            ) : (
              <Icon />
            )}
          </IconButton>
        );
      })}
    </div>
  );
}
function BlockView({ n, dark }: { n: Block; dark: boolean }) {
  const { w, h } = size(n);
  const tint = colors[n.color]!;
  const color = n.color
    ? tint
    : n.shape === 'diamond'
      ? '#cb7a56'
      : n.shape === 'pill'
        ? '#708765'
        : dark
          ? '#a7a196'
          : '#999388';
  const paper = dark ? '#373531' : '#fffefb';
  const fill = n.color
    ? dark
      ? ['', '#31412f', '#2a4156', '#483853', '#473e28'][n.color]
      : ['', '#edf3e6', '#e7f2fc', '#f1e8fa', '#fbf3d9'][n.color]
    : n.shape === 'diamond'
      ? dark
        ? '#563528'
        : '#ffe6d8'
      : n.shape === 'pill'
        ? dark
          ? '#354331'
          : '#e6efdf'
        : paper;
  const style = { stroke: color, strokeWidth: 1.55, fill };
  const max = w * (n.shape === 'diamond' ? 0.64 : 0.84);
  return (
    <>
      {n.shape === 'diamond' ? (
        <path
          d={`M0 ${-h / 2} L${w / 2} 0 0 ${h / 2} ${-w / 2} 0Z`}
          strokeLinejoin="round"
          {...style}
        />
      ) : (
        <rect
          x={-w / 2}
          y={-h / 2}
          width={w}
          height={h}
          rx={n.shape === 'rect' ? 10 : h / 2}
          {...style}
        />
      )}
      <text
        textAnchor="middle"
        y={5}
        fontSize={16}
        fontWeight={550}
        {...(n.label.length * 9 > max ? { textLength: max, lengthAdjust: 'spacingAndGlyphs' } : {})}
      >
        {n.label}
      </text>
    </>
  );
}
type Props = {
  t: Text;
  dark: boolean;
  source: string;
  graph: Graph | null;
  onChange: (s: string) => void;
  onSelect: (id?: string) => void;
};
type Drag = { point: Point; start: Point; node?: string };
type View = { x: number; y: number; scale: number };
const clamp = (zoom: number) => Math.min(5, Math.max(0.05, zoom));
export function Stage({ t, dark, source, graph, onChange, onSelect }: Props) {
  const [tool, setTool] = useState<Tool>('select');
  const [selection, setSelection] = useState<Selection>();
  const [drag, setDrag] = useState<Drag>();
  const [moving, setMoving] = useState<Block>();
  const [view, setView] = useState<View>();
  const [area, setArea] = useState({ w: 800, h: 600 });
  const [image, setImage] = useState<{ svg: string; w: number; h: number }>();
  const [error, setError] = useState('');
  const canvas = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) =>
      setArea({ w: entry.contentRect.width, h: entry.contentRect.height })
    );
    observer.observe(canvas.current!);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    setSelection(undefined);
    onSelect();
    setTool('select');
    setView(undefined);
  }, [!!graph]);
  useEffect(() => {
    if (graph) return;
    let current = true;
    setImage(undefined);
    setError('');
    const timer = setTimeout(
      () =>
        import('./render')
          .then((m) => m.render(source, dark))
          .then((img) => {
            if (current) setImage(img);
          })
          .catch((e) => {
            if (current) setError(String(e));
          }),
      180
    );
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [source, graph, dark]);
  const b = useMemo(
    () => (graph ? bounds(graph) : { x: 0, y: 0, w: image?.w ?? 1, h: image?.h ?? 1 }),
    [graph, image]
  );
  const fit = Math.min(1.35, (area.w - 16) / b.w, (area.h - 96) / b.h);
  const v = view ?? { x: b.x + b.w / 2, y: b.y + b.h / 2, scale: clamp(fit) };
  const offset = { x: area.w / 2 - v.x * v.scale, y: area.h / 2 - v.y * v.scale };
  const display = graph?.nodes.map((n) => (moving?.id === n.id ? moving : n)) ?? [];
  const selected =
    selection?.kind === 'node' ? graph?.nodes.find((n) => n.id === selection.id) : undefined;
  const edge = selection?.kind === 'edge' ? graph?.edges[selection.index] : undefined;
  function choose(s?: Selection) {
    setSelection(s);
    onSelect(s?.kind === 'node' ? s.id : undefined);
  }
  function commit(edit: (g: Graph) => void) {
    if (!graph) return;
    const g = structuredClone(graph);
    edit(g);
    setView(v);
    onChange(serialize(g));
  }
  function drop() {
    if (selection) commit((g) => remove(g, selection));
    choose();
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        document.querySelector('dialog[open]')
      )
        return;
      if (e.key === 'Escape') {
        choose();
        setTool('select');
      }
      if (e.key === 'Delete') drop();
    }
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });
  function down(e: PointerEvent<HTMLDivElement>) {
    if (e.button !== 0) return;
    const point = { x: e.clientX, y: e.clientY },
      target = e.target as Element;
    const id = target.closest('[data-node]')?.getAttribute('data-node');
    const index = target.closest('[data-link]')?.getAttribute('data-link');
    if (graph && id) {
      if (tool === 'link' && selected && id !== selected.id) {
        if (!graph.edges.some((a) => a.from === selected.id && a.to === id))
          commit((g) => g.edges.push({ from: selected.id, to: id, arrow: '-->', label: '' }));
        setTool('select');
        choose();
        return;
      }
      choose({ kind: 'node', id });
      if (tool === 'link') return;
      const n = graph.nodes.find((n) => n.id === id)!;
      setDrag({ point, start: { x: n.x, y: n.y }, node: id });
    } else if (graph && index != null) {
      choose({ kind: 'edge', index: Number(index) });
      return;
    } else if (graph && tool !== 'link' && tool !== 'select') {
      const rect = e.currentTarget.getBoundingClientRect();
      let i = 1;
      while (graph.nodes.some((n) => n.id === 'N' + i)) i++;
      const id = 'N' + i;
      commit((g) =>
        g.nodes.push({
          id,
          label: t[tool],
          color: 0,
          shape: tool,
          x: (point.x - rect.left - offset.x) / v.scale,
          y: (point.y - rect.top - offset.y) / v.scale
        })
      );
      choose({ kind: 'node', id });
      setTool('select');
      requestAnimationFrame(() => field.current?.select());
      return;
    } else {
      choose();
      setDrag({ point, start: { x: v.x, y: v.y } });
    }
    e.currentTarget.setPointerCapture(e.pointerId);
  }
  function move(e: PointerEvent<HTMLDivElement>) {
    if (!drag) return;
    const dx = (e.clientX - drag.point.x) / v.scale,
      dy = (e.clientY - drag.point.y) / v.scale;
    if (drag.node && graph) {
      const n = graph.nodes.find((n) => n.id === drag.node);
      if (n) setMoving({ ...n, x: drag.start.x + dx, y: drag.start.y + dy });
    } else setView({ ...v, x: drag.start.x - dx, y: drag.start.y - dy });
  }
  function up() {
    if (moving && drag)
      commit((g) =>
        Object.assign(
          g.nodes.find((n) => n.id === moving.id)!,
          moving
        )
      );
    setMoving(undefined);
    setDrag(undefined);
  }
  const zoom = (factor: number) => setView({ ...v, scale: clamp(v.scale * factor) });
  const line = dark ? '#b9b1a3' : '#837e71';
  const text = dark ? '#f7f3e7' : '#302d26';
  return (
    <section className="stage">
      <div
        ref={canvas}
        className={'canvas ' + (tool === 'select' ? '' : 'drawing')}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={() => {
          setDrag(undefined);
          setMoving(undefined);
        }}
        onWheel={(e) => zoom(e.deltaY > 0 ? 0.9 : 1.1)}
        onDoubleClick={() => field.current?.select()}
      >
        <div
          className="art"
          style={{
            left: offset.x + b.x * v.scale,
            top: offset.y + b.y * v.scale,
            transform: `scale(${v.scale})`
          }}
        >
          {graph ? (
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width={b.w}
              height={b.h}
              viewBox={`${b.x} ${b.y} ${b.w} ${b.h}`}
              fill={text}
              fontFamily="Inter Variable, Arial, sans-serif"
              style={{ overflow: 'visible' }}
            >
              <defs>
                <marker id="arrow" markerWidth={8} markerHeight={8} refX={7} refY={4} orient="auto">
                  <path fill={line} d="M0 0L7 4L0 8L2 4Z" />
                </marker>
              </defs>
              {graph.edges.map((a, i) => {
                const start = display.find((n) => n.id === a.from)!,
                  end = display.find((n) => n.id === a.to)!;
                const p = path(start, end);
                const lw = 22 + a.label.length * 8;
                return (
                  <g key={i} data-link={i} className={a === edge ? 'selected' : ''}>
                    <path
                      d={p.d}
                      stroke={line}
                      fill="none"
                      strokeWidth={a.arrow === '==>' ? 3 : 1.8}
                      strokeDasharray={a.arrow === '-.->' ? '5 5' : undefined}
                      markerEnd={a.arrow !== '---' ? 'url(#arrow)' : undefined}
                    />
                    <path d={p.d} fill="none" stroke="transparent" strokeWidth={18} />
                    {a.label && (
                      <g transform={`translate(${p.x} ${p.y})`}>
                        <rect
                          x={-lw / 2}
                          y={-12}
                          height={24}
                          width={lw}
                          rx={9}
                          fill={dark ? '#433d36' : '#f5efe5'}
                        />
                        <text textAnchor="middle" y={5} fontSize={14}>
                          {a.label}
                        </text>
                      </g>
                    )}
                  </g>
                );
              })}
              {display.map((n) => (
                <g
                  key={n.id}
                  data-node={n.id}
                  className={selected?.id === n.id ? 'selected' : ''}
                  transform={`translate(${n.x} ${n.y})`}
                >
                  <BlockView n={n} dark={dark} />
                </g>
              ))}
            </svg>
          ) : (
            image && <div dangerouslySetInnerHTML={{ __html: image.svg }} />
          )}
        </div>
      </div>
      {graph ? (
        <Tools
          t={t}
          tool={tool}
          onTool={(k) => {
            setTool(k);
            if (k !== 'link') choose();
          }}
        />
      ) : error ? (
        <pre role="alert">{error}</pre>
      ) : (
        !image && <p className="hint">{t.loading}</p>
      )}
      {graph && (tool !== 'select' || !graph.nodes.length) && (
        <p className="hint">{tool === 'link' ? t.choose : tool === 'select' ? t.tip : t.place}</p>
      )}
      {(selected || edge) && tool === 'select' && (
        <form
          key={JSON.stringify([selection, selected?.label, edge?.label])}
          className="inspector float"
          onSubmit={(e) => {
            e.preventDefault();
            const label = field.current!.value.trim();
            if (selection)
              commit((g) => {
                if (selection.kind === 'node' && label)
                  g.nodes.find((n) => n.id === selection.id)!.label = label;
                if (selection.kind === 'edge') g.edges[selection.index].label = label;
              });
            choose();
          }}
        >
          <input
            aria-label={t.rename}
            placeholder={t.rename}
            ref={field}
            maxLength={128}
            defaultValue={selected?.label ?? edge?.label}
            onKeyDown={(e) => {
              if (e.key === 'Escape') choose();
            }}
          />
          <button className="icon" title={t.apply}>
            <Check />
          </button>
          {selected &&
            colors.map((c, i) => (
              <button
                type="button"
                key={c}
                className="swatch"
                aria-label={t.color + ' ' + i}
                style={{ background: c }}
                onClick={() =>
                  commit((g) => {
                    g.nodes.find((n) => n.id === selected.id)!.color = i;
                  })
                }
              />
            ))}
          <IconButton title={t.remove} action={drop}>
            <Trash2 />
          </IconButton>
          <IconButton title={t.close} action={() => choose()}>
            <X />
          </IconButton>
        </form>
      )}
      <div className="zoom float">
        <IconButton title={t.zoomOut} action={() => zoom(0.8)}>
          <Minus />
        </IconButton>
        <button onClick={() => setView({ ...v, scale: 1 })}>{Math.round(v.scale * 100)}%</button>
        <IconButton title={t.zoomIn} action={() => zoom(1.25)}>
          <Plus />
        </IconButton>
        <i />
        <IconButton title={t.fit} action={() => setView(undefined)}>
          <Maximize />
        </IconButton>
      </div>
    </section>
  );
}
