// Tidebound Lanterns — original card art as inline SVG motifs.
// Each motif is a small geometric scene drawn with the court's colours:
// a lantern, a moon, a tide line and one creature silhouette.

const MOTIFS = {
  fish: '<path d="M18 52 Q42 30 68 52 Q42 74 18 52Z"/><circle cx="58" cy="48" r="3.4" fill="#0b1220"/><path d="M18 52 L6 40 L8 64Z"/>',
  eel: '<path d="M10 66 Q34 30 52 52 T92 38" fill="none" stroke-width="9" stroke-linecap="round"/><circle cx="90" cy="36" r="7"/>',
  keeper: '<rect x="42" y="26" width="18" height="44" rx="4"/><circle cx="51" cy="18" r="9"/><path d="M30 70 L72 70 L78 84 L24 84Z"/>',
  caller: '<circle cx="51" cy="24" r="10"/><path d="M34 84 Q38 44 51 40 Q64 44 68 84Z"/><path d="M18 60 Q30 50 42 60 M60 60 Q72 50 84 60" fill="none" stroke-width="4"/>',
  bell: '<path d="M51 14 Q74 30 72 58 L80 70 L22 70 L30 58 Q28 30 51 14Z"/><circle cx="51" cy="78" r="6"/>',
  imp: '<circle cx="51" cy="46" r="17"/><path d="M38 34 L28 16 L46 26 M64 34 L74 16 L56 26"/><circle cx="45" cy="44" r="3" fill="#0b1220"/><circle cx="57" cy="44" r="3" fill="#0b1220"/><path d="M42 58 Q51 64 60 58" fill="none" stroke="#0b1220" stroke-width="3"/>',
  fox: '<path d="M28 30 L40 46 L62 46 L74 30 L70 62 Q51 82 32 62Z"/><circle cx="42" cy="54" r="3" fill="#0b1220"/><circle cx="60" cy="54" r="3" fill="#0b1220"/><path d="M47 66 L55 66 L51 72Z" fill="#0b1220"/>',
  brute: '<rect x="30" y="34" width="42" height="42" rx="9"/><circle cx="43" cy="50" r="3.4" fill="#0b1220"/><circle cx="59" cy="50" r="3.4" fill="#0b1220"/><path d="M40 66 L62 66" stroke="#0b1220" stroke-width="4"/><path d="M36 34 L40 20 L48 32 L56 18 L62 32 L68 22 L68 36Z"/>',
  phoenix: '<path d="M51 78 Q34 52 44 30 Q48 44 51 38 Q54 44 58 30 Q68 52 51 78Z"/><path d="M44 58 Q18 52 12 30 Q34 36 42 48 M58 58 Q84 52 90 30 Q68 36 60 48"/>',
  titan: '<circle cx="51" cy="30" r="14"/><path d="M28 88 L34 52 Q51 42 68 52 L74 88Z"/><path d="M51 6 L51 14 M28 14 L34 20 M74 14 L68 20" stroke-width="4" stroke-linecap="round"/>',
  sprite: '<circle cx="51" cy="40" r="12"/><path d="M40 52 Q30 74 20 80 Q36 84 46 66 M62 52 Q72 74 82 80 Q66 84 56 66"/><path d="M51 28 Q44 14 32 12 Q40 26 48 30 M51 28 Q58 14 70 12 Q62 26 54 30"/>',
  tortoise: '<path d="M16 68 Q20 38 51 36 Q82 38 86 68Z"/><path d="M34 44 Q51 38 68 44 M30 58 Q51 50 72 58" fill="none" stroke="#0b1220" stroke-width="3" opacity=".45"/><circle cx="90" cy="62" r="7"/><rect x="26" y="68" width="10" height="10" rx="3"/><rect x="66" y="68" width="10" height="10" rx="3"/>',
  archer: '<circle cx="42" cy="26" r="9"/><path d="M42 36 L40 62 L30 84 M40 62 L54 84"/><path d="M64 18 Q84 48 64 80" fill="none" stroke-width="5"/><path d="M64 18 L64 80 M42 48 L78 48" stroke-width="3"/>',
  oak: '<rect x="45" y="48" width="12" height="38" rx="4"/><circle cx="51" cy="34" r="22"/><circle cx="32" cy="44" r="13"/><circle cx="70" cy="44" r="13"/><circle cx="45" cy="30" r="2.6" fill="#0b1220"/><circle cx="57" cy="30" r="2.6" fill="#0b1220"/>',
  moth: '<ellipse cx="34" cy="46" rx="20" ry="13" transform="rotate(-24 34 46)"/><ellipse cx="68" cy="46" rx="20" ry="13" transform="rotate(24 68 46)"/><rect x="47" y="34" width="8" height="36" rx="4"/><path d="M48 34 Q40 20 30 16 M54 34 Q62 20 72 16" fill="none" stroke-width="3"/>',
  comet: '<circle cx="66" cy="34" r="12"/><path d="M58 42 L16 78 M66 46 L30 82 M52 36 L14 56" stroke-width="5" stroke-linecap="round"/>',
  priestess: '<circle cx="51" cy="24" r="10"/><path d="M32 86 Q38 42 51 38 Q64 42 70 86Z"/><path d="M70 16 A13 13 0 1 0 70 42 A10 10 0 1 1 70 16Z"/>',
  serpent: '<path d="M14 74 Q34 40 52 62 T88 34" fill="none" stroke-width="11" stroke-linecap="round"/><circle cx="88" cy="32" r="8"/><circle cx="90" cy="30" r="2" fill="#0b1220"/>',
  flare: '<path d="M51 10 L59 38 L88 38 L65 55 L74 84 L51 66 L28 84 L37 55 L14 38 L43 38Z"/>',
  wave: '<path d="M8 62 Q26 34 48 50 Q66 63 60 44 Q56 30 72 26 Q94 22 92 48 Q90 70 66 74 L14 76 Q6 70 8 62Z"/>',
  bloom: '<circle cx="51" cy="48" r="9"/><circle cx="51" cy="28" r="11"/><circle cx="70" cy="40" r="11"/><circle cx="63" cy="62" r="11"/><circle cx="39" cy="62" r="11"/><circle cx="32" cy="40" r="11"/>',
  mend: '<path d="M66 14 A30 30 0 1 0 66 74 A24 24 0 1 1 66 14Z"/><path d="M74 30 L77 40 L87 40 L79 46 L82 56 L74 50 L66 56 L69 46 L61 40 L71 40Z"/>',
  tide: '<path d="M6 40 Q22 28 38 40 T70 40 T102 40 M6 58 Q22 46 38 58 T70 58 T102 58 M6 76 Q22 64 38 76 T70 76 T102 76" fill="none" stroke-width="6" stroke-linecap="round"/>',
  dawn: '<path d="M22 72 A29 29 0 0 1 80 72Z"/><path d="M10 80 L92 80 M51 26 L51 16 M26 36 L19 28 M76 36 L83 28" stroke-width="5" stroke-linecap="round"/>',
};

export function cardArt(art, hue, deep) {
  const motif = MOTIFS[art] || MOTIFS.flare;
  return `<svg viewBox="0 0 102 92" class="card-art-svg" aria-hidden="true">
    <defs><linearGradient id="g-${art}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${deep}"/><stop offset="1" stop-color="#0b1220"/>
    </linearGradient></defs>
    <rect width="102" height="92" fill="url(#g-${art})"/>
    <circle cx="84" cy="16" r="8" fill="#f8fafc" opacity=".85"/>
    <circle cx="20" cy="14" r="1.8" fill="#fff" opacity=".8"/>
    <circle cx="36" cy="9" r="1.3" fill="#fff" opacity=".6"/>
    <path d="M0 84 Q16 76 32 84 T64 84 T102 84 L102 92 L0 92Z" fill="${hue}" opacity=".28"/>
    <g fill="${hue}" stroke="${hue}">${motif}</g>
  </svg>`;
}

export function lanternSvg(color, lit = true) {
  return `<svg viewBox="0 0 60 76" class="lantern-svg" aria-hidden="true">
    <path d="M30 2 L30 12" stroke="#94a3b8" stroke-width="3"/>
    <rect x="18" y="12" width="24" height="7" rx="3" fill="#475569"/>
    <path d="M16 22 Q30 16 44 22 L42 56 Q30 62 18 56Z" fill="${lit ? color : '#334155'}" opacity="${lit ? 0.95 : 0.6}"/>
    <ellipse cx="30" cy="39" rx="7" ry="11" fill="${lit ? '#fff7ed' : '#1e293b'}"/>
    <rect x="19" y="58" width="22" height="6" rx="3" fill="#475569"/>
    <path d="M30 64 L30 73" stroke="#f59e0b" stroke-width="3"/>
  </svg>`;
}
