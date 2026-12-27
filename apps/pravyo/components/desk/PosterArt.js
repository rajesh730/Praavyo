import { useId } from "react";

/**
 * The drawn pictures behind Praavyo Desk's posters. The top half stays calm,
 * because the words stand there in white; what happens is in the lower half.
 * Names: DESK_LOOKS in lib/desk/deskPlan.js.
 */
/** 0 to 1, the same for the same seed. Rounded, because a server and a phone differ in the last digits. */
const dot = (seed) => { const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453; return Math.round((x - Math.floor(x)) * 1000) / 1000; };
const many = (count, draw) => Array.from({ length: count }, (_, index) => draw(index));

const Peak = ({ x, y, w, h, light, shade }) => (
  <>
    <path d={`M${x} ${y}L${x - w} ${y + h}H${x + w * 0.1}L${x - w * 0.08} ${y + h * 0.5}L${x + w * 0.1} ${y + h * 0.28}Z`} fill={light} />
    <path d={`M${x} ${y}L${x + w} ${y + h}H${x + w * 0.1}L${x - w * 0.08} ${y + h * 0.5}L${x + w * 0.1} ${y + h * 0.28}Z`} fill={shade} />
    <path d={`M${x - w * 0.3} ${y + h * 0.34}l${-w * 0.16} ${h * 0.3}l${w * 0.13} ${-h * 0.08}ZM${x - w * 0.42} ${y + h * 0.56}l${-w * 0.14} ${h * 0.26}l${w * 0.13} ${-h * 0.09}Z`} fill={shade} opacity=".75" />
    <path d={`M${x + w * 0.36} ${y + h * 0.4}l${w * 0.16} ${h * 0.3}l${-w * 0.15} ${-h * 0.08}Z`} fill={light} opacity=".5" />
  </>
);
const Cloud = ({ x, y, s = 1, fill = "#fff", opacity = 0.95 }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`} fill={fill} opacity={opacity}>
    <ellipse cx="0" cy="14" rx="62" ry="17" /><circle cx="-24" cy="4" r="20" /><circle cx="4" cy="-7" r="26" /><circle cx="31" cy="5" r="18" />
  </g>
);
const House = ({ x, y, s = 1, wall, roof, light }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`}><path d="M0 0h26v18H0z" fill={wall} /><path d="M-5 0 13-13 31 0z" fill={roof} /><path d="M9 6h8v8H9z" fill={light} /></g>
);
const Marigold = ({ x, y, r }) => <g transform={`translate(${x} ${y})`}><circle r={r} fill="#f08a1d" />{many(8, (i) => <circle key={i} cx={(Math.cos((i * Math.PI) / 4) * r * 0.78).toFixed(1)} cy={(Math.sin((i * Math.PI) / 4) * r * 0.78).toFixed(1)} r={r * 0.42} fill="#fbab00" />)}<circle r={r * 0.4} fill="#d96b10" /></g>;
/** A child seen from the side or the front, in school uniform. */
const Child = ({ x, y, s = 1, girl = false, arm }) => (
  <g transform={`translate(${x} ${y}) scale(${s})`} strokeLinecap="round" fill="none">
    <path d="M-7-28V-3M7-28V-3" stroke="#8a5238" strokeWidth="7" /><path d="M-8-1h5M6-1h5" stroke="#1d1b26" strokeWidth="6" />
    <path d={girl ? "M-12-48h24l8 26h-40z" : "M-12-48h24l2 24H2l-2-8-2 8h-12z"} fill="#173a6b" />
    <path d="M-13-46c-3-20-2-32 4-36h18c6 4 7 16 4 36z" fill="#d5e9f7" />
    <path d={arm} stroke="#d5e9f7" strokeWidth="8" /><path d="M-1-78l1 14 3-14z" fill="#c2352b" />
    <circle cy="-96" r="14" fill="#9a5f42" />
    <path d="M-15-94c-2-20 28-24 30-2-8-1-14-5-17-9-3 6-8 9-13 11z" fill="#1b1420" />
    {girl && <path d="M-13-93c-6 8-6 16-4 24M13-93c6 8 6 16 4 24" stroke="#1b1420" strokeWidth="5" />}
  </g>
);

const LOOKS = {
  mountain: {
    sky: ["#0b2f6e", "#2f74b8", "#ffcf94"],
    sun: [82, 262, "#ffe3a8"],
    draw: () => (
      <>
        <circle cx="82" cy="262" r="17" fill="#fff6dc" />
        <Peak x={62} y={312} w={120} h={140} light="#dfe4f2" shade="#8fa6d0" /><Peak x={322} y={286} w={130} h={170} light="#dfe4f2" shade="#8fa6d0" />
        <Peak x={206} y={236} w={156} h={220} light="#fff0d8" shade="#6283bd" />
        <path d="M206 236v-25" stroke="#4a2c1c" strokeWidth="2.4" /><path d="M207 212l21 6-21 8z" fill="#e2352b" />
        <Cloud x={42} y={402} s={1.35} /><Cloud x={176} y={420} s={1.7} /><Cloud x={318} y={404} s={1.5} /><path d="M0 424h360v16H0z" fill="#fff" />
      </>
    ),
  },
  road: {
    sky: ["#0e5a63", "#3f9a98", "#f7e2a8"],
    sun: [262, 252, "#fff0b8"],
    draw: () => (
      <>
        <circle cx="262" cy="252" r="20" fill="#fff8dc" />
        <path d="M0 296q60-34 124-10t120-14 116 8v160H0z" fill="#7fb59b" /><path d="M0 330q90-40 180-8t180-20v138H0z" fill="#4f9468" /><path d="M0 366q100-34 210 0t150-12v86H0z" fill="#2f7449" />
        <path d="M92 440c10-34 116-40 128-62s-86-22-78-40 78-10 74-26c-2-8-16-10-22-14 16 2 34 6 36 16 4 22-62 20-62 32s98 16 88 46c-8 26-64 24-72 48z" fill="#f6e3b4" />
        <g strokeLinecap="round"><path d="M296 372v-34" stroke="#5a3a24" strokeWidth="6" /></g><circle cx="296" cy="322" r="24" fill="#1f5c3a" /><circle cx="280" cy="334" r="15" fill="#256a43" /><circle cx="312" cy="334" r="14" fill="#184c2f" />
        <Child x={168} y={414} s={0.56} arm="M-9-74-16-54M9-74l8 20" /><path d="M155 373q-7 2-6 17l9 1z" fill="#e2352b" />
      </>
    ),
  },
  kite: {
    sky: ["#17618f", "#62adbd", "#fae0a6"],
    sun: [58, 300, "#fff0c0"],
    draw: () => (
      <>
        <path d="M0 356q70-44 150-18t210-26v128H0z" fill="#8fb39a" /><path d="M0 388q100-34 200-6t160-14v72H0z" fill="#5a9366" /><path d="M0 416q120-24 220-4t140-8v36H0z" fill="#33724a" />
        {many(5, (i) => <House key={i} x={210 + i * 28} y={374 + (i % 2) * 7} s={0.62} wall="#f6e6c8" roof="#a34a32" light="#ffd56b" />)}
        <path d="M70 398C120 380 190 330 226 276" stroke="#fffaeb" strokeWidth="1.6" fill="none" />
        <Child x={62} y={430} s={0.52} girl arm="M-9-74l10 14M9-74l8 14" />
        <path d="M241 306c10 18-2 30 12 44s0 26 14 38" stroke="#fbab00" strokeWidth="3" fill="none" />
        {[[247, 330, 1], [254, 352, 0], [262, 374, 1]].map(([x, y, red]) => <path key={y} d={`M${x} ${y}l-10-5v10zl10-5v10z`} fill={red ? "#e2352b" : "#fff3d6"} />)}
        <g transform="translate(228 258) rotate(-16)"><path d="M0-50Q-16-18-42-6-18 14 0 46z" fill="#e2352b" /><path d="M0-50Q16-18 42-6 18 14 0 46z" fill="#a81d23" /><circle cy="-4" r="13" fill="#fbab00" /><path d="M0-50V46M-42-6Q0-20 42-6" stroke="#4a1210" strokeOpacity=".6" strokeWidth="1.4" fill="none" /></g>
        {many(9, (i) => <ellipse key={i} cx={20 + dot(i) * 330} cy={214 + dot(i + 9) * 150} rx="5" ry="2.2" fill={i % 2 ? "#f0b43c" : "#d9772a"} transform={`rotate(${Math.round(dot(i + 20) * 180)} ${20 + dot(i) * 330} ${214 + dot(i + 9) * 150})`} />)}
      </>
    ),
  },
  lamp: {
    sky: ["#17103c", "#35205f", "#6b2f5c"],
    sun: [180, 306, "#ffb84a"],
    draw: () => (
      <>
        <path d="M0 376h360v64H0z" fill="#2a1540" /><path d="M0 376h360v5H0z" fill="#8c4a4f" /><ellipse cx="180" cy="396" rx="130" ry="15" fill="#ffb84a" opacity=".22" />
        <path d="M180 268c18 25 26 40 18 56-5 12-31 12-36 0-7-16 5-28 18-56z" fill="#ff9a1f" /><path d="M181 294c9 14 12 22 8 31-4 7-15 7-18 0-3-9 4-16 10-31z" fill="#fff3b8" />
        <path d="M108 344c22-8 118-10 148-4 10 2 14-4 22-2-4 30-40 52-92 52s-74-20-78-46z" fill="#b5552b" /><path d="M108 344c30 9 118 9 150-3 6-1 12-4 20-3-14 20-150 24-170 6z" fill="#e08a4a" /><path d="M124 366q58 18 126-2" stroke="#fbd08a" strokeWidth="3" strokeDasharray="1 9" strokeLinecap="round" fill="none" />
        {[[42, 392, 14], [72, 402, 11], [302, 402, 12], [330, 391, 14], [20, 407, 10]].map(([x, y, r]) => <Marigold key={x} x={x} y={y} r={r} />)}
        {many(16, (i) => <circle key={i} cx={30 + dot(i + 3) * 300} cy={196 + dot(i + 40) * 140} r={1 + dot(i) * 1.6} fill="#ffd98a" opacity={0.35 + dot(i + 5) * 0.5} />)}
      </>
    ),
  },
  stars: {
    sky: ["#070f33", "#28306f", "#e08a5e"],
    sun: [180, 372, "#ffc27a"],
    draw: () => (
      <>
        {many(58, (i) => <circle key={i} cx={dot(i) * 360} cy={dot(i + 70) * 285} r={0.7 + dot(i + 9) * 1.3} fill="#fff" opacity={0.3 + dot(i + 31) * 0.6} />)}
        <path d="M286 196a25 25 0 1 0 25 37 28 28 0 0 1-25-37z" fill="#fff1cf" />
        <path d="M0 348l52-46 34 26 58-58 46 48 40-28 62 54 68-40v136H0z" fill="#3c3a78" /><path d="M0 384q90-46 180-14t180-18v88H0z" fill="#1d2150" /><path d="M0 416q110-26 210-4t150-10v38H0z" fill="#0d1236" />
        {[[34, 386, 0.8], [66, 379, 0.7], [118, 376, 0.8], [206, 389, 0.9], [244, 386, 0.7], [284, 378, 0.85], [316, 374, 0.7]].map(([x, y, s]) => <House key={x} x={x} y={y} s={s} wall="#2c2f63" roof="#141a45" light="#ffc95e" />)}
        <path d="M130 424h76l-6 16h-64z" fill="#070a24" /><Child x={168} y={426} s={0.5} arm="M-9-74-17-52M9-74 24-92" />
      </>
    ),
  },
  river: {
    sky: ["#0f4f5c", "#4aa39a", "#fbe6a6"],
    sun: [180, 262, "#fff3c4"],
    draw: () => (
      <>
        <circle cx="180" cy="262" r="18" fill="#fffae6" />
        <path d="M0 292l70-40 60 42H0zM360 288l-72-44-70 50h142z" fill="#6fa8a0" /><path d="M0 300q90-26 180-8t180-10v158H0z" fill="#8dbb5c" />
        {many(6, (i) => <path key={i} d={`M0 ${312 + i * 21}q70 ${-16 - i} ${142 - i * 9} ${-8 + i}M360 ${306 + i * 21}q-70 ${-14 - i} ${-142 + i * 9} ${-4 + i}`} stroke={i % 2 ? "#4c8a3b" : "#c3d46c"} strokeWidth={5 + i * 1.6} fill="none" />)}
        <path d="M172 288c30 12-44 26-16 46s76 20 40 48-120 22-140 58h232c4-40-6-46 8-66s-40-34-62-46 14-34-62-40z" fill="#2c86b8" /><path d="M176 292c18 12-30 24-6 40s72 24 40 54-96 24-108 54" stroke="#9fd8ec" strokeWidth="3" fill="none" strokeLinecap="round" opacity=".8" />
        <path d="M128 392q22-22 46 0 6 14-8 16h-32q-14-3-6-16z" fill="#5b6675" /><path d="M134 390q14-14 30-4" stroke="#8f9bab" strokeWidth="5" strokeLinecap="round" fill="none" /><path d="M226 352q16-14 32 0 5 10-6 12h-22q-10-2-4-12z" fill="#6d7888" /><path d="M118 412q30 8 64-2M220 368q22 6 44-1" stroke="#dff4fb" strokeWidth="2.6" strokeLinecap="round" fill="none" />
      </>
    ),
  },
  plant: {
    sky: ["#0f4638", "#2f8562", "#f4e8a4"],
    sun: [180, 282, "#fff6c2"],
    draw: () => (
      <>
        <circle cx="180" cy="282" r="62" fill="#fff3b0" opacity=".55" /><path d="M0 374q180-40 360 0v66H0z" fill="#5d3a26" /><path d="M0 374q180-40 360 0v11q-180-40-360 0z" fill="#7d5134" />
        {many(16, (i) => <ellipse key={i} cx={12 + i * 23} cy={398 + dot(i) * 34} rx={2 + dot(i + 4) * 4} ry="2.4" fill={i % 2 ? "#432818" : "#8f6243"} />)}
        <path d="M180 360c-4-34 6-50 2-86" stroke="#3f8f45" strokeWidth="7" strokeLinecap="round" fill="none" />
        <path d="M181 306c-12-30-40-40-66-32 6 28 34 42 66 32z" fill="#57ab4b" /><path d="M181 306c-20-14-40-22-60-29" stroke="#2f7a3a" strokeWidth="2" fill="none" />
        <path d="M182 288c8-34 36-46 66-40-2 32-32 50-66 40z" fill="#7cc65a" /><path d="M183 287c20-14 40-26 60-36" stroke="#4a9545" strokeWidth="2" fill="none" /><path d="M182 276c-10-14-8-28 2-38 8 12 8 26-2 38z" fill="#a7de76" />
        <path d="M180 362c-2 14-14 18-20 30M181 362c2 16 14 18 18 32M180 364v34" stroke="#e8cfa4" strokeWidth="2.4" strokeLinecap="round" fill="none" opacity=".8" />
        <path d="M132 290q4 8 0 12-5-4 0-12z" fill="#dff4fb" />
      </>
    ),
  },
  book: {
    sky: ["#4a1638", "#9c3550", "#ffb066"],
    sun: [180, 330, "#ffe39a"],
    draw: () => (
      <>
        {many(9, (i) => { const a = Math.PI * (1.12 + i * 0.095); return <path key={i} d={`M180 352L${(180 + Math.cos(a - 0.028) * 190).toFixed(1)} ${(352 + Math.sin(a - 0.028) * 190).toFixed(1)}L${(180 + Math.cos(a + 0.028) * 190).toFixed(1)} ${(352 + Math.sin(a + 0.028) * 190).toFixed(1)}Z`} fill="#ffe9ae" opacity=".17" />; })}
        <path d="M0 404h360v36H0z" fill="#3a1230" /><path d="M46 412q70-26 134-2 64-24 134 2l-10-74q-68-20-124 6-56-26-124-6z" fill="#7a1f3a" /><path d="M56 402q66-24 124 2V346q-54-24-114-6z" fill="#fff6e2" /><path d="M304 402q-66-24-124 2V346q54-24 114-6z" fill="#f6e4c2" />
        {many(4, (i) => <path key={i} d={`M${78 - i * 2} ${354 + i * 11}q48-9 90 5M${192} ${359 + i * 11}q46-14 ${88 + i * 2}-5`} stroke="#cfae84" strokeWidth="2.6" strokeLinecap="round" fill="none" />)}
        <path d="M112 318h136l-26 26h-84z" fill="#fff" /><path d="M148 318l34-54 32 54z" fill="#ffe9c4" /><path d="M182 264l32 54h-32z" fill="#f2c98f" /><path d="M112 318h136l-6 6H118z" fill="#e8d5bb" />
        {many(13, (i) => { const x = 40 + dot(i + 2) * 280; const y = 214 + dot(i + 50) * 100; const r = 2.4 + dot(i + 8) * 3.4; return <path key={i} d={`M${x} ${y - r * 1.7}l${r * 0.45} ${r * 1.25} ${r * 1.25} ${r * 0.45}${-r * 1.25} ${r * 0.45}${-r * 0.45} ${r * 1.25}${-r * 0.45} ${-r * 1.25}${-r * 1.25} ${-r * 0.45} ${r * 1.25} ${-r * 0.45}z`} fill="#fff1c4" />; })}
      </>
    ),
  },
  friends: {
    sky: ["#16345a", "#3a6d94", "#a9cdd4"],
    sun: [180, 330, "#dff1f2"],
    draw: () => (
      <>
        <path d="M0 352q60-30 130-12t230-18v118H0z" fill="#5f8f8a" /><path d="M0 396h360v44H0z" fill="#38536b" /><ellipse cx="180" cy="424" rx="118" ry="9" fill="#7fa6bd" opacity=".55" />
        {many(34, (i) => { const x = dot(i + 6) * 370; const y = 190 + dot(i + 60) * 200; return x > 84 && x < 276 && y > 250 ? null : <path key={i} d={`M${x} ${y}l-4 15`} stroke="#dbeef5" strokeWidth="1.8" strokeLinecap="round" opacity=".65" />; })}
        <path d="M181 262V372" stroke="#5a3a24" strokeWidth="5" strokeLinecap="round" />
        <Child x={146} y={420} s={0.98} girl arm="M-9-74-15-50M9-74 32-66" /><Child x={216} y={420} s={1.02} arm="M-9-74-32-64M9-74l7 24" />
        <path d="M74 300C80 246 126 222 181 222s101 24 107 78q-18-14-36 0-17-15-35 0-18-15-36 0-18-15-36 0-17-15-35 0-18-14-36 0z" fill="#fbab00" /><path d="M145 300c2-40 14-68 36-78 22 10 34 38 36 78q-18-15-36 0-18-15-36 0z" fill="#e58a00" /><path d="M181 222v-11" stroke="#5a3a24" strokeWidth="5" strokeLinecap="round" />
      </>
    ),
  },
};

export default function PosterArt({ look, className }) {
  const id = useId();
  const { sky, sun, draw } = LOOKS[look] || LOOKS.mountain;
  return (
    <svg aria-hidden viewBox="0 0 360 440" preserveAspectRatio="xMidYMax slice" className={className} style={{ backgroundColor: sky[0] }}>
      <defs>
        <linearGradient id={`${id}s`} x2="0" y2="1"><stop offset=".08" stopColor={sky[0]} /><stop offset=".5" stopColor={sky[1]} /><stop offset=".84" stopColor={sky[2]} /></linearGradient>
        <radialGradient id={`${id}g`}><stop stopColor={sun[2]} stopOpacity=".85" /><stop offset=".4" stopColor={sun[2]} stopOpacity=".32" /><stop offset="1" stopColor={sun[2]} stopOpacity="0" /></radialGradient>
      </defs>
      <path d="M0 0h360v440H0z" fill={`url(#${id}s)`} />
      <circle cx={sun[0]} cy={sun[1]} r="150" fill={`url(#${id}g)`} />
      {draw()}
    </svg>
  );
}
