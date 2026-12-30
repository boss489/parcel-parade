import assert from 'node:assert/strict'
import { levels } from '../src/levels.ts'
import { replay, solve, start, won } from '../src/puzzle.ts'
import { audit } from './audit.ts'

console.log(`# 48개 스테이지 풀이 검증

숫자는 왼쪽부터 1번인 컨베이어 줄 번호다. 한 자리씩 순서대로 누르면 도구 없이 별 3개를 받는다.
대기는 최솟값이다. 상태 수는 각 줄의 위치와 대기 순서, 트럭 순번, 적재량이 다른 미완료 상태를 모두 센 값이며, 더는 풀 수 없는 상태도 포함한다.

**적재 우선**은 현재 트럭에 바로 실을 수 있는 줄이 있으면 항상 그중 하나를 고르는 전략이다.
‘불가’인 판에서는 한 번 이상 다른 기호부터 대기 칸으로 보내야 한다.
**적재 함정**은 풀 수 있는 상태에서 같은 기호를 바로 실었다가 더는 풀 수 없게 되는 선택이 있는 상태의 수다.

| 판 | 대기 칸 | 대기 | 상태 수 | 적재 우선 | 적재 함정 | 터치 순서 |
|---:|---:|---:|---:|:---:|---:|:---|`)
let taps = 0,
  parks = 0,
  traps = 0
const nongreedy: number[] = []
for (const l of levels) {
  const a = audit(l)
  const best = solve(l, start(l))!
  assert.equal(a.cost, l.par)
  assert.equal(a.cost, best.parks)
  assert.ok(won(l, replay(l, best.path)!))
  if (!a.greedy) nongreedy.push(l.id)
  if (a.traps) traps++
  taps += best.path.length
  parks += a.cost
  console.log(
    `| ${l.id} | ${l.capacity} | ${a.cost} | ${a.states} | ${a.greedy ? '가능' : '불가'} | ${a.traps} | \`${best.path.map((i) => i + 1).join('')}\` |`,
  )
}
console.log(
  `\n모든 판의 최적 경로를 합하면 터치 ${taps}회, 대기 ${parks}회다. 적재 함정이 있는 판은 ${traps}개다. 적재 우선만으로 완주할 수 없는 판은 ${nongreedy.join(', ')}번이다.`,
)
