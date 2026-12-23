export type Tab = {
  id: string;
  name: string;
  path?: string;
  preview?: string;
  code: string;
  saved: string;
  past: string[];
  future: string[];
  conflict?: boolean;
};
export function draft(name: string, code: string, path?: string, preview?: string): Tab {
  return {
    id: crypto.randomUUID(),
    name,
    code,
    path,
    preview,
    saved: preview ? '' : code,
    past: [],
    future: []
  };
}
export const dirty = (tab: Tab) => tab.code !== tab.saved;
export function change(tab: Tab, code: string): Tab {
  if (code === tab.code) return tab;
  const limit = Math.min(100, Math.max(1, Math.floor(2_000_000 / Math.max(1, code.length))));
  return { ...tab, past: [...tab.past, tab.code].slice(-limit), code, future: [] };
}
export function history(tab: Tab, redo: boolean): Tab {
  const stack = redo ? tab.future : tab.past;
  if (!stack.length) return tab;
  const code = stack.at(-1)!;
  return redo
    ? { ...tab, code, future: stack.slice(0, -1), past: [...tab.past, tab.code] }
    : { ...tab, code, past: stack.slice(0, -1), future: [...tab.future, tab.code] };
}
export function external(tab: Tab, code: string) {
  if (tab.saved === code) return tab;
  if (dirty(tab) && tab.code !== code) return { ...tab, conflict: true };
  return { ...tab, code, saved: code, past: [], future: [], conflict: false };
}
