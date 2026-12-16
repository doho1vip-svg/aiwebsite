type ProductArtProps = {
  art: string;
  alt?: string;
  className?: string;
};

const stroke = "#24473c";
const sage = "#b9c9b5";
const lightSage = "#dfe7d9";
const clay = "#c96d4b";
const cream = "#f4efe3";
const gold = "#d8b36a";

function Artwork({ art }: { art: string }) {
  switch (art) {
    case "boards":
      return (
        <g stroke={stroke} strokeWidth="3" strokeLinejoin="round">
          <rect x="105" y="65" width="115" height="180" rx="18" fill={gold} transform="rotate(-9 162 155)" />
          <rect x="184" y="82" width="105" height="164" rx="17" fill={cream} transform="rotate(7 236 164)" />
          <circle cx="154" cy="88" r="8" fill={cream} />
          <circle cx="246" cy="102" r="8" fill={gold} />
          <path d="M132 128h58M132 143h42M211 144h48M211 159h35" opacity=".45" />
        </g>
      );
    case "bowls":
      return (
        <g stroke={stroke} strokeWidth="3" strokeLinejoin="round">
          <path d="M91 164c8 64 47 91 109 91s101-27 109-91Z" fill={lightSage} />
          <ellipse cx="200" cy="164" rx="109" ry="28" fill={cream} />
          <path d="M121 184c14 37 39 52 79 52s65-15 79-52" fill="none" opacity=".45" />
          <path d="M126 137c6 39 31 57 74 57s68-18 74-57Z" fill={sage} />
          <ellipse cx="200" cy="137" rx="74" ry="20" fill={cream} />
          <path d="M153 116c5 25 21 36 47 36s42-11 47-36Z" fill={gold} />
          <ellipse cx="200" cy="116" rx="47" ry="14" fill={cream} />
        </g>
      );
    case "canisters":
      return (
        <g stroke={stroke} strokeWidth="3">
          {[
            [83, 135, 58, 105],
            [151, 105, 64, 135],
            [225, 125, 58, 115],
            [291, 153, 45, 87],
          ].map(([x, y, w, h], index) => (
            <g key={index}>
              <rect x={x} y={y} width={w} height={h} rx="12" fill={index % 2 ? lightSage : cream} />
              <rect x={x - 4} y={y - 13} width={w + 8} height="18" rx="7" fill={sage} />
              <rect x={x + 11} y={y + 28} width={w - 22} height="30" rx="5" fill={cream} />
              <path d={`M${x + 16} ${y + 40}h${w - 32}`} opacity=".45" />
            </g>
          ))}
        </g>
      );
    case "cables":
      return (
        <g fill="none" stroke={stroke} strokeWidth="4" strokeLinecap="round">
          <path d="M70 207c44-89 90 62 137-22s84 30 126-35" stroke={clay} />
          <path d="M80 143c50 0 54 81 108 58s60-79 126-50" />
          <path d="M111 236c42-36 68-17 98-47s57-28 94-8" stroke={sage} strokeWidth="9" />
          <rect x="129" y="159" width="35" height="23" rx="6" fill={gold} transform="rotate(-18 146 170)" />
          <rect x="242" y="128" width="35" height="23" rx="6" fill={lightSage} transform="rotate(17 259 139)" />
          <circle cx="72" cy="207" r="8" fill={cream} />
          <circle cx="333" cy="150" r="8" fill={cream} />
        </g>
      );
    case "lamp":
      return (
        <g stroke={stroke} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M196 228V132l55-55" fill="none" />
          <path d="M151 247h94" />
          <path d="M166 229h64l15 18h-94Z" fill={sage} />
          <path d="M222 55h88l-17 62h-64Z" fill={clay} />
          <path d="M235 117h47" />
          <circle cx="207" cy="132" r="8" fill={gold} />
          <path d="M251 132c-13 19-16 37-9 55M280 132c13 19 16 37 9 55" stroke={gold} opacity=".7" />
        </g>
      );
    case "petbrush":
      return (
        <g stroke={stroke} strokeWidth="3" strokeLinejoin="round" transform="rotate(-24 200 160)">
          <rect x="181" y="159" width="38" height="100" rx="19" fill={sage} />
          <ellipse cx="200" cy="119" rx="67" ry="51" fill={cream} />
          <ellipse cx="200" cy="119" rx="53" ry="38" fill={lightSage} />
          {Array.from({ length: 7 }).map((_, row) =>
            Array.from({ length: 8 }).map((__, col) => (
              <circle key={`${row}-${col}`} cx={166 + col * 10} cy={94 + row * 8} r="2.2" fill={stroke} stroke="none" />
            )),
          )}
          <circle cx="200" cy="229" r="6" fill={cream} />
        </g>
      );
    case "gardenpad":
      return (
        <g stroke={stroke} strokeWidth="3" strokeLinejoin="round">
          <path d="M86 139c0-17 14-29 31-27l170 17c17 2 28 16 25 33l-13 75c-3 17-18 28-35 25l-166-22c-17-2-28-17-25-34Z" fill={sage} />
          <path d="M105 151l177 19M101 177l177 19M98 203l177 19" opacity=".35" />
          <path d="M168 121l65 7-4 25-65-7Z" fill={cream} />
          <path d="M183 132l35 4" />
        </g>
      );
    case "solarlight":
      return (
        <g stroke={stroke} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
          {[92, 164, 236, 308].map((x, index) => (
            <g key={x} transform={`translate(${x - 20} ${index % 2 ? 12 : 0})`}>
              <path d="M28 142v105M17 247h22" />
              <path d="M8 92h40l-7 50H15Z" fill={cream} />
              <path d="M12 82h32l4 10H8Z" fill={sage} />
              <rect x="14" y="66" width="28" height="13" rx="3" fill={gold} />
              <path d="M20 104h16M20 116h16" stroke={gold} />
            </g>
          ))}
        </g>
      );
    case "toolorganizer":
      return (
        <g stroke={stroke} strokeWidth="3" strokeLinejoin="round">
          <rect x="77" y="57" width="246" height="199" rx="10" fill={cream} />
          <path d="M94 82h212M94 108h212M94 134h212M94 160h212" opacity=".25" />
          {[94, 158, 222].map((x) =>
            [145, 195].map((y) => <rect key={`${x}-${y}`} x={x} y={y} width="52" height="39" rx="5" fill={sage} />),
          )}
          <path d="M105 128v-26M126 128v-17M190 128v-31M254 128v-22" stroke={clay} strokeWidth="6" />
          <path d="M181 202h31M245 202h31" />
        </g>
      );
    case "cubes":
      return (
        <g stroke={stroke} strokeWidth="3" strokeLinejoin="round">
          <rect x="75" y="126" width="126" height="105" rx="14" fill={sage} />
          <path d="M88 151h100M130 132v93" opacity=".45" />
          <rect x="207" y="83" width="119" height="148" rx="14" fill={lightSage} />
          <path d="M220 111h93M266 90v133" opacity=".45" />
          <path d="M96 143c22-9 54-9 78 0M225 101c23-8 55-8 80 0" fill="none" stroke={clay} strokeWidth="5" />
          <circle cx="190" cy="151" r="4" fill={clay} />
          <circle cx="306" cy="111" r="4" fill={clay} />
        </g>
      );
    case "deskorganizer":
      return (
        <g stroke={stroke} strokeWidth="3" strokeLinejoin="round">
          <path d="M83 142l37-42h164l35 42v105H83Z" fill={gold} />
          <path d="M83 142h236v105H83Z" fill={cream} />
          <path d="M139 142v105M204 142v105M264 142v105" />
          <rect x="151" y="178" width="41" height="51" rx="4" fill={lightSage} />
          <path d="M215 181h38v49h-38Z" fill={sage} />
          <path d="M96 161h31M274 161h31" />
          <path d="M219 113h36l-8 29h-20Z" fill={clay} />
        </g>
      );
    case "trunkorganizer":
      return (
        <g stroke={stroke} strokeWidth="3" strokeLinejoin="round">
          <path d="M75 119l25-31h200l25 31v126H75Z" fill={sage} />
          <path d="M75 119h250v126H75Z" fill={lightSage} />
          <path d="M158 119v126M242 119v126" />
          <path d="M111 157c0-22 38-22 38 0v27h-38ZM251 157c0-22 38-22 38 0v27h-38Z" fill="none" />
          <path d="M91 228h218" opacity=".4" />
          <rect x="181" y="132" width="38" height="12" rx="4" fill={clay} />
        </g>
      );
    default:
      return (
        <g stroke={stroke} strokeWidth="3" fill={sage}>
          <rect x="110" y="80" width="180" height="160" rx="20" />
          <path d="M140 120h120M140 150h85M140 180h100" fill="none" />
        </g>
      );
  }
}

export function ProductArt({ art, alt, className }: ProductArtProps) {
  return (
    <svg
      className={className}
      viewBox="0 0 400 320"
      xmlns="http://www.w3.org/2000/svg"
      role={alt ? "img" : "presentation"}
      aria-label={alt}
      aria-hidden={alt ? undefined : true}
    >
      <rect width="400" height="320" fill="#edf0e6" />
      <circle cx="326" cy="62" r="58" fill="#e2e8da" />
      <path d="M0 268c74-30 133-24 200 0s132 29 200-4v56H0Z" fill="#e4e9de" />
      <Artwork art={art} />
    </svg>
  );
}
