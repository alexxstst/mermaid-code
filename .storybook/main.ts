import type { StorybookConfig } from '@storybook/react-vite';
export default {
  stories: ['../stories/**/*.stories.tsx'],
  framework: '@storybook/react-vite',
  viteFinal(config) {
    return {
      ...config,
      server: {
        ...config.server,
        watch: {
          ...config.server?.watch,
          ignored: ['**/src-tauri/**', '**/.cache/**', '**/storybook-static/**']
        }
      }
    };
  },
  core: { disableTelemetry: true }
} satisfies StorybookConfig;
