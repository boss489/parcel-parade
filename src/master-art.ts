// Original neon warehouse route map; seven stations light as stamps arrive.
const ink = '#142739', mint = '#7df2bf', brass = '#f2c36a'
export const mazeStamps: Record<string, string> = {
  교차로: `<path d="M-17 0H17M0-17V17" stroke="${ink}" stroke-width="11"/><path d="M-17 0H17M0-17V17" stroke="${mint}" stroke-width="3" stroke-dasharray="4 4"/><rect x="-6" y="-6" width="12" height="12" rx="2" fill="${brass}"/>`,
  이중문: `<path d="M-18 15V-17H-4V15ZM4 15V-17H18V15Z" fill="${mint}"/><path d="M-14-8H-8M8 6H14" stroke-width="4"/><path d="M-1-17V17" stroke="${brass}" stroke-width="3"/>`,
  연동기: `<path d="M-20 0L-10-10 0 0 10-10 20 0 10 10 0 0-10 10Z" fill="${mint}"/><circle r="5" fill="${brass}"/><path d="M-12-14V-19M12 14V19" stroke-width="4"/>`,
  냉동선: `<path d="M-17-12H17V12H-17Z" fill="${mint}"/><path d="M0-9V9M-8-5L8 5M-8 5L8-5" stroke="${ink}" stroke-width="2"/><path d="M-25-16H-12L-17-10M25 16H12L17 10" stroke="${brass}" stroke-width="3" fill="none"/>`,
  분리대: `<rect x="-17" y="-16" width="14" height="32" rx="4" fill="${brass}"/><rect x="3" y="-16" width="14" height="32" rx="4" fill="#a0dfff"/><path d="M-10-7V7M-15 0H-5M10-7V7M5 0H15M6-5L14 5M14-5L6 5" stroke="${ink}" stroke-width="2"/>`,
  이중냉장: `<path d="M-18-17H18V17H-18Z" fill="#a0dfff"/><path d="M0-12V12M-10-6L10 6M10-6L-10 6" stroke="${ink}" stroke-width="3"/><path d="M-18-17H18M-18 17H18" stroke="${brass}" stroke-width="4"/>`,
  관제탑: `<path d="M-12 17H12L5-5H-5Z" fill="${brass}"/><path d="M-17-16H17L11-5H-11Z" fill="${mint}"/><path d="M-7-16V-5M7-16V-5M0-19V-23" stroke-width="3"/>`,
}
export function labyrinth(scores: number[]) {
  return `<svg class="maze-map" viewBox="0 0 360 142" aria-hidden="true" stroke-linejoin="round">
    <defs><linearGradient id="maze-night" x2="0" y2="1"><stop stop-color="#173451"/><stop offset="1" stop-color="#102b35"/></linearGradient><pattern id="maze-grid" width="24" height="24" patternUnits="userSpaceOnUse"><path d="M24 0H0V24" fill="none" stroke="#a1e8cd" opacity=".13"/></pattern></defs>
    <rect width="360" height="142" rx="14" fill="url(#maze-night)"/><rect width="360" height="142" fill="url(#maze-grid)"/>
    <path d="M-5 117H28V54H79V92H130V54H181V92H232V54H283V92H334V54H366M28 117H181V128H334V54M79 54V25H130M283 92V128" stroke="#091a2b" stroke-width="22" fill="none"/>
    <path d="M-5 117H28V54H79V92H130V54H181V92H232V54H283V92H334V54H366M28 117H181V128H334V54M79 54V25H130M283 92V128" stroke="#456c7d" stroke-width="2" stroke-dasharray="6 5" fill="none"/>
    <path d="M28 117V54H79V92H130V54H181V92H232V54H283V92H334V54" stroke="${mint}" stroke-width="3" stroke-dasharray="8 5" opacity="${scores.every(n=>n===3)?1:.35}" fill="none"/>
    ${[28,79,130,181,232,283,334].map((x,i)=>`<g transform="translate(${x} ${[54,92,54,92,54,92,54][i]})" stroke="${ink}" stroke-width="2"><circle r="20" fill="${scores[i]?'#2b8c70':i>=5?'#416789':'#33546a'}"/><circle r="16" fill="none" stroke="${scores[i] ? mint : '#88a9b4'}" stroke-dasharray="3 4"/><g transform="scale(.68)">${mazeStamps[['교차로','이중문','관제탑','연동기','냉동선','분리대','이중냉장'][i]]}</g><text y="28" text-anchor="middle" fill="#fff" font-size="11" stroke="none">${i+1} · ${scores[i]}/3</text></g>`).join('')}
    <path d="M15 17H84M300 127h45" stroke="${brass}" stroke-width="3" stroke-dasharray="5 4"/>
  </svg>`
}
