// Cartoon characters drawn as SVG (viewBox 0 0 100 100). Static markup only: no player text goes in here.
const INK = "#3B3A4A";

const eye = (x, y, r = 7, look = 0) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" stroke="${INK}" stroke-width="2.5"/>` +
  `<circle cx="${x + look}" cy="${y + r * 0.15}" r="${r * 0.55}" fill="${INK}"/>` +
  `<circle cx="${x + look + r * 0.22}" cy="${y - r * 0.15}" r="${r * 0.2}" fill="#fff"/>`;
const eyes = (y, gap = 11, r = 7, cx = 50, look = 0) => eye(cx - gap, y, r, look) + eye(cx + gap, y, r, look);
const cheeks = (y, gap = 20, cx = 50) =>
  `<ellipse cx="${cx - gap}" cy="${y}" rx="5" ry="3" fill="#FF8FA3" opacity=".7"/><ellipse cx="${cx + gap}" cy="${y}" rx="5" ry="3" fill="#FF8FA3" opacity=".7"/>`;
const smile = (y, w = 8, cx = 50) => `<path d="M${cx - w} ${y} Q${cx} ${y + w} ${cx + w} ${y}" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>`;
const grin = (y, w = 10, cx = 50) =>
  `<path d="M${cx - w} ${y} Q${cx} ${y + w * 1.3} ${cx + w} ${y} Z" fill="${INK}"/><path d="M${cx - w * 0.6} ${y + 1} l3 4 l3 -4 l3 4 l3 -4" fill="#fff"/>`;
const shadow = `<ellipse cx="50" cy="93" rx="26" ry="4" fill="#000" opacity=".08"/>`;
const S = (stroke = INK) => `stroke="${stroke}" stroke-width="3" stroke-linejoin="round"`;

const ART = {
  hero: gear => {
    const gold = gear.includes("armour");
    const body = gold ? "#FFB020" : "#FFC800", rim = gold ? "#E07800" : "#E0A800";
    return shadow +
      (gear.includes("cape") ? `<path d="M26 52 Q50 40 74 52 L82 88 Q50 80 18 88 Z" fill="#FF4B4B" ${S()}/>` : "") +
      `<ellipse cx="38" cy="88" rx="8" ry="5" fill="${rim}" ${S()}/><ellipse cx="62" cy="88" rx="8" ry="5" fill="${rim}" ${S()}/>` +
      `<circle cx="50" cy="56" r="30" fill="${body}" ${S()}/>` +
      `<circle cx="50" cy="56" r="23" fill="none" stroke="${rim}" stroke-width="3" opacity=".6"/>` +
      `<path d="M30 42 Q36 32 46 30" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".7"/>` +
      eyes(52, 10, 7) + cheeks(63, 19) + smile(64, 6) +
      (gear.includes("helmet") ? `<path d="M24 46 Q26 20 50 18 Q74 20 76 46 Z" fill="#C9CCD9" ${S()}/><rect x="47" y="14" width="6" height="10" rx="3" fill="#FF4B4B" ${S()}/>` : "") +
      (gear.includes("crown") ? `<path d="M34 ${gear.includes("helmet") ? 20 : 30} l4 -14 l8 9 l4 -12 l4 12 l8 -9 l4 14 Z" fill="#FFC800" ${S()}/><circle cx="50" cy="${gear.includes("helmet") ? 14 : 24}" r="2.5" fill="#FF4B4B"/>` : "") +
      (gear.includes("sword") ? `<rect x="82" y="22" width="7" height="40" rx="3" fill="#E8ECF5" ${S()}/><rect x="76" y="60" width="19" height="6" rx="3" fill="#8A5A2B" ${S()}/><rect x="82" y="66" width="7" height="12" rx="3" fill="#8A5A2B" ${S()}/>` : "") +
      (gear.includes("shield") ? `<path d="M6 56 Q6 46 18 44 Q30 46 30 56 Q30 72 18 80 Q6 72 6 56 Z" fill="#1CB0F6" ${S()}/><path d="M18 52 l2.5 5 5.5 .8 -4 3.8 1 5.4 -5 -2.6 -5 2.6 1 -5.4 -4 -3.8 5.5 -.8 Z" fill="#FFC800"/>` : "");
  },
  mimic: () => shadow +
    `<rect x="16" y="50" width="68" height="38" rx="8" fill="#C8834A" ${S()}/>` +
    `<path d="M16 50 Q16 18 50 18 Q84 18 84 50 Z" fill="#E09A5A" ${S()}/>` +
    `<path d="M20 50 L28 60 L36 50 L44 60 L52 50 L60 60 L68 50 L76 60 L80 50" fill="#fff" ${S()}/>` +
    `<rect x="44" y="60" width="12" height="14" rx="3" fill="#FFC800" ${S()}/>` + eyes(36, 13, 8, 50, 1),
  goblin: () => shadow +
    `<path d="M22 44 L4 30 L22 58 Z M78 44 L96 30 L78 58 Z" fill="#7BD44A" ${S()}/>` +
    `<circle cx="50" cy="56" r="30" fill="#7BD44A" ${S()}/>` + eyes(50, 11, 8) + grin(64, 9) +
    `<rect x="64" y="66" width="24" height="22" rx="4" fill="#FF9600" ${S()}/><path d="M70 66 Q76 56 82 66" fill="none" ${S()}/>`,
  slime: () => shadow +
    `<path d="M12 88 Q8 58 28 42 Q50 22 72 42 Q92 58 88 88 Z" fill="#2BD9C6" ${S()}/>` +
    `<path d="M30 52 Q36 40 46 36" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".8"/>` +
    eyes(64, 11, 7) + smile(76, 6),
  ghost: () => shadow +
    `<path d="M20 86 L20 46 Q20 16 50 16 Q80 16 80 46 L80 86 L70 78 L60 86 L50 78 L40 86 L30 78 Z" fill="#B58CFF" ${S()}/>` +
    eyes(46, 11, 8) + `<ellipse cx="50" cy="64" rx="6" ry="7" fill="${INK}"/>` +
    `<rect x="64" y="56" width="22" height="28" rx="3" fill="#fff" ${S()} transform="rotate(12 75 70)"/><path d="M68 64 h12 M68 70 h12 M68 76 h8" stroke="${INK}" stroke-width="2" transform="rotate(12 75 70)"/>`,
  imp: () => shadow +
    `<path d="M28 34 L22 12 L40 28 Z M72 34 L78 12 L60 28 Z" fill="#FFD166" ${S()}/>` +
    `<circle cx="50" cy="56" r="28" fill="#FF6B6B" ${S()}/>` + eyes(52, 10, 7) + grin(64, 8) +
    `<rect x="8" y="58" width="24" height="22" rx="4" fill="#FFC800" ${S()}/><path d="M8 66 h24" stroke="${INK}" stroke-width="3"/>`,
  moth: () => shadow +
    `<ellipse cx="26" cy="50" rx="22" ry="26" fill="#CDB4FF" ${S()}/><ellipse cx="74" cy="50" rx="22" ry="26" fill="#CDB4FF" ${S()}/>` +
    `<circle cx="22" cy="46" r="7" fill="#FFC800" ${S()}/><circle cx="78" cy="46" r="7" fill="#FFC800" ${S()}/>` +
    `<ellipse cx="50" cy="56" rx="16" ry="26" fill="#8E6CE6" ${S()}/>` +
    `<path d="M44 30 Q38 14 30 12 M56 30 Q62 14 70 12" fill="none" ${S()}/>` + eyes(46, 7, 6) + smile(58, 4),
  dummy: () => shadow +
    `<rect x="46" y="60" width="8" height="30" fill="#A0703F" ${S()}/>` +
    `<rect x="14" y="50" width="72" height="9" rx="4" fill="#A0703F" ${S()}/>` +
    `<circle cx="50" cy="34" r="20" fill="#F4D58D" ${S()}/>` +
    `<circle cx="50" cy="72" r="10" fill="#fff" ${S()}/><circle cx="50" cy="72" r="5" fill="#FF4B4B"/>` +
    `<path d="M42 30 l6 6 M48 30 l-6 6 M52 30 l6 6 M58 30 l-6 6" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>` + smile(42, 5),
  dragon: () => shadow +
    `<path d="M24 46 Q4 30 8 60 Q16 54 26 60 Z M76 46 Q96 30 92 60 Q84 54 74 60 Z" fill="#FF8A65" ${S()}/>` +
    `<path d="M34 30 L30 12 L44 26 Z M66 30 L70 12 L56 26 Z" fill="#FFC800" ${S()}/>` +
    `<circle cx="50" cy="56" r="30" fill="#FF4B4B" ${S()}/>` +
    `<ellipse cx="50" cy="70" rx="16" ry="11" fill="#FFB199" ${S()}/>` +
    `<circle cx="45" cy="68" r="2" fill="${INK}"/><circle cx="55" cy="68" r="2" fill="${INK}"/>` +
    `<path d="M33 44 l12 5 M67 44 l-12 5" stroke="${INK}" stroke-width="3.5" stroke-linecap="round"/>` + eyes(52, 12, 7),
};

/** An <svg> element for a character. `cls` adds animation classes. */
export function art(name, gear = [], cls = "") {
  const wrap = document.createElement("span");
  wrap.className = "art " + cls;
  wrap.setAttribute("aria-hidden", "true");
  wrap.innerHTML = `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg">${ART[name](gear)}</svg>`;
  return wrap;
}
export const ARTS = Object.keys(ART);
