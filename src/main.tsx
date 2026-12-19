import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/plus-jakarta-sans'
import './index.css'
import './design.css'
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
