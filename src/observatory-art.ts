// A nine-star telescope constellation. Each group of three follows one best score.
export const skyStamps = {
  망원경: `<path d="M-2-1-11 16M-2-1 6 16M-8 10H3" fill="none" stroke-width="3"/>
    <g transform="rotate(-25)"><path d="M-17-7H-5V0H-17Z" fill="#75e4df"/>
    <rect x="-9" y="-10" width="22" height="13" rx="2" fill="#ac9aff"/>
    <rect x="9" y="-13" width="6" height="19" rx="2" fill="#ff7965"/></g>`,
  행성: `<g transform="rotate(-24)"><circle r="13" fill="#79dfed"/>
    <path d="M-10-7H10M-8 8H8" stroke="#fff1b8" stroke-width="3"/>
    <path d="M-12-4C-42 4 42 4 12-4C43 9-43 9-12-4Z" fill="#fdb64b"/></g>`,
  혜성: `<path d="M-15 3Q-9-12 17-16Q13 4-3 14Z" fill="#ff9474"/>
    <path d="M-8 6 9-9 4 4" fill="#fff6ac" stroke="none"/>
    <circle cx="-6" cy="6" r="10" fill="#ffdc5e"/><path d="M-11 5-8 2" stroke="white" stroke-width="3"/>`,
}

export function nightSky(scores: number[]) {
  const points = [[28, 40], [49, 53], [77, 38], [107, 23], [119, 48], [88, 61], [59, 99], [84, 81], [111, 99]]
  const perfect = scores.every((n) => n === 3)
  const stars = points.map(([x, y], i) => {
    const lit = scores[Math.floor(i / 3)] > i % 3
    return lit
      ? `<g transform="translate(${x} ${y})"><circle r="10" fill="#ffe69433"/><path d="M0-8 2-2 7 0 2 2 0 8-2 2-7 0-2-2Z" fill="#fff29e"/></g>`
      : `<circle cx="${x}" cy="${y}" r="3" stroke="#c5cfff" fill="#3a3b89"/>`
  }).join('')
  return `<svg class="moon-bay" viewBox="0 0 360 120" aria-hidden="true">
    <defs><linearGradient id="dusk" x2="0" y2="1"><stop stop-color="#201d50"/><stop offset="1" stop-color="#966be3"/></linearGradient></defs>
    <rect width="360" height="120" fill="url(#dusk)"/>
    <path d="M8 18H340M18 71H330M35 111H360" stroke="#fff9" stroke-width="2" stroke-linecap="round" stroke-dasharray="1 37 1 23"/>
    <path d="M28 40 49 53 77 38 107 23 119 48 88 61 49 53M77 38 88 61 59 99 84 81 111 99" stroke="${perfect ? '#ffe990' : '#b5ccff88'}" stroke-width="2" fill="none"/>
    ${stars}
    <path d="M0 89Q80 146 173 87T360 85V120H0" fill="#454696"/>
    <path d="M140 120Q227 49 360 99V120" fill="#202c53"/>
    <g stroke="#172b50" stroke-width="3" stroke-linejoin="round">
      <path d="M216 114V77H311V114Z" fill="#fff3d5"/>
      <path d="M222 76A42 42 0 0 1 306 76Z" fill="#82e3eb"/>
      <path d="M239 76Q250 30 270 35Q252 45 262 76Z" fill="#334478"/>
      <g transform="translate(246 60) rotate(28)">
        <rect x="-56" y="-9" width="61" height="18" rx="4" fill="#fff2d1"/>
        <rect x="-63" y="-14" width="12" height="28" rx="3" fill="#ff9474"/>
      </g>
      <rect x="211" y="73" width="105" height="10" rx="4" fill="#ab9afa"/>
      ${scores.map((n, i) => `<rect x="${228 + i * 28}" y="90" width="15" height="18" rx="6" fill="${n ? '#ffde68' : '#434b87'}"/>`).join('')}
      ${perfect ? `<g transform="translate(158 37) scale(1.45)">${skyStamps.혜성}</g>` : ''}
    </g>
  </svg>`
}
