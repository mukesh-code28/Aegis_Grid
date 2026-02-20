import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import AegisGrid from './AegisGrid.jsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AegisGrid />
  </StrictMode>,
)
