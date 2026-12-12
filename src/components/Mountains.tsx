/**
 * The ink-wash mountains along the bottom of the hero. Still: they never react to the pointer.
 * The art (src/assets/mountains.webp) is ink as transparency, used as a CSS mask and coloured
 * by the theme: espresso on paper, pale sand on dark. See .mountains in global.css.
 */
export default function Mountains() {
  return <div className="mountains" aria-hidden />
}
