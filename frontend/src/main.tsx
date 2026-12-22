import { StrictMode, Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import Landing from './landing/Landing'

// Panel (dawna aplikacja FitjAIo) ładowany osobno, żeby landing był lekki
// i żeby style panelu nie wpływały na stronę główną.
// eslint-disable-next-line react-refresh/only-export-components
const Panel = lazy(() => import('./App.tsx'))

// eslint-disable-next-line react-refresh/only-export-components
const ClientApp = lazy(() => import('./clientapp/ClientApp.tsx'))

const path = window.location.pathname
const isPanel = path.startsWith('/panel')
const isClientApp = path === '/app' || path.startsWith('/app/')

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {isPanel ? (
      <Suspense fallback={null}>
        <Panel />
      </Suspense>
    ) : isClientApp ? (
      <Suspense fallback={null}>
        <ClientApp />
      </Suspense>
    ) : (
      <Landing />
    )}
  </StrictMode>,
)
