// The same landmark appears on the sea chart, the delivery card and the stamp.
export const landmarks: Record<string, string> = {
  소라: `<path fill="#ff9079" d="M-16 7Q-20-10-6-14Q6-17 11-6L18 10 7 9Q-6 20-16 7Z"/>
    <path fill="#ffce91" d="M-10 12Q-20 0-7-6Q4-10 6 1Q6 8-2 8Q-9 7-6 1Q-4-2-1 1"/>
    <path d="M4-11 1-7M11-5 6-3M14 2 7 3" fill="none"/>`,
  야자수: `<path d="M-9 17Q1 7-2-9H3Q8 7 1 17Z" fill="#d4874d"/>
    <path d="M-2 7 4 9M0 1 4 2"/>
    <path d="M0-8Q-10-21-17-9L-6-7Q-20-6-17 5L-3-4Q-5 4 5 6L3-5 17 2Q17-8 7-8L15-14Q5-18 0-8Z" fill="#45ce82"/>
    <circle cx="-1" cy="-5" r="3.8" fill="#ffbe38"/>`,
  산호: `<path d="M-4 15V8Q-16 6-16-5Q-16-10-11-7L-9-1-4 1V-13Q0-19 4-13V-5Q9-5 10-12Q15-15 16-10Q15 0 4 2V6L13 2Q18 3 15 8L4 13V16Z" fill="#ff746a"/>
    <circle cx="-11" cy="-13" r="2" fill="#8ddff4"/><path d="M-11 16H10"/>`,
  풍차: `<path d="M-10 17-5-5H6L10 17Z" fill="#fff8d7"/>
    <path d="M-3 17V12Q0 8 3 12V17" fill="#ab6353"/>
    <g transform="translate(0 -3) rotate(33)">
      ${[0, 90, 180, 270].map((a) => `<path transform="rotate(${a})" d="M0 0V-15H7L5-5H0" fill="#ff7656"/>`).join('')}
      <circle r="4" fill="#ffca32"/>
    </g>`,
  우체통: `<path d="M-12 15H12M-8 15V4H8V15" fill="#527694"/>
    <path d="M-14 8V-5Q-14-16 0-16T14-5V8Z" fill="#fa6659"/>
    <path d="M-8-8H8" stroke-width="3"/>
    <path d="M-8-3H8V5H-8ZM-8-3 0 2 8-3" fill="#fff9db" stroke-width="1.6"/>`,
}

const boat = `<path d="M-20-5H19L12 4H-13Z" fill="#ff6559"/>
  <path d="M-12-5V-16H5L11-5Z" fill="#fff8da"/>
  <path d="M-6-16V-26L6-22-6-19Z" fill="#ffa42c"/>
  <path d="M-7-12H1" stroke="#3088a2" stroke-width="3"/>
  <path d="M-23 5Q-18 9-13 5T-3 5T7 5T17 5" stroke="white" fill="none"/>`

// Shared SVG coordinates keep the touch targets aligned at every screen width.
export const points = [[35, 82], [101, 45], [174, 88], [247, 42], [320, 80]]

export function islandScene(stamps: string[], clears: number, perfect: boolean, open: boolean) {
  const x = [28, 89, 132, 221, 279, 317][clears]
  return `<svg class="archipelago" viewBox="0 0 360 138" fill="none" stroke="#182e49" stroke-width="2.3" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">
    <defs><linearGradient id="lagoon" x2="0" y2="1">
      <stop stop-color="#ffbb82"/><stop offset=".26" stop-color="#fff8b3"/>
      <stop offset=".26" stop-color="#27adc9"/><stop offset="1" stop-color="#5ae6c1"/>
    </linearGradient></defs>
    <path fill="url(#lagoon)" stroke="none" d="M0 0H360V138H0Z"/>
    <circle cx="172" cy="25" r="20" fill="#fffadd" stroke="none"/>
    ${perfect ? ['#ff6064', '#ffe054', '#44df97', '#6cbafa'].map((color, i) =>
      `<path d="M${125 + i * 6} 36A${47 - i * 6} ${32 - i * 6} 0 0 1 ${219 - i * 6} 36" stroke="${color}" stroke-width="6"/>`).join('') : ''}
    <path d="M0 35 26 18 44 26 64 15 98 35M257 35 291 19 312 27 339 12 360 25V35" fill="#639ca0" stroke="none"/>
    <path d="M0 36H360M6 45H39M122 39H150M290 48H322M142 47H179M165 53H191M46 121H82M92 114H113M259 122H281M208 127H230M339 115H354" stroke="#fffbc4"/>
    <path d="M131 13Q135 11 138 16Q140 11 145 12M192 18Q197 16 198 21Q201 16 207 17" />
    <path d="M17 125Q45 112 35 89L101 52 174 95 247 49 320 87 317 126" stroke-dasharray="3 6" stroke-width="3"/>
    ${points.map(([cx, cy], i) => `
      <g transform="translate(${cx} ${cy})" opacity="${open && i <= clears ? 1 : 0.66}">
        ${open && i === clears ? '<ellipse rx="33" ry="28" cy="-9" stroke-dasharray="3 6" stroke="#fff" stroke-width="3" fill="#fff6"/>' : ''}
        <ellipse rx="34" ry="14" cy="6" stroke="none" fill="#a0fff1"/>
        <path d="M-29 4Q-21-10-10-5Q6-15 18-4Q29-4 30 4Q14 16-18 11Z" fill="#ffce79"/>
        <path d="M-21 1Q-17-14-9-5Q-4-14 2-5Q20-12 22 1" fill="#75cc5e"/>
        <g transform="translate(-4 -17) scale(1.13)">${landmarks[stamps[i]]}</g>
        <circle cx="19" cy="6" r="11" fill="${i < clears ? '#ffca36' : '#fffce1'}"/>
        ${i < clears ? '<path d="M14 6 18 10 25 2" stroke-width="3"/>' :
          `<text x="19" y="11" text-anchor="middle" fill="#182e49" stroke="none" font-size="15">${i + 1}</text>`}
      </g>`).join('')}
    <g transform="translate(${x} 124)"><g class="ferry">${boat}</g></g>
  </svg>`
}
