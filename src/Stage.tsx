import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useMemo,
  type PointerEvent,
  type ReactNode
} from 'react';
import {
  Circle,
  Diamond,
  Maximize,
  Minus,
  MousePointer2,
  MoveUpRight,
  Plus,
  RectangleHorizontal
} from 'lucide-react';
import {
  bounds,
  linkPath,
  putLink,
  type Endpoint,
  type Link,
  remove,
  serialize,
  size,
  type Point,
  type Graph,
  type Shape,
  type Selection,
  type Block
} from './graph';
import { Inspector } from './Inspector';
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
type Stroke = { pointer: number; point: Point; fixed: Endpoint; side: 'from' | 'to'; original?: Link };
type View = { x: number; y: number; scale: number };
const clamp = (zoom: number) => Math.min(5, Math.max(0.05, zoom));
export function Stage({ t, dark, source, graph, onChange, onSelect }: Props) {
  const [tool, setTool] = useState<Tool>('select');
  const [selection, setSelection] = useState<Selection>();
  const [drag, setDrag] = useState<Drag>();
  const [moving, setMoving] = useState<Block>();
  const stroke = useRef<Stroke | null>(null);
  const [ghost, setGhost] = useState<Link>();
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
    cancelGesture();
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
  // Не меняем систему координат при открытии панели. Сдвигаем вид только
  // когда сама панель закрыла выбранный объект, после отпускания мыши.
  useLayoutEffect(() => {
    if (tool !== 'select' || drag || !graph || (!edge && !selected)) return;
    const panel = canvas.current?.parentElement?.querySelector<HTMLElement>('.inspector');
    if (!panel) return;
    const right = panel.offsetLeft - 14;
    const endpoints = edge ? linkPath(edge, graph.nodes) : null;
    const leftX = selected
      ? selected.x - size(selected).w / 2
      : Math.min(endpoints!.start.x, endpoints!.end.x);
    const rightX = selected
      ? selected.x + size(selected).w / 2
      : Math.max(endpoints!.start.x, endpoints!.end.x);
    const over = offset.x + rightX * v.scale - right;
    if (over > 1) {
      const scale = clamp(Math.min(v.scale, (right - 12) / Math.max(1, rightX - leftX)));
      setView({ ...v, x: rightX + (area.w / 2 - right) / scale, scale });
    }
  }, [selection, tool, area.w, drag?.node, selected?.x, selected?.shape]);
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
    if (selection && (selected || edge)) commit((g) => remove(g, selection));
    choose();
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement ||
        document.querySelector('dialog[open]')
      )
        return;
      if (e.key === 'Escape') {
        cancelGesture();
        choose();
        setTool('select');
      }
      if (e.key === 'Delete' && !stroke.current) drop();
    }
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });
  function updateLink(link: Link, index?: number) {
    if (!graph || link.from === link.to) return;
    if (
      index === undefined &&
      typeof link.from === 'string' &&
      typeof link.to === 'string' &&
      graph.edges.some((e) => e.from === link.from && e.to === link.to)
    )
      return;
    commit((g) => {
      const at = putLink(g, link, index);
      choose({ kind: 'edge', index: at });
    });
  }
  function cancelGesture() {
    stroke.current = null;
    setGhost(undefined);
    setDrag(undefined);
    setMoving(undefined);
  }
  function endpoint(e: PointerEvent<HTMLDivElement>): Endpoint {
    // Захват указателя меняет e.target. Находим реальный блок под курсором.
    const element = document.elementFromPoint(e.clientX, e.clientY);
    const id = element?.closest('[data-node]')?.getAttribute('data-node');
    if (id && e.currentTarget.contains(element) && graph?.nodes.some((n) => n.id === id)) return id;
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: Math.round((e.clientX - rect.left - offset.x) / v.scale),
      y: Math.round((e.clientY - rect.top - offset.y) / v.scale)
    };
  }
  function arrowAt(e: PointerEvent<HTMLDivElement>, s: Stroke) {
    if (Math.hypot(e.clientX - s.point.x, e.clientY - s.point.y) < 5) return;
    const point = endpoint(e);
    if (point === s.fixed) return;
    const [from, to] = s.side === 'to' ? [s.fixed, point] : [point, s.fixed];
    return { arrow: '-->', label: '', ...s.original, from, to };
  }
  function down(e: PointerEvent<HTMLDivElement>) {
    if (e.button !== 0 || !e.isPrimary || stroke.current) return;
    const point = { x: e.clientX, y: e.clientY },
      target = e.target as Element;
    const id = target.closest('[data-node]')?.getAttribute('data-node');
    const index = target.closest('[data-link]')?.getAttribute('data-link');
    const side = target.getAttribute('data-handle');
    if (graph && edge && (side === 'from' || side === 'to')) {
      stroke.current = {
        pointer: e.pointerId,
        point,
        side,
        fixed: edge[side === 'from' ? 'to' : 'from'],
        original: edge
      };
    } else if (graph && tool === 'link') {
      stroke.current = { pointer: e.pointerId, point, side: 'to', fixed: id || endpoint(e) };
    } else if (graph && id) {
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
    if (stroke.current) {
      if (e.pointerId === stroke.current.pointer) setGhost(arrowAt(e, stroke.current));
      return;
    }
    if (!drag || !e.isPrimary) return;
    const dx = (e.clientX - drag.point.x) / v.scale,
      dy = (e.clientY - drag.point.y) / v.scale;
    if (drag.node && graph) {
      const n = graph.nodes.find((n) => n.id === drag.node);
      if (n) setMoving({ ...n, x: drag.start.x + dx, y: drag.start.y + dy });
    } else setView({ ...v, x: drag.start.x - dx, y: drag.start.y - dy });
  }
  function up(e: PointerEvent<HTMLDivElement>) {
    if (!e.isPrimary) return;
    const s = stroke.current;
    if (s && graph) {
      if (s.pointer !== e.pointerId) return;
      const next = arrowAt(e, s);
      const click = Math.hypot(e.clientX - s.point.x, e.clientY - s.point.y) < 5;
      if (next) {
        updateLink(next, s.original && selection?.kind === 'edge' ? selection.index : undefined);
        setTool('select');
      } else if (click && !s.original) {
        if (typeof s.fixed === 'string') {
          if (selected && selected.id !== s.fixed) {
            updateLink({ from: selected.id, to: s.fixed, arrow: '-->', label: '' });
            setTool('select');
          } else choose({ kind: 'node', id: s.fixed });
        } else choose();
      }
      cancelGesture();
      return;
    }
    if (drag?.node) choose({ kind: 'node', id: drag.node });
    if (moving && drag && graph?.nodes.some((n) => n.id === moving.id))
      commit((g) =>
        Object.assign(
          g.nodes.find((n) => n.id === moving.id)!,
          moving
        )
      );
    setMoving(undefined);
    setDrag(undefined);
  }
  const zoom = (factor: number) => !stroke.current && setView({ ...v, scale: clamp(v.scale * factor) });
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
        onPointerCancel={cancelGesture}
        onLostPointerCapture={cancelGesture}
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
                const p = linkPath(a, display);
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
              {edge &&
                tool === 'select' &&
                !ghost &&
                (['from', 'to'] as const).map((side) => {
                  const p = linkPath(edge, display)[side === 'from' ? 'start' : 'end'];
                  return (
                    <circle
                      key={side}
                      data-overlay=""
                      data-handle={side}
                      cx={p.x}
                      cy={p.y}
                      r={5 / v.scale}
                      strokeWidth={1.6 / v.scale}
                    />
                  );
                })}
              {ghost &&
                [ghost.from, ghost.to].every(
                  (end) => typeof end !== 'string' || display.some((n) => n.id === end)
                ) && (
                  <g data-overlay="" pointerEvents="none">
                    <path
                      d={linkPath(ghost, display).d}
                      fill="none"
                      stroke="var(--clay)"
                      strokeWidth={2 / v.scale}
                      strokeDasharray={6 / v.scale}
                      markerEnd={ghost.arrow === '---' ? undefined : 'url(#arrow)'}
                    />
                  </g>
                )}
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
      {graph && !ghost && (tool !== 'select' || (!graph.nodes.length && !graph.edges.length)) && (
        <p className="hint">{tool === 'link' ? t.choose : tool === 'select' ? t.tip : t.place}</p>
      )}
      {graph && tool === 'select' && selection && (selected || edge) && (
        <Inspector
          t={t}
          labelRef={field}
          nodes={graph.nodes}
          onClose={() => choose()}
          onDelete={drop}
          active={
            selection.kind === 'node'
              ? {
                  kind: 'node',
                  value: selected!,
                  update: (node) =>
                    commit((g) => {
                      g.nodes[g.nodes.findIndex((n) => n.id === selection.id)] = node;
                    })
                }
              : { kind: 'edge', value: edge!, update: (link) => updateLink(link, selection.index) }
          }
        />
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
        <IconButton
          title={t.fit}
          action={() => {
            choose();
            setView(undefined);
          }}
        >
          <Maximize />
        </IconButton>
      </div>
    </section>
  );
}
