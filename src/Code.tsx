import { useState, useRef } from 'react';
import { Copy, CodeXml, PanelLeftClose } from 'lucide-react';
import { IconButton } from './Stage';
import type { Text } from './locale';
const pattern =
  /(%%.*|"[^"]*"|\b(?:flowchart|graph|sequenceDiagram|participant|classDiagram|stateDiagram-v2|pie|mindmap|TD|TB|LR|BT|RL|subgraph|end)\b|-->|-\.->|==>|-->>|->>|\|[^|]*\|)/g;
function tokens(code: string) {
  return code.split(pattern).map((token, i) =>
    i % 2 ? (
      <span
        key={i}
        className={
          token.startsWith('%%')
            ? 'comment'
            : /^["|]/.test(token)
              ? 'string'
              : /^[a-zA-Z]/.test(token)
                ? 'keyword'
                : 'connector'
        }
      >
        {token}
      </span>
    ) : (
      token
    )
  );
}
export function Source({
  t,
  code,
  onChange,
  onHide,
  onCopy
}: {
  t: Text;
  code: string;
  onChange: (s: string) => void;
  onHide: () => void;
  onCopy: () => void;
}) {
  const [line, setLine] = useState(1),
    pre = useRef<HTMLPreElement>(null),
    nums = useRef<HTMLPreElement>(null);
  return (
    <aside className="source">
      <div className="row sub">
        <CodeXml />
        {t.source}
        <div className="grow" />
        <IconButton title={t.copy} action={onCopy}>
          <Copy />
        </IconButton>
        <IconButton title={t.code} action={onHide}>
          <PanelLeftClose />
        </IconButton>
      </div>
      <div className="editor">
        <pre ref={nums} aria-hidden="true" className="nums">
          {code.split('\n').map((_, i) => (
            <span className={i + 1 === line ? 'current' : ''} key={i}>
              {i + 1}
              {'\n'}
            </span>
          ))}
        </pre>
        <pre ref={pre} aria-hidden="true" className="highlight">
          {tokens(code)}
          {'\n'}
        </pre>
        <textarea
          spellCheck={false}
          autoCorrect="off"
          autoCapitalize="off"
          aria-label={t.source}
          wrap="off"
          value={code}
          onChange={(e) => onChange(e.target.value)}
          onSelect={(e) => setLine(code.slice(0, e.currentTarget.selectionStart).split('\n').length)}
          onScroll={(e) => {
            const el = e.currentTarget;
            pre.current!.style.transform = `translate(${-el.scrollLeft}px,${-el.scrollTop}px)`;
            nums.current!.style.transform = `translateY(${-el.scrollTop}px)`;
          }}
          onKeyDown={(e) => {
            if (e.key === 'Tab') {
              e.preventDefault();
              const el = e.currentTarget;
              el.setRangeText('    ', el.selectionStart, el.selectionEnd, 'end');
              onChange(el.value);
            }
          }}
        />
      </div>
      <div className="row meta">
        <b>Mermaid</b>
        <div className="grow" />
        {t.line} {line}
        <i />
        UTF-8
      </div>
    </aside>
  );
}
