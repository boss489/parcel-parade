const tools = ['undo', 'hint', 'slot'] as const
const themes = ['truck', 'box', 'workshop'] as const
const stageCount = 48
export type Tool = (typeof tools)[number]
export type Theme = (typeof themes)[number]
export type Reward = Partial<Record<Tool | 'coins' | 'gems', number>>

type WeeklyRecord = { best?: number[]; solo?: true; attempt?: unknown }

export interface Progress {
  version: 1
  coins: number
  gems: number
  tools: Record<Tool, number>
  stars: number[]
  daily: Record<string, number>
  weekly?: Record<string, WeeklyRecord>
  hub: number
  skin: Record<Theme, number>
  owned: Record<Theme, number[]>
  settings: { motion: boolean; haptics: boolean; contrast?: boolean }
  active: unknown
  stops?: Record<string, { best: number; mastered?: true; run?: unknown }>
  claims: string[]
  receipts: string[]
}

export function fresh(): Progress {
  return {
    version: 1,
    coins: 80,
    gems: 5,
    tools: { hint: 4, undo: 6, slot: 2 },
    stars: Array(stageCount).fill(0),
    daily: {},
    hub: 1,
    skin: { truck: 0, box: 0, workshop: 0 },
    owned: { truck: [0], box: [0], workshop: [0] },
    settings: { motion: true, haptics: true },
    active: null,
    claims: [],
    receipts: [],
  }
}

export function unlocked(p: Progress): number {
  const index = p.stars.indexOf(0)
  return index === -1 ? stageCount : index + 1
}

export function grant(p: Progress, reward: Reward) {
  p.coins += reward.coins ?? 0
  p.gems += reward.gems ?? 0
  for (const tool of tools) p.tools[tool] += reward[tool] ?? 0
}

export function isDay(key: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return false
  const date = new Date(key + 'T00:00:00Z')
  return Number.isFinite(date.getTime()) && date.toISOString().startsWith(key)
}

export function isMonday(key: string) {
  return isDay(key) && new Date(key + 'T00:00:00Z').getUTCDay() === 1
}

// Campaign IDs start at 1. A daily run keeps its original date across midnight.
export function finish(p: Progress, level: number | string, stars: number): Reward {
  if (![1, 2, 3].includes(stars)) return {}
  let reward: Reward
  if (typeof level === 'number') {
    if (!Number.isInteger(level) || level < 1 || level > unlocked(p)) return {}
    const previous = p.stars[level - 1]
    p.stars[level - 1] = Math.max(previous, stars)
    reward = previous > 0 ? { coins: 8 } : { coins: 35, gems: 2, [tools[(level - 1) % 3]]: 1 }
  } else {
    if (!isDay(level)) return {}
    const previous = p.daily[level] ?? 0
    p.daily[level] = Math.max(previous, stars)
    reward = previous > 0 ? {} : { coins: 60, gems: 6, hint: 1, undo: 1, slot: 1 }
  }
  p.active = null
  grant(p, reward)
  return reward
}

export function consume(p: Progress, tool: Tool): boolean {
  if (!tools.includes(tool) || p.tools[tool] <= 0) return false
  p.tools[tool]--
  return true
}

export function hubCost(p: Progress): number {
  return [120, 330, 720][p.hub - 1] ?? 0
}

export function upgrade(p: Progress): boolean {
  const cost = hubCost(p)
  if (!cost || p.coins < cost) return false
  p.coins -= cost
  p.hub++
  return true
}

export function missions(p: Progress) {
  const clears = p.stars.filter(Boolean).length
  const stars = p.stars.reduce((sum, n) => sum + n, 0)
  const goals: { id: string; title: string; count: number; goal: number; reward: Reward }[] = [
    { id: 'first', title: '첫 배송 완료하기', count: clears, goal: 1, reward: { coins: 40, hint: 1 } },
    {
      id: 'daily',
      title: '오늘의 퍼즐 한 번 풀기',
      count: Object.keys(p.daily).length,
      goal: 1,
      reward: { gems: 5, slot: 1 },
    },
    { id: 'twelve', title: '별 12개 모으기', count: stars, goal: 12, reward: { coins: 80, undo: 2 } },
    { id: 'route', title: '스테이지 12개 깨기', count: clears, goal: 12, reward: { gems: 8, hint: 3 } },
    { id: 'busy', title: '스테이지 24개 깨기', count: clears, goal: 24, reward: { coins: 150, slot: 2 } },
    { id: 'hub', title: '허브 4단계 달성하기', count: p.hub, goal: 4, reward: { gems: 12 } },
    {
      id: 'all',
      title: '모든 스테이지 깨기',
      count: clears,
      goal: stageCount,
      reward: { coins: 300, gems: 15 },
    },
    { id: 'stars', title: '별을 모두 모으기', count: stars, goal: stageCount * 3, reward: { gems: 25 } },
  ]
  return goals.map((g) => ({ ...g, count: Math.min(g.goal, g.count), claimed: p.claims.includes(g.id) }))
}

export function claim(p: Progress, id: string): boolean {
  const goal = missions(p).find((g) => g.id === id)
  if (!goal || goal.claimed || goal.count < goal.goal) return false
  p.claims.push(id)
  grant(p, goal.reward)
  return true
}

export interface Item {
  id: string
  title: string
  price: number
  currency: 'coins' | 'gems'
  reward?: Reward
  theme?: Theme
  variant?: number
}

export const items: Item[] = [
  { id: 'hint', title: '힌트 3개', price: 45, currency: 'coins', reward: { hint: 3 } },
  { id: 'undo', title: '되돌리기 5개', price: 40, currency: 'coins', reward: { undo: 5 } },
  { id: 'slot', title: '임시 칸 2개', price: 60, currency: 'coins', reward: { slot: 2 } },
  { id: 'truck0', title: '노란 트럭', price: 0, currency: 'coins', theme: 'truck', variant: 0 },
  { id: 'truck1', title: '바다 트럭', price: 180, currency: 'coins', theme: 'truck', variant: 1 },
  { id: 'truck2', title: '산호 트럭', price: 20, currency: 'gems', theme: 'truck', variant: 2 },
  { id: 'box0', title: '크라프트 상자', price: 0, currency: 'coins', theme: 'box', variant: 0 },
  { id: 'box1', title: '민트 상자', price: 120, currency: 'coins', theme: 'box', variant: 1 },
  { id: 'box2', title: '딸기 상자', price: 16, currency: 'gems', theme: 'box', variant: 2 },
  { id: 'workshop0', title: '한낮 작업장', price: 0, currency: 'coins', theme: 'workshop', variant: 0 },
  { id: 'workshop1', title: '노을 작업장', price: 220, currency: 'coins', theme: 'workshop', variant: 1 },
  { id: 'workshop2', title: '별밤 작업장', price: 24, currency: 'gems', theme: 'workshop', variant: 2 },
]

// Buying a skin equips it immediately. Switching to an owned skin is always free.
export function buy(p: Progress, id: string): boolean {
  const item = items.find((it) => it.id === id)
  if (!item) return false
  const { theme, variant, currency, price, reward } = item
  if (theme && variant !== undefined) {
    if (!p.owned[theme].includes(variant)) {
      if (p[currency] < price) return false
      p[currency] -= price
      p.owned[theme].push(variant)
    }
    p.skin[theme] = variant
    return true
  }
  if (!reward || p[currency] < price) return false
  p[currency] -= price
  grant(p, reward)
  return true
}

export const packs: { id: string; title: string; won: number; reward: Reward }[] = [
  { id: 'pocket', title: '보석 주머니', won: 1500, reward: { gems: 20 } },
  { id: 'kit', title: '배송 도구 세트', won: 3300, reward: { coins: 400, hint: 10, undo: 10, slot: 5 } },
  { id: 'trunk', title: '보석 상자', won: 5500, reward: { gems: 85, coins: 200 } },
]
export const adReward: Reward = { hint: 1, undo: 1 }
export type Outcome = 'success' | 'cancel' | 'fail'
export type Receipt = { transactionId: string; outcome: Outcome } & (
  | { kind: 'purchase'; packId: string }
  | { kind: 'ad' }
)

export interface BillingProvider {
  purchase(packId: string, transactionId: string): Promise<Receipt>
}
export interface AdProvider {
  watch(transactionId: string): Promise<Receipt>
}

export class MockBilling implements BillingProvider {
  private readonly outcome: Outcome
  constructor(outcome: Outcome) {
    this.outcome = outcome
  }
  async purchase(packId: string, transactionId: string): Promise<Receipt> {
    const outcome = this.outcome
    return { kind: 'purchase', packId, transactionId, outcome }
  }
}

export class MockAd implements AdProvider {
  private readonly outcome: Outcome
  constructor(outcome: Outcome) {
    this.outcome = outcome
  }
  async watch(transactionId: string): Promise<Receipt> {
    const outcome = this.outcome
    return { kind: 'ad', transactionId, outcome }
  }
}

function validId(id: string) {
  return typeof id === 'string' && id.trim().length > 0 && id.length <= 256
}

// Simulation only. Resolve amounts from the local catalog, never from the receipt.
export function applyReceipt(p: Progress, receipt: Receipt): Outcome | 'duplicate' {
  const { transactionId, outcome } = receipt
  if (!validId(transactionId)) return 'fail'
  if (p.receipts.includes(transactionId)) return 'duplicate'
  if (outcome !== 'success') return outcome === 'cancel' ? 'cancel' : 'fail'
  const reward =
    receipt.kind === 'ad'
      ? adReward
      : receipt.kind === 'purchase'
        ? packs.find((pack) => pack.id === receipt.packId)?.reward
        : undefined
  if (!reward) return 'fail'
  p.receipts.push(transactionId)
  grant(p, reward)
  return 'success'
}

function amount(n: number) {
  return Number.isSafeInteger(n) && n >= 0
}

function idList(ids: string[]) {
  return Array.isArray(ids) && ids.every(validId) && new Set(ids).size === ids.length
}

// The presence of a best score is the weekly payout receipt. As with
// trip runs, validate the optional in-progress log separately on resume.
function validWeekly(weeks: Progress['weekly']) {
  if (weeks === undefined) return true
  if (!weeks || typeof weeks !== 'object' || Array.isArray(weeks)) return false
  return Object.entries(weeks).every(([week, record]) => {
    if (!isMonday(week) || !record || typeof record !== 'object' || Array.isArray(record)) return false
    const { best, solo } = record
    if (best === undefined) return solo === undefined
    if (!Array.isArray(best) || best.length !== 3) return false
    if (!best.every((n) => amount(n) && n > 0 && n <= 1000 && n % 5 === 0)) return false
    return solo === undefined || (solo === true && best.every((n) => n === 1000))
  })
}

// Validate the persisted economy independently of the engine's active run format.
export function isProgress(data: unknown): data is Progress {
  const p = data as Progress
  return (
    p?.version === 1 &&
    amount(p.coins) &&
    amount(p.gems) &&
    tools.every((t) => amount(p.tools?.[t])) &&
    Array.isArray(p.stars) &&
    p.stars.length === stageCount &&
    p.stars.every((n) => amount(n) && n <= 3) &&
    typeof p.daily === 'object' &&
    p.daily !== null &&
    !Array.isArray(p.daily) &&
    Object.entries(p.daily).every(([key, n]) => isDay(key) && [1, 2, 3].includes(n)) &&
    [1, 2, 3, 4].includes(p.hub) &&
    themes.every((t) => {
      const list = p.owned?.[t]
      return (
        Array.isArray(list) &&
        list.includes(0) &&
        list.every((i) => [0, 1, 2].includes(i)) &&
        new Set(list).size === list.length &&
        list.includes(p.skin?.[t])
      )
    }) &&
    typeof p.settings?.motion === 'boolean' &&
    typeof p.settings.haptics === 'boolean' &&
    (p.settings.contrast === undefined || typeof p.settings.contrast === 'boolean') &&
    idList(p.claims) &&
    idList(p.receipts) &&
    (p.stops === undefined ||
      (p.stops !== null &&
        typeof p.stops === 'object' &&
        !Array.isArray(p.stops) &&
        Object.entries(p.stops).every(
          ([id, stop]) => validId(id) && amount(stop?.best) && stop.best <= 3
            && (stop.mastered === undefined || (stop.mastered === true && stop.best === 3)),
        ))) &&
    validWeekly(p.weekly) &&
    'active' in p
  )
}
