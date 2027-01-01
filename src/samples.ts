// Start and duration in seconds in sound/post.mp3 (gapless decode).
export const cuts = {
  box: [0.05, 0.24],
  paper: [0.34, 0.18],
  tick: [0.57, 0.126],
  score: [0.746, 0.646333],
} as const

export type Cue = keyof typeof cuts | 'finish'

// Leave one slot for dispatch and one for completion. Never cut off a ringing voice.
const ceiling = { tick: 2, box: 4, paper: 4, score: 5, finish: 6 }
const levels = { tick: 0.21, box: 0.34, paper: 0.34, score: 0.26, finish: 0.38 }

export function cue(key: Cue, active: number, lane = 0) {
  if (active >= ceiling[key]) return null
  const [offset, duration] = cuts[key === 'finish' ? 'score' : key]
  const rate = key === 'tick' ? 0.8 : key === 'finish' ? 1.24 : key === 'score' ? 1 : 1 + (lane % 3) * 0.055
  return { offset, duration, rate, level: levels[key] }
}
