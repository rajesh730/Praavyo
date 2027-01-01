/**
 * A small copy of the real certificate (CertificateSheet): ivory paper, the
 * navy and gold waves, the name and what it is for. Only a picture of it: the
 * card beside it says the same in readable words.
 */
const NAVY = "#16345f";
const GOLD = "#f7b731";

export default function MiniCertificate({ name, result, title }) {
  return (
    <span aria-hidden className="relative block aspect-[794/1123] w-full overflow-hidden rounded-md border border-line bg-[#fbf5e8] text-center shadow-sm">
      <svg viewBox="0 0 120 170" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
        <path d="M0 0H78C66 9 42 19 0 22Z" fill={NAVY} />
        <path d="M0 24C42 21 68 10 81 -1" fill="none" stroke={GOLD} strokeWidth="3" />
        <path d="M120 0V170H113C116 130 116 50 110 0Z" fill={NAVY} />
        <path d="M0 146C18 156 74 157 120 144V170H0Z" fill={NAVY} />
        <path d="M0 144C18 154 74 155 120 142" fill="none" stroke={GOLD} strokeWidth="3" />
      </svg>
      <span className="absolute inset-x-[10%] bottom-[18%] top-[17%] flex flex-col items-center justify-center gap-1 overflow-hidden font-serif leading-tight text-[#16345f]">
        <span className="text-[8px] font-semibold tracking-wide">CERTIFICATE</span>
        <span className="h-px w-8 bg-[#f7b731]" />
        <span className="line-clamp-2 text-[12px] italic [overflow-wrap:anywhere]">{name}</span>
        <span className="text-[9px] font-semibold">{result}</span>
        <span className="line-clamp-2 text-[8px] [overflow-wrap:anywhere]">{title}</span>
      </span>
    </span>
  );
}
