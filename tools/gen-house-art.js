// Sinh tranh nền "Ngôi nhà của ông" (mặt cắt, D-037) thành tools/house-art.svg.
// Chạy: node tools/gen-house-art.js, rồi đổi SVG sang webp 1200×1560 (resvg-js, xem DECISIONS D-037).
// Khung tranh, nhãn, ổ khoá, đèn và lớp tối của phòng khoá do app vẽ đè lên (src/features/house).
const fs = require('fs');
const S = { done: {}, lit: new Set() };
const st = () => 'neutral';
const PICS = [];
const OTHER = [];
let zoomed = null;
function defs() {
  return `<defs>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0f1c33"/><stop offset=".7" stop-color="#22385c"/><stop offset="1" stop-color="#2d4a6b"/></linearGradient>
<linearGradient id="aur" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#5FD3A0" stop-opacity="0"/><stop offset=".4" stop-color="#5FD3A0" stop-opacity=".55"/><stop offset=".7" stop-color="#7FB8E0" stop-opacity=".35"/><stop offset="1" stop-color="#5FD3A0" stop-opacity="0"/></linearGradient>
<radialGradient id="glow"><stop offset="0" stop-color="#FFE8A0" stop-opacity=".75"/><stop offset="1" stop-color="#FFE8A0" stop-opacity="0"/></radialGradient>
<pattern id="shingle" width="12" height="8" patternUnits="userSpaceOnUse"><rect width="12" height="8" fill="#7B3F2E"/><path d="M0 8 Q3 3 6 8 Q9 3 12 8" fill="#6A3426"/><path d="M0 4 L12 4" stroke="#5c2d21" stroke-width=".6"/></pattern>
<pattern id="brick" width="14" height="8" patternUnits="userSpaceOnUse"><rect width="14" height="8" fill="#A8664A"/><path d="M0 4H14M7 0V4M0 4V8M14 4V8" stroke="#8b5038" stroke-width="1"/></pattern>
<pattern id="floor" width="16" height="6" patternUnits="userSpaceOnUse"><rect width="16" height="6" fill="#8A5A3C"/><path d="M0 5.5H16M10 0V6" stroke="#6f452c" stroke-width=".7"/></pattern>
<pattern id="damask" width="10" height="10" patternUnits="userSpaceOnUse"><rect width="10" height="10" fill="#E9D3A8"/><circle cx="5" cy="5" r="1.4" fill="#d8bd8a"/><circle cx="0" cy="0" r="1" fill="#d8bd8a"/><circle cx="10" cy="10" r="1" fill="#d8bd8a"/></pattern>
<pattern id="stripe" width="6" height="10" patternUnits="userSpaceOnUse"><rect width="6" height="10" fill="#B9CDB0"/><rect width="2" height="10" fill="#a6bd9b"/></pattern>
<pattern id="rose" width="12" height="12" patternUnits="userSpaceOnUse"><rect width="12" height="12" fill="#EBC9C0"/><circle cx="6" cy="6" r="1.6" fill="#d9a89c"/></pattern>
<pattern id="plank" width="40" height="7" patternUnits="userSpaceOnUse"><rect width="40" height="7" fill="#D8B98A"/><path d="M0 6.5H40M25 0V7" stroke="#bf9d6c" stroke-width=".7"/></pattern>
<pattern id="stone" width="22" height="14" patternUnits="userSpaceOnUse"><rect width="22" height="14" fill="#857868"/><ellipse cx="6" cy="4" rx="5" ry="3" fill="#94877a"/><ellipse cx="16" cy="10" rx="6" ry="3.2" fill="#776a5c"/><ellipse cx="18" cy="3" rx="3" ry="2" fill="#9a8d7f"/></pattern>
<pattern id="teal" width="8" height="8" patternUnits="userSpaceOnUse"><rect width="8" height="8" fill="#A9C9CC"/><path d="M0 0L8 8" stroke="#9dbdc0" stroke-width=".8"/></pattern>
<pattern id="green" width="9" height="9" patternUnits="userSpaceOnUse"><rect width="9" height="9" fill="#4F6E57"/><circle cx="4.5" cy="4.5" r="1" fill="#5d7d65"/></pattern>
<pattern id="grass" width="8" height="6" patternUnits="userSpaceOnUse"><rect width="8" height="6" fill="#3F6B3A"/><path d="M1 6L2 2M4 6L5 1M6 6L7 3" stroke="#4f8247" stroke-width="1"/></pattern>
<pattern id="soil" width="20" height="10" patternUnits="userSpaceOnUse"><rect width="20" height="10" fill="#3B2B20"/><circle cx="4" cy="3" r="1.2" fill="#4a372a"/><circle cx="14" cy="7" r="1.5" fill="#33251b"/></pattern>
</defs>`;
}
function lamp(x, y, on) {
  return `<line x1="${x}" y1="${y - 12}" x2="${x}" y2="${y - 2}" stroke="#2b1d12" stroke-width=".8"/><path d="M${x - 6} ${y + 4} L${x - 3} ${y - 2} L${x + 3} ${y - 2} L${x + 6} ${y + 4}Z" fill="${on ? '#F7D37A' : '#8b7a5c'}"/>${on ? `<circle cx="${x}" cy="${y + 14}" r="34" fill="url(#glow)"/>` : ''}`;
}
function interior(id) {
  switch (id) {
    case 'forest':
      return `<rect x="44" y="414" width="106" height="102" fill="url(#damask)"/>
  <rect x="44" y="470" width="106" height="46" fill="#c9a777"/><rect x="44" y="468" width="106" height="3" fill="#8A5A3C"/>
  <rect x="50" y="470" width="30" height="40" fill="url(#brick)"/><rect x="56" y="484" width="18" height="26" rx="9" fill="#2a1a12"/><path d="M60 506 Q65 492 70 506Z" fill="#F29A3A"/><path d="M62 506 Q65 497 68 506Z" fill="#FFD36B"/><rect x="48" y="466" width="34" height="5" fill="#6B3F2A"/>
  <rect x="92" y="490" width="50" height="14" rx="4" fill="#5E7F64"/><rect x="88" y="482" width="10" height="24" rx="4" fill="#4E6B57"/><rect x="136" y="482" width="10" height="24" rx="4" fill="#4E6B57"/><rect x="94" y="480" width="46" height="12" rx="4" fill="#6B8F70"/><circle cx="104" cy="488" r="4" fill="#E8C766"/>
  <ellipse cx="110" cy="512" rx="34" ry="3.5" fill="#9B4A3A"/>`;
    case 'river':
      return `<rect x="150" y="414" width="55" height="102" fill="url(#stripe)"/><rect x="150" y="478" width="55" height="38" fill="#7d9474"/><rect x="150" y="476" width="55" height="3" fill="#5A3A26"/>
  <rect x="160" y="470" width="20" height="46" rx="2" fill="#5A3A26"/><rect x="163" y="474" width="14" height="18" fill="#6e4a33"/><rect x="163" y="495" width="14" height="18" fill="#6e4a33"/><circle cx="177" cy="494" r="1.3" fill="#F2C14E"/>
  <line x1="194" y1="470" x2="194" y2="514" stroke="#3b2617" stroke-width="1.6"/><path d="M188 474h12M190 480h8" stroke="#3b2617" stroke-width="1.4"/><ellipse cx="193" cy="486" rx="4" ry="6" fill="#8C3B2E"/>`;
    case 'mountain':
      return `<rect x="44" y="304" width="161" height="102" fill="url(#green)"/>
  <rect x="48" y="312" width="44" height="92" fill="#5A3A26"/>${[0, 1, 2, 3].map((r) => `<rect x="50" y="${318 + r * 22}" width="40" height="2.5" fill="#3b2617"/>${[0, 1, 2, 3, 4, 5, 6].map((b) => `<rect x="${51 + b * 5.5}" y="${306 + r * 22}" width="4.5" height="12" fill="${['#B5452B', '#E8C766', '#3F6D8C', '#6E8B5A', '#C9A97A', '#8C5A7A', '#D9B98A'][(b + r) % 7]}"/>`).join('')}`).join('')}
  <rect x="110" y="370" width="64" height="5" fill="#6B3F2A"/><rect x="114" y="375" width="4" height="30" fill="#5A3A26"/><rect x="166" y="375" width="4" height="30" fill="#5A3A26"/><rect x="146" y="378" width="18" height="20" fill="#5A3A26"/>
  <line x1="122" y1="370" x2="128" y2="356" stroke="#2b1d12" stroke-width="1.2"/><path d="M122 356h12l-3 -6h-6z" fill="#2E7D32"/><circle cx="160" cy="362" r="7" fill="#3F6D8C"/><path d="M155 360q5 -3 10 2" stroke="#6E8B5A" stroke-width="2" fill="none"/><rect x="159" y="369" width="2" height="2" fill="#5A3A26"/>
  <rect x="182" y="378" width="14" height="26" rx="3" fill="#8C3B2E"/><rect x="180" y="372" width="18" height="8" rx="3" fill="#a24a3b"/>`;
    case 'sea':
      return `<rect x="245" y="414" width="81" height="102" fill="url(#teal)"/><rect x="245" y="476" width="81" height="40" fill="#F4EFE3"/><rect x="245" y="474" width="81" height="3" fill="#8A5A3C"/>
  <rect x="258" y="488" width="56" height="5" fill="#6B3F2A"/><rect x="262" y="493" width="3.5" height="20" fill="#5A3A26"/><rect x="306" y="493" width="3.5" height="20" fill="#5A3A26"/><rect x="258" y="486" width="56" height="3" fill="#FBF6EA"/><circle cx="276" cy="484" r="3" fill="#E8C766"/><rect x="292" y="478" width="3" height="8" fill="#FBF6EA"/>
  <path d="M250 470 v-20 h8 v20 M250 486 v26 M258 486 v26" stroke="#5A3A26" stroke-width="2.5" fill="none"/><path d="M318 470 v-20 h-8 v20" stroke="#5A3A26" stroke-width="2.5" fill="none"/>`;
    case 'waterfall': {
      let p = `<rect x="205" y="304" width="40" height="212" fill="#D9CDB4"/>`;
      for (let i = 0; i < 20; i++) {
        p += `<rect x="${206 + (i % 10) * 3.8}" y="${512 - i * 10.4}" width="${38 - (i % 10) * 3.8}" height="3.4" fill="#7A4B32"/>`;
      }
      p += `<path d="M207 512 L243 410 M207 410 L243 306" stroke="#4A3022" stroke-width="1.2"/>`;
      return p;
    }
    case 'flowers':
      return `<rect x="334" y="452" width="60" height="66" fill="#CFE6D2" fill-opacity=".55"/><path d="M334 470 L364 440 L394 470" fill="#BFE0E8" fill-opacity=".5" stroke="#E8F2F4" stroke-width="1.4"/><path d="M349 455V518M364 440V518M379 455V518M334 485H394" stroke="#E8F2F4" stroke-width="1"/>
  <rect x="338" y="502" width="52" height="5" fill="#6B3F2A"/>${[0, 1, 2, 3, 4].map((i) => `<rect x="${340 + i * 10}" y="${494}" width="7" height="8" fill="#B7793E"/><circle cx="${343.5 + i * 10}" cy="491" r="4" fill="${['#E07A9A', '#F2C14E', '#D9534F', '#9B6BC2', '#F29A3A'][i]}"/>`).join('')}`;
    case 'desert':
      return `<rect x="245" y="304" width="81" height="102" fill="url(#rose)"/><rect x="252" y="376" width="58" height="14" rx="3" fill="#E6CBA8"/><rect x="252" y="384" width="58" height="12" rx="2" fill="#C48A5A"/><rect x="250" y="364" width="6" height="34" rx="2" fill="#6B3F2A"/><rect x="256" y="370" width="14" height="8" rx="3" fill="#FBF6EA"/><path d="M270 378 h40 v10 h-40z" fill="#B5452B" opacity=".85"/>
  <rect x="312" y="384" width="10" height="16" fill="#6B3F2A"/>${lamp(317, 372, false).replace(/<line[^>]*>/, '')}<rect x="300" y="340" width="20" height="24" fill="#1b2a44" stroke="#6B3F2A" stroke-width="2"/><circle cx="314" cy="348" r="3" fill="#F4EFE3"/>`;
    case 'snow':
      return `<polygon points="76,298 294,298 185,206" fill="url(#plank)"/><path d="M185 206 V298 M130 252 L130 298 M240 252 L240 298" stroke="#a88352" stroke-width="2"/>
  <circle cx="185" cy="234" r="10" fill="#1b2a44" stroke="#6B3F2A" stroke-width="2.5"/><path d="M175 234h20M185 224v20" stroke="#6B3F2A" stroke-width="1.5"/>
  <rect x="96" y="280" width="26" height="16" rx="2" fill="#7A4B32"/><rect x="96" y="276" width="26" height="6" rx="2" fill="#8A5A3C"/><rect x="108" y="282" width="3" height="5" fill="#E8C766"/><rect x="256" y="284" width="22" height="12" fill="#6B3F2A"/><path d="M250 296 q6 -14 14 -16 l2 16" stroke="#5A3A26" stroke-width="2" fill="none"/>`;
    case 'cave':
      return `<rect x="44" y="526" width="282" height="80" fill="url(#stone)"/>${[60, 84, 268, 292].map((x) => `<ellipse cx="${x}" cy="586" rx="11" ry="16" fill="#7A4B32"/><path d="M${x - 11} 580h22M${x - 11} 592h22" stroke="#3b2617" stroke-width="1.5"/>`).join('')}
  <rect x="100" y="590" width="120" height="5" fill="#6B3F2A"/><rect x="104" y="595" width="4" height="10" fill="#5A3A26"/><rect x="212" y="595" width="4" height="10" fill="#5A3A26"/><path d="M240 530 v22" stroke="#2b1d12"/><circle cx="240" cy="556" r="3" fill="#E8C766"/>`;
    case 'aurora':
      return `<path d="M308 261 V268 M342 261 V296 M376 261 V300" stroke="#4A3022" stroke-width="3"/><rect x="300" y="256" width="84" height="5" fill="#6B3F2A"/><path d="M302 256 V240 M382 256 V240 M302 240 H382" stroke="#4A3022" stroke-width="1.6" fill="none"/>${[0, 1, 2, 3, 4, 5, 6, 7].map((i) => `<line x1="${312 + i * 9}" y1="240" x2="${312 + i * 9}" y2="256" stroke="#4A3022" stroke-width="1"/>`).join('')}
  <path d="M360 254 L366 238 M366 254 L366 238 M372 254 L366 238" stroke="#C5CFD8" stroke-width="1.2"/><rect x="356" y="226" width="22" height="7" rx="3" fill="#C5CFD8" transform="rotate(-28 366 230)"/>`;
  }
  return '';
}
const ORDER = [
  'forest',
  'river',
  'mountain',
  'sea',
  'waterfall',
  'flowers',
  'desert',
  'snow',
  'cave',
  'aurora',
];
let h = defs() + '<rect width="400" height="640" fill="url(#sky)"/>';
h += [
  [28, 40],
  [70, 96],
  [120, 30],
  [160, 80],
  [230, 44],
  [268, 96],
  [332, 30],
  [372, 70],
  [20, 150],
  [110, 150],
  [250, 140],
  [380, 150],
]
  .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.3" fill="#fff" opacity=".85"/>`)
  .join('');
h +=
  '<path d="M0 120 C70 70 150 140 220 90 S340 60 400 90 L400 120 C330 100 260 140 190 130 S70 130 0 160Z" fill="url(#aur)"/><circle cx="340" cy="60" r="15" fill="#F4EFE3" opacity=".92"/><circle cx="346" cy="55" r="13" fill="#22385c" opacity=".9"/>';
h +=
  '<rect x="0" y="520" width="400" height="120" fill="url(#soil)"/><rect x="0" y="514" width="400" height="9" fill="url(#grass)"/>';
h +=
  '<ellipse cx="18" cy="500" rx="20" ry="24" fill="#2f5a34"/><rect x="15" y="510" width="5" height="12" fill="#4A3022"/><circle cx="392" cy="430" r="14" fill="#2f5a34"/>';
h +=
  '<polygon points="22,302 348,302 185,170" fill="url(#shingle)"/><rect x="250" y="190" width="18" height="40" fill="url(#brick)"/>';
h += '<rect x="38" y="298" width="294" height="314" fill="#5A3A26"/>';
for (const id of ORDER) h += interior(id);
h +=
  '<path d="M38 410H332M38 520H332M38 300H332" stroke="#4A3022" stroke-width="5"/><path d="M150 410V520M245 300V520M205 300V520" stroke="#4A3022" stroke-width="3"/><rect x="38" y="298" width="294" height="314" fill="none" stroke="#4A3022" stroke-width="6"/>';
const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 120 400 520" width="1200" height="1560">${h}</svg>`;
fs.writeFileSync(__dirname + '/house-art.svg', svg);
console.log('house-art.svg', svg.length);
