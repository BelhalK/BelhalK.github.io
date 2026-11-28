import type { StorybookConfig } from '@storybook/react-vite'

const config: StorybookConfig = {
  stories: ['../src/**/*.stories.tsx'],
  framework: { name: '@storybook/react-vite', options: {} },
  // The app is served under /mockup/; Storybook serves from its own root.
  viteFinal: (c) => ({ ...c, base: './' }),
}
export default config
