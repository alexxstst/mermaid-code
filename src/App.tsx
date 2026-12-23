import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { invoke } from '@tauri-apps/api/core';
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Blocks,
  ChevronDown,
  Check,
  Clipboard,
  FileCode2,
  FilePlus2,
  Folder,
  FolderOpen,
  Layers,
  LayoutTemplate,
  MessageCircleQuestion,
  Moon,
  PanelLeft,
  Plug,
  Plus,
  Power,
  Redo2,
  RefreshCw,
  Save,
  Settings2,
  Sun,
  Undo2,
  X
} from 'lucide-react';
import { Stage, IconButton } from './Stage';
import { Source } from './Code';
import { languages, translate, type Language, type Preference, type Text } from './locale';
import { templates, parse } from './graph';
import { draft, change, dirty, history } from './workspace';
import { base, desktop, useDesktop } from './desktop';
import { exportDiagram } from './export';

type Menu = 'file' | 'templates' | 'settings' | 'export' | 'mcp';
const endpoint = 'http://127.0.0.1:37079/mcp';
export function Question({
  t,
  node,
  submit,
  close
}: {
  t: Text;
  node?: string;
  submit: (question: string, attach: boolean) => Promise<void>;
  close: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    ref.current!.showModal();
  }, []);
  return (
    <dialog ref={ref} onCancel={close}>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const data = new FormData(e.currentTarget);
          const message = String(data.get('question')).trim();
          if (message)
            try {
              await submit(message, data.has('attach'));
            } catch (e) {
              setError(String(e));
            }
        }}
      >
        <h2>
          {t.question} {node && ' · ' + node}
        </h2>
        <p>{t.via}</p>
        <textarea name="question" aria-label={t.question} required maxLength={4000} autoFocus />
        <label className="row">
          <input type="checkbox" name="attach" />
          {t.attach}
        </label>
        {error && <p role="alert">{error}</p>}
        <div className="row">
          <div className="grow" />
          <button type="button" onClick={close}>
            {t.cancel}
          </button>
          <button className="primary">{t.send}</button>
        </div>
      </form>
    </dialog>
  );
}
export function App({ initial, system }: { initial: Preference; system: Language }) {
  const [pref, setPref] = useState(initial);
  const lang = pref === 'auto' ? system : pref;
  const t = useMemo(() => translate(lang), [lang]);
  const [dark, setDark] = useState(() =>
    localStorage.getItem('theme')
      ? localStorage.getItem('theme') === 'dark'
      : matchMedia('(prefers-color-scheme: dark)').matches
  );
  const [first] = useState(() => draft(t.demo + '.mmd', templates(t).flow));
  const [toast, setToast] = useState('');
  const timer = useRef<number>(0);
  function notify(message: string) {
    setToast(message);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setToast(''), 5500);
  }
  const d = useDesktop(t, first, notify);
  const { tab } = d;
  const [menu, setMenu] = useState<Menu>();
  const [showCode, setShowCode] = useState(true);
  const [preview, setPreview] = useState(false);
  const [question, setQuestion] = useState(false);
  const [selected, setSelected] = useState<string>();
  const graph = useMemo(() => parse(tab.code), [tab.code]);
  const samples = templates(t);
  function run(action: () => unknown) {
    setMenu(undefined);
    void Promise.resolve()
      .then(action)
      .catch((e) => notify(String(e)));
  }
  function newTab(type: keyof typeof samples = 'empty') {
    d.add(draft((type === 'empty' ? t.draft : t[type]) + ' ' + (d.tabs.length + 1), samples[type]));
  }
  function write(code: string) {
    d.patch(tab.id, (a) => change(a, code));
  }
  function undo(redo = false) {
    d.patch(tab.id, (a) => history(a, redo));
  }
  function switchMenu(key: Menu) {
    setMenu(menu === key ? undefined : key);
  }
  function item(
    label: string,
    action: () => unknown,
    icon?: ReactNode,
    shortcut?: string,
    disabled = false
  ) {
    return (
      <button key={label} disabled={disabled} onClick={() => run(action)}>
        {icon}
        {label}
        {shortcut && <kbd>{shortcut}</kbd>}
      </button>
    );
  }
  function copy(text: string) {
    return navigator.clipboard.writeText(text).then(() => notify(t.copied));
  }
  async function send(question: string, attach: boolean) {
    await invoke('send_feedback', {
      id: tab.preview,
      feedback: { question, node: selected ?? null, code: attach ? tab.code : null }
    });
    setQuestion(false);
    notify(t.waiting);
  }
  const exportItem = (ext: string, label = ext.toUpperCase()) =>
    item(
      label,
      async () => {
        await exportDiagram(ext, tab.name, tab.code, graph, t, dark);
        if (ext === 'clipboard') notify(t.copied);
      },
      ext === 'clipboard' ? <Clipboard /> : undefined,
      undefined,
      ext === 'drawio' && !graph
    );
  useEffect(() => {
    setSelected(undefined);
    setPreview(false);
    setQuestion(false);
  }, [tab.id]);
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (question) return;
      if (e.key === 'Escape') setMenu(undefined);
      if (e.ctrlKey || e.metaKey) {
        const commands: Record<string, () => unknown> = {
          KeyN: () => newTab(),
          KeyZ: () => undo(e.shiftKey),
          KeyY: () => undo(true),
          KeyS: () => d.save(e.shiftKey),
          KeyW: () => d.close(tab)
        };
        if (desktop) Object.assign(commands, { KeyO: d.pick, KeyQ: d.quit });
        if (commands[e.code]) {
          e.preventDefault();
          run(commands[e.code]);
        }
      }
    }
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  });
  const filtered = graph && !preview;
  return (
    <main
      className={dark ? 'app dark' : 'app'}
      onPointerDown={(e) => {
        if (!(e.target as Element).closest('.popup')) setMenu(undefined);
      }}
    >
      <header className="row">
        <div className="brand">
          <svg width="30" height="30" viewBox="0 0 32 32" fill="none" aria-hidden="true">
            <path
              d="M7 25V9Q7 6 10 6H21M7 22L24 6M16 14L25 24"
              stroke="currentColor"
              strokeWidth="2.5"
            />
            <g fill="currentColor">
              <rect x="3" y="21" width="8" height="8" rx="2" />
              <rect x="20" y="2" width="9" height="9" rx="2" />
              <circle cx="25" cy="24" r="4.5" />
            </g>
          </svg>
          <strong>
            Mermaid <em>Code</em>
          </strong>
        </div>
        <i />
        <div className="popup">
          <button className="fileButton" onClick={() => switchMenu('file')}>
            <FolderOpen />
            {t.files}
            <ChevronDown />
          </button>
          {menu === 'file' && (
            <div className="menu">
              {item(t.new, () => newTab(), <FilePlus2 />, 'Ctrl N')}
              {desktop && item(t.open, d.pick, <FolderOpen />, 'Ctrl O')}
              {desktop && item(t.folder, d.pickFolder, <Folder />)}
              <hr />
              {item(t.save, () => d.save(), <Save />, 'Ctrl S')}
              {item(t.saveAs, () => d.save(true))}
              {desktop && (
                <>
                  <hr />
                  {item(
                    t.hide,
                    async () => {
                      if (!(await invoke('hide_to_tray'))) notify(t.trayMissing);
                    },
                    <ArrowDownToLine />
                  )}
                  {item(t.quit, d.quit, <Power />, 'Ctrl Q')}
                </>
              )}
            </div>
          )}
        </div>
        <IconButton title={t.save} action={() => run(() => d.save())}>
          <Save />
        </IconButton>
        <i />
        <IconButton title={t.undo} disabled={!tab.past.length} action={() => undo()}>
          <Undo2 />
        </IconButton>
        <IconButton title={t.redo} disabled={!tab.future.length} action={() => undo(true)}>
          <Redo2 />
        </IconButton>
        <div className="grow" />
        {d.version && (
          <button className="notice" onClick={() => run(d.install)}>
            {t.install} {d.version}
          </button>
        )}
        {desktop && (
          <div className="popup">
            <button className={'mcp ' + (d.mcp ? 'online' : '')} onClick={() => switchMenu('mcp')}>
              <span /> MCP
            </button>
            {menu === 'mcp' && (
              <div className="menu right wide">
                <h3>{t.server}</h3>
                <p>{t.access}</p>
                <button className="url" onClick={() => run(() => copy(endpoint))}>
                  {endpoint}
                  <Clipboard />
                </button>
                <label className="row">
                  <input type="checkbox" checked={d.mcp} onChange={() => run(() => d.toggle(!d.mcp))} />
                  {d.mcp ? t.enabled : t.disabled}
                </label>
              </div>
            )}
          </div>
        )}
        <IconButton
          title={t.theme}
          action={() => {
            localStorage.setItem('theme', dark ? 'light' : 'dark');
            setDark(!dark);
          }}
        >
          {dark ? <Sun /> : <Moon />}
        </IconButton>
        <div className="popup">
          <IconButton title={t.settings} action={() => switchMenu('settings')}>
            <Settings2 />
          </IconButton>
          {menu === 'settings' && (
            <div className="menu right">
              <small>{t.language}</small>
              {(Object.keys(languages) as Preference[]).map((k) =>
                item(
                  k === 'auto' ? t.auto : languages[k],
                  async () => {
                    if (desktop) await invoke('save_language', { preference: k });
                    setPref(k);
                  },
                  pref === k ? <Check /> : null
                )
              )}
              {desktop && (
                <>
                  <hr />
                  {item(t.updates, () => d.checkUpdates(true), <RefreshCw />)}
                </>
              )}
            </div>
          )}
        </div>
        <div className="popup">
          <button className="primary" onClick={() => switchMenu('export')}>
            <ArrowUpFromLine />
            {t.export}
            <ChevronDown />
          </button>
          {menu === 'export' && (
            <div className="menu right">
              <small>{t.picture}</small>
              {exportItem('png')}
              {exportItem('svg')}
              {exportItem('jpg', 'JPEG')}
              {desktop && exportItem('clipboard', t.clipboard)}
              <hr />
              <small>{t.diagram}</small>
              {exportItem('mmd', 'Mermaid · .mmd')}
              {exportItem('mermaid', 'Mermaid · .mermaid')}
              {desktop && exportItem('drawio', 'draw.io · .drawio')}
              {exportItem('txt', 'Unicode · .txt')}
            </div>
          )}
        </div>
      </header>
      <nav className="row">
        <IconButton title={t.code} action={() => setShowCode(!showCode)}>
          <PanelLeft />
        </IconButton>
        <div className="tabs row">
          {d.tabs.map((a) => (
            <div key={a.id} className={'tab row ' + (tab.id === a.id ? 'opened' : '')}>
              <button
                ref={(el) => {
                  if (el && tab.id === a.id) el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
                }}
                onClick={() => d.focus(a.id)}
                title={a.path ?? a.name}
              >
                {a.preview ? <Plug /> : <FileCode2 />}
                <span>{a.name}</span>
                {a.conflict ? '!' : dirty(a) && '•'}
              </button>
              <IconButton title={t.close} action={() => run(() => d.close(a))}>
                <X />
              </IconButton>
            </div>
          ))}
        </div>
        <IconButton title={t.new} action={() => newTab()}>
          <Plus />
        </IconButton>
        <div className="grow" />
        <div className="popup">
          <button onClick={() => switchMenu('templates')}>
            <LayoutTemplate />
            {t.templates}
            <ChevronDown />
          </button>
          {menu === 'templates' && (
            <div className="menu right">
              {(Object.keys(samples) as (keyof typeof samples)[]).map((k) =>
                item(t[k], () => newTab(k))
              )}
            </div>
          )}
        </div>
      </nav>
      <div className="work">
        {d.folder && (
          <aside className="folder">
            <div className="row sub">
              <Folder />
              {base(d.folder)}
              <div className="grow" />
              <IconButton title={t.close} action={() => d.setFolder('')}>
                <X />
              </IconButton>
            </div>
            {d.files.map((file) => (
              <button key={file.path} onClick={() => run(() => d.readFiles([file.path]))}>
                {file.name}
              </button>
            ))}
          </aside>
        )}
        {showCode && (
          <Source
            key={tab.id}
            t={t}
            code={tab.code}
            onChange={write}
            onHide={() => setShowCode(false)}
            onCopy={() => run(() => copy(tab.code))}
          />
        )}
        <div className="board">
          <div className="row boardBar">
            <div className="modes">
              <button
                className={filtered ? 'active' : ''}
                disabled={!graph}
                title={!graph ? t.only : t.draw}
                onClick={() => setPreview(false)}
              >
                <Blocks />
                {t.draw}
              </button>
              <button className={!filtered ? 'active' : ''} onClick={() => setPreview(true)}>
                <Layers />
                {t.preview}
              </button>
            </div>
            <div className="grow" />
            {tab.preview && d.mcp && (
              <button className="ask" onClick={() => setQuestion(true)}>
                <MessageCircleQuestion />
                {t.question}
              </button>
            )}
          </div>
          <Stage
            key={tab.id}
            t={t}
            dark={dark}
            graph={filtered ? graph : null}
            source={tab.code}
            onChange={write}
            onSelect={setSelected}
          />
          <div className="row meta">
            <span>{graph ? t.flow : 'Mermaid'}</span>
            {graph && (
              <>
                <i />
                {t.nodes} {graph.nodes.length}
                <i />
                {t.edges} {graph.edges.length}
              </>
            )}
            <div className="grow" />
            {dirty(tab) ? t.unsaved : tab.path ? t.saved : t.draft}
          </div>
        </div>
      </div>
      {toast && (
        <button role="status" className="toast" onClick={() => setToast('')}>
          {toast}
        </button>
      )}
      {question && <Question t={t} node={selected} submit={send} close={() => setQuestion(false)} />}
    </main>
  );
}
