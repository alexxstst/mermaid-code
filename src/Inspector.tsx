import { ArrowLeftRight, Trash2, X } from 'lucide-react';
import type { Ref } from 'react';
import { linkPath, type Block, type Link, type Point, type Shape } from './graph';
import type { Text } from './locale';

type Props = {
  t: Text;
  labelRef: Ref<HTMLInputElement>;
  nodes: Block[];
  active:
    | { kind: 'node'; value: Block; update: (node: Block) => void }
    | { kind: 'edge'; value: Link; update: (edge: Link) => void };
  onClose: () => void;
  onDelete: () => void;
};

function Position({
  title,
  point,
  update
}: {
  title: string;
  point: Point;
  update: (p: Point) => void;
}) {
  return (
    <div className="coordinates">
      {(['x', 'y'] as const).map((axis) => (
        <label key={axis}>
          {axis.toUpperCase()}
          <input
            key={point[axis]}
            aria-label={title + ' ' + axis.toUpperCase()}
            type="number"
            step={1}
            min={-100000}
            max={100000}
            defaultValue={Math.round(point[axis])}
            onBlur={(e) => {
              const field = e.currentTarget;
              if (field.value === '' || !field.validity.valid)
                field.value = String(Math.round(point[axis]));
              else if (field.valueAsNumber !== Math.round(point[axis]))
                update({ ...point, [axis]: field.valueAsNumber });
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') e.currentTarget.value = String(Math.round(point[axis]));
              if (e.key === 'Enter') e.currentTarget.blur();
            }}
          />
        </label>
      ))}
    </div>
  );
}

const styles = { '-->': 'solid', '-.->': 'dashed', '==>': 'thick', '---': 'plain' } as const;
const colors = ['automatic', 'green', 'blue', 'purple', 'gold'] as const;

export function Inspector({ t, labelRef, nodes, active, onClose, onDelete }: Props) {
  const node = active.kind === 'node' ? active.value : null;
  const edge = active.kind === 'edge' ? active.value : null;
  function updateNode(fields: Partial<Block>) {
    if (active.kind === 'node') active.update({ ...active.value, ...fields });
  }
  function updateEdge(fields: Partial<Link>) {
    if (active.kind === 'edge') active.update({ ...active.value, ...fields });
  }
  return (
    <aside
      className="inspector"
      aria-label={t.properties}
      onKeyDown={(e) => {
        if (e.key === 'Escape') {
          e.stopPropagation();
          onClose();
        }
      }}
    >
      <div className="row">
        <strong>{t.properties}</strong>
        <span>{node ? t.block + ' ' + node.id : t.link}</span>
        <div className="grow" />
        <button type="button" className="icon" title={t.close} aria-label={t.close} onClick={onClose}>
          <X />
        </button>
      </div>
      <label>
        {t.rename}
        <input
          aria-label={t.rename}
          ref={labelRef}
          value={active.value.label}
          maxLength={128}
          onChange={(e) => {
            const label = e.currentTarget.value;
            if (node) updateNode({ label });
            else updateEdge({ label });
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur();
          }}
        />
      </label>
      {node && (
        <>
          <label>
            {t.shape}
            <select
              aria-label={t.shape}
              value={node.shape}
              onChange={(e) => updateNode({ shape: e.currentTarget.value as Shape })}
            >
              {(['rect', 'diamond', 'pill', 'circle'] as const).map((k) => (
                <option key={k} value={k}>
                  {t[k]}
                </option>
              ))}
            </select>
          </label>
          <div>
            {t.color}
            <div className="palette">
              {colors.map((k, i) => (
                <button
                  type="button"
                  className="swatch"
                  key={k}
                  aria-label={t[k]}
                  title={t[k]}
                  aria-pressed={i === node.color}
                  style={{
                    background: [
                      'linear-gradient(135deg,#d5815a 50%,#73916b 50%)',
                      '#73916b',
                      '#7398b4',
                      '#ab8ac0',
                      '#c5a052'
                    ][i]
                  }}
                  onClick={() => updateNode({ color: i })}
                />
              ))}
            </div>
          </div>
          <div>
            {t.position}
            <Position title={t.position} point={node} update={({ x, y }) => updateNode({ x, y })} />
          </div>
        </>
      )}
      {edge && (
        <>
          <label>
            {t.stroke}
            <select
              aria-label={t.stroke}
              value={edge.arrow}
              onChange={(e) => updateEdge({ arrow: e.currentTarget.value })}
            >
              {Object.entries(styles).map(([v, k]) => (
                <option key={v} value={v}>
                  {t[k]}
                </option>
              ))}
            </select>
          </label>
          {(['from', 'to'] as const).map((side) => {
            const end = edge[side];
            return (
              <div key={side}>
                <label>
                  {t[side]}
                  <select
                    aria-label={t[side]}
                    value={typeof end === 'string' ? end : ''}
                    onChange={(e) => {
                      const pos = linkPath(edge, nodes)[side === 'from' ? 'start' : 'end'];
                      updateEdge({
                        [side]: e.currentTarget.value || { x: Math.round(pos.x), y: Math.round(pos.y) }
                      });
                    }}
                  >
                    <option value="">{t.free}</option>
                    {nodes.map((n) => (
                      <option
                        key={n.id}
                        value={n.id}
                        disabled={edge[side === 'from' ? 'to' : 'from'] === n.id}
                      >
                        {n.id} · {n.label}
                      </option>
                    ))}
                  </select>
                </label>
                {typeof end !== 'string' && (
                  <Position
                    title={t[side]}
                    point={end}
                    update={(point) => updateEdge({ [side]: point })}
                  />
                )}
              </div>
            );
          })}
          <button
            className="reverse"
            type="button"
            onClick={() => updateEdge({ from: edge.to, to: edge.from })}
          >
            <ArrowLeftRight />
            {t.reverse}
          </button>
        </>
      )}
      <button type="button" className="remove" onClick={onDelete}>
        <Trash2 />
        {t.remove}
      </button>
    </aside>
  );
}
