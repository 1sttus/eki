/** The drawn street of the landing page. One unit is one pixel at full size; the ground is at 440 and the road below it. */
const red = "#E1262D", sun = "#FFC21A", green = "#00A35A", deep = "#007A43", ink = "#06331F", mint = "#CFEBDA", cream = "#FFE9AE", rose = "#F8D3D2";
const skin = ["#7A4A2B", "#8C5A35", "#5E3820"];

const Block = ({ x, w, h, fill, roof = ink }: { x: number; w: number; h: number; fill: string; roof?: string }) => {
  const across = Math.floor((w - 30) / 62), down = Math.floor((h - 40) / 74);
  return (
    <g>
      <rect x={x} y={440 - h} width={w} height={h} fill={fill} /><rect x={x - 8} y={440 - h - 12} width={w + 16} height={14} fill={roof} />
      {Array.from({ length: across * down }, (_, i) => <rect key={i} x={x + (w - across * 62 + 26) / 2 + (i % across) * 62} y={440 - h + 28 + Math.floor(i / across) * 74} width="36" height="46" fill={i % 5 === 2 ? sun : "#fff"} />)}
    </g>
  );
};
const Tree = ({ x, s = 1 }: { x: number; s?: number }) => (
  <g transform={`translate(${x} 440) scale(${s})`}><rect x="-7" y="-110" width="14" height="110" fill={ink} /><circle cy="-150" r="58" fill={deep} /><circle cx="-38" cy="-118" r="38" fill={green} /><circle cx="36" cy="-112" r="42" fill={green} /></g>
);
const Person = ({ x, y = 440, top, legs = ink, tone, children }: { x: number; y?: number; top: string; legs?: string; tone: string; children?: React.ReactNode }) => (
  <g transform={`translate(${x} ${y})`}>
    <path d="M-20 0v-92h40V0H4v-70h-8V0z" fill={legs} /><path d="M-26 -84v-62q0-22 26-22t26 22v62z" fill={top} /><rect x="-8" y="-182" width="16" height="20" fill={tone} /><circle cy="-202" r="25" fill={tone} />{children}
  </g>
);

/** Everything that stands still. The page slides it past the rider. */
export const World = () => (
  <svg viewBox="0 0 5200 520" aria-hidden className="journey-world">
    <rect y="438" width="5200" height="82" fill={ink} />
    {Array.from({ length: 44 }, (_, i) => <rect key={i} x={i * 120 + 20} y="490" width="62" height="6" fill={sun} />)}
    <Block x={40} w={230} h={300} fill={mint} /><Tree x={340} /><Block x={430} w={290} h={220} fill={rose} roof={red} /><Block x={750} w={210} h={330} fill={cream} roof={deep} />
    {/* The shop, on a phone as tall as a house. The parcel starts as the thing on its screen. */}
    <g>
      <Person x={1172} y={436} top={sun} tone={skin[0]!}><path d="M-27 -208q0-26 27-26t27 26z" fill={red} /><path d="M-22 -140l-16 52M22 -140l58 -22" stroke={sun} strokeWidth="17" strokeLinecap="round" /></Person>
      <rect x="1228" y="428" width="330" height="12" fill={deep} />
      <rect x="1262" y="26" width="262" height="404" rx="34" fill={ink} /><rect x="1274" y="38" width="238" height="380" rx="23" fill="#fff" />
      <path d="M1274 92V61q0-23 23-23h192q23 0 23 23v31z" fill={deep} /><text x="1296" y="75" fill="#fff" fontSize="25" fontWeight="700">Open today</text><path d="M1462 56h7l6 21h20l4-15h-27M1479 84h.1M1492 84h.1" fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      {[[1290, red], [1368, sun], [1446, green]].map(([x, c]) => <g key={x}><rect x={x} y="108" width="50" height="62" rx="9" fill={mint} /><path d={`M${Number(x) + 12} 158v-24h26v24zM${Number(x) + 18} 134v-4q0-7 7-7t7 7v4`} fill={String(c)} stroke={String(c)} strokeWidth="2" /></g>)}
      <rect x="1290" y="184" width="206" height="152" rx="14" fill={cream} />
      <rect x="1290" y="348" width="96" height="9" rx="4.5" fill={ink} /><rect x="1290" y="364" width="56" height="8" rx="4" fill={mint} /><rect x="1290" y="380" width="206" height="28" rx="14" fill={red} />
    </g>
    <Tree x={1600} s={0.9} /><Block x={1690} w={290} h={270} fill={cream} roof={red} /><Block x={2000} w={220} h={350} fill={mint} /><Tree x={2290} s={1.1} />
    {/* A bus at its stop */}
    <g transform="translate(2380 0)">
      <path d="M0 448v-150q0-28 28-28h292q34 0 42 32l22 92v54z" fill={sun} /><rect y="372" width="384" height="9" fill={ink} /><rect y="388" width="384" height="9" fill={ink} />
      {[22, 104, 186].map((x) => <rect key={x} x={x} y="292" width="66" height="62" fill="#fff" />)}<path d="M270 292h46q16 0 20 16l12 46h-78z" fill="#fff" />
      <circle cx="82" cy="448" r="33" fill={ink} /><circle cx="82" cy="448" r="13" fill="#fff" /><circle cx="302" cy="448" r="33" fill={ink} /><circle cx="302" cy="448" r="13" fill="#fff" />
    </g>
    <Block x={2850} w={260} h={310} fill={rose} roof={red} /><Tree x={3180} /><Block x={3270} w={300} h={230} fill={mint} roof={deep} /><Tree x={3650} s={0.85} />
    {/* The customer's house */}
    <g>
      <rect x="3790" y="180" width="440" height="260" fill={cream} /><path d="M3758 186l252-122 252 122z" fill={red} />
      <rect x="4070" y="250" width="116" height="92" fill="#fff" /><path d="M4128 250v92M4070 296h116" stroke={ink} strokeWidth="6" />
      <rect x="3862" y="236" width="128" height="204" fill={ink} /><rect x="3862" y="236" width="38" height="204" fill={green} />
      <rect x="3840" y="432" width="180" height="10" fill={deep} />
      <Person x={3952} y={436} top={green} legs={red} tone={skin[1]!}><circle cy="-226" r="17" fill={ink} /><path d="M-25 -206q0-25 25-25t25 25q-25-12-50 0z" fill={ink} /><path d="M-20 -142l-50 28M20 -142l-62 40" stroke={green} strokeWidth="17" strokeLinecap="round" /></Person>
    </g>
    <Tree x={4330} /><Block x={4420} w={240} h={320} fill={mint} /><Block x={4690} w={270} h={240} fill={rose} roof={red} /><Tree x={5060} />
  </svg>
);

const Wheel = ({ x }: { x: number }) => <g transform={`translate(${x} 432)`}><circle r="38" fill="none" stroke={ink} strokeWidth="11" /><g className="journey-wheel"><path d="M-32 0h64M0-32v64M-23-23l46 46M-23 23l46-46" stroke="#8FA398" strokeWidth="4" /></g><circle r="8" fill={red} /></g>;
/** The rider, who stays in the middle while the street goes by. The parcel drops into the box behind them. */
export const Rider = () => (
  <svg viewBox="0 0 420 520" aria-hidden className="journey-rider">
    <g className="journey-parcel"><rect x="76" y="196" width="58" height="50" fill={sun} /><path d="M105 196v50M76 221h58" stroke={red} strokeWidth="9" /></g>
    <Wheel x={102} /><Wheel x={318} />
    <g className="journey-body">
      <path d="M96 430l58-62h96l34 54h-76l-24 14z" fill={ink} /><path d="M176 350q44-40 92-16l16 34h-104z" fill={red} /><path d="M284 330l34 100M276 300l20 42" stroke={ink} strokeWidth="11" strokeLinecap="round" /><path d="M262 296l34-8" stroke={ink} strokeWidth="9" strokeLinecap="round" /><circle cx="304" cy="330" r="13" fill={sun} />
      <rect x="120" y="340" width="82" height="17" rx="8" fill={ink} />
      <path d="M168 342q46-6 62 16l-10 62" fill="none" stroke="#123F2A" strokeWidth="25" strokeLinecap="round" strokeLinejoin="round" /><path d="M210 426h34" stroke={ink} strokeWidth="15" strokeLinecap="round" />
      <path d="M142 342l12-88q6-26 32-24 24 4 24 28l-14 84z" fill={green} /><path d="M186 254l34 38 42 2" fill="none" stroke={deep} strokeWidth="19" strokeLinecap="round" strokeLinejoin="round" /><circle cx="263" cy="294" r="9" fill={skin[2]} />
      <rect x="182" y="214" width="17" height="24" fill={skin[2]} /><circle cx="194" cy="194" r="26" fill={skin[2]} /><path d="M163 196q0-37 34-37 31 0 32 30l-34 2-4 22h-18q-10-6-10-17z" fill={red} /><path d="M176 172q20-12 42 0" fill="none" stroke={sun} strokeWidth="6" />
      <rect x="62" y="246" width="88" height="86" fill={green} /><rect x="62" y="246" width="88" height="14" fill={deep} /><rect x="70" y="332" width="72" height="10" fill={ink} /><rect x="92" y="282" width="30" height="13" rx="6.5" transform="rotate(43 107 288)" fill={sun} />
    </g>
  </svg>
);
