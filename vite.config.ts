import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  // MuMu's Android WebView 110 needs sRGB fallbacks for Tailwind's OKLCH palette.
  build: { cssTarget: 'chrome110' },
  plugins: [
    tailwindcss(),
    react(),
  ],
})
