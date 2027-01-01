import { decode } from './levels.ts'
import { grant, type Progress, type Reward } from './progress.ts'
import { replay, won, type Level, type State } from './puzzle.ts'
import { rating, restore, type Board } from './run.ts'

export type Stop = {
  key: string
  title: string
  stamp: string
  mission: string
  result: string
  coach: (s: State) => string
  level: Level
  reward: Reward
}
export type Trip = {
  id: 'harbor' | 'island' | 'frost' | 'observatory' | 'master'
  title: string
  place: string
  opensAfter: number
  stops: Stop[]
}

// Stable stop keys own their checkpoints and stamps. Display order controls
// access within a trip, independently of the numbered campaign and dates.
export const harbor: Trip = {
  id: 'harbor',
  title: '달빛 항구',
  place: '항구',
  opensAfter: 8,
  stops: [
    {
      key: 'harbor-rescue',
      title: '방파제 구조',
      stamp: '구명환',
      mission: '차단기에 갇힌 하트 트럭을 구해 주세요.',
      result: '하트 트럭이 유리 공방에 도착했어요!',
      coach: (s) =>
        s.truck === 0
          ? '번개 트럭을 보내면 4번 줄의 차단기가 열려요.'
          : s.truck === 1
            ? '길이 열렸어요! 하트 트럭을 출발시키세요.'
            : '하트 트럭이 무사히 빠져나왔어요!',
      level: decode('4012 2 0001 2 441 201 140 022', -1),
      reward: { coins: 40 },
    },
    {
      key: 'harbor-glass',
      title: '등대 유리',
      stamp: '등대',
      mission: '공방에서 만든 등대 유리를 실어 주세요.',
      result: '새 유리를 끼우니 등대가 뱃길을 비춰요!',
      coach: (s) =>
        s.truck < 2
          ? '4번 줄은 전부 유리예요. 대기 칸에 둘 수 없어요.'
          : `유리 ${s.cursor[3]} / 4개 · 4번 줄에서 기호가 맞을 때 바로 실으세요.`,
      level: decode('10243 2 0010 3 0132 1102 404 CEDD', -2),
      reward: { coins: 60 },
    },
    {
      key: 'harbor-ferry',
      title: '연쇄 출발',
      stamp: '출항',
      mission: '마지막 두 대를 연달아 보내 배를 띄우세요.',
      result: '하트와 별 트럭이 연달아 출발했어요. 배가 떠나요!',
      coach: (s) =>
        s.truck < 4
          ? '물방울 트럭은 두 번 와요. 별 소포는 나중에 꺼내세요.'
          : s.parked.length === 3
            ? '별 3개 준비 완료! 하트 트럭을 보내세요.'
            : `별 ${s.parked.length} / 3개 대기 중 · 별을 모으면 두 대가 연달아 출발해요.`,
      // Every last heart is behind a star. All three stars auto-load on the final tap.
      level: decode('124103 3 0020 7 2143A C123A E114 113A', -3),
      reward: { coins: 80, gems: 5 },
    },
  ],
}

export const island: Trip = {
  id: 'island',
  title: '섬 우편선',
  place: '섬',
  opensAfter: 3,
  stops: [
    {
      key: 'island-shell',
      title: '소라 해변',
      stamp: '소라',
      mission: '3번 소포는 두 번째 하트 트럭에 실어요.',
      result: '소라 껍데기에 담긴 편지가 해변에 도착했어요!',
      coach: (s) =>
        s.truck < 2
          ? '노란 3번 표가 붙은 하트는 3번 트럭에만 실어요.'
          : s.truck === 2
            ? '두 번째 하트 트럭이에요. 하트를 모두 실어 주세요.'
            : '이제 잎사귀 소포만 보내면 돼요!',
      level: decode('0102 2 000 1 #3022 1001 0102', -4),
      reward: { coins: 30 },
    },
    {
      key: 'island-palm',
      title: '야자 숲',
      stamp: '야자수',
      mission: '대기 한 칸으로 잎사귀 트럭 두 대를 보내요.',
      result: '야자 숲에 모종이 도착했어요. 새 나무를 심을 수 있겠어요!',
      coach: (s) =>
        s.truck === 0
          ? s.cursor[1] === 3
            ? '1번 소포를 실었어요. 다른 잎사귀도 찾아보세요.'
            : '2번 줄의 별을 대기시키면 1번 소포를 꺼낼 수 있어요.'
          : s.truck === 1
            ? '별 트럭을 보내면 잎사귀 트럭이 또 와요.'
            : '대기 칸은 하나예요. 물방울을 언제 꺼낼까요?',
      level: decode('2321 1 0000 2 212 23#1 23#3 311', -5),
      reward: { coins: 40 },
    },
    {
      key: 'island-reef',
      title: '산호 공방',
      stamp: '산호',
      mission: '유리잔 표시와 노란 번호표를 구별해요.',
      result: '유리 산호가 하나도 깨지지 않았어요!',
      coach: (s) =>
        s.truck === 0 && s.cursor[2] < 4
          ? '3번 줄 맨 뒤에 1번 소포가 있어요. 유리는 대기할 수 없어요.'
          : s.truck < 4
            ? '유리는 기호만 맞으면 돼요. 노란 표는 번호까지 맞춰 주세요.'
            : '이제 유리 잎사귀도 실을 수 있어요.',
      level: decode('14142 2 0000 3 #3#44C E142 2B4#1 114', -6),
      reward: { coins: 50 },
    },
    {
      key: 'island-mill',
      title: '풍차 언덕',
      stamp: '풍차',
      mission: '잠긴 두 길을 열고 별 트럭을 다시 불러요.',
      result: '별 모양 날개를 달자 언덕 위 풍차가 돌아가요!',
      coach: (s) =>
        s.truck === 0
          ? '2번 줄의 별 하나는 3번 트럭에 실어야 해요.'
          : s.truck === 1
            ? '3번 줄이 열렸어요. 하트 트럭을 보내면 4번 줄도 열려요.'
            : s.truck === 2
              ? '별 트럭에 3번 소포와 유리 별을 실어 주세요.'
              : '마지막 하트 트럭은 5번이에요.',
      level: decode('30320 2 0012 4 00#1 333A 00#32 2D2#5', -7),
      reward: { coins: 60 },
    },
    {
      key: 'island-post',
      title: '섬 우체국',
      stamp: '우체통',
      mission: '하트 트럭이 세 번 와요. 번호표를 확인하세요.',
      result: '마지막 편지까지 배달했어요! 다섯 섬에 우편선이 다녀갔어요.',
      coach: (s) =>
        s.truck === 0
          ? '하트 트럭은 1번, 4번, 6번이에요.'
          : s.truck === 1
            ? '별 트럭이 떠나면 3번 줄이 열려요.'
            : '4번 하트, 5번 별, 6번 하트 순서로 번호표를 확인하세요.',
      level: decode('031030 3 0020 5 D01#20 3#103#4 1B0#5 0A3#6', -8),
      reward: { coins: 70, gems: 5 },
    },
  ],
}

export const frost: Trip = {
  id: 'frost',
  title: '눈꽃 창고',
  place: '창고',
  opensAfter: 12,
  stops: [
    {
      key: 'frost-welcome',
      title: '첫눈 부두',
      stamp: '눈꽃',
      mission: '하트를 먼저 싣고 눈꽃 물방울을 꺼내요.',
      result: '시원한 물이 부두에 도착했어요!',
      coach: (s) => !s.truck
        ? '눈꽃 소포를 대기시키면 두 수 안에 실어야 해요.'
        : '냉장 소포가 제때 실렸어요. 나머지도 보내 주세요.',
      level: decode('012 2 000 1 *102 012 012', -9),
      reward: { coins: 35 },
    },
    {
      key: 'frost-twins',
      title: '쌍둥이 숲',
      stamp: '전나무',
      mission: '냉장 소포 두 개를 나란히 대기시켜요.',
      result: '쌍둥이 전나무에 걸 얼음 장식이 도착했어요!',
      coach: (s) => !s.truck
        ? '별 두 개를 실은 뒤에 눈꽃 잎사귀 두 개를 꺼내 보세요.'
        : '눈꽃 두 개가 함께 실렸어요! 이제 대기 횟수를 아껴 보세요.',
      level: decode('3210 2 0001 2 *2*230 310 321 10', -10),
      reward: { coins: 45 },
    },
    {
      key: 'frost-lake',
      title: '얼음 호수',
      stamp: '얼음',
      mission: '두 길을 열어 냉장 소포를 차례로 보내요.',
      result: '호수에서 잘라 낸 얼음이 조각가에게 도착했어요!',
      coach: (s) => s.truck < 2
        ? '바로 실은 눈꽃 소포는 남은 수를 셀 필요가 없어요.'
        : s.truck === 2
          ? '3번 줄 하트 앞에는 잎사귀와 별이 있어요. 대기 칸을 비워 두세요.'
          : s.truck === 3
            ? '잎사귀 트럭이 오기 직전에 눈꽃 잎사귀를 꺼내세요.'
            : '이제 남은 잎사귀를 모두 실어 주세요.',
      level: decode('14032 2 0012 5 *41*04 11*43 23*02 0*23', -11),
      reward: { coins: 55 },
    },
    {
      key: 'frost-peak',
      title: '오로라 산',
      stamp: '펭귄',
      mission: '마지막 번개 세 개를 모아 두 대를 연달아 보내요.',
      result: '산꼭대기에 불을 켜자 펭귄들이 축제를 시작했어요!',
      coach: (s) => [
        '첫 번개 트럭이 떠나야 4번 줄이 열려요.',
        '4번 줄이 열렸어요. 눈꽃 잎사귀 두 개를 찾아보세요.',
        '하트 트럭이 떠날 때쯤 1번 줄의 눈꽃 물방울을 꺼내세요.',
        '다음은 별 트럭이에요. 번개가 기다릴 자리를 남겨 두세요.',
        '별 두 개를 실은 뒤에 3번 줄의 눈꽃 번개를 꺼내세요.',
      ][s.truck],
      level: decode('420134 3 0021 8 4*1*043 2*4430 1*4*43 1*20*2', -12),
      reward: { coins: 65, gems: 5 },
    },
  ],
}

// Optional expert boards use the same checkpoints, but their nine stars
// never change the route total, recommendations or weekly pool.
export const observatory: Trip = {
  id: 'observatory',
  title: '별빛 관측소',
  place: '관측소',
  opensAfter: 0,
  stops: [
    {
      key: 'sky-lens',
      title: '렌즈 공방',
      stamp: '망원경',
      mission: '첫 별 트럭에 1번 소포를 꼭 실어요.',
      result: '렌즈를 끼우니 멀리 있는 별까지 보여요!',
      coach: (s) => [
        '눈꽃 하트 아래에 1번 소포가 있어요. 별 세 개를 다 싣기 전에 꺼내세요.',
        '별을 대기시켜도 다음 트럭이 오면 바로 실려요.',
        '유리 별 앞의 눈꽃 물방울은 언제 꺼내면 좋을까요?',
        '다음은 마지막 잎사귀 트럭이에요.',
        '남은 잎사귀를 모두 실어 주세요.',
      ][s.truck],
      level: decode('30312 2 0001 4 *0#1*1D 3330 20C 3112', -13),
      reward: {},
    },
    {
      key: 'sky-ring',
      title: '고리 행성',
      stamp: '행성',
      mission: '두 번째 물방울 트럭에 4번 소포를 실어요.',
      result: '고리 사이로 작은 위성이 지나가요!',
      coach: (s) => [
        '1번 줄의 유리 물방울까지 실으려면 눈꽃 번개를 언제 꺼내야 할까요?',
        '별과 잎사귀 뒤에 번개가 하나씩 있어요.',
        '4번 줄의 잎사귀 아래에 4번 소포가 있어요.',
        '눈꽃 별 아래에도 물방울이 있어요. 4번 트럭의 빈자리를 세어 보세요.',
        '유리 별을 실을 때까지 하트는 줄에 남겨 두세요.',
        '마지막 하트 세 개를 실어 주세요.',
      ][s.truck],
      level: decode('142130 2 0010 4 #1*41B0 341D0 24*31 22#40', -14),
      reward: {},
    },
    {
      key: 'sky-comet',
      title: '쌍둥이 혜성',
      stamp: '혜성',
      mission: '마지막 두 대를 한 수에 출발시켜요.',
      result: '두 트럭이 남긴 빛이 혜성 꼬리처럼 길게 이어져요!',
      coach: (s) => [
        '첫 번개 트럭에 실을 소포를 고를 때 4번 줄도 살펴보세요.',
        '2번 소포를 실으면 3번 줄을 열 수 있어요.',
        '3번 줄의 유리 하트 앞에 눈꽃 잎사귀가 있어요.',
        '다음 별 트럭은 5번이에요. 번호표를 찾아보세요.',
        '마지막 별을 실을 때 번개 세 개가 대기 중이어야 해요.',
      ][s.truck],
      level: decode('430234 3 0020 8 4*3#143 40#2*43 0*2A2 23*4#5', -15),
      reward: {},
    },
  ],
}

// Master dispatchers get no unsolicited solvability forecasts. The manifest,
// deadlines and all tools stay visible; the rating is earned by planning.
const masterCoach = (capacity: number) => (s: State) => `대기 칸 ${capacity - s.parked.length}개 남음 · 트럭 ${s.truck + 1}번 · 앞으로 세 수를 생각해 보세요.`
function splitCoach(s: State, locked = false) {
  const ambient = s.parked.some((_, i) => s.chill?.[i] == null)
  const cold = s.chill?.some(n => n !== null)
  const rule = locked ? '트럭 한 대가 떠나면 잠금이 풀려요.' : '두 칸은 서로 바꿔 쓸 수 없어요.'
  return `일반 ${ambient ? '사용 중' : '비었음'} · 냉장 ${cold ? '사용 중' : '비었음'} · ${rule}`
}
export const master: Trip = {
  id: 'master',
  title: '미궁 물류센터',
  place: '미궁',
  opensAfter: 0,
  stops: [
    {
      key: 'maze-crossing', title: '교차 분류기', stamp: '교차로',
      mission: '같은 별이라도 첫 출고와 네 번째 출고를 구별하세요.',
      result: '복잡하게 얽힌 교차 분류기를 가동했어요!', coach: masterCoach(3),
      level: decode('320321 3 0000 6 3*20#6 #132*1C 3*01#52 3D*02', -16), reward: {},
    },
    {
      key: 'maze-gate', title: '이중 봉인', stamp: '이중문',
      mission: '첫 하트 트럭의 두 장 번호표와 냉장 번개를 챙기세요.',
      result: '두 개의 봉인이 풀려 모든 트럭이 통과했어요!', coach: masterCoach(3),
      level: decode('034230 3 0000 6 #1*4#1*2 33D2 4E*303 0*302#6', -17), reward: {},
    },
    {
      key: 'maze-core', title: '중앙 관제실', stamp: '관제탑',
      mission: '첫 번개를 보낼 때 다음 물방울·잎사귀까지 계획하세요.',
      result: '중앙 관제실이 켜졌어요. 이제 대기 칸이 둘뿐인 심층 구역으로 가요!', coach: masterCoach(3),
      level: decode('412410 3 0000 6 E*2#3#5 11#100 *24*11E 14*04', -18), reward: {},
    },
    {
      key: 'maze-interlock', title: '연동 차단기', stamp: '연동기',
      mission: '대기 두 칸과 순차 잠금 두 곳. 잎사귀가 맞아도 아래까지 살펴보세요.',
      result: '순서대로 차단기를 풀고 두 구역을 연결했어요!', coach: masterCoach(2),
      level: decode('202312 2 2010 6 #52B1 *32223 3*2A2 *2202#2', -19), reward: {},
    },
    {
      key: 'maze-backflow', title: '역류 냉동선', stamp: '냉동선',
      mission: '대기 두 칸. 지금 실을 수 있는 냉장 소포도 다음 트럭을 생각하세요.',
      result: '역류 냉동선까지 통과했어요. 전용 대기 칸 구역이 열렸어요!', coach: masterCoach(2),
      level: decode('301340 2 1000 5 #33043 30*14 *1A4A 0D3#1*0', -20), reward: {},
    },
    {
      key: 'maze-segregation', title: '분리 적재실', stamp: '분리대',
      mission: '대기 두 칸은 일반·냉장 전용이에요. 빈칸이 보여도 같은 종류를 연달아 둘 수 없어요.',
      result: '두 전용 대기 칸을 모두 활용했어요. 다음 구역은 잠금까지 있어요!',
      coach: splitCoach,
      level: { ...decode('123140 2 0000 6 1#1C#2 *1D*4*1 #340*04 *2113#6', -21), splitParking: true }, reward: {},
    },
    {
      key: 'maze-coldgate', title: '이중 냉장 관문', stamp: '이중냉장',
      mission: '일반·냉장 전용 칸과 잠긴 줄을 함께 계획하세요. 기호가 맞아도 아래 소포를 확인!',
      result: '마지막 냉장 관문을 통과했어요. 미궁 7곳을 정복했어요!',
      coach: (s) => splitCoach(s, s.truck === 0),
      level: { ...decode('310214 2 0010 6 1DB*4 *1331 *2AC4*4 0*011#4', -22), splitParking: true }, reward: {},
    },
  ],
}

export const trips = [island, harbor, frost]
export const allTrips = [...trips, observatory, master]
export const isExpert = (trip?: Trip) => trip === observatory || trip === master
export const isMaster = (stop?: Stop) => !!stop && master.stops.includes(stop)

export function tripFor(stop: Stop) {
  return allTrips.find((trip) => trip.stops.includes(stop))!
}

export function best(p: Progress, stop: Stop) {
  return p.stops?.[stop.key]?.best ?? 0
}

export function mastered(p: Progress, stop: Stop) {
  return isMaster(stop) && p.stops?.[stop.key]?.mastered === true
}
export function masteryCount(p: Progress) {
  return master.stops.filter((s) => mastered(p, s)).length
}
// Only runs explicitly started by this version can earn the medal. Old runs
// remain playable, but we cannot know which planning aids were used earlier.
export function cleanMaster(board: Board) {
  return isMaster(board.stop) && board.run.masterClean === true && board.run.tip === undefined && !board.run.extra
}
export function markAssisted(board: Board) {
  if (!isMaster(board.stop) || board.run.masterClean !== true) return false
  delete board.run.masterClean
  return true
}
export function masterPerfect(board: Board, end = board.state) {
  return cleanMaster(board) && won(board.level, end) && end.parks === board.level.par
}

export function available(p: Progress, trip: Trip, stop: Stop) {
  const i = trip.stops.indexOf(stop)
  return (
    i >= 0 &&
    p.stars.slice(0, trip.opensAfter).every(Boolean) &&
    trip.stops.slice(0, i).every((s) => best(p, s) > 0)
  )
}

// Keep expert goals separate from the 60-stop atlas. Only permanent
// records choose the goal. Opening it still resumes the original run.
export function expertGoal(p: Progress, trip: Trip) {
  if (!isExpert(trip)) return
  const open = trip.stops.filter(stop => available(p, trip, stop))
  const stop = open.find(s => !best(p, s)) ?? open.find(s => best(p, s) < 3)
    ?? (trip === master ? open.find(s => !mastered(p, s)) : undefined)
  if (!stop) return
  const score = best(p, stop)
  return { stop, goal: !score ? '다음 도장' : score < 3 ? '별 3개' : '무도구 메달' }
}

export function checkpoint(p: Progress, stop: Stop): Board | null {
  const board = restore(p.stops?.[stop.key]?.run, stop.level, stop.key)
  return board && !board.run.extra ? { ...board, stop } : null
}

export function beginStop(p: Progress, trip: Trip, stop: Stop, restart = false) {
  if (!available(p, trip, stop)) return null
  const saved = !restart && checkpoint(p, stop)
  if (saved) return saved
  p.stops ??= {}
  p.stops[stop.key] = {
    best: best(p, stop),
    ...(mastered(p, stop) ? { mastered: true as const } : {}),
    run: { key: stop.key, path: [], extra: 0, ...(isMaster(stop) ? { masterClean: true as const } : {}) },
  }
  return checkpoint(p, stop)
}

export function finishStop(p: Progress, trip: Trip, board: Board): Reward {
  const { run, stop } = board
  if (!stop || !available(p, trip, stop)) return {}
  const record = p.stops?.[stop.key]
  if (!record || record.run !== run || run.key !== stop.key || run.extra) return {}
  const end = replay(stop.level, run.path)
  if (!end || !won(stop.level, end)) return {}
  // The best score itself is the stamp. Commit it together with the payout.
  const reward = record.best ? {} : stop.reward
  record.best = Math.max(record.best, rating(stop.level, end))
  if (masterPerfect(board, end)) record.mastered = true
  delete record.run
  grant(p, reward)
  return reward
}
