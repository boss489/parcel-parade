import assert from 'node:assert/strict'
import test from 'node:test'
import { atlas, atTurningPoint, personalBest, turningPoint } from '../src/atlas.ts'
import { levels } from '../src/levels.ts'
import { tactics } from '../src/lobby.ts'
import { fresh, finish } from '../src/progress.ts'
import { replay, solve, start, won, type Level } from '../src/puzzle.ts'
import { resolve, type Board } from '../src/run.ts'
import { beginStop, expertGoal, frost, harbor, island, master, observatory } from '../src/trips.ts'

test('expert maps finish stamps before stars, then offer only missing master medals', () => {
  const p = fresh()
  const original = atlas(p)
  p.stops = {}
  for (const trip of [observatory, master]) {
    for (const stop of trip.stops) {
      assert.deepEqual(expertGoal(p, trip), { stop, goal: '다음 도장' })
      p.stops[stop.key] = { best: 2 }
    }
    for (const stop of trip.stops) {
      assert.deepEqual(expertGoal(p, trip), { stop, goal: '별 3개' })
      p.stops[stop.key].best = 3
    }
  }
  assert.equal(expertGoal(p, observatory), undefined)
  for (const stop of master.stops) {
    assert.deepEqual(expertGoal(p, master), { stop, goal: '무도구 메달' })
    p.stops[stop.key].mastered = true
  }
  assert.equal(expertGoal(p, master), undefined)
  assert.equal(expertGoal(p, island), undefined)
  assert.deepEqual(atlas(p), original)
})

test('expert tips use the printed rules, even after a losing choice, and never edit the checkpoint', () => {
  const cards = (html: string) => html.match(/<div class="manual tactics">(.+?)<\/div>/s)![1]
  for (const trip of [observatory, master]) {
    const p = fresh()
    for (const stop of trip.stops) {
      const initial = tactics(p, trip)
      assert.ok(initial.includes(stop.title))
      assert.doesNotMatch(initial, /undefined|NaN|Infinity|번 줄/)
      const moves = solve(stop.level, start(stop.level))!.path
      // The first master accepts lane 1 but cannot be won from there.
      const prefix = stop === master.stops[0] ? [0] : moves.slice(0, 3)
      const board = beginStop(p, trip, stop)!
      board.run.path = prefix
      const saved = structuredClone(p)
      assert.equal(cards(tactics(p, trip)), cards(initial))
      assert.deepEqual(p, saved)
      p.stops![stop.key] = { best: 3 }
    }
  }
})

test('all 60 destinations are recommended in unlock order before replays', () => {
  const p = fresh()
  const actions = [...levels.map((l) => 'level:' + l.id),
    ...[island, harbor, frost].flatMap((t) => t.stops.map((s) => 'stop:' + s.key))]
  assert.equal(actions.length, 60)
  for (const [i, action] of actions.entries()) {
    const chart = atlas(p)
    assert.equal(chart.count, 60)
    assert.equal(chart.cleared, i)
    assert.equal(chart.next?.action, action)
    assert.ok(chart.next?.open)
    if (i < 48) finish(p, i + 1, i ? 3 : 1)
    else {
      p.stops ??= {}
      p.stops[action.slice(5)] = { best: 3 }
    }
  }
  assert.equal(atlas(p).stars, 178)
  assert.equal(atlas(p).next?.action, 'level:1')
  finish(p, 1, 3)
  assert.equal(atlas(p).stars, 180)
  assert.equal(atlas(p).next, undefined)
  assert.deepEqual(atlas(p).review, [])
})

test('weekly, daily and unknown stops never inflate the atlas or replace a valid daily checkpoint', () => {
  const p = fresh()
  p.active = { key: '2027-01-01', extra: 0, path: [] }
  p.daily = { '2027-01-01': 2 }
  p.weekly = { '2026-12-28': { best: [1000, 1000, 1000] } }
  p.stops = { unknown: { best: 2 } }
  const before = structuredClone(p)
  assert.equal(atlas(p).active?.key, '2027-01-01')
  assert.equal(atlas(p).next?.action, 'level:1')
  assert.equal(atlas(p).stars, 0)
  assert.equal(atlas(p).cleared, 0)
  assert.equal(personalBest(p, resolve(p.active, 1)!), 2)
  assert.deepEqual(p, before)
})

test('review shows only accessible one- and two-star records and respects separate resumes', () => {
  const p = fresh()
  p.stars.splice(0, 3, 1, 3, 2)
  p.active = { key: 2, extra: 0, path: [0] }
  const shell = island.stops[0]
  p.stops = { [shell.key]: { best: 1 }, [harbor.stops[0].key]: { best: 2 } }
  const trip = beginStop(p, island, shell)!
  const map = atlas(p)
  assert.equal(map.next?.action, 'level:4')
  assert.equal(map.campaign[1].resume, true)
  assert.equal(map.campaign[4].open, false)
  assert.deepEqual(map.review.map((d) => d.action), ['level:1', 'level:3', 'stop:' + shell.key])
  assert.equal(map.review.at(-1)?.resume, true)
  assert.equal(personalBest(p, trip), 1)
  assert.equal(personalBest(p, resolve(p.active, 4)!), 3)
})

function completed(level: Level, path: number[], extra = 0): Board {
  const state = replay(level, path, extra)!
  assert.ok(won(level, state))
  return { run: { key: level.id, path, extra }, level, state }
}

test('the comparison identifies the first lost opportunity, even before the excess park', () => {
  // Starting with the heart in lane 3 spends the only park allowed for three stars.
  const level = levels[3]
  const path = Array.from('311223311', (n) => Number(n) - 1)
  const pivot = turningPoint(completed(level, path))!
  assert.ok(pivot)
  const before = replay(level, pivot.prefix)!
  const after = replay(level, [...pivot.prefix, pivot.lane])!
  assert.equal(before.parks + solve(level, before)!.parks, level.par)
  assert.ok(after.parks + solve(level, after)!.parks > level.par)
  assert.ok(after.parks <= level.par)
})

test('only the same prefix can trigger the replay cue, never a hint, different run or extra slot', () => {
  const level = levels[0]
  const board = completed(level, Array.from('111232233', (n) => Number(n) - 1))
  const lesson = turningPoint(board)
  assert.deepEqual(lesson, { key: 1, prefix: [0], lane: 0 })
  const run = { ...board.run, path: [0] }
  assert.ok(atTurningPoint(run, lesson))
  for (const change of [{ path: [] }, { path: [1] }, { path: [0, 1] }, { key: 2 }, { extra: 1 }, { tip: 0 }])
    assert.ok(!atTurningPoint({ ...run, ...change }, lesson))
  assert.equal(turningPoint(completed(level, board.run.path, 1)), undefined)
})

test('perfect routes through all fixed stages never suggest a spurious replay cue', () => {
  for (const level of [...levels, ...[island, harbor, frost].flatMap((trip) => trip.stops.map((s) => s.level))]) {
    const path = solve(level, start(level))!.path
    assert.equal(turningPoint(completed(level, path)), undefined)
  }
})
