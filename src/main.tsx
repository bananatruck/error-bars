import { StrictMode, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import './fonts.ts'
import './styles.css'
import { HeroDemo } from './ui/HeroDemo.tsx'
import { Workbench } from './ui/Workbench.tsx'

// The page's words are in index.html; only the two live parts are drawn here.
function mount(id: string, node: ReactNode): void {
  createRoot(document.getElementById(id)!).render(<StrictMode>{node}</StrictMode>)
}
mount('hero-demo', <HeroDemo />)
mount('calculator', <Workbench />)
