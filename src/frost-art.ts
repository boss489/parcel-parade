// Four stamps double as signs over the loading doors. All coordinates are local.
const flake = `<g stroke-linecap="round" fill="none">
  ${[0, 60, 120].map((angle) => `<path transform="rotate(${angle})" d="M0 -15V15M-4 -12 0 -8 4 -12M-4 12 0 8 4 12"/>`).join('')}
</g>`

export const snowLabel = `<g transform="translate(17 17)">
  <circle r="16" fill="#06355f"/><circle r="13" fill="#0e6994" stroke="#8cfafa" stroke-width="2"/>
  <g transform="scale(.72)" stroke="white" stroke-width="3.7">${flake}</g>
</g>`

export const winterStamps: Record<string, string> = {
  눈꽃: `<circle r="17" fill="#00739e"/><g stroke="#cbffff" stroke-width="3">${flake}</g>`,
  전나무: `<path d="M-3 7H3V17H-3Z" fill="#ce7949"/>
    <path d="M0 -17 -11 -3H-7L-15 10H15L7 -3H11Z" fill="#19b699"/>
    <path d="M0 -17 -9 -6 -4 -7 0 -4 4 -7 9 -6Z" fill="white"/>`,
  얼음: `<path d="M-14 -9 1 -16 15 -8V8L0 16 -14 8Z" fill="#5acafa"/>
    <path d="M-14 -9 1 -16 15 -8 0 0Z" fill="#deffff"/><path d="M0 0V16" />
    <path d="M-9 -2V4L-6 6M6 4 10 1" fill="none" stroke="white"/>`,
  펭귄: `<ellipse cy="14" rx="14" ry="3" fill="#ffad33"/>
    <path d="M-11 3Q-20 13 -16 0L-12 -6C-10 -21 10 -21 12 -6L16 0Q20 13 11 3" fill="#245581"/>
    <ellipse rx="12" ry="15" fill="white"/>
    <path d="M-6 -6V-4M6 -6V-4M-4 -2H4L0 2Z" fill="#ffb331"/>
    <path d="M-12 2Q0 7 12 2L13 7Q0 12 -13 7Z" fill="#ff686a"/>`,
}

export function warehouse(stamps: string[], collected: number, perfect: boolean) {
  const doors = stamps.map((name, i) => `<g transform="translate(${91 + i * 54} 0)">
    <rect x="-21" y="64" width="42" height="48" rx="4" fill="${i < collected ? '#ffcb52' : '#517aa1'}"/>
    <path d="M-20 72H20M-20 81H20M-20 90H20M-20 99H20" opacity=".36"/>
    <g transform="translate(0 87) scale(.86)" opacity="${i < collected ? 1 : .64}">${winterStamps[name]}</g>
    <rect x="-9" y="53" width="18" height="6" rx="3" fill="${i < collected ? '#79ffce' : '#273960'}"/>
  </g>`).join('')
  return `<svg class="depot" viewBox="0 0 360 142" fill="none" stroke="#162e52" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">
    <defs><linearGradient id="polar" x2=".2" y2="1">
      <stop stop-color="#19285f"/><stop offset=".53" stop-color="#3b84c7"/><stop offset="1" stop-color="#aafffb"/>
    </linearGradient></defs>
    <g stroke="none">
      <path d="M0 0H360V142H0Z" fill="url(#polar)"/>
      <path d="M0 31Q51 -5 131 13T268 9L300 0H0Z" fill="#56ffd7" opacity="${perfect ? .97 : .23}"/>
      <path d="M0 13Q39 1 130 20T301 0H351Q271 61 123 27T0 25Z" fill="#b698ff" opacity="${perfect ? 1 : .38}"/>
      <circle cx="316" cy="26" r="17" fill="#fff6c5"/>
      <path d="M0 58 29 24 91 88 129 52 229 79 285 24 361 84V128H0Z" fill="#658fc4"/>
      <path d="M2 56 29 24 59 55 37 44 31 51 23 41ZM260 48 285 24 320 51 290 42 286 47 279 41Z" fill="white"/>
      <path d="M0 101Q63 95 134 108T360 92V142H0Z" fill="#e1fcff"/>
      <path d="M0 128Q90 109 218 122T360 110V142H0Z" fill="#a5d7f5"/>
    </g>
    <g transform="translate(29 85) scale(1.95)">${winterStamps.전나무}</g>
    <g transform="translate(308 84) scale(1.7)">${winterStamps.전나무}</g>
    <g transform="translate(343 77) scale(2.05)">${winterStamps.전나무}</g>
    <path d="M59 45H285V112H59Z" fill="#a4e8f6"/>
    <path d="M50 50 77 31H268L294 50Z" fill="#f77069"/>
    <path d="M49 48Q45 52 51 55H79L83 64 87 55H236L240 68 244 55H294Q300 52 295 48Z" fill="white"/>
    ${doors}
    <rect x="53" y="110" width="240" height="9" rx="4" fill="#bed8ef"/>
    <path d="M60 115H287" stroke-dasharray="9 10" stroke="#34628e" stroke-width="4"/>
    <g transform="translate(47 103) scale(1.86)">${winterStamps.펭귄}</g>
    <g transform="translate(293 114) scale(1.22)">${winterStamps.얼음}</g>
    <g transform="translate(324 115)">${winterStamps.얼음}</g>
    <path d="M87 130H135M252 134H276M18 134H25M190 127H204" stroke="white" stroke-width="4"/>
    <path d="M11 13h.1M60 24h.1M92 8h.1M139 23h.1M175 8h.1M230 18h.1M272 8h.1M344 38h.1M350 12h.1" stroke="white" stroke-width="3"/>
  </svg>`
}
