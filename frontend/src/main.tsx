import { StrictMode, Suspense, lazy } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'

// Panel (dawna aplikacja FitjAIo) ładowany osobno, żeby landing był lekki
// i żeby style panelu nie wpływały na stronę główną.
// eslint-disable-next-line react-refresh/only-export-components
const Panel = lazy(() => import('./App.tsx'))

// eslint-disable-next-line react-refresh/only-export-components
const Landing = lazy(() => import('./landing/Landing.tsx'))

// eslint-disable-next-line react-refresh/only-export-components
const ClientApp = lazy(() => import('./clientapp/ClientApp.tsx'))

const path = window.location.pathname
// The store app (Capacitor build) is only the client app.
const native = import.meta.env.VITE_NATIVE === '1'
const isPanel = !native && path.startsWith('/panel')
const isClientApp = native || path === '/app' || path.startsWith('/app/')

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
      <Suspense fallback={null}>
        <Landing />
      </Suspense>
    )}
  </StrictMode>,
)
