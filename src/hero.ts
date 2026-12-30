// Original title illustration. All the shapes share a 420 × 300 design grid.
const navy = '#182e49'

export const skies = ['#82daf7', '#ff9d89', '#39559b']

const paints = [
  ['#ffbf30', '#f37825', '#ffeb86'],
  ['#35dbc9', '#1496ac', '#bfffec'],
  ['#ff735f', '#d63c54', '#ffba8b'],
]

const cartons = [
  ['#f8a155', '#d5713a', '#ffd88c'],
  ['#78deac', '#309c91', '#c8ffcf'],
  ['#ff99be', '#db5283', '#ffd5df'],
]

function harbor(sky: number, hub: number) {
  const [cloud, shade, far, water, shallow, crane, wall, lane] = [
    ['#fffef0', '#d3f7ff', '#7cc2dc', '#269dc2', '#4ed9e3', '#fa7758', '#5a9fb6', '#ffda96'],
    ['#ffecbe', '#ffd196', '#ca83a0', '#6879b5', '#aa9fd2', '#da5758', '#865e86', '#ffbc85'],
    ['#7787c6', '#526bb0', '#3b5292', '#2b447c', '#4574ab', '#f48e54', '#36477c', '#9087a1'],
  ][sky]
  const gull = (x: number, y: number, s: number) => `
    <path transform="translate(${x} ${y}) scale(${s})" d="M-9 0 Q-4 -2 0 3 Q4 -4 10 -4"
      fill="none" stroke="#477da9" stroke-width="2.7"/>`
  return `
    <path fill="${skies[sky]}" d="M0 0h420v208H0z"/>
    ${
      sky === 2
        ? `
      <circle cx="325" cy="43" r="24" fill="#fff6c2"/><circle cx="334" cy="34" r="20" fill="${skies[sky]}"/>
      <path fill="#fff6c2" d="M39 20l2 5 5 2-5 2-2 5-2-5-5-2 5-2zm244-6 1 3 3 1-3 2-1 3-2-3-3-2 3-1z"/>`
        : gull(300, 30, 1.05) + gull(321, 20, 0.64)
    }
    <path fill="${cloud}" d="M-3 51q34-4 35 27 17-5 23 11 3-28 30-27 14-38 51-20 15 5 17 34l148 25q8-46 39-39 20-56 62-23 10 9 12 22l9-2v119H-3"/>
    <path fill="${shade}" d="M-3 87q19-6 27 11 25-9 40 6 30-40 77-9l188 13q10-24 32-19 1-28 31-27 18 2 25 19h7v101H-3"/>
    <path fill="${far}" d="M-2 133q11 0 24 7l21-11 18 9 28-5 204 13 46-21 25 10 29-17 27 8v62H-2"/>
    <path fill="${water}" d="M0 162h420v48H0z"/>
    <path fill="${shallow}" d="M0 170h420v25H0z"/>
    <path fill="#f5ffed" d="M0 169h27l-8 2H0zm5 14h38l-9 2H5zm341-7h44l-6 2h-38zm46 10h28v2h-26zm15-15h13v2h-21"/>
    <g fill="none" stroke="${wall}" stroke-width="2.2">
      <path d="M338 133q36 1 51-42 15 36 36 41M373 120v28m-10-20v20m38-34v33m10-20v20"/>
      <path d="M340 150h83m-34-60v72" stroke-width="6"/>
      <path stroke="${cloud}" d="M340 147h83m-36-57v72" stroke-width="3"/>
    </g>
    <g stroke="${wall}" stroke-width="2.2" fill="none">
      <path d="M7 87l21-26 38 24m-7 6v19"/>
      <path d="M17 163l11-70 11 70m-20-16 15-15-11-14 8-10m-2-47v26" stroke="${crane}" stroke-width="5"/>
      <path fill="${crane}" stroke="none" d="M8 84h64v7H8zm9 6h23v11H17z"/>
      <path d="M19 88h46m-42 5h9" stroke="#ffdf9a"/>
      <rect x="52" y="109" width="15" height="12" fill="${crane}" stroke="none"/>
    </g>
    <path fill="${wall}" d="M0 146l11-9 11 9v8h15v-10h32v21H0z"/>
    <path stroke="${cloud}" stroke-width="3" d="M5 149h2m5 0h2m28 0h9"/>
    ${
      hub >= 1
        ? `<path fill="${crane}" d="M-3 127h18v10H-3zm22 18h22v10H19z"/>
      <path stroke="#ffe8a7" stroke-width="2" d="M3 129v6m5-6v6m17 12v6m5-6v6m5-6v6"/>`
        : ''
    }
    ${
      hub >= 2
        ? `<path d="M392 166h22l-3 8h-14z" fill="${wall}"/>
      <path d="M402 148v16h-10zm2 3v13h7z" fill="#fffdf1"/>`
        : ''
    }
    ${
      hub >= 3
        ? `<path fill="#fffdf1" stroke="${wall}" stroke-width="2" d="M359 160l5-48h11l5 48z"/>
      <path fill="${crane}" d="M360 111l10-10 10 10v4h-20zm3 15h13l1 9h-15zm-2 20h17l1 10h-19z"/>
      <path stroke="${wall}" stroke-width="3" d="M360 124h19m-14-7v5m9-5v5"/>`
        : ''
    }
    <path fill="${wall}" d="M0 193h420v20H0z"/>
    <path stroke="#fff5d6" stroke-width="4" d="M0 194h420"/>
    <path stroke="${crane}" stroke-width="6" stroke-dasharray="22 24" stroke-linecap="butt" d="M0 200h420"/>
    <g class="pp-hero-road">
      <path fill="${lane}" d="M0 204h420v96H0z"/>
      <path fill="#dd8651" opacity=".42" d="M0 204h420v4H0zm310 41 116-12v5zm-49 23 135-13-37 9zm-255-7 65-3-14 4zm362-41 50-6-12 4zM-3 217l38-1-37 4z"/>
      <path fill="#fffce7" d="M-4 273l212-14-34 9-178 15zm326-38 101-12v7zM25 249l51-3-14 4z"/>
    </g>
  `
}

function wheel(x: number, y: number, size: number) {
  return `<g transform="translate(${x} ${y}) scale(${size})" stroke="${navy}" stroke-width="4">
    <path fill="#25344d" d="M-1-34h14c40 0 40 68 0 68H-1"/>
    <ellipse cx="0" cy="0" rx="30" ry="34" fill="#3f5066"/>
    <path d="M-25-9q4-16 19-20m29 43q-4 9-14 14" stroke="#8290a0" fill="none" stroke-width="3.5"/>
    <ellipse cx="0" cy="0" rx="19" ry="22" fill="#b6d6e5"/>
    <path d="M-14 3q-2-20 14-20 11 0 14 12" stroke="#fffff9" fill="none" stroke-width="4"/>
    <ellipse cx="0" cy="0" rx="8.5" ry="10" fill="#ffb833"/>
    <path d="M-4 0q0-5 4-5" stroke="#fff0a6" fill="none" stroke-width="2.5"/>
    <path d="M-25 5l1 3m48-12 .5-2" stroke="#7c8ea2" stroke-width="3.5"/>
  </g>`
}

function packageArt(x: number, y: number, angle: number, size: number, box: number, arrows: boolean) {
  const [side, dark, top] = cartons[box]
  return `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${size})">
    <path fill="${side}" d="M0 10L27 0l62 3v51L62 65 0 61z"/>
    <path fill="${top}" stroke="none" d="M3 11l24-9 58 3-23 10z"/>
    <path fill="${dark}" stroke="none" d="M62 15l25-10v48L62 63zM2 52l60 5v6L2 59z"/>
    <path fill="none" stroke-width="2.5" d="M1 10l61 5L88 4M62 15v49"/>
    <path fill="#fff2c7" stroke="#8b5b40" stroke-width="1.2" d="M24 12L49 2l14 1-26 10v18l-13-1z"/>
    <path stroke="none" fill="#ffd798" d="M24 13l13 1v17l-13-1z"/>
    ${
      arrows
        ? `<path fill="none" stroke-width="3" d="M7 37h12m-9-4V25l-3 4m3-4 2 4m5 4V25l-2 4m2-4 3 4"/>`
        : `<path fill="#fff9db" stroke="none" d="M7 25l14 1v21L7 46z"/><path stroke-width="2" d="M11 30h6m-6 4h6m-6 7h3"/>`
    }
  </g>`
}

function truckArt(truck: number, box: number) {
  const [paint, shadow, shine] = paints[truck]
  return `
    <ellipse fill="#80444f" opacity=".44" cx="216" cy="238" rx="169" ry="19" transform="rotate(4 216 238)"/>
    <g transform="rotate(-2.5 205 210)"><g class="pp-hero-truck" stroke="${navy}" stroke-width="4">
      <path fill="${navy}" d="M64 191l4-32 218 6 58 46-84 24-174-19z"/>
      ${wheel(321, 219, 0.85)}
      ${packageArt(74, 92, -8, 1.16, box, false)}
      ${packageArt(47, 102, 7, 1, box, true)}
      ${packageArt(82, 57, -8, 0.82, box, false)}
      <path fill="${paint}" d="M54 149l145 10v54l-41-3c-8-44-68-49-74-6l-21-4q-7-2-7-10z"/>
      <path fill="${shadow}" stroke="none" d="M58 174l26 2-6 24-14-3q-5 0-5-12zm88 6l43 2v29l-28-4z"/>
      <path fill="${shine}" d="M51 145l148 10v10L52 155q-6-8-1-10z" stroke-width="3.5"/>
      <path fill="none" stroke-width="2.5" d="M72 158l2 37m90-32 1 41"/>
      <path fill="#fe594a" d="M50 163l13 1 1 21-13-1z" stroke-width="3"/>
      <path d="M54 168h5" stroke="#ffa771" stroke-width="3"/>
      <path fill="#a1c3d4" d="M51 187l30 3-2 13-25-3q-7-2-7-8z" stroke-width="3.5"/>
      <path stroke="#fff7d7" d="M52 191l24 2" stroke-width="2.5"/>
      <path fill="${navy}" d="M84 204q3-30 30-28t43 35zM196 218q4-30 35-31t43 37z"/>
      ${wheel(110, 211, 0.88)}
      ${wheel(235, 227, 1)}
      <path fill="${paint}" d="M176 210l-8-109q-5-35 27-38l89-8q32-4 44 17 20 34 28 77l8 45q4 25-16 30l-64 12q-10 1-13-12c-6-45-62-49-71-9l-16-1q-6 0-8-4z"/>
      <path fill="${shadow}" stroke="none" d="M170 103l81-9 18 65 10 25 4 49q-6 0-9-10c-9-47-66-51-76-11l-18-2z"/>
      <path fill="${paint}" stroke-width="3" d="M176 134l79-24 9 90q-31-32-63-6l-21-2z"/>
      <path fill="${shine}" stroke="none" d="M217 166l37 4-2 9-46-5z"/>
      <path fill="#fff0ab" stroke="none" d="M254 68l43-7q17 0 24 10l-8-1-57 6z"/>
      <path d="M88 169l37 2-6-5 29 2" fill="none" stroke-width="3.5" stroke="#fff9d5"/>
      <path d="M217 179l8-11 6 6 18-6-3 8-18 6z" fill="#fffbed" stroke-width="2.5"/>
      <path d="M239 211q9 3 11 12m-148-25 9-2" fill="none" stroke="#fff" opacity=".85" stroke-width="2.5"/>
      <path fill="#344f68" d="M181 149l-4-49q-3-21 25-22l27-2q15-1 19 18l11 59z"/>
      <path fill="#8ddff1" d="M256 90q-4-16 12-17l42-2q8 0 13 10 15 32 21 58 2 7-6 8l-57 6q-11 0-12-7z"/>
      <path fill="#c8faff" stroke="none" d="M259 88q-3-11 10-12l40-3q7 1 10 8l4 9-57 36zM293 150l45-27-7-17-56 39q-1 5 6 6z"/>
      <path fill="#458da7" stroke="none" d="M273 125l3 16q1 6 6 6l58-6-4 4-55 6q-9 1-10-6l-12-53z"/>
      <path d="M268 85l39-3m14 23 3 6" fill="none" stroke="#fff" stroke-width="5"/>
      <path d="M294 149l18-13 11 1" fill="none" stroke-width="3.5"/>
      <path fill="${shine}" stroke="none" d="M270 159l82-8-1 5-81 11z"/>
      <path fill="${shadow}" stroke="none" d="M271 199l90-17 1 12-1 14-82 14z"/>
      <path fill="#acc6d5" d="M268 213l95-15q9-1 8 9l-1 8q-1 6-10 8l-76 14q-12 0-16-24z"/>
      <path d="M280 217l83-14" stroke="#fdffff" stroke-width="4"/>
      <path fill="#ff704b" d="M300 214l37-6 1 14-36 6z" stroke-width="3"/>
      <path fill="#fcffff" d="M272 177q2-8 12-8 11-1 14 12l2 10q0 9-12 12-11 0-14-11zM344 171q2-9 10-10 5 0 8 9l3 14q0 8-9 10-6 0-9-10z" stroke-width="3.5"/>
      <path d="M280 190q1 9 11 6m62-14q1 7 7 5" stroke="#ffcb4e" fill="none" stroke-width="5"/>
      <path fill="none" stroke-width="4" d="M309 184l27-4m-25 12 26-4"/>
      <path d="M316 165l11-1-3 6h-4z" fill="#f7ffff" stroke-width="2.5"/>
      <path d="M256 156l13-17" stroke-width="7"/>
      <path fill="${shadow}" d="M262 128q-1-8 10-9 12-2 14 8l2 12q0 8-10 9-11 2-13-7z" stroke-width="3.5"/>
      <path d="M268 129q0-5 8-5" stroke="${shine}" stroke-width="4" fill="none"/>
      ${mascot()}
    </g></g>`
}

function mascot() {
  const eye = (x: number, y: number, size: number) => `
    <g transform="translate(${x} ${y}) rotate(-9) scale(${size})" stroke="none">
      <ellipse cx="0" cy="0" rx="8.1" ry="12" fill="${navy}"/>
      <path d="M-5 5q6 3 10-1-3 12-10 1z" fill="#50647b"/>
      <circle cx="-2" cy="-4" r="3.3" fill="#fff"/>
      <circle cx="3" cy="2" r="1.5" fill="#fff"/>
    </g>`
  return `
    <path fill="#ff514a" d="M190 136q-21-25-48-26-17-1-41-19-2 30 33 40-13 6-26 1 12 25 49 14l28-2z"/>
    <path fill="#cf2851" stroke="none" d="M180 136q-38-3-57-19l16 14-20 6q13 3 24 1l-12 8 31-6z"/>
    <path d="M110 105q12 13 27 16" fill="none" stroke="#ff9f72"/>
    <path fill="#fdfdf4" d="M177 151q2-29 27-27 41 2 43 31z"/>
    <path fill="#ff514a" d="M167 119q-10 4-5 13 17 26 69 18 14-2 14-15l-5-14z"/>
    <path fill="none" stroke="#ffb371" d="M186 141l1 1m6 1q11 4 25 2" stroke-width="3"/>
    <path fill="#fffef7" d="M153 88c1-38 40-53 72-44 30 8 45 28 45 53q1 33-45 42-43 6-68-19-15-2-16-18l13 2q-14-8-11-20z"/>
    <path fill="#d4e7ed" stroke="none" d="M146 88l34-17 64-10 17 16q-36-6-89 25l-1-6-12 10q6 31 84 26-47 17-77-7l-8-7q-10-1-14-13l17 3q-16-9-15-20z"/>
    <ellipse cx="192" cy="116" rx="11" ry="6.4" fill="#ffad98" stroke="none"/>
    <path fill="#fff" stroke="none" d="M182 96q1-11 11-12l-13 12z"/>
    <path d="M187 116l2-3m4 4 2-3" stroke="#ff7066" stroke-width="2.5"/>
    <ellipse cx="264" cy="102" rx="4.2" ry="6" fill="#ffad98" stroke="none"/>
    <path d="M199 84q4-5 10-5m32-6q5-2 10 1" stroke-width="3" fill="none"/>
    ${eye(208, 100, 1.03)}
    ${eye(251, 91, 0.86)}
    <path fill="#ff922e" d="M224 109q17 35 35 0l-8-7z" stroke-width="3.6"/>
    <path fill="#b62e38" d="M226 109q15 29 29-2z" stroke="none"/>
    <path fill="#ff8277" d="M235 117q10-6 14-1-6 8-14 1z" stroke="none"/>
    <path fill="#ffbd32" d="M222 106q9-10 19-8 11 1 21 9-14 6-34 4-7-1-6-5z" stroke-width="3.5"/>
    <path stroke="#fff59d" d="M232 104q4-2 9-1" stroke-width="3" fill="none"/>
    <path fill="#fffef8" d="M186 143q-13 0-20 17-8 24 9 21 8 9 18-1 13 2 17-14 3-12-6-14"/>
    <path fill="#c4e1ec" stroke="none" d="M167 168q3 10 11 7 9 4 16-1 7 0 14-11l-3 10q-5 6-12 5-11 9-18 1-9 1-8-11z"/>
    <path d="M176 181l2-9m15 8 1-7" stroke-width="3.5"/>
    <path d="M172 164q3-9 10-12" fill="none" stroke="#e1eff3" stroke-width="5"/>
    <path fill="#ffc533" d="M137 80q-5-45 43-57 39-10 65 34l-54 15-48 15z"/>
    <path fill="#ff8522" stroke="none" d="M141 80q-5-25 16-41-15 26 3 30l73-19 8 6z"/>
    <path d="M181 24q-19 19-13 44" stroke-width="2.6" stroke="#c96f1f" fill="none"/>
    <path fill="#ff9731" d="M170 27q-3-11 9-11 8 0 8 6z" stroke-width="3.2"/>
    <path d="M147 54q4-9 12-14m24-7q10-4 23 0" stroke="#fff19f" stroke-width="4" fill="none"/>
    <path fill="#ff9a22" d="M135 80q-4 6 4 10l35-12 5-10z" stroke-width="3.5"/>
    <path fill="#ffca35" d="M167 78q38-23 85-32 32-5 28 8-3 9-39 12-39 5-69 19z"/>
    <path fill="#ff8a23" d="M184 80q53-31 95-29-3 12-35 15-35 3-60 14z" stroke-width="3"/>
    <path fill="#fffbe3" stroke-width="3.2" d="M192 44l9 15q3 3 9 1l11-5q5-3 7-14l-17 4-5-7-5 4z"/>
    <path fill="none" stroke-width="2.2" d="M211 51l12-4m-7 6 5-2"/>
  `
}

export function hero(truck: number, box: number, workshop: number, hub: number): string {
  return `<svg class="pp-hero" xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true" stroke-linecap="round" stroke-linejoin="round">
    <svg width="100%" height="100%" viewBox="0 0 420 300" preserveAspectRatio="none">${harbor(workshop, hub)}</svg>
    <svg width="100%" height="100%" viewBox="0 0 420 300">
    <g fill="#fff9de" stroke="#d69661" stroke-width="2.5">
      <path d="M-12 177q9-14 21-6 6 4 6 15 20-5 21 13 18-17 31 4 13-3 22 11l-3 13H-6"/>
    </g>
    ${truckArt(truck, box)}
    <g class="pp-hero-smoke">
      <path fill="#fff7d7" stroke="#cc845e" stroke-width="2.7" d="M-8 211q12-19 29-7 13-7 22 7 21-11 24 8 12-1 19 13 6 0 10 7H-8"/>
      <path fill="#f6cea0" d="M-6 221q20 5 27-3 16 11 24 0 3 9 17 6 4 9 21 9l10 6H-4"/>
      <path d="M-12 242l127-3-91 6z" fill="#fff6db"/>
      <path d="M3 210q6-6 14 0m35 4 3 1" stroke-width="4" stroke="#fff" fill="none"/>
      <circle cx="96" cy="250" r="4.5" fill="#fffbe9" stroke="#b57f6a" stroke-width="2.3"/>
      <path d="M-12 120l63 4m-47 13 32 2M6 149l61 3m-63 29 23 1m-37 31 50 4m11 13 23 1"
        fill="none" stroke="#fff" stroke-width="3.5"/>
      <path d="M3 128l26 2M7 156h26m-39 7 27 1m-23 61 36 2" fill="none" stroke="#5184aa" stroke-width="2.8"/>
      <path d="M10 252l95-7-49 7z" fill="#fffaf0"/>
    </g>
    <path d="M70 21q2 12 12 13-10 2-12 13-2-11-12-13 10-1 12-13zM368 46q0 11 11 14-11 1-11 13-2-11-11-13 9-2 11-14z"
      fill="#ffda49" stroke="${navy}" stroke-width="2.7"/>
    <path d="M351 29l2 6 6 2-6 2-2 6-2-6-6-2 6-2zM95 16l2 5 5 2-5 2-2 5-2-5-5-2 5-2zM380 166l2 8 7 2-7 2-2 8-2-8-8-2 8-2z" fill="#fff"/>
    </svg>
  </svg>`
}
