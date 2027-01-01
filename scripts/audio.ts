import assert from 'node:assert/strict'
import type { Page } from 'playwright'
import { cuts } from '../src/samples.ts'

type Probe = {
  context?: AudioContext
  bank?: boolean
  peak: number
  loops: number
  seam: number
  voices: number
  clips: { offset: number; rate: number; delay: number }[]
}

declare global {
  interface Window {
    audioProbe: Probe
  }
}

// Observe the real graph in the disposable browser. Do not replace decoding or playback.
export function observeAudio() {
  const probe: Probe = { peak: 0, loops: 0, seam: 0, voices: 0, clips: [] }
  window.audioProbe = probe
  const decode = AudioContext.prototype.decodeAudioData
  AudioContext.prototype.decodeAudioData = async function (...args) {
    const buffer = await decode.apply(this, args)
    if (buffer.duration < 2) probe.bank = true
    return buffer
  }
  const compressor = AudioContext.prototype.createDynamicsCompressor
  AudioContext.prototype.createDynamicsCompressor = function () {
    probe.context = this
    const node = compressor.call(this)
    const analyser = this.createAnalyser()
    node.connect(analyser)
    const data = new Float32Array(analyser.fftSize)
    const timer = setInterval(() => {
      if (this.state === 'closed') clearInterval(timer)
      if (this.state === 'running') {
        analyser.getFloatTimeDomainData(data)
        for (const sample of data) probe.peak = Math.max(probe.peak, Math.abs(sample))
      }
    }, 16)
    return node
  }
  const start = AudioBufferSourceNode.prototype.start
  AudioBufferSourceNode.prototype.start = function (when = 0, offset = 0, duration?: number) {
    const buffer = this.buffer!
    if (this.loop) {
      if (Math.abs(buffer.duration - 32) > 0.001) throw Error('Unexpected loop length')
      for (let i = 0; i < buffer.numberOfChannels; i++) {
        const data = buffer.getChannelData(i)
        probe.seam = Math.max(probe.seam, Math.abs(data[0] - data[data.length - 1]))
      }
      probe.loops++
    } else {
      if (!duration || offset + duration > buffer.duration) throw Error('Cut outside bank')
      probe.clips.push({ offset, rate: this.playbackRate.value, delay: when - this.context.currentTime })
      probe.voices++
      this.addEventListener('ended', () => probe.voices--)
    }
    start.call(this, when, offset, duration)
  }
}

export async function checkAudio(
  page: Page,
  tap: (key: string) => Promise<void>,
  screen: (key: string, targets: string[]) => Promise<void>,
) {
  const requests: string[] = []
  page.on('request', (req) => {
    if (req.url().endsWith('.mp3')) requests.push(new URL(req.url()).pathname)
  })
  const copies = () =>
    page.evaluate(() => ['parcel-parade:save', 'parcel-parade:backup'].map((k) => localStorage.getItem(k)))
  const state = (expected: AudioContextState) =>
    page.waitForFunction((s) => window.audioProbe.context?.state === s, expected)

  await page.addInitScript(observeAudio)
  await page.reload()
  await tap('sound')
  await page.reload()
  assert.equal(await page.locator('[data-act="sound"]').getAttribute('aria-label'), '게임 소리 켜기')
  await tap('start')
  await tap('lane:0')
  await screen('muted-320', ['sound', 'home', 'restart', 'help'])
  assert.equal(await page.evaluate(() => !!window.audioProbe.context), false)
  assert.deepEqual(requests, [])
  const saved = await copies()
  assert.ok(saved[0] && saved[0] === saved[1])
  await tap('home')
  await tap('settings')
  await tap('music')
  await tap('sound')
  await state('running')
  await screen('effects-only-320', ['sound', 'music', 'motion', 'haptics'])
  assert.deepEqual(await copies(), saved)
  await page.reload()
  await tap('start')
  assert.deepEqual(await copies(), saved)
  await state('running')
  await page.waitForFunction(() => window.audioProbe.bank)
  await tap('lane:0') // Park a water drop.
  await page.waitForFunction(() => window.audioProbe.peak > 0.01)
  await tap('lane:0') // Fill the second slot.
  await tap('lane:1')
  await page.waitForFunction(() => window.audioProbe.voices === 0)
  await tap('lane:1') // Cannot park a third item.
  const effects = await page.evaluate(() => window.audioProbe.clips.map((c) => c.offset))
  assert.deepEqual(effects, [cuts.paper[0], cuts.paper[0], cuts.box[0], cuts.tick[0]])
  assert.ok(requests.every((path) => path === '/parcel-parade/sound/post.mp3'))
  const beforeMute = await copies()
  await tap('sound')
  await state('suspended')
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow')))
  await state('suspended')
  await tap('sound')
  await state('running')
  await page.waitForFunction(() => window.audioProbe.voices === 0)
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pagehide')))
  await state('suspended')
  await page.evaluate(() => window.dispatchEvent(new PageTransitionEvent('pageshow')))
  await state('running')
  assert.deepEqual(await copies(), beforeMute)

  await page.evaluate(() => window.audioProbe.context!.suspend())
  await tap('lane:2')
  await state('running')
  await tap('home')
  await tap('settings')
  await tap('music')
  await page.waitForFunction(() => window.audioProbe.loops === 1)
  await tap('home')
  await tap('start')
  await tap('restart')
  await tap('retry')
  await page.waitForFunction(() => window.audioProbe.voices === 0)
  await page.evaluate(() => (window.audioProbe.peak = 0))
  await page.waitForFunction(() => window.audioProbe.peak > 0.01)
  assert.equal(requests.filter((p) => p === '/parcel-parade/sound/parcelloop.mp3').length, 1)
  for (const lane of [0, 1, 2, 0, 1, 2, 0, 1, 2]) await tap('lane:' + lane)
  await page.locator('.prize').waitFor()
  await page.waitForFunction(() => window.audioProbe.voices === 0)
  const { clips, peak, seam, loops } = await page.evaluate(() => {
    const { clips, peak, seam, loops } = window.audioProbe
    return { clips, peak, seam, loops }
  })
  assert.equal(loops, 1)
  assert.ok(seam < 0.001 && peak > 0.05 && peak < 1)
  assert.ok(clips.every((c) => c.delay < 0.001))
  assert.ok(clips.some((c) => c.offset === cuts.score[0] && c.rate === 1))
  assert.ok(clips.at(-1)!.offset === cuts.score[0] && clips.at(-1)!.rate > 1.2)

  // Synchronous overload is deliberately separate from, and excluded from, the touch count.
  await tap('retry')
  const burst = await page.evaluate(() => {
    window.audioProbe.clips.length = 0
    for (const lane of [0, 1, 2, 0, 1, 2, 0, 1, 2])
      document.querySelector<HTMLButtonElement>(`[data-act="lane:${lane}"]`)!.click()
    return window.audioProbe.clips
  })
  assert.equal(burst.length, 6)
  assert.ok(burst.at(-1)!.rate > 1.2)
  await page.waitForFunction(() => window.audioProbe.voices === 0)
  console.log(`✓ Audio: 4 cuts, finish retained, mute/reload, interruption, peak ${peak.toFixed(4)}, seam ${seam.toFixed(6)}`)

  // Recreate a closed device while the effects request is still in flight.
  await tap('retry')
  await page.evaluate(async () => {
    await window.audioProbe.context!.close()
    window.audioProbe.bank = false
    window.audioProbe.clips.length = 0
  })
  let release!: () => void
  const pending = new Promise<void>((resolve) => (release = resolve))
  await page.route(
    '**/sound/post.mp3',
    async (route) => {
      await pending
      await route.continue()
    },
    { times: 1 },
  )
  try {
    await tap('lane:0')
    await page.waitForFunction(() => window.audioProbe.loops === 2)
    assert.deepEqual(JSON.parse((await copies())[0]!).progress.active.path, [0])
    await tap('sound')
    await state('suspended')
  } finally {
    release()
  }
  await page.waitForFunction(() => window.audioProbe.bank)
  await tap('sound')
  await state('running')
  await tap('lane:1')
  const after = await page.evaluate(() => window.audioProbe.clips)
  assert.equal(after.length, 1)
  assert.ok(Math.abs(after[0].rate - 1.055) < 0.001)
  console.log('✓ Closed context recreated, move saved during delayed decode, no stale cue on unmute')
}
