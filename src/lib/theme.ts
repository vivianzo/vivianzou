import { useSyncExternalStore } from 'react'

/**
 * Light or dark. Light is the default; a choice is remembered. The inline script in
 * index.html applies the saved theme before the page paints, so there's no flash.
 */
export type Theme = 'light' | 'dark'

/** Prefixed: every github.io project site of this account shares one origin and one localStorage. */
export const THEME_KEY = 'vz-theme'

const listeners = new Set<() => void>()

export function getTheme(): Theme {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'
}

export function setTheme(t: Theme) {
  document.documentElement.dataset.theme = t
  try {
    localStorage.setItem(THEME_KEY, t)
  } catch {
    // storage blocked: the theme still applies for this visit
  }
  listeners.forEach((l) => l())
}

// another open tab changed the theme: follow it
addEventListener('storage', (e) => {
  if (e.key !== THEME_KEY) return
  document.documentElement.dataset.theme = e.newValue === 'dark' ? 'dark' : 'light'
  listeners.forEach((l) => l())
})

function subscribe(l: () => void) {
  listeners.add(l)
  return () => listeners.delete(l)
}

export function useTheme(): Theme {
  return useSyncExternalStore(subscribe, getTheme, () => 'light')
}
