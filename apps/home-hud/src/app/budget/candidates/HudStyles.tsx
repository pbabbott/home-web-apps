/** Keyframes for the candidates page; all disabled under reduced motion. */
const css = `
@keyframes cand-rise {
  from { opacity: 0; transform: translateY(10px); }
  to   { opacity: 1; transform: none; }
}
@keyframes cand-grow {
  from { transform: scaleY(0); }
  to   { transform: scaleY(1); }
}
@keyframes cand-fill {
  from { transform: scaleX(0); }
  to   { transform: scaleX(1); }
}
@keyframes cand-blink {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.25; }
}
.cand-rise { animation: cand-rise 0.5s ease-out both; }
.cand-grow { transform-box: fill-box; transform-origin: bottom; animation: cand-grow 0.6s ease-out both; }
.cand-fill { transform-origin: left; animation: cand-fill 0.7s ease-out both; }
.cand-blink { animation: cand-blink 1.6s ease-in-out infinite; }
@media (prefers-reduced-motion: reduce) {
  .cand-rise, .cand-grow, .cand-fill, .cand-blink { animation: none !important; }
}
`;

export function HudStyles() {
  return <style>{css}</style>;
}

/** Faint grid behind the page. Decorative. */
export function HudBackdrop() {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      <div
        className="absolute inset-0 opacity-[0.07]"
        style={{
          backgroundImage:
            'linear-gradient(var(--color-primary-500) 1px, transparent 1px), linear-gradient(90deg, var(--color-primary-500) 1px, transparent 1px)',
          backgroundSize: '40px 40px',
        }}
      />
    </div>
  );
}
