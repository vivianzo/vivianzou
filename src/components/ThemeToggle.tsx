import { setTheme, useTheme } from '../lib/theme'

/** The half-filled circle from the design: switches between light and dark. */
export default function ThemeToggle() {
  const theme = useTheme()
  return (
    <button type="button" className="theme-toggle" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} aria-label="Dark mode" aria-pressed={theme === 'dark'}>
      <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden>
        <circle cx="8" cy="8" r="6.75" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <path d="M8 1.25a6.75 6.75 0 0 1 0 13.5z" fill="currentColor" />
      </svg>
    </button>
  )
}
