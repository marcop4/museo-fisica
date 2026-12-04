/**
 * engravings.js
 * Grabados técnicos vectoriales compartidos entre el Hall Principal y las vistas QR (/objeto/:id).
 */

export const ENGRAVINGS = {
  'plano-inclinado': `
    <svg class="engraving" viewBox="0 0 280 160" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <line x1="28" y1="132" x2="252" y2="132" stroke="#d4a34a" stroke-width="1.6"/>
      <line x1="220" y1="30" x2="220" y2="132" stroke="#d4a34a" stroke-width="1.6"/>
      <line x1="42" y1="132" x2="220" y2="48" stroke="#f4ede2" stroke-width="2.2"/>
      <path d="M98 132 A56 56 0 0 0 88 110" stroke="#62b0a2" stroke-width="1.3" stroke-dasharray="3 2"/>
      <text x="103" y="123" fill="#84cfc1" font-family="monospace" font-size="11">θ</text>
      <g transform="translate(132 82) rotate(-25.2)">
        <rect x="-20" y="-15" width="40" height="16" rx="2" stroke="#d4a34a" stroke-width="1.5" fill="rgba(212,163,74,0.12)"/>
        <circle cx="-11" cy="3" r="4" stroke="#f4ede2" stroke-width="1.3"/>
        <circle cx="11" cy="3" r="4" stroke="#f4ede2" stroke-width="1.3"/>
      </g>
      <circle cx="220" cy="38" r="7" stroke="#d4a34a" stroke-width="1.5"/>
      <line x1="150" y1="73" x2="215" y2="41" stroke="#84cfc1" stroke-width="1.1" stroke-dasharray="3 2"/>
      <line x1="132" y1="88" x2="132" y2="124" stroke="#e38664" stroke-width="1.4"/>
      <polygon points="132,126 128,119 136,119" fill="#e38664"/>
    </svg>`,

  'pajaro-bebedor': `
    <svg class="engraving" viewBox="0 0 280 160" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect x="38" y="92" width="44" height="40" rx="3" stroke="#62b0a2" stroke-width="1.4"/>
      <path d="M40 110 Q60 105 80 110 L80 130 L40 130 Z" fill="rgba(98,176,162,0.18)"/>
      <line x1="115" y1="132" x2="215" y2="132" stroke="#d4a34a" stroke-width="1.6"/>
      <path d="M148 132 L162 84 L176 132" stroke="#d4a34a" stroke-width="1.4"/>
      <circle cx="162" cy="84" r="3" fill="#d4a34a"/>
      <g transform="rotate(-18 162 84)">
        <line x1="162" y1="42" x2="162" y2="112" stroke="#f4ede2" stroke-width="3.2" stroke-linecap="round"/>
        <circle cx="162" cy="34" r="14" stroke="#f4ede2" stroke-width="1.6" fill="rgba(98,176,162,0.12)"/>
        <polygon points="148,34 128,39 148,43" stroke="#e38664" stroke-width="1.3" fill="rgba(227,134,100,0.2)"/>
        <circle cx="162" cy="116" r="17" stroke="#d4a34a" stroke-width="1.6" fill="rgba(212,163,74,0.15)"/>
        <path d="M150 118 Q162 114 174 118 A14 14 0 0 1 150 118 Z" fill="rgba(227,134,100,0.45)"/>
      </g>
      <path d="M116 32 Q122 20 134 24" stroke="#84cfc1" stroke-width="1.2" stroke-dasharray="3 2"/>
    </svg>`,

  'maquina-wimshurst': `
    <svg class="engraving" viewBox="0 0 280 160" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <line x1="46" y1="134" x2="234" y2="134" stroke="#d4a34a" stroke-width="1.8"/>
      <circle cx="140" cy="82" r="44" stroke="#d4a34a" stroke-width="1.6" fill="rgba(212,163,74,0.05)"/>
      <circle cx="140" cy="82" r="34" stroke="#f4ede2" stroke-width="0.9" stroke-dasharray="5 5"/>
      <circle cx="140" cy="82" r="8" stroke="#d4a34a" stroke-width="1.4"/>
      <line x1="106" y1="48" x2="174" y2="116" stroke="#62b0a2" stroke-width="1.5"/>
      <line x1="174" y1="48" x2="106" y2="116" stroke="#62b0a2" stroke-width="1.1" stroke-dasharray="3 3"/>
      <rect x="64" y="88" width="20" height="46" rx="3" stroke="#f4ede2" stroke-width="1.3" fill="rgba(98,176,162,0.1)"/>
      <rect x="196" y="88" width="20" height="46" rx="3" stroke="#f4ede2" stroke-width="1.3" fill="rgba(98,176,162,0.1)"/>
      <path d="M74 88 L74 30 L124 30" stroke="#d4a34a" stroke-width="1.4"/>
      <path d="M206 88 L206 30 L156 30" stroke="#d4a34a" stroke-width="1.4"/>
      <circle cx="126" cy="30" r="4" fill="#d4a34a"/>
      <circle cx="154" cy="30" r="4" fill="#d4a34a"/>
      <polyline points="131,30 137,24 143,35 149,30" stroke="#84cfc1" stroke-width="1.6"/>
    </svg>`,

  'mundo-electricidad': `
    <svg class="engraving" viewBox="0 0 280 160" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect x="46" y="34" width="188" height="92" rx="10" stroke="#d4a34a" stroke-width="1.5" stroke-dasharray="4 3"/>
      <circle cx="140" cy="76" r="24" stroke="#f4ede2" stroke-width="1.6" fill="rgba(212,163,74,0.10)"/>
      <path d="M132 76 L137 64 L143 82 L148 76" stroke="#d4a34a" stroke-width="1.8" stroke-linejoin="round"/>
      <line x1="132" y1="100" x2="148" y2="100" stroke="#d4a34a" stroke-width="2"/>
      <line x1="135" y1="105" x2="145" y2="105" stroke="#d4a34a" stroke-width="1.6"/>
      <line x1="46" y1="76" x2="96" y2="76" stroke="#62b0a2" stroke-width="1.6"/>
      <polyline points="96,76 100,68 106,84 112,68 116,76" stroke="#84cfc1" stroke-width="1.5"/>
      <line x1="164" y1="76" x2="234" y2="76" stroke="#62b0a2" stroke-width="1.6"/>
      <circle cx="68" cy="76" r="9" stroke="#d4a34a" stroke-width="1.4" fill="#0d0b0a"/>
      <text x="64" y="80" fill="#e7bf73" font-family="monospace" font-size="11">V</text>
      <circle cx="212" cy="76" r="9" stroke="#62b0a2" stroke-width="1.4" fill="#0d0b0a"/>
      <text x="208" y="80" fill="#84cfc1" font-family="monospace" font-size="11">A</text>
    </svg>`,

  'movimiento-cuerpos': `
    <svg class="engraving" viewBox="0 0 280 160" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <line x1="32" y1="130" x2="248" y2="130" stroke="#d4a34a" stroke-width="1.5"/>
      <line x1="46" y1="26" x2="46" y2="134" stroke="#d4a34a" stroke-width="1.2"/>
      <path d="M46 128 Q138 14 236 128" stroke="#62b0a2" stroke-width="1.6" stroke-dasharray="5 4"/>
      <circle cx="92" cy="84" r="6" stroke="#f4ede2" stroke-width="1.4" fill="rgba(212,163,74,0.2)"/>
      <circle cx="140" cy="68" r="8" stroke="#d4a34a" stroke-width="1.8" fill="rgba(212,163,74,0.24)"/>
      <circle cx="192" cy="86" r="6" stroke="#f4ede2" stroke-width="1.4" fill="rgba(212,163,74,0.16)"/>
      <line x1="140" y1="68" x2="178" y2="68" stroke="#84cfc1" stroke-width="1.6"/>
      <polygon points="182,68 175,64 175,72" fill="#84cfc1"/>
      <line x1="140" y1="68" x2="140" y2="104" stroke="#e38664" stroke-width="1.6"/>
      <polygon points="140,108 136,101 144,101" fill="#e38664"/>
      <text x="184" y="65" fill="#84cfc1" font-family="monospace" font-size="10">v</text>
      <text x="146" y="106" fill="#e38664" font-family="monospace" font-size="10">g</text>
    </svg>`,

  'radiometro-crookes': `
    <svg class="engraving" viewBox="0 0 280 160" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <circle cx="140" cy="74" r="46" stroke="#f4ede2" stroke-width="1.5" fill="rgba(244,237,226,0.03)"/>
      <path d="M124 118 L116 134 L164 134 L156 118" stroke="#d4a34a" stroke-width="1.5"/>
      <line x1="140" y1="48" x2="140" y2="118" stroke="#d4a34a" stroke-width="1.3"/>
      <line x1="106" y1="74" x2="174" y2="74" stroke="#f4ede2" stroke-width="1.2"/>
      <rect x="100" y="64" width="14" height="20" stroke="#d4a34a" stroke-width="1.3" fill="#d4a34a" fill-opacity="0.35"/>
      <rect x="166" y="64" width="14" height="20" stroke="#f4ede2" stroke-width="1.3" fill="rgba(244,237,226,0.12)"/>
      <path d="M122 50 A22 22 0 0 1 158 50" stroke="#62b0a2" stroke-width="1.3" stroke-dasharray="3 2"/>
      <polygon points="160,52 155,44 152,51" fill="#62b0a2"/>
      <line x1="34" y1="42" x2="72" y2="56" stroke="#e7bf73" stroke-width="1.4"/>
      <line x1="28" y1="68" x2="68" y2="72" stroke="#e7bf73" stroke-width="1.4"/>
      <line x1="36" y1="96" x2="74" y2="86" stroke="#e7bf73" stroke-width="1.4"/>
    </svg>`,

  'transformador-electrico': `
    <svg class="engraving" viewBox="0 0 280 160" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect x="74" y="34" width="132" height="92" rx="4" stroke="#d4a34a" stroke-width="2" fill="rgba(212,163,74,0.06)"/>
      <rect x="104" y="56" width="72" height="48" rx="2" stroke="#d4a34a" stroke-width="1.4" fill="#0d0b0a"/>
      <path d="M62 48 C82 48 82 60 62 60 C82 60 82 72 62 72 C82 72 82 84 62 84 C82 84 82 96 62 96 C82 96 82 108 62 108" stroke="#62b0a2" stroke-width="1.8"/>
      <path d="M218 52 C198 52 198 70 218 70 C198 70 198 88 218 88 C198 88 198 106 218 106" stroke="#e7bf73" stroke-width="1.8"/>
      <rect x="88" y="44" width="104" height="72" rx="3" stroke="#84cfc1" stroke-width="1" stroke-dasharray="4 4"/>
      <text x="34" y="82" fill="#84cfc1" font-family="monospace" font-size="11">N₁</text>
      <text x="230" y="82" fill="#e7bf73" font-family="monospace" font-size="11">N₂</text>
    </svg>`,

  'inductor-thomson': `
    <svg class="engraving" viewBox="0 0 280 160" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect x="76" y="122" width="128" height="14" rx="2" stroke="#d4a34a" stroke-width="1.6" fill="rgba(212,163,74,0.12)"/>
      <rect x="128" y="36" width="24" height="86" rx="2" stroke="#f4ede2" stroke-width="1.4" fill="rgba(244,237,226,0.06)"/>
      <rect x="108" y="82" width="64" height="40" rx="3" stroke="#d4a34a" stroke-width="1.6" fill="rgba(212,163,74,0.15)"/>
      <line x1="108" y1="92" x2="172" y2="92" stroke="#d4a34a" stroke-width="1"/>
      <line x1="108" y1="102" x2="172" y2="102" stroke="#d4a34a" stroke-width="1"/>
      <line x1="108" y1="112" x2="172" y2="112" stroke="#d4a34a" stroke-width="1"/>
      <ellipse cx="140" cy="48" rx="34" ry="9" stroke="#84cfc1" stroke-width="2.4" fill="rgba(98,176,162,0.18)"/>
      <line x1="140" y1="30" x2="140" y2="16" stroke="#84cfc1" stroke-width="1.6"/>
      <polygon points="140,12 135,20 145,20" fill="#84cfc1"/>
    </svg>`,

  'potencia-del-calor': `
    <svg class="engraving" viewBox="0 0 280 160" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <circle cx="140" cy="70" r="30" stroke="#d4a34a" stroke-width="1.8" fill="rgba(212,163,74,0.10)"/>
      <path d="M110 70 L94 70 L94 54" stroke="#f4ede2" stroke-width="1.8" stroke-linecap="round"/>
      <path d="M170 70 L186 70 L186 86" stroke="#f4ede2" stroke-width="1.8" stroke-linecap="round"/>
      <path d="M94 48 C90 38 98 34 94 24" stroke="#84cfc1" stroke-width="1.4" stroke-dasharray="3 2"/>
      <path d="M186 92 C190 102 182 106 186 116" stroke="#84cfc1" stroke-width="1.4" stroke-dasharray="3 2"/>
      <path d="M124 128 Q140 104 156 128 Z" stroke="#e38664" stroke-width="1.5" fill="rgba(227,134,100,0.22)"/>
      <line x1="72" y1="132" x2="208" y2="132" stroke="#d4a34a" stroke-width="1.6"/>
      <line x1="90" y1="132" x2="112" y2="92" stroke="#d4a34a" stroke-width="1.3"/>
      <line x1="190" y1="132" x2="168" y2="92" stroke="#d4a34a" stroke-width="1.3"/>
    </svg>`,

  'dilatacion-de-gases': `
    <svg class="engraving" viewBox="0 0 280 160" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <rect x="108" y="30" width="64" height="96" rx="4" stroke="#f4ede2" stroke-width="1.6" fill="rgba(98,176,162,0.08)"/>
      <rect x="111" y="54" width="58" height="10" rx="1" stroke="#d4a34a" stroke-width="1.6" fill="rgba(212,163,74,0.32)"/>
      <line x1="140" y1="18" x2="140" y2="54" stroke="#d4a34a" stroke-width="1.8"/>
      <polygon points="140,14 135,22 145,22" fill="#84cfc1"/>
      <circle cx="126" cy="90" r="3" fill="#84cfc1"/>
      <circle cx="152" cy="82" r="3" fill="#84cfc1"/>
      <circle cx="138" cy="108" r="3" fill="#84cfc1"/>
      <circle cx="156" cy="102" r="3" fill="#e7bf73"/>
      <circle cx="124" cy="112" r="3" fill="#e7bf73"/>
      <path d="M126 142 Q140 124 154 142" stroke="#e38664" stroke-width="1.6" fill="rgba(227,134,100,0.25)"/>
      <line x1="184" y1="54" x2="196" y2="54" stroke="#62b0a2" stroke-width="1.2"/>
      <line x1="184" y1="84" x2="196" y2="84" stroke="#62b0a2" stroke-width="1.2" stroke-dasharray="2 2"/>
      <text x="200" y="58" fill="#84cfc1" font-family="monospace" font-size="10">V₂</text>
      <text x="200" y="88" fill="#9a9082" font-family="monospace" font-size="10">V₁</text>
    </svg>`
};

export function getEngraving(id) {
  return ENGRAVINGS[id] || ENGRAVINGS['movimiento-cuerpos'];
}
