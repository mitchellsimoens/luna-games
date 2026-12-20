import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './platform/zodConfig'
import '@fontsource/fredoka/500.css'
import '@fontsource/fredoka/600.css'
import '@fontsource/fredoka/700.css'
import '@fontsource/nunito/600.css'
import '@fontsource/nunito/800.css'
import './styles/global.css'
import './styles/themes.css'
import './platform/ui/ui.css'
import App from './App.tsx'
import { warmGames } from './platform/games/warm'
import { launch } from './platform/pwa/launch'
import { applyWaitingWorker, registerServiceWorker } from './platform/pwa/registerSW'

function render(): void {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <App />
    </StrictMode>,
  )
  if (import.meta.env.PROD) warmGames()
}

if (import.meta.env.PROD) {
  void launch({ render, applyWaitingWorker, registerServiceWorker })
} else {
  render()
}
