/** The band behind the photo: hills at sunrise in Praavyo's own colours. */
export default function CareerCover({ className = "" }) {
  return (
    <svg aria-hidden viewBox="0 0 900 200" preserveAspectRatio="xMidYMax slice" className={`block ${className}`}>
      <rect width="900" height="200" fill="#fff3d9" />
      <circle cx="690" cy="92" r="46" fill="#fbab00" />
      <path d="M0 128 120 54l92 62 118-84 148 104 92-56 128 74 84-46 118 62v130H0Z" fill="#bccfeb" />
      <path d="M0 158c120-44 232-30 350-8s226 28 340-4 150-30 210-18v72H0Z" fill="#0d4093" />
      <path d="M0 184c150-26 320-14 470-2s300 2 430-20v38H0Z" fill="#052a5e" />
    </svg>
  );
}
