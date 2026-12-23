import { useEffect, useRef, useState } from 'react';
import { invoke, isTauri } from '@tauri-apps/api/core';
import { getCurrentWindow } from '@tauri-apps/api/window';
import { listen } from '@tauri-apps/api/event';
import { open, confirm } from '@tauri-apps/plugin-dialog';
import { readTextFile, readDir, watch } from '@tauri-apps/plugin-fs';
import { join } from '@tauri-apps/api/path';
import { check, type Update } from '@tauri-apps/plugin-updater';
import { relaunch } from '@tauri-apps/plugin-process';
import { draft, dirty, external, type Tab } from './workspace';
import { output } from './export';
import type { Text } from './locale';
export const desktop = isTauri();
export const base = (name: string) => name.split(/[\\/]/).at(-1)!;
const mmd = /\.(mermaid|mmd)$/i;
const mcpKey = 'mermaid-mcp-enabled';
export const confirmAction = (message: string) =>
  desktop
    ? confirm(message, { title: 'Mermaid Code', kind: 'warning' })
    : Promise.resolve(window.confirm(message));
type FileEntry = { path: string; name: string };
export function useDesktop(t: Text, first: Tab, notify: (message: string) => void) {
  const [tabs, setTabs] = useState<Tab[]>([first]);
  const [current, focus] = useState(first.id);
  const tab = tabs.find((a) => a.id === current) ?? tabs[0];
  const [mcp, setMcp] = useState(false);
  const [folder, setFolder] = useState('');
  const [files, setFiles] = useState<FileEntry[]>([]);
  const [version, setVersion] = useState('');
  const update = useRef<Update | null>(null);
  const checking = useRef(false);
  const alive = useRef({ tabs, t });
  alive.current = { tabs, t };
  function fail(e: unknown) {
    notify(String(e));
  }
  function add(item: Tab) {
    const found = item.path && alive.current.tabs.find((a) => a.path === item.path);
    if (found) {
      focus(found.id);
      return;
    }
    setTabs((old) => [...old, item]);
    focus(item.id);
  }
  function patch(id: string, fn: (x: Tab) => Tab) {
    setTabs((all) => all.map((x) => (x.id === id ? fn(x) : x)));
  }
  async function close(item: Tab) {
    if (dirty(item) && !(await confirmAction(t.discard))) return;
    if (item.preview) await invoke('close_preview', { id: item.preview });
    const next = alive.current.tabs.filter((a) => a.id !== item.id);
    if (!next.length) next.push(draft(t.draft, 'flowchart TD\n'));
    setTabs(next);
    if (tab.id === item.id) focus(next.at(-1)!.id);
  }
  async function quit() {
    if (alive.current.tabs.some(dirty) && !(await confirmAction(alive.current.t.discard))) return;
    await getCurrentWindow().destroy();
  }
  async function readFiles(paths: string[]) {
    for (const path of paths.filter((p) => mmd.test(p))) {
      try {
        add(draft(base(path), await readTextFile(path), path));
      } catch (e) {
        fail(e);
      }
    }
  }
  async function pick() {
    const files = await open({
      multiple: true,
      filters: [{ name: 'Mermaid', extensions: ['mmd', 'mermaid'] }]
    });
    if (files) await readFiles(files);
  }
  async function pickFolder() {
    const dir = await open({ directory: true });
    if (dir) setFolder(dir);
  }
  async function save(as = false) {
    if (!as && tab.path) {
      const disk = await readTextFile(tab.path).catch(() => null);
      if (disk !== tab.saved && disk !== tab.code && !(await confirmAction(t.changed))) return;
    }
    const ext = tab.name.endsWith('.mermaid') ? 'mermaid' : 'mmd';
    const path = await output(
      mmd.test(tab.name) ? tab.name : tab.name + '.mmd',
      new Blob([tab.code]),
      ext,
      as ? undefined : tab.path
    );
    if (path) {
      patch(tab.id, (a) => ({ ...a, path, name: base(path), saved: tab.code, conflict: false }));
      notify(t.saved);
    }
  }
  async function toggle(enable: boolean) {
    if (!enable && alive.current.tabs.some((a) => a.preview) && !(await confirmAction(t.confirmStop)))
      return;
    await invoke(enable ? 'start_mcp_server' : 'stop_mcp_server');
    if (!enable) setTabs((tabs) => tabs.map((a) => ({ ...a, preview: undefined })));
    setMcp(enable);
    localStorage.setItem(mcpKey, String(enable));
  }
  async function checkUpdates(manual = false) {
    if (checking.current || update.current) return;
    checking.current = true;
    try {
      const next = await check({ timeout: 30000 });
      if (next) {
        await next.download();
        update.current = next;
        setVersion(next.version);
      } else if (manual) notify(alive.current.t.latest);
    } catch (e) {
      if (manual) fail(e);
    } finally {
      checking.current = false;
    }
  }
  async function install() {
    if (!update.current) return;
    if (alive.current.tabs.some(dirty)) {
      notify(t.protect);
      return;
    }
    await update.current.install();
    await relaunch();
  }
  useEffect(() => {
    if (!desktop) return;
    const win = getCurrentWindow();
    const handlers = [
      win.onCloseRequested(async (e) => {
        e.preventDefault();
        if (!(await invoke<boolean>('hide_to_tray'))) await quit();
      }),
      win.onDragDropEvent((e) => {
        if (e.payload.type === 'drop') void readFiles(e.payload.paths);
      }),
      listen('tray-quit', () => void quit()),
      listen<string[]>('open-files', (e) => void readFiles(e.payload)),
      listen<{ id: string; code: string }>('mcp-preview', ({ payload }) =>
        add(draft('MCP · ' + alive.current.t.draft, payload.code, undefined, payload.id))
      )
    ];
    Promise.all(handlers)
      .then(async () => {
        await readFiles(await invoke<string[]>('get_opened_files'));
        if (localStorage.getItem(mcpKey) === 'true') await toggle(true);
      })
      .catch(fail);
    void checkUpdates();
    const timer = setInterval(() => void checkUpdates(), 6 * 3600 * 1000);
    return () => {
      clearInterval(timer);
      handlers.forEach((p) => void p.then((stop) => stop()));
    };
  }, []);
  const paths = JSON.stringify(tabs.map((a) => a.path).filter(Boolean));
  useEffect(() => {
    if (!desktop || paths === '[]') return;
    const subscriptions = (JSON.parse(paths) as string[]).map((path) =>
      watch(
        path,
        async () => {
          try {
            const text = await readTextFile(path);
            setTabs((all) => all.map((item) => (item.path === path ? external(item, text) : item)));
          } catch {
            /* Файл может временно исчезать во время замены. */
          }
        },
        { delayMs: 350 }
      ).catch(fail)
    );
    return () => subscriptions.forEach((p) => void p.then((stop) => stop?.()));
  }, [paths]);
  useEffect(() => {
    if (!folder) {
      setFiles([]);
      return;
    }
    let active = true;
    async function refresh() {
      const list = (await readDir(folder))
        .filter((f) => f.isFile && mmd.test(f.name))
        .sort((a, b) => a.name.localeCompare(b.name));
      const result = await Promise.all(
        list.map(async (f) => ({ name: f.name, path: await join(folder, f.name) }))
      );
      if (active) setFiles(result);
    }
    void refresh().catch(fail);
    const subscription = watch(folder, () => void refresh().catch(fail), { delayMs: 350 }).catch(fail);
    return () => {
      active = false;
      void subscription.then((stop) => stop?.());
    };
  }, [folder]);
  useEffect(() => {
    if (mcp)
      invoke('update_mcp_context', {
        context: {
          folder: folder || null,
          files,
          active_tab: { path: tab.path ?? null, name: tab.name, is_draft: !tab.path }
        }
      }).catch(fail);
  }, [mcp, folder, files, tab.name, tab.path]);
  return {
    tabs,
    tab,
    focus,
    add,
    patch,
    close,
    quit,
    pick,
    save,
    pickFolder,
    folder,
    files,
    setFolder,
    readFiles,
    mcp,
    toggle,
    version,
    checkUpdates,
    install
  };
}
