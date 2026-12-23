import mermaid from 'mermaid';
import DOMPurify from 'dompurify';
import { ICON_PACKS } from './iconPacks';
mermaid.registerIconPacks(
  ICON_PACKS.flatMap(({ prefixes, loader }) => prefixes.map((name) => ({ name, loader })))
);
let sequence = 0;
export async function render(code: string, dark: boolean) {
  const { svg } = await mermaid.render('diagram' + ++sequence, code, {
    config: {
      theme: dark ? 'dark' : 'neutral',
      securityLevel: 'strict',
      fontFamily: 'Arial, sans-serif'
    }
  });
  const clean = DOMPurify.sanitize(svg, {
    USE_PROFILES: { svg: true, svgFilters: true },
    ADD_TAGS: ['style'],
    FORBID_TAGS: ['foreignObject', 'a', 'image', 'animate', 'set'],
    FORBID_ATTR: ['href', 'xlink:href']
  });
  const template = document.createElement('template');
  template.innerHTML = clean;
  const el = template.content.querySelector('svg');
  if (!el) throw Error('SVG');
  const box = el.viewBox.baseVal;
  const w = box.width || parseFloat(el.getAttribute('width') || '800'),
    h = box.height || parseFloat(el.getAttribute('height') || '600');
  el.style.removeProperty('max-width');
  el.setAttribute('width', String(w));
  el.setAttribute('height', String(h));
  return { svg: el.outerHTML, w, h };
}
export async function ascii(code: string) {
  const { text } = await mermaid.render('ascii', code, {
    format: 'ascii',
    config: { ascii: { charset: 'unicode', padding: 'compact' } }
  });
  return text;
}
