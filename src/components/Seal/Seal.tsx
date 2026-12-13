import { useId } from 'react'

/** The blossom carved into the home seal (the Figma "Blossom mark"). */
const BLOSSOM = (
  <>
    <g fill="var(--sand-sand)">
      <circle cx="22.75" cy="15.13" r="5.92" />
      <circle cx="32.06" cy="20.07" r="5.6" />
      <circle cx="30.22" cy="30.45" r="6.08" />
      <circle cx="19.79" cy="31.91" r="5.44" />
      <circle cx="15.18" cy="22.45" r="5.76" />
      <circle cx="24" cy="24" r="6" />
    </g>
    <g stroke="var(--vermilion)" strokeWidth="0.72">
      <path d="M24 24L23 16.87M24 24L30.47 20.84M24 24L29 29.18M24 24L20.62 30.36M24 24L16.91 22.75" />
    </g>
    <g fill="var(--vermilion)">
      <circle cx="23" cy="16.87" r="0.96" />
      <circle cx="30.47" cy="20.84" r="0.96" />
      <circle cx="29" cy="29.18" r="0.96" />
      <circle cx="20.62" cy="30.36" r="0.96" />
      <circle cx="16.91" cy="22.75" r="0.96" />
      <circle cx="24" cy="24" r="2.4" />
    </g>
  </>
)

/** Bamboo, for the Work seal (the Figma Seal, Motif=Bamboo): its 36px motif box, fitted to 48. */
const BAMBOO = (
  <g fill="var(--sand-sand)" transform="translate(10.4 11.2) scale(0.8)">
    <path d="M11.2 0H8.4C7.6268 0 7 0.626801 7 1.4V8C7 8.7732 7.6268 9.4 8.4 9.4H11.2C11.9732 9.4 12.6 8.7732 12.6 8V1.4C12.6 0.626801 11.9732 0 11.2 0Z" />
    <path d="M11.2 10.8H8.4C7.6268 10.8 7 11.4268 7 12.2V19.8C7 20.5732 7.6268 21.2 8.4 21.2H11.2C11.9732 21.2 12.6 20.5732 12.6 19.8V12.2C12.6 11.4268 11.9732 10.8 11.2 10.8Z" />
    <path d="M11.2 22.6H8.4C7.6268 22.6 7 23.2268 7 24V30.6C7 31.3732 7.6268 32 8.4 32H11.2C11.9732 32 12.6 31.3732 12.6 30.6V24C12.6 23.2268 11.9732 22.6 11.2 22.6Z" />
    <path d="M22.2 6H20.2C19.5373 6 19 6.53726 19 7.2V12.8C19 13.4627 19.5373 14 20.2 14H22.2C22.8627 14 23.4 13.4627 23.4 12.8V7.2C23.4 6.53726 22.8627 6 22.2 6Z" />
    <path d="M22.2 15.3H20.2C19.5373 15.3 19 15.8373 19 16.5V22.1C19 22.7627 19.5373 23.3 20.2 23.3H22.2C22.8627 23.3 23.4 22.7627 23.4 22.1V16.5C23.4 15.8373 22.8627 15.3 22.2 15.3Z" />
    <path d="M22.2 24.6H20.2C19.5373 24.6 19 25.1373 19 25.8V30.8C19 31.4627 19.5373 32 20.2 32H22.2C22.8627 32 23.4 31.4627 23.4 30.8V25.8C23.4 25.1373 22.8627 24.6 22.2 24.6Z" />
    <path d="M12.6 10C18 5 26 3.5 33 5C26 8.5 18 10 12.6 10Z" />
    <path d="M12.6 11C19 11.5 26 15 31 20C24 18.5 18 15 12.6 11Z" />
    <path d="M23.4 15C26 11.5 30 10 34 10.5C31 13.5 27 15 23.4 15Z" />
    <path d="M7 22C4 18 1.5 17 0 17.5C2 21 4.5 22.5 7 22Z" />
  </g>
)

/** An orchid, for the About seal (the Figma Seal, Motif=Orchid): its 36px motif box, fitted to 48. */
const ORCHID = (
  <g transform="translate(9.6 9.6) scale(0.8)">
    <g stroke="var(--sand-sand)" strokeLinecap="round">
      <path d="M5.19721 33.2684C9.09674 20.5093 17.7748 11.0918 34.0846 7.22003" strokeWidth="3.4" />
      <path d="M8.18971 33.4777C12.6683 26.7737 19.9302 23.2718 29.9059 23.9693" strokeWidth="2.8" />
      <path d="M4.2693 32.2011C3.76003 25.1484 6.24346 18.3049 11.6498 12.6683" strokeWidth="2.4" />
    </g>
    <g fill="var(--sand-sand)">
      <path d="M27.8777 17.1413C29.0691 16.5602 29.0535 14.0772 27.843 11.5952C26.6325 9.11328 24.6854 7.5723 23.494 8.15335C22.3027 8.73441 22.3182 11.2175 23.5288 13.6994C24.7393 16.1814 26.6864 17.7223 27.8777 17.1413Z" />
      <path d="M26.4694 18.2156C27.0505 19.4069 29.5335 19.3913 32.0155 18.1808C34.4974 16.9703 36.0384 15.0232 35.4574 13.8318C34.8763 12.6405 32.3933 12.6561 29.9113 13.8666C27.4294 15.0771 25.8884 17.0242 26.4694 18.2156Z" />
      <path d="M20.7849 15.1118C19.9792 15.9461 20.6788 17.9286 22.3473 19.5399C24.0159 21.1513 26.0217 21.7812 26.8273 20.9469C27.633 20.1126 26.9335 18.13 25.2649 16.5187C23.5963 14.9074 21.5906 14.2775 20.7849 15.1118Z" />
      <path d="M26.8196 17.9393C27.9215 18.0164 28.8772 17.1856 28.9543 16.0837C29.0313 14.9818 28.2005 14.0261 27.0986 13.9491C25.9968 13.872 25.0411 14.7028 24.964 15.8047C24.887 16.9066 25.7177 17.8623 26.8196 17.9393Z" />
    </g>
  </g>
)

/** A lotus, for the Contact seal (the Figma Seal, Motif=Lotus): drawn in a 16px box, fitted to 48. */
const LOTUS = (
  <g fill="var(--sand-sand)" transform="translate(9.2 9.2) scale(1.846)">
    <path d="M8.6575 3.57007C10.0193 5.83726 9.77751 9.29548 8.1134 11.3511C6.75157 9.08388 6.99339 5.62566 8.6575 3.57007Z" />
    <path d="M7.50833 11.3087C5.36417 10.29 4.44972 7.83691 4.83212 5.47449C6.48566 6.6761 7.43033 8.69692 7.50833 11.3087Z" />
    <path d="M8.71868 11.3934C10.9837 10.683 12.2307 8.381 12.1808 5.98836C10.3761 6.94814 9.15941 8.81782 8.71868 11.3934Z" />
    <path d="M7.00224 11.7077C4.6096 11.7576 2.97118 10.3399 2.44367 8.56543C4.38892 8.70145 6.04246 9.90306 7.00224 11.7077Z" />
    <path d="M9.16418 11.8589C11.5266 12.2413 13.3464 11.0654 14.1157 9.38164C12.1705 9.24561 10.3658 10.2054 9.16418 11.8589Z" />
    <path d="M2.799 12.8039C5.44103 12.2936 10.6284 12.6563 13.1737 13.5294C10.5437 13.8667 5.35639 13.504 2.799 12.8039Z" />
  </g>
)

const MOTIFS = { blossom: BLOSSOM, bamboo: BAMBOO, orchid: ORCHID, lotus: LOTUS }

/**
 * A vermilion seal: carved stone with a grainy, slightly uneven print. The motif is the home
 * seal's blossom, bamboo for Work, an orchid for About, or a lotus for Contact.
 */
export default function Seal({ size = 48, motif = 'blossom' }: { size?: number; motif?: keyof typeof MOTIFS }) {
  // unique per instance, so two seals on the page don't share (or lose) the filter
  const filter = 'seal-print-' + useId().replace(/[^a-zA-Z0-9]/g, '')
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden>
      <g filter={`url(#${filter})`}>
        <path d="M0 -1.2L5.36 0.56L10.64 0.24L16 0.56L21.36 0.08L26.64 0.96L32 0.8L37.36 0.64L42.64 0.88L47.2 0L47.68 5.36L48.56 10.64L47.2 16L48.72 21.36L47.36 26.64L48.64 32L48.8 37.36L47.12 42.64L48 48.96L42.64 47.6L37.36 48.72L32 48.24L26.64 47.36L21.36 48.56L16 47.92L10.64 47.84L5.36 48H-1.36L-0.88 42.64L-0.4 37.36L0.24 32L-0.88 26.64L-0.24 21.36L0.48 16L-0.88 10.64L0.96 5.36L0 -1.2Z" fill="var(--vermilion)" />
        <path d="M4 3.2L8.48 4L12.88 3.44L17.36 3.76L21.76 4.48L26.24 3.68L30.64 3.52L35.12 3.92H39.52L43.36 4L44 8.48L43.76 12.88L44.4 17.36L43.6 21.76L43.84 26.24L43.76 30.64L43.52 35.12L43.84 39.52L44 44.64L39.52 44L35.12 43.52L30.64 43.76L26.24 43.6L21.76 44.56L17.36 44.4L12.88 43.76L8.48 44.24L4.32 44L4.48 39.52L4.4 35.12L3.84 30.64L4.48 26.24L4.4 21.76L4.56 17.36L3.44 12.88L3.52 8.48L4 3.2Z" stroke="var(--sand-sand)" strokeWidth="2.08" />
        {MOTIFS[motif]}
      </g>
      <defs>
        {/* speckles of paper showing through the ink, then a slight wobble, as in the design */}
        <filter id={filter} x="-2.56" y="-2.4" width="52.56" height="52.56" filterUnits="userSpaceOnUse" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="0.78" numOctaves="3" stitchTiles="stitch" seed="0" />
          <feColorMatrix type="luminanceToAlpha" />
          <feComponentTransfer result="specks">
            <feFuncA type="discrete" tableValues="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 1 1 1 1 1 1 1 1 1 1 1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0" />
          </feComponentTransfer>
          <feComposite in="specks" in2="SourceGraphic" operator="in" result="clipped" />
          <feFlood floodColor="#f5ebe0" />
          <feComposite in2="clipped" operator="in" result="paper" />
          <feMerge result="printed">
            <feMergeNode in="SourceGraphic" />
            <feMergeNode in="paper" />
          </feMerge>
          <feTurbulence type="fractalNoise" baseFrequency="0.83" numOctaves="3" seed="0" />
          <feDisplacementMap in="printed" scale="2.4" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </defs>
    </svg>
  )
}
