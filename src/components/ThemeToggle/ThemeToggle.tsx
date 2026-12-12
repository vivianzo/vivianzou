import { setTheme, useTheme } from '../../lib/theme'
import './ThemeToggle.css'

/** The half-filled circle from the design: switches between light and dark. */
export default function ThemeToggle() {
  const theme = useTheme()
  return (
    <button type="button" className="theme-toggle" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} aria-label="Dark mode" aria-pressed={theme === 'dark'}>
      <svg width="22" height="22" viewBox="0 0 22 22" aria-hidden>
        <circle cx="11" cy="11" r="8.3" fill="none" stroke="currentColor" strokeWidth="1.4" />
        <path d="M11 2.7a8.3 8.3 0 0 1 0 16.6z" fill="currentColor" />
      </svg>
    </button>
  )
}
