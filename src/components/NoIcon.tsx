/** Placeholder when an entity has no artwork: a neutral silhouette, never the first character of the name. */
export function NoIcon({ size = 28, className = '' }: { size?: number; className?: string }) {
  return (
    <span aria-hidden="true" className={'grid shrink-0 place-items-center rounded-[4px] bg-panel2 text-field ' + className} style={{ width: size, height: size }}>
      <svg viewBox="0 0 20 20" width={Math.round(size * 0.6)} height={Math.round(size * 0.6)} fill="currentColor"><circle cx="10" cy="7" r="3.6" /><path d="M3.5 17.5c.6-3.5 3.3-5.6 6.5-5.6s5.9 2.1 6.5 5.6z" /></svg>
    </span>
  );
}
