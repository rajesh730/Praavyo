/** A navy banner with the sun and the feathers of the Praavyo logo, for a profile without a cover photo. */
export default function FeatherBanner({ className = "" }) {
  return (
    <div className={`overflow-hidden bg-bar ${className}`} aria-hidden="true">
      <svg viewBox="0 0 1200 200" preserveAspectRatio="xMaxYMid slice" className="block h-full w-full" fill="none">
        <circle cx="1010" cy="52" r="24" fill="var(--color-marigold)" />
        <path d="M560 200C760 190 960 150 1200 20V84C1010 168 820 200 640 200Z" fill="var(--color-marigold)" />
        <path d="M660 200C860 194 1040 160 1200 96V146C1060 186 900 200 760 200Z" fill="#3f8ae6" />
        <path d="M800 200C960 196 1090 180 1200 158V200Z" fill="#bccfeb" />
      </svg>
    </div>
  );
}
