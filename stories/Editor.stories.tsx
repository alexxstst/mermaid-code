import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState, type ReactNode } from 'react';
import { App, Question } from '../src/App';
import { Source } from '../src/Code';
import { Stage } from '../src/Stage';
import { translate } from '../src/locale';
import { templates, parse } from '../src/graph';
const meta = {
  title: 'Mermaid Code/Редактор',
  component: App,
  args: { initial: 'auto', system: 'ru' }
} satisfies Meta<typeof App>;
export default meta;
type Story = StoryObj<typeof meta>;
export const Workspace: Story = {};
export const English: Story = { args: { system: 'en' } };
export const Chinese: Story = { args: { initial: 'zh-CN' } };
const t = translate('ru');
function Frame({ children, dark = false }: { children: ReactNode; dark?: boolean }) {
  return (
    <div className={dark ? 'app dark' : 'app'}>
      <div className="work">{children}</div>
    </div>
  );
}
function Example({ dark = false, source = templates(t).flow }: { dark?: boolean; source?: string }) {
  const [code, setCode] = useState(source);
  return (
    <Frame dark={dark}>
      <Source
        t={t}
        code={code}
        onChange={setCode}
        onCopy={() => void navigator.clipboard.writeText(code)}
        onHide={() => setCode(source)}
      />
      <div className="board">
        <Stage
          t={t}
          dark={dark}
          graph={parse(code)}
          source={code}
          onChange={setCode}
          onSelect={() => {}}
        />
      </div>
    </Frame>
  );
}
export const Drawing: Story = { render: () => <Example /> };
export const Arrows: Story = {
  render: () => (
    <Example
      source={
        'flowchart LR\n  A["Заявка"] --> B["Ответ"]\n  %% mc-arrow {"from":{"x":120,"y":145},"to":"B","label":"Вход","arrow":"-.->"}\n  %% mc-arrow {"from":{"x":-70,"y":210},"to":{"x":320,"y":210},"label":"Свободная стрелка","arrow":"-->"}'
      }
    />
  )
};
export const Night: Story = { render: () => <Example dark /> };
export const Sequence: Story = { render: () => <Example source={templates(t).seq} /> };
export const ParseError: Story = {
  render: () => (
    <Example
      source="flowchart LR&#10; A[..."
    />
  )
};
function Feedback() {
  const [open, setOpen] = useState(true);
  const [message, setMessage] = useState('');
  return (
    <Frame>
      <button onClick={() => setOpen(true)}>{t.question}</button>
      <p>{message}</p>
      {open && (
        <Question
          t={t}
          node="C"
          close={() => setOpen(false)}
          submit={async (value) => {
            setMessage(value);
            setOpen(false);
          }}
        />
      )}
    </Frame>
  );
}
export const Callback: Story = { render: () => <Feedback /> };
