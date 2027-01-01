import type { Level, Parcel } from './puzzle.ts'

// Manifest, parking slots, unlock thresholds (one per lane), minimum parks,
// then the lanes, front first. A–E are fragile versions of 0–4.
// #N takes its symbol from the Nth truck and can only ride that truck.
// *K is a chilled parcel of kind K.
const campaign = [
  // 01–08. Find the next truck
  '012 2 000 0 012 012 012',
  '012 1 000 1 022 101 012',
  '012 2 000 3 102 021 201',
  '102 1 000 1 1122 10 020',
  '2103 2 000 2 20 23033 21101',
  '0123 2 000 3 123 00323 1021',
  '0123 2 0000 2 032 01 01322 13',
  '3012 2 0000 2 3121 02 300 321',
  // 09–16. Locked gates
  '2031 2 0010 2 133 0211 03 220',
  '0213 1 1000 2 23133 02 012 01',
  '3012 2 0010 3 13012 303 21 02',
  '3102 2 0010 3 30 3132 10 1220',
  '43201 2 0000 3 230 4310 3210 4421',
  '34102 2 010 4 04202 41012 33431',
  '24130 3 0001 5 2303 240 142 31410',
  '30214 2 1000 5 20424 311 3003 241',
  // 17–24. Handle with care
  '2430 2 0000 2 242 24 4303 D00',
  '1034 1 0100 2 D43 3E 14 01100',
  '40312 2 0000 3 212 404DD 011 4023',
  '34102 2 0001 4 3DE2 0120 3120 414',
  '14230 2 2000 4 300 2440 11D 42132',
  '41203 3 0021 5 404 1140 2DD 12032',
  '42103 2 1010 4 C130 4130 201 E243',
  '02431 2 1200 4 2334 DB1 0A220 441',
  // 25–32. Repeat visits
  '3202 2 0000 2 232 23 3022 C00',
  '04324 2 0001 3 2444 4034 00C 4323',
  '13034 2 0000 3 113E 1D0 343 30340',
  '41030 2 0002 4 B01 E0003 4140 033',
  '42402 1 1000 3 4420 4242 C040 42C',
  '02402 2 0010 4 00C 4020 20042 2C4',
  '13423 3 0102 5 B332 D334 1421 342',
  '40423 2 1000 4 2432 4E040 43D 420',
  // 33–40. Six-truck routes
  '431302 3 0001 4 41020 4E301 33231 D32',
  '321401 2 0001 5 D2101 213B4 34104 210',
  '130410 2 0200 4 10110 040 3B3E1 30104',
  '312310 2 0101 6 D3112 130A 213B 33201',
  '121034 3 0012 6 1B133 C43 12102 1044A',
  '142430 2 0102 5 11C3 44304 4120D 4240',
  '420240 1 0010 3 20022 42E2A 404 E0420',
  '032043 2 0201 4 02A3 32A04 0323E 3034',
  // 41–48. Choose the right matching head
  '341023 2 0200 5 4332 300CD 3411 1D420',
  '343024 2 0001 5 344 4D003 4332C 43240',
  '141403 3 0012 6 4110 41E3 141AD 44310',
  '314134 2 0210 6 D4E 33143 14141 31134',
  '340213 2 0010 5 0E403 333B 43221 0312',
  '304130 2 0110 6 DD003 3B0 04031 30414',
  '123213 2 0200 5 12213 131 1C23C 323D1',
  '321302 2 0210 6 33232 223A2 13C 31100',
]

const dailyBoards = [
  '4203 2 1000 3 303 04203 24 42',
  '10324 2 0000 3 402 01132 134 0234',
  '43120 2 001 4 43443 32020 11201',
  '30142 3 0100 3 03422 144 132 0301',
  '41320 2 0010 5 4130 44321 123 002',
  '3402 2 0000 2 320 432 302 E40',
  '1304 1 0100 2 3B04 3A4 03 114',
  '24130 2 0000 3 434 2C10 40103 21D',
  '14320 2 0010 4 1140C 413A 430 223',
  '12043 2 2000 3 3434 204 11C2 0103',
  '23014 3 1020 5 003 2324 014B4 C13',
  '40123 2 1010 4 A31 4014C 0232 413',
  '34120 2 2010 1 20A 330 411CC 3414',
  '4014 2 0000 2 140 440 411 0E4',
  '21024 2 0001 3 11A 21440 022 2224',
  '02142 2 0000 3 241 04A2 0121 C422',
  '01230 2 0002 4 0B313 020 120 C003',
  '42141 1 0100 2 4B1 141E 412 42241',
  '31310 2 0001 4 1D0 3113 31303 B01',
  '34130 3 0102 4 4303 B00 D4413 331',
  '23413 2 1000 3 331 D431 C4314 223',
  '321430 3 1000 4 3323A 32B1 4100 32344',
  '312410 2 0010 5 324A 3001 14C11 13214',
  '232431 2 2000 4 23343 34DB1 241 22223',
  '321013 2 0011 5 32130 3B3D C103 12110',
  '013240 3 1002 6 21C4A 01342 10340 03A',
  '102340 2 2100 5 0204 0200 0B143 12D34',
  '143134 1 0001 3 3334 E431 B411E 13143',
  '424132 2 0012 5 1244C 42E33 42E 21123',
  '341320 2 0200 5 D1302 D2300 412 431E3',
  '241231 2 0001 5 3321 C213 222E1 41141',
  '304240 3 1200 5 A4200 24E02 33E 03440',
]

export function decode(line: string, id: number): Level {
  const [order, capacity, locks, par, ...lanes] = line.split(' ')
  const parcel = (code: string): Parcel => {
    if (code.startsWith('*')) return { kind: Number(code[1]), fragile: false, cold: true }
    if (code.startsWith('#')) {
      const ticket = Number(code[1])
      return { kind: Number(order[ticket - 1]), fragile: false, ticket }
    }
    const fragile = code >= 'A'
    return { kind: fragile ? code.charCodeAt(0) - 65 : Number(code), fragile }
  }
  return {
    id,
    order: Array.from(order, Number),
    capacity: Number(capacity),
    locks: Array.from(locks, Number),
    par: Number(par),
    lanes: lanes.map((lane) => lane.match(/[#*]\d|./g)!.map(parcel)),
  }
}

export const dailyTemplates = dailyBoards.map((line) => decode(line, 0))
export const levels = campaign.map((line, index) => decode(line, index + 1))

/**
 * Distinct daily layouts use a separate set of verified boards. Permutations
 * carry gates with lanes, and rename all parcels and trucks consistently.
 * Thus every move, lock condition and optimal cost survives the shuffle.
 */
export function daily(seed: string): Level {
  let hash = 2166136261
  for (const char of seed) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619)
  function pick(size: number) {
    hash ^= hash << 13
    hash ^= hash >>> 17
    hash ^= hash << 5
    return (hash >>> 0) % size
  }
  function shuffle(values: number[]) {
    for (let i = values.length - 1; i > 0; i--) {
      const j = pick(i + 1)
      ;[values[i], values[j]] = [values[j], values[i]]
    }
    return values
  }
  const level = dailyTemplates[pick(dailyTemplates.length)]
  const kinds = shuffle([0, 1, 2, 3, 4])
  const lanes = shuffle(level.lanes.map((_, i) => i))
  return {
    ...level,
    order: level.order.map((k) => kinds[k]),
    locks: lanes.map((i) => level.locks[i]),
    lanes: lanes.map((i) => level.lanes[i].map((p) => ({ ...p, kind: kinds[p.kind] }))),
  }
}
