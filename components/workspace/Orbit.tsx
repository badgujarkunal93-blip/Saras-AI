export function Orbit({ frame }: { frame: number }) {
  return (
    <svg aria-hidden viewBox="0 0 520 277" width="100%" fill="none">
      <defs>
        <pattern
          id="screen"
          width="4"
          height="4"
          patternUnits="userSpaceOnUse"
          patternTransform="rotate(30)"
        >
          <circle cx="2" cy="2" r="1.25" fill="#15151d" />
        </pattern>
        <pattern id="fine" width="3" height="3" patternUnits="userSpaceOnUse">
          <circle cx="1" cy="1" r=".65" fill="#15151d" />
        </pattern>
        <clipPath id="globe">
          <circle r="86" />
        </clipPath>
        <path
          id="spark"
          d="M0 -10 Q1 -1 9 0 Q1 1 0 10 Q-1 1 -9 0 Q-1 -1 0 -10"
          fill="currentColor"
        />
      </defs>
      <rect width="520" height="277" fill="#171820" />
      {Array.from({ length: 156 }, (_, i) => (
        <circle
          key={i}
          cx={(i * 131.8 + i * i * 13) % 520}
          cy={(i * i * 3.2 + 71 * i) % 277}
          fill="#fff"
          opacity={0.26 + (i % 6) / 9}
          r={i % 7 === 0 ? 1.25 : 0.66}
        />
      ))}
      <g stroke="#f5f3ec" strokeWidth=".8" opacity=".55">
        <ellipse
          cx="260"
          cy="131"
          rx="278"
          ry="83"
          transform="rotate(-19 260 131)"
          strokeDasharray="5 6"
        />
        <ellipse
          cx="260"
          cy="131"
          rx="242"
          ry="115"
          transform="rotate(22 260 131)"
          strokeDasharray="2 6"
        />
      </g>
      <g transform="translate(260 131) rotate(-21)">
        <ellipse rx="182" ry="36" stroke="#111218" strokeWidth="19" />
        <ellipse rx="182" ry="36" stroke="#eaf9c7" strokeWidth="14" />
        <ellipse rx="182" ry="36" stroke="#171820" strokeWidth="2" />
        <ellipse rx="197" ry="43" stroke="#ece7ff" />
        <circle r="88" fill="#171820" />
        <g clipPath="url(#globe)">
          <circle r="86" fill="#c5afff" />
          <path
            d="M-93 -65 Q-12 -39 90 -61M-95 -33Q-8 -11 90 -35M-92 18Q0 40 90 22M-90 46Q0 73 90 48"
            stroke="#e0d2ff"
            strokeWidth="12"
          />
          <path
            d="M-93 -47 Q0 -23 90 -47M-90 34Q0 59 90 35M-95 -8 Q0 13 92 -8"
            stroke="#9579da"
            strokeWidth="3"
          />
          <path
            d="M-20 -91C105 -41 37 80 -91 36V95H99V-95Z"
            fill="url(#fine)"
          />
          <path
            d="M45 -92 C103 18 11 84 -92 50V99H99V-99Z"
            fill="url(#screen)"
          />
          <path d="M60 -82C132 31 3 95 -77 60V101H101V-90" fill="#171820" />
        </g>
        <path
          d="M-182 0a182 36 0 0 0 364 0"
          stroke="#171820"
          strokeWidth="20"
        />
        <path
          d="M-182 0a182 36 0 0 0 364 0"
          stroke="#d3ff81"
          strokeWidth="14"
        />
        <path d="M-182 0a182 36 0 0 0 364 0" stroke="#171820" strokeWidth="2" />
        <path d="M-197 0a197 43 0 0 0 394 0" stroke="#ece7ff" />
        {Array.from({ length: 26 }, (_, i) => {
          const radius = 177 + (i % 11);
          const angle = i * 2.4 + frame * 0.06 * (182 / radius) ** 1.5;
          const x = radius * Math.cos(angle);
          const y = radius * 0.198 * Math.sin(angle);
          if (y < 0 && x * x + y * y < 88 * 88) return null;
          return (
            <circle
              key={i}
              cx={x}
              cy={y}
              r={(i % 3) + 1.3}
              fill="white"
              stroke="#171820"
              strokeWidth=".9"
            />
          );
        })}
      </g>
      {[
        [65, 60, 22],
        [429, 178, 14],
        [147, 203, 7],
      ].map(([x, y, r], i) => (
        <g
          key={x}
          transform={`translate(${x + Math.sin(frame / 12 + i) * 12} ${y + Math.cos(frame / 12 + i) * 14})`}
        >
          <circle r={r} fill={["#b8ff3d", "#ffb578", "#fff"][i]} />
          <path
            d={`M0 ${-r} A${r} ${r} 0 0 1 0 ${r} Q${r} 0 0 ${-r}`}
            fill="url(#screen)"
          />
        </g>
      ))}
      {[
        [120, 102],
        [366, 42],
        [378, 188],
        [39, 169],
        [459, 108],
        [196, 228],
        [159, 43],
        [467, 211],
      ].map(([x, y], i) => (
        <use
          key={x}
          href="#spark"
          transform={`translate(${x} ${y}) scale(${i % 2 ? 0.78 : 1.25})`}
          color={i % 3 ? "#fffdf7" : "#c6ff70"}
        />
      ))}
    </svg>
  );
}
