import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/fredoka/500.css'
import '@fontsource/fredoka/600.css'
import '@fontsource/fredoka/700.css'
import '@fontsource/nunito/600.css'
import '@fontsource/nunito/800.css'
import './styles/global.css'
import './styles/themes.css'
import './platform/ui/ui.css'
import App from './App.tsx'
import { applyWaitingWorker, registerServiceWorker } from './platform/pwa/registerSW'

function render(): void {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
}

/** A reload that never arrives must not leave a blank screen. */
const APPLY_UPDATE_TIMEOUT_MS = 1500

async function launch(): Promise<void> {
  if (import.meta.env.PROD) {
    // A newer version downloaded earlier is applied now, before anything is on screen.
    const reloading = await Promise.race([
      applyWaitingWorker(),
      new Promise<boolean>((resolve) => setTimeout(() => resolve(false), APPLY_UPDATE_TIMEOUT_MS)),
    ])
    if (reloading) {
      // Render only if the swap stalls, so play is never interrupted by a late reload.
      setTimeout(() => {
        void registerServiceWorker()
        render()
      }, APPLY_UPDATE_TIMEOUT_MS)
      return
    }
    void registerServiceWorker()
  }
  render()
}

void launch()
