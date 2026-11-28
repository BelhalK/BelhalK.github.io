import { useEffect, useState } from 'react'
import { AnimatePresence, MotionConfig, motion } from 'motion/react'
import { TooltipProvider } from '@/components/ui/tooltip'
import { Toaster } from '@/components/ui/sonner'
import { ThemeProvider } from '@/lib/theme'
import { StoreProvider } from '@/lib/store'
import { Header } from '@/components/header'
import { RegistryView } from '@/components/registry'
import { NewTransferView, type Draft } from '@/components/new-transfer'
import { TransfersView } from '@/components/transfers'
import { CoverageView } from '@/components/coverage'

export type Route = 'registry' | 'new' | 'transfers' | 'coverage'
const ROUTES: Route[] = ['registry', 'new', 'transfers', 'coverage']
const readRoute = (): Route => {
  const r = location.hash.replace(/^#\/?/, '') as Route
  return ROUTES.includes(r) ? r : 'registry'
}

export function App() {
  const [route, setRoute] = useState<Route>(readRoute)
  const [draft, setDraft] = useState<Draft | undefined>()

  useEffect(() => {
    const on = () => setRoute(readRoute())
    addEventListener('hashchange', on)
    return () => removeEventListener('hashchange', on)
  }, [])

  const go = (r: Route, prefill?: Draft) => {
    if (r === 'new') setDraft(prefill)
    location.hash = `/${r}`
    scrollTo({ top: 0 })
  }

  return (
    <ThemeProvider>
      <StoreProvider>
        <MotionConfig reducedMotion="user">
          <TooltipProvider delayDuration={250}>
            <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-primary-foreground">
              Skip to content
            </a>
            <Header route={route} go={go} />
            <main id="main" className="mx-auto w-full max-w-7xl px-4 pt-6 pb-24 sm:px-6 lg:px-8">
              <AnimatePresence mode="wait">
                <motion.div
                  key={route}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.2, ease: 'easeOut' }}
                >
                  {route === 'registry' && <RegistryView go={go} />}
                  {route === 'new' && <NewTransferView key={JSON.stringify(draft)} draft={draft} go={go} />}
                  {route === 'transfers' && <TransfersView go={go} />}
                  {route === 'coverage' && <CoverageView go={go} />}
                </motion.div>
              </AnimatePresence>
            </main>
            <Toaster position="bottom-right" />
          </TooltipProvider>
        </MotionConfig>
      </StoreProvider>
    </ThemeProvider>
  )
}
