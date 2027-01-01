import assert from 'node:assert/strict'
import test from 'node:test'
import { departure } from '../src/floor.ts'
import { levels } from '../src/levels.ts'
import { move, replay } from '../src/puzzle.ts'

function feedback(stage: number, moves: string, extra = 0) {
  const level = levels[stage - 1]
  const path = Array.from(moves, d => Number(d) - 1)
  const lane = path.pop()!
  const before = replay(level, path, extra)!
  return departure(level, before, move(level, before, lane)!, lane)
}

test('a dispatch describes the actual tap and truck, never a mere load', () => {
  assert.equal(feedback(1, '12'), undefined)
  const single = feedback(1, '123123123')!
  assert.equal(single.ribbon, '')
  assert.match(single.description, /3번 줄.*잎사귀.*3대가 모두 출발/)
})

test('campaign chains distinguish a partial next load from the final delivery', () => {
  const mid = feedback(15, '1122333444114', 1)!
  assert.equal(mid.count, 2)
  assert.equal(mid.automatic, 4)
  assert.equal(mid.ribbon, '')
  assert.match(mid.description, /물방울.*별 소포 3개.*2대.*하트 트럭에 1개.*2개 더/)
  const last = feedback(3, '111233223', 1)!
  assert.match(last.description, /물방울.*잎사귀.*한 수에 2대.*3대가 모두 출발/)
  assert.match(last.ribbon, /한 수에 2대!.*자동 적재 3개/)
})
