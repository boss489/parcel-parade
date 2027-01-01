import { mazeStamps } from './master-art.ts'
import { skyStamps } from './observatory-art.ts'
import { winterStamps } from './frost-art.ts'
import type { State } from './puzzle.ts'
import { landmarks } from './island-art.ts'
import { truck } from './art.ts'

const ink = '#182e49'
const cream = '#fffae1'
const coral = '#ff755e'
const gold = '#ffcc40'

const tower = `
  <path d="M-14 0 -9 -48H9L14 0Z" fill="${cream}"/>
  <path d="M-13 -11 12 -21 11 -31 -12 -21ZM-10 -33 10 -41 9 -48H4L-9 -43Z" fill="${coral}" stroke="none"/>
  <path d="M-4 0V-8Q0 -13 4 -8V0Z" fill="#5f86ac"/>
  <path d="M-9 -48V-61H9V-48M-13 -48H13" />
  <path d="M-13 -61 0 -70 13 -61Z" fill="${coral}"/>`

const motifs: Record<string, string> = {
  ...skyStamps,
  ...mazeStamps,
  ...landmarks,
  ...winterStamps,
  구명환: `<circle r="17" fill="${cream}"/><circle r="12" fill="none" stroke="${coral}" stroke-width="9" stroke-dasharray="9.425 9.425" transform="rotate(-22.5)"/><circle r="7" fill="#60d9da"/>`,
  등대: `<g transform="translate(0 17) scale(.51)" fill="${gold}" stroke-width="4">${tower}<path d="M-25 -5H25M-13 -55 -24 -60M13 -55 24 -60"/></g>`,
  출항: `<path d="M0 -9V16M-9 -5H9M-16 2Q0 30 16 2M-17 9V1L-10 3M17 9V1L10 3" stroke-width="4" fill="none"/><circle cy="-13" r="5" fill="${coral}"/>`,
}

export function stamp(name: string, earned: boolean) {
  return `<svg class="seal ${earned ? 'earned' : ''}" viewBox="-30 -30 60 60" stroke="${ink}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">
    <circle r="27" fill="${gold}"/><circle r="22" fill="${cream}" stroke-dasharray="2 5"/>
    ${motifs[name]}
    ${earned ? '<path d="M10 21 16 27 28 12" fill="none" stroke-width="6"/><path d="M10 21 16 27 28 12" fill="none" stroke="#69ffd4" stroke-width="3"/>' : ''}
  </svg>`
}

const ship = `<path d="M-20 84V57H-8V84Z" fill="${coral}"/><path d="M-20 64H-8"/>
        <path d="M-32 97V80H0V68H27L35 84V97Z" fill="${cream}"/>
        <path d="M6 74H22L26 82H6Z" fill="#50c8ed"/>
        <path d="M-47 93H2L11 87H49L35 111H-36Z" fill="${coral}"/>
        <path d="M-38 107H38L34 115H-31Z" fill="#365382"/>
        <path d="M-28 100H6" stroke="${cream}" stroke-dasharray="1 9" stroke-width="4"/>
        <circle cx="26" cy="96" r="5" fill="${gold}"/>
        <path d="M14 68V48L30 54 14 59Z" fill="${gold}"/>`

// Read progress directly from the board so a reload or undo also rewinds the scene.
export function objective(key: string, state: State, skin: number) {
  const { truck: sent, loaded, parked, cursor } = state
  let scene = ''
  if (key === 'harbor-rescue') {
    scene = `<path d="M0 55H100" stroke-width="5"/>
      ${truck(0, skin, sent === 0 ? 0 : sent === 1 ? loaded : 3).replace('<svg ', `<svg x="${sent > 1 ? 17 : 0}" y="15" width="78" height="39" `)}
      ${sent < 2 ? `<g transform="rotate(${sent ? 90 : 0} 90 12)"><path d="M85 11H95V53H85Z" fill="${coral}"/><path d="M90 15V51" stroke="white" stroke-width="6" stroke-dasharray="5 6"/></g>` : ''}`
  } else if (key === 'harbor-glass') {
    scene = `<g transform="translate(17 57) scale(.75)" fill="${cursor[3] === 4 ? gold : '#526181'}" stroke-width="4">${tower}</g>
      ${[0, 1, 2, 3].map((i) => `<rect x="${40 + 14 * i}" y="18" width="11" height="27" rx="3" fill="${i < cursor[3] ? '#32ceb1' : cream}"/>`).join('')}`
  } else if (key === 'harbor-ferry') {
    const stars = parked.filter((k) => k === 3).length
    scene = `<g transform="translate(50 -20) scale(.66)" stroke-width="4">${ship}</g>
      ${[0, 1, 2].map((i) => `<circle cx="${24 + 26 * i}" cy="8" r="7" fill="${i < stars ? gold : cream}"/>`).join('')}`
  }
  return `<svg viewBox="0 0 100 60" fill="none" stroke="${ink}" stroke-width="3" stroke-linejoin="round" aria-hidden="true">${scene}</svg>`
}

// The pier opens, then the beacon lights, then the ferry leaves its berth.
export function harborScene(clears: number, skin: number) {
  return `<svg class="moon-bay" viewBox="0 0 360 142" fill="none" stroke="${ink}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">
    <defs><linearGradient id="dusk" x2="0" y2="1"><stop stop-color="#263678"/><stop offset=".6" stop-color="#ba84cf"/><stop offset="1" stop-color="#ffba85"/></linearGradient></defs>
    <path d="M0 0H360V101H0Z" fill="url(#dusk)" stroke="none"/>
    <g fill="${cream}" stroke="none">
      <path d="M50 10A20 20 0 1 0 70 36A22 22 0 0 1 50 10"/>
      ${[
        [14, 21],
        [91, 36],
        [122, 14],
        [173, 28],
        [244, 17],
        [273, 49],
        [333, 31],
        [213, 56],
      ]
        .map(
          ([x, y]) => `<path transform="translate(${x} ${y})" d="M0 -5 1 -1 5 0 1 1 0 5 -1 1 -5 0 -1 -1Z"/>`,
        )
        .join('')}
      <path d="M4 54H43Q39 46 31 48Q24 36 14 48Q5 46 4 54M135 43H185Q182 34 170 38Q164 23 151 36Q141 34 135 43" opacity=".55"/>
    </g>
    <path d="M0 81 25 64 45 73 69 54 115 82 147 72 190 84 241 66 278 78 342 55 360 69V100H0Z" fill="#595697" stroke="none"/>
    <path d="M0 87H360V142H0Z" fill="#1593b6" stroke="none"/>
    <path d="M0 88H360M12 130H72M137 116H183M88 136H100M259 126H307M320 119H351M152 98H203M318 131H332M116 124H134" stroke="#84efe7" stroke-width="3"/>
    <path d="M12 97V63H34V97M16 64V58L68 40V45L34 64M62 48V62L65 66Q68 69 62 70M17 65 31 80M31 65 17 80" fill="${gold}"/>
    ${clears >= 2 ? '<path d="M301 32 94 63 94 11Z" fill="#fffc98" opacity=".35" stroke="none"/>' : ''}
    <g transform="translate(304 87)" fill="${clears >= 2 ? '#fff580' : '#53719a'}">
      ${tower}
      <path d="M-40 12 -27 -2H22L42 12Z" fill="#495782"/>
      ${clears >= 2 ? '<circle cy="-55" r="15" fill="#ffff8e" stroke="none" opacity=".38"/>' : ''}
    </g>
    <path d="M12 102H24V124H12ZM86 102H98V128H86Z" fill="#915361"/>
    <path d="M-3 94H128V107H-3Z" fill="#f4b87b"/>
    <path d="M2 99H118" stroke="#fff2ae" stroke-dasharray="14 7" stroke-width="4"/>
    ${
      clears === 0
        ? `<path d="M111 93V67H119V93Z" fill="${coral}"/><path d="M115 72V89" stroke="white" stroke-dasharray="4 5" stroke-width="5"/>
      <path d="M78 58V42Q78 38 82 38H108Q112 38 112 42V53Q112 57 108 57H90L84 63V57Z" fill="${coral}"/>
      <text x="95" y="52" font-size="12" fill="white" text-anchor="middle" stroke="none">SOS</text>`
        : ''
    }
    ${truck(0, skin, clears ? 3 : 0).replace('<svg ', `<svg x="${clears ? 62 : 40}" y="64" width="62" height="31" `)}
    <g transform="translate(${clears === 3 ? 241 : 190} 0)">
      <g class="ferry">
        ${ship}
      </g>
      <path d="M-52 115Q-45 121 -38 115T-24 115T-10 115T4 115T18 115T32 115T46 115" stroke="#b0fff9" stroke-width="4"/>
    </g>
  </svg>`
}
