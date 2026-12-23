import { describe, it, expect } from 'vitest';
import { parse, serialize, remove, templates, path, bounds, putLink, linkPath } from './graph';
import { locale, translate } from './locale';
import { change, draft, external, history, dirty } from './workspace';
import { ascii } from './render';
describe('Редактор', () => {
  it('сохраняет стрелки на пустом холсте без фиктивных блоков', () => {
    const graph = parse('flowchart TD')!;
    const arrow = {
      from: { x: -250, y: 30 },
      to: { x: 335, y: 280 },
      label: 'Пунктир "A" | B',
      arrow: '-.->'
    };
    putLink(graph, arrow);
    const read = parse(serialize(graph))!;
    expect(read.nodes).toEqual([]);
    expect(read.edges).toEqual([arrow]);
    expect(linkPath(read.edges[0], read.nodes).d).toBe('M-250 30 L335 280');
    const b = bounds(read);
    expect(b.x).toBeLessThan(-250);
    expect(b.x + b.w).toBeGreaterThan(335);
    expect(b.y + b.h).toBeGreaterThan(280);
    remove(read, { kind: 'edge', index: 0 });
    expect(serialize(read)).toBe('flowchart TD');
  });
  it('привязанный конец следует за границей блока, свободная точка остаётся на месте', () => {
    const graph = parse('flowchart LR\nA[Старт]')!;
    const link = { from: 'A', to: { x: 500, y: 0 }, label: 'Линия', arrow: '---' };
    putLink(graph, link);
    expect(linkPath(link, graph.nodes).start.x).toBe(73);
    graph.nodes[0].x = 100;
    graph.nodes[0].shape = 'diamond';
    graph.nodes[0].color = 3;
    const read = parse(serialize(graph))!;
    expect(read).toEqual(graph);
    expect(linkPath(link, read.nodes)).toMatchObject({ start: { x: 192, y: 0 }, end: link.to });
    remove(read, { kind: 'node', id: 'A' });
    expect(read.edges).toEqual([]);
  });
  it('после присоединения обоих концов сохраняет обычную связь Mermaid и верный индекс', () => {
    const graph = parse('flowchart LR\nA\nB')!;
    const arrow = { from: 'A', to: { x: 40, y: 20 }, arrow: '==>', label: 'Да | нет' };
    putLink(graph, { ...arrow, from: { x: 30, y: 0 } });
    const index = putLink(graph, arrow);
    const moved = putLink(graph, { ...arrow, to: 'B' }, index);
    expect(moved).toBe(0);
    const code = serialize(graph);
    expect(code).toContain('A ==>|Да #124; нет| B');
    expect(parse(code)?.edges[moved]).toEqual({ ...arrow, to: 'B' });
    expect(parse(code)).toEqual(graph);
  });
  it.each([
    '{}',
    'invalid',
    '{"from":"absent","to":{"x":1,"y":1},"label":"","arrow":"-->"}',
    '{"from":{"x":1e999,"y":2},"to":"A","label":"","arrow":"-->"}'
  ])('отклоняет повреждённую стрелку %s', (raw) => {
    expect(parse('flowchart TD\nA\n%% mc-arrow ' + raw)).toBeNull();
  });
  it.each(['ru', 'en', 'zh-CN'] as const)('шаблон %s сохраняет структуру и положение', (lang) => {
    const graph = parse(templates(translate(lang)).flow)!;
    expect(graph.nodes.length).toBe(6);
    graph.nodes[0].x = -88;
    graph.nodes[0].color = 4;
    graph.nodes[1].label = 'Ответ "да" <5 #34;|';
    graph.edges[1].label = 'а | б';
    expect(parse(serialize(graph))).toEqual(graph);
    expect(bounds(graph).x).toBeLessThan(-88);
  });
  it('понимает цепочку и удаляет связанные стрелки', () => {
    const graph = parse('%% comment\nflowchart LR\nA[Один] --> B{Два} -->|да| C((Три))')!;
    expect(graph.nodes[2].x).toBeGreaterThan(graph.nodes[0].x);
    expect(path(graph.nodes[0], graph.nodes[1]).d).toContain('C');
    remove(graph, { kind: 'node', id: 'B' });
    expect(graph.edges).toHaveLength(0);
    expect(serialize(graph)).toContain('%% comment');
  });
  it.each([
    'sequenceDiagram\nAlice->>Bob: Hello',
    'flowchart LR\nsubgraph X\nA\nend',
    'flowchart TB\nA --> A',
    'flowchart TD\nA --- B\nstyle A fill:#fff',
    'flowchart TD\nA(B)',
    'flowchart TD\nA[broken'
  ])('сохраняет сложный код в режиме просмотра %s', (s) => expect(parse(s)).toBeNull());
  it('завершает раскладку цикла', () => expect(parse('graph LR\n A-->B-->A')?.nodes).toHaveLength(2));
  it('ручные изменения не затираются при обновлении файла', () => {
    const original = draft('A', 'base', 'file.mmd');
    const changed = change(original, 'editing');
    expect(dirty(changed)).toBe(true);
    expect(history(history(changed, false), true)).toEqual(changed);
    expect(external(changed, 'new')).toMatchObject({ code: 'editing', conflict: true });
    expect(external(original, 'new')).toMatchObject({ code: 'new', saved: 'new' });
  });
  it('автоопределение языка', () =>
    expect(['ru_RU.UTF-8', 'zh-Hans', 'de'].map(locale)).toEqual(['ru', 'zh-CN', 'en']));
  it('экспорт в текст', async () =>
    expect(await ascii('flowchart LR\n A[Client] --> B[Server]')).toContain('Client'));
});
