import { useEffect, useState, type RefObject } from 'react'

/**
 * Whether the element has come within a screen of the viewport yet (and stays true once it has):
 * for artwork far down the page, so it isn't fetched or set up until it's about to be seen.
 * (The element must be on the page from the first render: the ref is read once.)
 */
export function useNear(ref: RefObject<Element | null>): boolean {
  const [near, setNear] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el || near) return
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) setNear(true)
      },
      { rootMargin: '100% 0px' },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [ref, near])
  return near
}
