import { invoke, isTauri } from '@tauri-apps/api/core';
import { save } from '@tauri-apps/plugin-dialog';
import { writeFile } from '@tauri-apps/plugin-fs';
import { bounds, size, type Graph, type Endpoint } from './graph';
import type { Text } from './locale';

export async function output(name: string, blob: Blob, ext: string, path?: string) {
  if (!isTauri()) {
    const a = document.createElement('a');
    a.download = name;
    a.href = URL.createObjectURL(blob);
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    return;
  }
  const file =
    path ??
    (await save({ defaultPath: name, filters: [{ name: ext.toUpperCase(), extensions: [ext] }] }));
  if (file) {
    await writeFile(file, new Uint8Array(await blob.arrayBuffer()));
    return file;
  }
}
export async function exportDiagram(
  ext: string,
  name: string,
  code: string,
  g: Graph | null,
  t: Text,
  dark: boolean
) {
  const file = name.replace(/\.(mmd|mermaid)$/i, '') + '.' + ext;
  const text = (s: string) => output(file, new Blob([s], { type: 'text/plain;charset=utf-8' }), ext);
  if (ext === 'mmd' || ext === 'mermaid') return text(code);
  if (ext === 'txt') return text(await (await import('./render')).ascii(code));
  if (ext === 'drawio' && g) {
    const b = bounds(g);
    const nodes = g.nodes.map((n) => {
      const { w, h } = size(n);
      return { ...n, w, h, x: n.x - w / 2 - b.x, y: n.y - h / 2 - b.y };
    });
    const local = (p: Endpoint) => (typeof p === 'string' ? p : { x: p.x - b.x, y: p.y - b.y });
    const edges = g.edges.map((e) => ({ ...e, from: local(e.from), to: local(e.to) }));
    return text(await invoke<string>('export_drawio', { diagram: { nodes, edges } }));
  }
  const svg = document.querySelector<SVGSVGElement>('.art svg')?.cloneNode(true) as
    SVGSVGElement | undefined;
  if (!svg) throw Error(t.loading);
  svg.querySelectorAll('.selected').forEach((e) => e.removeAttribute('class'));
  svg.querySelectorAll('[data-overlay]').forEach((e) => e.remove());
  svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  svg.style.backgroundColor = dark ? '#292824' : '#fffefa';
  const blob = new Blob([new XMLSerializer().serializeToString(svg)], {
    type: 'image/svg+xml;charset=utf-8'
  });
  if (ext === 'svg') return output(file, blob, ext);
  const url = URL.createObjectURL(blob);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const canvas = document.createElement('canvas');
    const w = image.naturalWidth,
      h = image.naturalHeight;
    const scale = Math.min(2, 8192 / Math.max(w, h), Math.sqrt(24000000 / (w * h)));
    if (!w || !h || scale < 0.1) throw Error(t.limit);
    canvas.width = Math.ceil(w * scale);
    canvas.height = Math.ceil(h * scale);
    const c = canvas.getContext('2d')!;
    c.fillStyle = svg.style.backgroundColor;
    c.fillRect(0, 0, canvas.width, canvas.height);
    c.drawImage(image, 0, 0, canvas.width, canvas.height);
    if (ext === 'clipboard') {
      const pngBase64 = canvas.toDataURL('image/png').split(',')[1];
      return invoke<void>('copy_image_to_clipboard', { pngBase64 });
    }
    const raster = await new Promise<Blob>((resolve, reject) =>
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(Error(t.limit))),
        ext === 'jpg' ? 'image/jpeg' : 'image/png',
        0.95
      )
    );
    return output(file, raster, ext);
  } finally {
    URL.revokeObjectURL(url);
  }
}
