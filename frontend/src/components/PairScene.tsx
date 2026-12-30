// The picture on the home and login pages: a mentor (coral) and a student (aqua),
// seen from behind, looking at one shared screen. The program on it is a real one.
const CODE = ["for i in range(2):", '    print("Hello", i)'];

export function PairScene({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 720 560" className={className} role="img"
      aria-label="A mentor and a student side by side in front of one shared screen with running code">
      {/* the screen, with its glow on the wall */}
      <ellipse cx="360" cy="250" rx="350" ry="250" fill="var(--color-plum-panel)" />
      <rect x="70" y="24" width="580" height="372" rx="18" fill="var(--color-plum-line)" />
      <rect x="82" y="36" width="556" height="348" rx="9" fill="var(--color-plum-deep)" />
      <g fontFamily="var(--font-mono)" fontSize="24" fill="#ffffff" style={{ whiteSpace: "pre" }}>
        {CODE.map((line, i) => (
          <text key={i} x="116" y={92 + i * 40} xmlSpace="preserve">{line}</text>
        ))}
      </g>
      {/* each person's cursor, with their name */}
      <Cursor x={376} y={72} name="Mentor" color="var(--color-mentor)" />
      <Cursor x={420} y={112} name="Student" color="var(--color-student)" />
      {/* the output below the code */}
      <path d="M82 176H638" stroke="var(--color-plum-line)" strokeWidth="2" />
      <g fontFamily="var(--font-mono)" fontSize="22" fill="var(--color-haze)">
        {[0, 1].map((i) => <text key={i} x="116" y={212 + i * 30}>Hello {i}</text>)}
      </g>

      {/* mentor: short hair */}
      <g transform="translate(0 28)">
      <path d="M60 560C62 462 112 426 178 418H254C322 426 370 462 374 560Z" fill="var(--color-mentor)" />
      <path d="M254 418C322 426 370 462 374 560H300C302 500 288 446 244 418Z" fill="#e06c49" />
      <path d="M186 372H246V424C232 442 200 442 186 424Z" fill="#8a4b38" />
      <path d="M150 322C146 262 176 232 216 232S286 262 282 322C280 372 254 398 216 398S152 372 150 322Z" fill="#a65f48" />
      <path d="M146 326C136 252 172 218 216 218S296 252 286 326C278 366 256 378 216 378S154 366 146 326Z" fill="#160713" />
      </g>

      {/* student: hair in a bun, a little shorter */}
      <path d="M358 560C362 484 404 452 462 444H532C592 452 634 484 640 560Z" fill="var(--color-student)" />
      <path d="M532 444C592 452 634 484 640 560H572C572 512 562 470 522 444Z" fill="#5fb3c4" />
      <path d="M470 404H524V450C512 464 482 464 470 450Z" fill="#c98d6c" />
      <path d="M436 358C432 306 458 278 497 278S562 306 558 358C556 402 534 424 497 424S438 402 436 358Z" fill="#dba383" />
      <circle cx="497" cy="262" r="30" fill="#7c2f22" />
      <path d="M432 362C424 298 456 268 497 268S570 298 562 362C556 396 534 406 497 406S438 396 432 362Z" fill="#8f3a2b" />
    </svg>
  );
}

function Cursor({ x, y, name, color }: { x: number; y: number; name: string; color: string }) {
  return (
    <g>
      <rect x={x} y={y - 4} width="3" height="30" fill={color} />
      <rect x={x + 3} y={y - 4} width={name.length * 11 + 18} height="28" rx="4" fill={color} />
      <text x={x + 12} y={y + 16} fontSize="18" fontWeight="700" fill="var(--color-plum)">{name}</text>
    </g>
  );
}
