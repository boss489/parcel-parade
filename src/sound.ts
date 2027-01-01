import { cue, type Cue } from './samples.ts'

const preference = { sound: 'parcel-parade.audio', music: 'parcel-parade.music' }
type Setting = keyof typeof preference
type Track = 'post' | 'parcelloop'

function initial(key: Setting) {
  try {
    return localStorage.getItem(preference[key]) !== 'off'
  } catch {
    return true
  }
}

// One context per page. Loading never queues a late interaction sound.
class Sound {
  enabled = initial('sound')
  music = initial('music')
  private context?: AudioContext
  private output?: GainNode
  private loop?: GainNode
  private bank?: AudioBuffer
  private requested = new Set<Track>()
  private playing = new Set<AudioBufferSourceNode>()
  private background = false
  private suspendTimer?: number

  unlock() {
    if (!this.enabled || this.background || document.hidden || !window.AudioContext) return
    try {
      if (!this.context || this.context.state === 'closed') {
        const c = new AudioContext({ latencyHint: 'interactive' })
        const master = c.createGain()
        const limit = c.createDynamicsCompressor()
        limit.threshold.value = -10
        limit.ratio.value = 6
        limit.attack.value = 0.003
        master.connect(limit).connect(c.destination)
        this.context = c
        this.output = master
        this.bank = undefined
        this.loop = undefined
        this.requested.clear()
        this.playing.clear()
        c.onstatechange = () => {
          if (this.context === c && c.state !== 'running') this.stopVoices()
        }
      }
      const c = this.context
      if (c.state !== 'running') void c.resume().catch(() => {})
      if (!this.requested.has('post')) void this.load(c, 'post')
      if (this.music && !this.requested.has('parcelloop')) void this.load(c, 'parcelloop')
    } catch {
      // Play stays available without audio support.
    }
  }

  private async load(c: AudioContext, name: Track) {
    this.requested.add(name)
    try {
      const response = await fetch(import.meta.env.BASE_URL + 'sound/' + name + '.mp3')
      if (!response.ok) throw Error('Audio unavailable')
      const buffer = await c.decodeAudioData(await response.arrayBuffer())
      if (this.context !== c || c.state === 'closed') return
      if (name === 'post') {
        this.bank = buffer
        return
      }
      const source = c.createBufferSource()
      source.buffer = buffer
      source.loop = true
      const gain = c.createGain()
      gain.gain.value = 0
      gain.gain.setTargetAtTime(this.music ? 0.21 : 0, c.currentTime, 0.18)
      source.connect(gain).connect(this.output!)
      source.start()
      this.loop = gain
    } catch {
      // A later gesture can retry a transient failure without fetching on every move.
      window.setTimeout(() => {
        if (this.context === c) this.requested.delete(name)
      }, 5000)
    }
  }

  play(key: Cue, lane = 0) {
    const c = this.context
    if (!this.enabled || this.background || document.hidden || c?.state !== 'running') return
    if (!this.bank || !this.output) return
    const clip = cue(key, this.playing.size, lane)
    if (!clip) return
    try {
      this.start(c, this.bank, this.output, clip)
    } catch {
      // Device loss between the state check and start must not interrupt board rendering.
    }
  }

  private start(c: AudioContext, bank: AudioBuffer, output: GainNode, clip: NonNullable<ReturnType<typeof cue>>) {
    const { offset, duration, rate, level } = clip
    const voice = c.createBufferSource()
    const gain = c.createGain()
    voice.buffer = bank
    voice.playbackRate.value = rate
    const now = c.currentTime
    const end = now + duration / rate
    gain.gain.setValueAtTime(0, now)
    gain.gain.linearRampToValueAtTime(level, now + 0.001)
    gain.gain.setValueAtTime(level, end - 0.008)
    gain.gain.linearRampToValueAtTime(0, end)
    voice.connect(gain).connect(output)
    voice.onended = () => {
      this.playing.delete(voice)
      voice.disconnect()
      gain.disconnect()
    }
    voice.start(now, offset, duration)
    this.playing.add(voice)
  }

  toggle(key: Setting) {
    if (key === 'sound') this.enabled = !this.enabled
    else this.music = !this.music
    try {
      const on = key === 'sound' ? this.enabled : this.music
      localStorage.setItem(preference[key], on ? 'on' : 'off')
    } catch {
      // Session only.
    }
    this.sync()
    if (this.enabled && (key === 'sound' || this.music)) this.unlock()
  }

  storageChanged(key: string | null) {
    if (key !== preference.sound && key !== preference.music) return false
    this.enabled = initial('sound')
    this.music = initial('music')
    this.sync()
    return true
  }

  private stopVoices(when = 0) {
    for (const voice of this.playing) voice.stop(when)
    this.playing.clear()
  }

  sync(hidden = document.hidden) {
    this.background = hidden
    const c = this.context
    const master = this.output?.gain
    if (!c || !master || c.state === 'closed') return
    clearTimeout(this.suspendTimer)
    const now = c.currentTime
    if (hidden || !this.enabled) {
      const suspend = () => {
        if (c !== this.context || c.state === 'closed' || (!this.background && this.enabled)) return
        master.setValueAtTime(0, c.currentTime)
        void c.suspend().catch(() => {})
      }
      // A frozen page cannot rely on timers. For an explicit mute, fade before suspending.
      if (hidden || c.state !== 'running') {
        if (!this.music) this.loop?.gain.setValueAtTime(0, now)
        this.stopVoices()
        suspend()
      } else {
        master.setTargetAtTime(0, now, 0.003)
        this.stopVoices(now + 0.02)
        this.suspendTimer = window.setTimeout(suspend, 32)
      }
    } else {
      master.setTargetAtTime(1, now, 0.006)
      this.loop?.gain.setTargetAtTime(this.music ? 0.21 : 0, now, 0.025)
      // Queue resume even if an earlier suspend has yet to settle.
      void c.resume().catch(() => {})
    }
  }
}

export const sound = new Sound()
