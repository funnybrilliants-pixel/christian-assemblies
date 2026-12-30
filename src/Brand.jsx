import React from 'react'
import { Moon, Sun } from 'lucide-react'

export function Brand({ name }) {
  return (
    <div className="wordmark">
      <img width="42" height="46" src="/church.svg" alt="" />
      <strong>{name || <>Christian <span>Assemblies</span></>}</strong>
    </div>
  )
}

export function ThemeToggle({ theme, onToggle }) {
  const dark = theme === 'dark'
  return (
    <button type="button" className="icon-button theme-toggle" aria-label="Toggle color theme"
      aria-pressed={dark} title={dark ? 'Switch to light theme' : 'Switch to dark theme'} onClick={onToggle}>
      {dark ? <Sun size={19} /> : <Moon size={19} />}
    </button>
  )
}

export function Sunrise() {
  return (
    <svg className="sunrise" viewBox="0 0 96 55" fill="none" stroke="currentColor" strokeLinecap="round" aria-hidden="true">
      {Array.from({ length: 17 }, (_, i) => (
        <path key={i} d={i % 2 ? 'M48 20V14' : 'M48 19V7'} transform={`rotate(${(i - 8) * 10.5} 48 44)`} />
      ))}
      <path d="M48 21v21M41 28h14" strokeWidth="2.1" />
      <path d="M6 46Q24 37 48 45T90 46M32 50Q58 37 80 43" strokeWidth="1.65" />
    </svg>
  )
}
