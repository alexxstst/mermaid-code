import { createRoot } from 'react-dom/client';
import { invoke } from '@tauri-apps/api/core';
import { locale, type Language, type Preference } from './locale';
import { desktop } from './desktop';
import { App } from './App';
import './style.css';

async function start() {
  const [initial, system] = desktop
    ? await invoke<[Preference, Language]>('language_settings')
    : ['auto' as const, locale(navigator.language)];
  createRoot(document.getElementById('root')!).render(<App initial={initial} system={system} />);
}
void start();
