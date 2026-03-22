'use client'

import { useEffect, useState } from 'react'
import { motion, useScroll, useMotionValueEvent } from 'framer-motion'

type View = 'home' | 'about'

interface NavbarProps {
  onNavigate: (view: View) => void
}

const LINKS: { label: string; view: View }[] = [
  { label: 'Home',  view: 'home'  },
  { label: 'About', view: 'about' },
]

// Navbar appears when cursor is within this many px of the top of the screen
const PROXIMITY_THRESHOLD = 200

export default function Navbar({ onNavigate }: NavbarProps) {
  const [scrolled,  setScrolled]  = useState(false)
  const [nearTop,   setNearTop]   = useState(false)
  const { scrollY } = useScroll()

  useMotionValueEvent(scrollY, 'change', (y) => {
    setScrolled(y > 50)
  })

  // Generous proximity: track raw mouse Y across the whole window
  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      setNearTop(e.clientY < PROXIMITY_THRESHOLD)
    }
    // Also hide when mouse leaves the window entirely
    const onLeave = () => setNearTop(false)

    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseleave', onLeave)
    return () => {
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseleave', onLeave)
    }
  }, [])

  const visible = !scrolled || nearTop

  return (
    <>
      {/* Ghost trigger zone — keeps the hover state active near the pill */}
      <div className="fixed top-0 left-0 w-full h-24 z-[90] pointer-events-none" />

      {/* Floating pill navbar */}
      <motion.nav
        className="fixed top-10 left-1/2 -translate-x-1/2 w-fit
                   bg-black/60 backdrop-blur-2xl border border-white/5 rounded-full
                   shadow-[0_20px_50px_rgba(0,0,0,0.5)] flex items-center z-[100]
                   whitespace-nowrap"
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: visible ? 1 : 0, y: visible ? 0 : -20 }}
        transition={{ type: 'spring', stiffness: 40, damping: 14 }}
        style={{ 
          pointerEvents: visible ? 'auto' : 'none',
          padding: '16px 32px',
          gap: '56px',
          display: 'flex',
          alignItems: 'center'
        }}
      >
        {/* Logo — resets to home */}
        <button
          onClick={() => onNavigate('home')}
          className="text-white tracking-[0.4em] font-bold text-xs whitespace-nowrap cursor-pointer"
        >
          EERIE
        </button>

        {/* Nav links */}
        <ul className="flex items-center gap-10">
          {LINKS.map(({ label, view }) => (
            <li key={label}>
              <button
                onClick={() => onNavigate(view)}
                className="text-white/40 hover:text-white transition-colors duration-500
                           tracking-[0.2em] text-[10px] uppercase whitespace-nowrap cursor-pointer"
              >
                {label}
              </button>
            </li>
          ))}
        </ul>
      </motion.nav>
    </>
  )
}
