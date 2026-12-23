import { describe, it, expect } from 'vitest';
import { parse, serialize, remove, templates, path, bounds } from './graph';
import { locale, translate } from './locale';
import { change, draft, external, history, dirty } from './workspace';
import { ascii } from './render';
describe('Редактор', () => {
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
