import assert from 'node:assert/strict'
import test from 'node:test'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { cue, cuts, type Cue } from '../src/samples.ts'

test('Pages serves the original Sound candidate assets from the public directory', () => {
  const files = {
    post: '9280cedd5021994006d2e4dbfc186d6ee4d579ad99bef830b376366bd5518663',
    parcelloop: '9e32470081ca48e4a1fcc5e5ad5f035f5abc499e03da2924d0e5993349dfc1e1',
  }
  for (const [name, hash] of Object.entries(files)) {
    const asset = readFileSync(new URL(`../public/sound/${name}.mp3`, import.meta.url))
    assert.equal(createHash('sha256').update(asset).digest('hex'), hash)
  }
})

test('cue windows fit the bank and leave room for short fades at every lane pitch', () => {
  let end = 0
  for (const [start, duration] of Object.values(cuts)) {
    assert.ok(start >= end)
    end = start + duration
  }
  assert.ok(end < 46155 / 32000)
  for (const key of ['box', 'paper', 'tick', 'score', 'finish'] as const) {
    for (let lane = 0; lane < 4; lane++) {
      const clip = cue(key, 0, lane)!
      assert.ok(clip.duration / clip.rate > 0.009)
      assert.ok(clip.level > 0 && clip.level < 1)
    }
  }
  assert.equal(cue('score', 0)?.offset, cue('finish', 0)?.offset)
  assert.ok(cue('finish', 0)!.rate > cue('score', 0)!.rate)
})

test('blocked taps and handling cannot crowd out dispatch or completion in a burst', () => {
  const accepted: Cue[] = []
  function request(key: Cue) {
    if (cue(key, accepted.length)) accepted.push(key)
  }
  for (let i = 0; i < 36; i++) request('tick')
  for (let i = 0; i < 36; i++) request(i % 2 ? 'paper' : 'box')
  request('score')
  request('box')
  request('score')
  request('finish')
  request('finish')
  assert.deepEqual(accepted, ['tick', 'tick', 'box', 'paper', 'score', 'finish'])
})
