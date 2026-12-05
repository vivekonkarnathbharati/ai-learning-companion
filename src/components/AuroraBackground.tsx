/**
 * Deep ink ambient aurora background with subtle dot grid texture.
 */
export function AuroraBackground() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-ink-950"
    >
      <div className="absolute -left-32 -top-40 h-[34rem] w-[34rem] rounded-full bg-brand-500/25 blur-[120px] motion-safe:animate-drift" />
      <div className="absolute -bottom-40 -right-24 h-[30rem] w-[30rem] rounded-full bg-cyan-glow/15 blur-[120px] motion-safe:animate-drift [animation-delay:-9s]" />
      <div className="absolute inset-0 opacity-40 [background-image:radial-gradient(rgb(255_255_255/0.07)_1px,transparent_1px)] [background-size:24px_24px] [mask-image:radial-gradient(ellipse_at_center,black,transparent_75%)]" />
    </div>
  );
}
