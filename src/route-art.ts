// Small waterfront scenes, anchored to the right edge of each district.
const container = (x: number, y: number, fill: string) =>
  `<g transform="translate(${x} ${y})"><rect width="35" height="17" rx="2" fill="${fill}"/>
   <path d="M6 4v9m6-9v9m6-9v9m6-9v9m6-9v9" opacity=".42"/></g>`

const landmarks = [
  // Dinghy and gulls
  `<path d="M22 21q6-3 9 3 4-6 10-4m51-9q6-3 9 3 4-6 10-4" fill="none"/>
   <path d="M67 6v41M67 7l-28 31h28Z" fill="ivory"/>
   <path d="M68 13l21 24H68Z" fill="#ff735a"/><path d="M67 6h14l-14 6Z" fill="#ffca39"/>
   <path d="M29 42h71L87 56H43Z" fill="#ffc63d"/>
   <path d="M40 47h48" stroke="#fff"/> <circle cx="75" cy="44" r="7" fill="#ff7758"/>
   <circle cx="75" cy="44" r="3" fill="white"/> `,
  // Gantry crane
  `<path d="M89 53l5-43h7l7 43ZM46 16 96 4l19 12" fill="#fc854b"/>
   <path d="M39 14h80v6H39Z" fill="#ffce38"/><path d="M53 20v8m8-8v8"/>
   <path d="M84 15h16v13H84Z" fill="#fff7db"/><path d="M88 19h8v5h-8Z" fill="#74e7ff"/>
   ${container(39, 28, '#ff7464')}${container(72, 43, '#45d3ba')}${container(20, 48, '#ffd03d')}`,
  // Glassworks
  `<path d="M76 40V10h12v30" fill="#ffac5a"/><path d="M74 11h16v5H74Z" fill="#ffe493"/>
   <path d="M26 56V33l23-12 22 12v23Z" fill="#ffeec2"/>
   <path d="M69 35h40v21H69Z" fill="#ffaf63"/><path d="m49 20 43 1 21 15H69Z" fill="#fd6264"/>
   <path d="M21 33l28-17 27 17-4 5-23-14-24 14Z" fill="#ff7e61"/>
   <path d="M79 41h21v10H79Zm-30-9-12 9 12 13 12-13Z" fill="#61e7f4"/>
   <path d="M42 41h14m28 0v10m9-10v10"/><path d="M20 10v11m-5-6h10m83 1v8m-4-4h8" stroke="white" stroke-width="3"/>`,
  // Elevated train
  `<path d="M28 50v14m65-14v14" stroke-width="7"/><path d="M10 48h112v5H10Z" fill="#ffd66a"/>
   <path d="M54 19l8-7 9 7-9 6Z" fill="none"/>
   <path d="M7 23h84q11 0 21 15 4 6-4 6H7Z" fill="ivory"/>
   <path d="M7 39h104" stroke="#ff674f" stroke-width="5"/>
   <path d="M19 27h12v7H19Zm20 0h12v7H39Zm20 0h12v7H59Zm24 0h12l8 7H83Z" fill="#6ddcfa"/>
   <path d="M13 44h95M78 23v21"/>`,
  // Suspension bridge
  `<path d="M3 38Q24 35 34 10q26 54 61 0 8 21 31 26" fill="none"/>
   <path d="M20 32v9m28-10v10m15-5v5m16-11v11m29-12v12" stroke-width="1.5"/>
   <path d="M30 56V8h8v48Zm61 0V8h8v48Z" fill="#ff755c"/>
   <path d="M1 39h124v6H1Z" fill="#ffd36b"/><path d="M31 15h6m55 0h6" stroke="white"/>`,
  // Beacon at dusk
  `<path d="M81 22 7 6v28ZM89 22l35-11v20Z" fill="#ffeda2" stroke="none"/>
   <path d="M67 55l9-26h16l9 26Z" fill="ivory"/><path d="m72 41 22-8 3 8-28 9Z" fill="#ff7155"/>
   <path d="M75 17h18v12H75Z" fill="#ffdf59"/><path d="M70 17 84 6l14 11ZM70 28h28v5H70Z" fill="#ff735a"/>
   <path d="M43 59 55 47l14 7 17-6 16 5 6-4 12 10Z" fill="#67719e"/>
   <path d="M43 28v8m-4-4h8M111 3v7m-4-3h8" stroke="#fff"/> `,
]

export function skyline(i: number) {
  return `<svg class="skyline" aria-hidden="true" viewBox="0 0 120 64" preserveAspectRatio="xMaxYMax meet" stroke="#182e49" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round">
    <circle cx="53" cy="29" r="20" fill="#fff4bd" stroke="none"/>
    <path d="M8 38q3-11 11-8 6-14 15 1 10-1 10 7Zm72-7q4-14 17-6 12-18 25 4v4Z" fill="#fff" opacity=".75" stroke="none"/>
    <path d="M3 50h117v14H3Z" fill="#249fc0" stroke="none"/>
    ${landmarks[i]}
    <path d="M6 56h18m27 4h26m8-2h16m6 3h12" stroke="white"/>
  </svg>`
}
