import type { Preview } from '@storybook/react-vite'
import '@fontsource-variable/inter'
import '@fontsource-variable/fraunces'
import '../src/index.css'
import { TooltipProvider } from '../src/components/ui/tooltip'
import { StoreProvider } from '../src/lib/store'

const preview: Preview = {
  globalTypes: {
    theme: {
      description: 'Light or dark',
      toolbar: { title: 'Theme', icon: 'mirror', items: ['light', 'dark'], dynamicTitle: true },
    },
  },
  initialGlobals: { theme: 'light' },
  decorators: [
    (Story, ctx) => {
      document.documentElement.classList.toggle('dark', ctx.globals.theme === 'dark')
      return (
        <StoreProvider>
          <TooltipProvider>
            <div className="bg-background p-6 text-foreground">
              <Story />
            </div>
          </TooltipProvider>
        </StoreProvider>
      )
    },
  ],
}
export default preview
