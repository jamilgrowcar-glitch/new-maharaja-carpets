/**
 * Line drawing of a furnished room in the style of an interior elevation drawing,
 * with drafting dimension lines. It draws itself once on page load (skipped when
 * the visitor prefers reduced motion). Swap for real photography when available.
 */
export function HeroIllustration() {
  return (
    <svg viewBox="0 76 520 324" className="hero-drawing h-auto w-full" role="img" aria-label="Line drawing of a living room with a sofa, arched window, floor lamp and plant">
      <g fill="none" stroke="var(--color-gold-soft)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        {/* floor and rug */}
        <path className="draw" d="M16 384H504" />
        <path className="draw" d="M90 384l14-10h276l14 10" />

        {/* arched window with glazing bars */}
        <path className="draw" d="M384 300V150a56 56 0 0 1 112 0v150Z" />
        <path className="draw" d="M440 94v206M384 196h112M396 300h88" />

        {/* sofa: back, seat, arms, cushions, legs */}
        <path className="draw" d="M140 300v-46a10 10 0 0 1 10-10h184a10 10 0 0 1 10 10v46" />
        <path className="draw" d="M116 362v-74a14 14 0 0 1 28 0v26h196v-26a14 14 0 0 1 28 0v74Z" />
        <path className="draw" d="M144 314h196M242 314v48M190 262h44M250 262h44" />
        <path className="draw" d="M128 362v14M356 362v14" />

        {/* floor lamp */}
        <path className="draw" d="M72 384h28M86 384V196M64 196h44l-10-34H74Z" />

        {/* plant in pot */}
        <path className="draw" d="M18 384l-4-34h36l-4 34Z" />
        <path className="draw" d="M32 350c0-26-14-38-24-44M32 350c0-30 8-44 20-52M32 350c2-18 10-26 20-28" />
      </g>

      {/* dimension lines in solid gold */}
      <g stroke="var(--color-gold)" strokeWidth="1.2" fill="none">
        <path className="draw-late" d="M116 226h252M116 219v14M368 219v14" />
        <path className="draw-late" d="M508 94v206M501 94h14M501 300h14" />
      </g>
      <g fill="var(--color-gold-soft)" fontFamily="var(--font-sans)" fontSize="11" letterSpacing="1.5">
        <text x="242" y="216" textAnchor="middle" className="fade-late">measured to fit</text>
      </g>

      <style>{`
        .hero-drawing .draw, .hero-drawing .draw-late { stroke-dasharray: 900; stroke-dashoffset: 900; animation: hero-draw 1.8s ease-out forwards; }
        .hero-drawing .draw-late { animation-delay: 1.2s; animation-duration: 1s; }
        .hero-drawing .fade-late { opacity: 0; animation: hero-fade .6s ease-out 2s forwards; }
        @keyframes hero-draw { to { stroke-dashoffset: 0; } }
        @keyframes hero-fade { to { opacity: 1; } }
        @media (prefers-reduced-motion: reduce) {
          .hero-drawing .draw, .hero-drawing .draw-late { stroke-dashoffset: 0; animation: none; }
          .hero-drawing .fade-late { opacity: 1; animation: none; }
        }
      `}</style>
    </svg>
  );
}
