// Original neon warehouse route map; three stations light as stamps arrive.
const ink = '#142739', mint = '#7df2bf', brass = '#f2c36a'
export const mazeStamps: Record<string, string> = {
  교차로: `<path d="M-17 0H17M0-17V17" stroke="${ink}" stroke-width="11"/><path d="M-17 0H17M0-17V17" stroke="${mint}" stroke-width="3" stroke-dasharray="4 4"/><rect x="-6" y="-6" width="12" height="12" rx="2" fill="${brass}"/>`,
  이중문: `<path d="M-18 15V-17H-4V15ZM4 15V-17H18V15Z" fill="${mint}"/><path d="M-14-8H-8M8 6H14" stroke-width="4"/><path d="M-1-17V17" stroke="${brass}" stroke-width="3"/>`,
  관제탑: `<path d="M-12 17H12L5-5H-5Z" fill="${brass}"/><path d="M-17-16H17L11-5H-11Z" fill="${mint}"/><path d="M-7-16V-5M7-16V-5M0-19V-23" stroke-width="3"/>`,
}
export function labyrinth(scores: number[]) {
  return `<svg class="maze-map" viewBox="0 0 360 142" aria-hidden="true" stroke-linejoin="round">
    <defs><linearGradient id="maze-night" x2="0" y2="1"><stop stop-color="#173451"/><stop offset="1" stop-color="#102b35"/></linearGradient><pattern id="maze-grid" width="24" height="24" patternUnits="userSpaceOnUse"><path d="M24 0H0V24" fill="none" stroke="#a1e8cd" opacity=".13"/></pattern></defs>
    <rect width="360" height="142" rx="14" fill="url(#maze-night)"/><rect width="360" height="142" fill="url(#maze-grid)"/>
    <path d="M-5 116H50V64H128V112H206V42H286V96H366M50 116H168V18H286M128 64V26H96M206 112V127H330V96" stroke="#091a2b" stroke-width="22" fill="none"/>
    <path d="M-5 116H50V64H128V112H206V42H286V96H366M50 116H168V18H286M128 64V26H96M206 112V127H330V96" stroke="#456c7d" stroke-width="2" stroke-dasharray="6 5" fill="none"/>
    <path d="M50 116V64H128V112H206V42H286V96" stroke="${mint}" stroke-width="3" stroke-dasharray="8 5" opacity="${scores.every(n=>n===3)?1:.35}" fill="none"/>
    ${[50,168,286].map((x,i)=>`<g transform="translate(${x} ${[64,93,42][i]})" stroke="${ink}" stroke-width="2"><circle r="25" fill="${scores[i]?'#2b8c70':'#33546a'}"/><circle r="21" fill="none" stroke="${scores[i] ? mint : '#88a9b4'}" stroke-dasharray="3 4"/><g transform="scale(.8)">${Object.values(mazeStamps)[i]}</g><text y="36" text-anchor="middle" fill="#fff" font-size="11" stroke="none">${i+1} · ${scores[i]}/3</text></g>`).join('')}
    <path d="M15 17H84M300 127h45" stroke="${brass}" stroke-width="3" stroke-dasharray="5 4"/>
  </svg>`
}
