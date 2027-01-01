import type { Parcel } from './puzzle.ts'
import { snowLabel } from './frost-art.ts'
export const symbols = ['하트', '물방울', '잎사귀', '별', '번개']
export const sky = ['#82daf7', '#ff9d89', '#39559b']
const color = ['#ff665c', '#409ffa', '#35c78b', '#ffc33b', '#b48cff']
const deep = ['#b92f44', '#2458ac', '#187659', '#bd681c', '#7740bd']
const symbolsPath = [
  'M16 28 5 17C-3 6 10 -1 16 8 22 -1 35 6 27 17Z',
  'M16 2Q27 14 27 19A11 11 0 0 1 5 19Q5 14 16 2Z',
  'M27 3Q33 29 9 25L4 30 7 23Q-1 6 27 3M8 24 20 12',
  'M16 2 20 11 30 12 23 19 25 29 16 24 7 29 9 19 2 12 12 11Z',
  'M14 2H26L18 13H27L9 31 13 19H5Z',
]
const ink = '#182e49'
export const trucks = ['#ffc539', '#47dccb', '#ff7969']
export const paper = ['#ffe1a3', '#a4ffe2', '#ffbcd8']
const svg = (inside: string, view = '0 0 32 32', cls = 'ic') =>
  `<svg aria-hidden="true" class="${cls}" viewBox="${view}" fill="none" stroke="${ink}" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round">${inside}</svg>`
export function badge(k: number) {
  return svg(
    `<circle cx="16" cy="16" r="14.6" fill="${color[k]}"/><path transform="translate(4 4) scale(.75)" d="${symbolsPath[k]}" fill="#fff" class="glyph" stroke="${deep[k]}"/>`,
    '0 0 32 32',
    'badge',
  )
}
// Each seal owns a 34×34 cell. Keep all rules visible even on a mixed parcel.
function seals({ ticket, cold, fragile }: Partial<Parcel>) {
  return [
    ticket && `<g class="ticket"><rect x="1.5" y="1.5" width="31" height="31" rx="6" fill="#ffdf42" stroke-width="3"/>
      <text x="17" y="27" font-size="28" font-weight="1000" fill="${ink}" stroke="none" text-anchor="middle">${ticket}</text></g>`,
    cold && `<g class="snow">${snowLabel}</g>`,
    fragile && `<g class="glass"><path d="M9 1.5H25L32.5 9V25L25 32.5H9L1.5 25V9Z" fill="#fff"/>
      <path d="M10 7H24L23 15Q17 22 11 15ZM17 19V26M12 26H22" stroke-width="3.3" fill="#ff7567"/></g>`,
  ].filter(Boolean)
}

// On short belts a full carton would shrink the rule to a few pixels.
// Lay out the symbol and seals side by side instead of stacking them.
export function parcelLabel(k: number, markings: Partial<Parcel>) {
  const labels = seals(markings)
  const width = 44 + 34 * labels.length
  return svg(
    `<rect x="1.5" y="1.5" width="${width - 3}" height="35" rx="8" fill="${color[k]}"/>
    <path transform="translate(5 3)" d="${symbolsPath[k]}" fill="white" class="glyph" stroke="${deep[k]}"/>
    ${labels.map((mark, i) => `<g transform="translate(${40 + i * 34} 2)">${mark}</g>`).join('')}`,
    `0 0 ${width} 38`,
    'parcel compact',
  )
}

export function parcel(k: number, variant = 0, markings: Partial<Parcel> = {}) {
  const labels = seals(markings)
  if (labels.length > 1) {
    // In a tall lane use a second row so each mark gets half the width.
    const cells = ['38 2', '2 38', '38 38']
    return svg(
      `<rect x="1.5" y="1.5" width="71" height="71" rx="9" fill="${color[k]}"/>
      <path transform="translate(3 3)" d="${symbolsPath[k]}" fill="white" class="glyph" stroke="${deep[k]}"/>
      ${labels.map((mark, i) => `<g transform="translate(${cells[i]})">${mark}</g>`).join('')}`,
      '0 0 74 74',
      'parcel stacked',
    )
  }
  return svg(
    `<path fill="${color[k]}" d="M4 15 12 4Q13 2 16 2H56Q59 2 60 4L68 15V50Q68 55 63 55H9Q4 55 4 50Z"/>
  <rect x="5" y="17" width="62" height="37" rx="5" fill="${color[k]}" stroke="none"/>
  <path d="M6 46Q7 50 12 50H60Q65 50 66 46V51Q66 54 62 54H10Q6 54 6 50Z" fill="${deep[k]}" opacity=".6" stroke="none"/>
  <path d="M9 13 16 5H56L63 13Z" fill="white" opacity=".37" stroke="none"/>
  <path d="M30 3H42L44 15V22L40 20 36 22 32 20 28 22V15Z" fill="${paper[variant]}" stroke-width="1.6"/>
  ${variant === 1 ? '<path d="M6 25H19V49H6ZM53 25H66V49H53Z" fill="#a4ffe2" stroke="none"/><path d="M12 28V40M59 28V40" stroke="#24a898" stroke-dasharray="2 4"/>' : variant === 2 ? '<path d="M5 25H67V37H5Z" fill="#ffbcd8" stroke="none"/><path d="M10 31H16M13 28V34M56 31H62M59 28V34" stroke="#c3426d"/>' : ''}
  <path d="M5 15H67M10 21V27" stroke-width="2"/>
  ${labels.length ? '' : '<path d="M11 44V47M14 44V47M18 44V47" stroke-width="1.4"/>'}
  <path d="${symbolsPath[k]}" transform="${labels.length ? 'translate(9 21) scale(.92)' : 'translate(20 19)'}" fill="white" class="glyph" stroke="${deep[k]}"/>
  <path d="M55 42H61V47H55Z" fill="${paper[variant]}" stroke-width="1.4"/>
  ${labels.length ? `<g transform="translate(39 1) scale(.95)">${labels[0]}</g>` : ''}`,
    '0 0 72 58',
    'parcel',
  )
}
export function truck(k: number, variant: number, count: number) {
  return svg(
    `<path d="M9 46H122V55H9Z" fill="#567293"/><rect x="5" y="4" width="76" height="44" rx="6" fill="#fff8e0"/>
  <path d="M8 9H78V16H8Z" fill="${trucks[variant]}" stroke="none"/><path d="M6 17H80"/>
  ${[0, 1, 2].map((i) => `<rect x="${10 + i * 23}" y="22" width="20" height="20" rx="4" fill="${count > i ? color[k] : '#dddccb'}" stroke-width="1.6" ${count <= i ? 'stroke-dasharray="3 3"' : ''}/>${count > i ? `<path d="${symbolsPath[k]}" transform="translate(${12 + i * 23} 24) scale(.5)" fill="white" class="glyph" stroke="${deep[k]}"/>` : ''}`).join('')}
  <path d="M84 13H103Q108 13 111 18L121 34V52H84Z" fill="${trucks[variant]}"/>
  <path d="M90 19H105L114 34H90Z" fill="#9ee4ff"/><path d="M95 29 102 22" stroke="white" stroke-width="3"/>
  <path d="M91 39H96M116 43H121" stroke-width="3"/>
  <rect x="113" y="48" width="13" height="7" rx="2" fill="#ffeaca"/>
  ${[22, 66, 100].map((x) => `<circle cx="${x}" cy="53" r="9" fill="#375072"/><circle cx="${x}" cy="53" r="4" fill="#fff"/>`).join('')}`,
    '0 0 130 65',
    'truck',
  )
}
const icons: Record<string, string> = {
  speaker: '<path d="M3 11H9L16 5V27L9 21H3Z" fill="#42d8bf"/><path d="M21 11Q26 16 21 21M25 6Q34 16 25 26"/>',
  muted: '<path d="M3 11H9L16 5V27L9 21H3Z" fill="#c3d6e2"/><path d="M21 12L29 20M29 12L21 20" stroke="#b92f44" stroke-width="3"/>',
  coins:
    '<circle cx="16" cy="16" r="14" fill="#ffac1e"/><circle cx="16" cy="15" r="10.5" fill="#ffdb48" stroke="#f18524"/><path fill="#ff9a1e" stroke="#bf6814" stroke-width="1.3" d="M16 7 19 12 24 13 20 17 21 23 16 20 11 23 12 17 8 13 13 12Z"/><path d="M6 11 10 7" stroke="white"/>',
  gems: '<path d="M2 12 9 4H23L30 12 16 28Z" fill="#47d7ff"/><path d="M2 12H30M10 12 16 28 22 12 16 4Z" fill="#a1faff" stroke="#1e6ca6" stroke-width="1.5"/><path d="M9 8 7 11M14 7 12 10" stroke="white"/>',
  back: '<path d="M20 7 10 16 20 25" stroke-width="5"/>',
  play: '<path fill="white" d="M8 5Q8 2 11 4L28 14Q31 16 28 18L11 28Q8 30 8 27Z" stroke-width="3"/>',
  reset: '<path d="M6 13A11 11 0 1 1 8 23M5 5V14H14" stroke-width="3.5"/>',
  help: '<path d="M10 10C10 2 24 2 22 12 21 16 16 15 16 20M16 26V27" stroke-width="4"/>',
  settings:
    '<path d="M13 2H19L20 6 23 7 27 6 30 12 27 15V18L30 21 26 27 22 25 20 26 19 30H13L12 26 9 25 5 27 2 21 5 18V15L2 12 5 6 10 7 12 6Z" fill="#78adcd"/><circle cx="16" cy="16" r="6" fill="#fff"/>',
  lock: '<path d="M9 15V10A7 7 0 0 1 23 10V15" stroke-width="4"/><rect x="4" y="13" width="24" height="16" rx="4" fill="#ffc744"/><path d="M16 19V23" stroke-width="4"/>',
  hint: '<path d="M12 23C12 18 6 18 6 11A10 10 0 0 1 26 11C26 18 20 18 20 23Z" fill="#ffcc39"/><path d="M11 25H21M14 29H18M16 22V15L13 12M16 15 19 12"/><path d="M10 10 13 6" stroke="white"/>',
  undo: '<path d="M14 3 2 14 14 24V18Q25 17 28 28 33 10 14 10Z" fill="#66c7ff"/>',
  slot: '<path d="M4 12 8 5H24L28 12V27H4Z" fill="#57daaf"/><path d="M4 12H28M16 15V24M11.5 19.5H20.5"/>',
  hub: '<path d="M4 13V29H28V13" fill="#ffde94"/><path d="M2 15V10L16 2 30 10V15L16 8Z" fill="#ff8157"/><path d="M10 29V16H22V29Z" fill="#8bd9ef"/><path d="M10 21H22M10 25H22"/>',
  levels:
    '<path d="M2 7 11 3 21 7 30 3V25L21 29 11 25 2 29Z" fill="#8be2b6"/><path d="M11 3V25M21 7V29" opacity=".45"/><path d="M6 20Q11 10 17 15T26 10" stroke-dasharray="2 4"/><circle cx="24" cy="10" r="4" fill="#ff665c"/>',
  shop: '<path d="M4 12H28V29H4Z" fill="#ffde94"/><path d="M20 29V19H12V29" fill="#9bdfff"/><path d="M2 11 6 3H26L30 11Q30 19 23 14Q19 19 16 14Q12 19 9 14Q2 19 2 11Z" fill="#ff7052"/><path d="M11 5 9 11M21 5 23 11" stroke="#fff7d9" stroke-width="4"/>',
  missions:
    '<rect x="5" y="5" width="22" height="25" rx="3" fill="#ffb74a"/><rect x="8" y="9" width="16" height="17" rx="1" fill="#fff" stroke="none"/><rect x="11" y="2" width="10" height="7" rx="2" fill="#75c6ee"/><path d="M11 17 15 21 22 14" stroke="#187659" stroke-width="3"/>',
  medal: '<path d="M9 16 5 30 12 27 15 31 19 17M23 16 27 30 20 27 17 31 13 17" fill="#ff7159"/><circle cx="16" cy="13" r="11" fill="#ffcb39"/><path d="M16 5 19 10 24 11 20 15 21 20 16 17 11 20 12 15 8 11 13 10Z" stroke="#cc6b1a" stroke-width="1.6" fill="#fff7d2"/>',
  cup: '<path d="M8 7H2Q2 18 12 17M24 7H30Q30 18 20 17" fill="#ffdb58"/><path d="M14 18H18V25H14Z" fill="#ffa320"/><path d="M7 4H25Q25 21 16 21T7 4Z" fill="#ffcf38"/><path d="M16 7 18 10 22 11 19 14 20 17 16 15 12 17 13 14 10 11 14 10Z" fill="#fff7c1" stroke="#d97b19" stroke-width="1.4"/><path d="M9 24H23L25 29H7Z" fill="#ff835c"/>',
  day: '<rect x="3" y="5" width="26" height="24" rx="4" fill="#fff"/><path d="M3 12V9Q3 5 7 5H25Q29 5 29 9V12Z" fill="#ff7551"/><path d="M10 2V7M22 2V7"/><path fill="#ffc545" stroke-width="1.6" d="M16 14 18 18 23 19 19 22 20 26 16 24 12 26 13 22 9 19 14 18Z"/>',
  close: '<path d="M8 8 24 24M8 24 24 8" stroke-width="4"/>',
  star: `<path d="${symbolsPath[3]}" fill="#ffd044"/>`,
  off: `<path d="${symbolsPath[3]}" fill="#bcc1c0"/>`,
}
export const icon = (name: string) => svg(icons[name])
export const stars = (n: number) =>
  `<span class="stars" role="img" aria-label="별 ${n}개">${[1, 2, 3].map((i) => icon(i <= n ? 'star' : 'off')).join('')}</span>`
export function logo() {
  const words = ['PARCEL', 'PARADE']
  return svg(
    `<g transform="translate(13,1) skewX(-7)" stroke-linejoin="round">
  <g fill="#fff8dc" stroke-width="4"><path d="M45 65 4 55 13 68 32 73 15 72 24 83 44 85ZM319 65 360 55 351 68 332 73 349 72 340 83 320 85Z"/></g>
  ${words.map((word, i) => [0, 1, 2, 3].map((z) => `<text x="182" y="${55 + i * 51 + [7, 4, 3, 0][z]}" font-family="Arial Black, Avenir Next, sans-serif" font-weight="1000" font-size="64" letter-spacing="-1" text-anchor="middle" textLength="${i === 1 ? 278 : 262}" lengthAdjust="spacingAndGlyphs" stroke="${[ink, ink, i ? '#ef6928' : '#ff9762', i ? '#ffcf36' : '#fff9de'][z]}" stroke-width="${[14, 13, 3, 2.8][z]}" fill="${[ink, ink, i ? '#ef6928' : '#ff9762', i ? '#ffcf36' : '#fff9de'][z]}">${word}</text>`).join('')).join('')}
  <path d="M20 12 24 23 34 27 24 31 20 42 16 31 6 27 16 23ZM339 7 343 17 352 20 343 24 339 34 335 24 326 20 335 17Z" fill="#ffdc38" stroke-width="3"/>
  </g>`,
    '0 0 380 126',
    'logo',
  )
}
