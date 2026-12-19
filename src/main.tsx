import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { initializeNativeRuntime } from './lib/native'

void initializeNativeRuntime().catch((error: unknown) => {
  console.error('Native runtime initialization failed:', error)
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
