// Short, non-musical Web Audio gestures. Each layer is a sweep or filtered air.
// [source, start Hz, end Hz, peak gain, duration ms, delay ms, attack ms]
type Layer = ['air' | 'triangle' | 'sine', number, number, number, number, number?, number?]
type Effect = [cooldownMs: number, ...layers: Layer[]]

const effects: Record<string, Effect> = {
  tap: [55, ['sine', 800, 485, .095, 58], ['air', 2800, 1500, .11, 38]],
  water: [75,
    ['triangle', 360, 162, .105, 113], ['air', 1470, 620, .30, 176, 4, 13],
    ['sine', 530, 985, .065, 99, 27, 6]],
  volt: [70,
    ['triangle', 445, 176, .11, 105], ['air', 3750, 1050, .24, 94],
    ['air', 2900, 1510, .14, 64, 39], ['sine', 1420, 640, .042, 69, 9]],
  full: [200,
    ['air', 730, 2320, .13, 239, 0, 91], ['sine', 1120, 1250, .075, 316, 61, 12],
    ['sine', 1840, 1790, .024, 208, 65, 8]],
  release: [100,
    ['triangle', 268, 68, .19, 241], ['air', 3000, 510, .44, 297, 0, 16],
    ['sine', 780, 210, .07, 175, 1, 4]],
  recall: [125,
    ['air', 340, 2540, .33, 365, 0, 170], ['sine', 208, 755, .075, 282, 0, 149],
    ['air', 2110, 470, .17, 155, 172, 10]],
  spark: [86,
    ['air', 3230, 1700, .22, 75], ['air', 2360, 940, .15, 77, 35],
    ['triangle', 930, 360, .06, 67]],
  hurt: [132,
    ['triangle', 228, 61, .19, 194], ['air', 1090, 340, .38, 171]],
  dash: [100,
    ['air', 530, 1860, .23, 186, 0, 43], ['air', 1550, 350, .28, 191, 41, 18]],
  kill: [73,
    ['sine', 282, 87, .125, 149], ['air', 1660, 475, .29, 179],
    ['sine', 720, 1325, .045, 114, 32, 13]],
  wave: [325,
    ['air', 220, 1030, .31, 390, 0, 85], ['triangle', 165, 76, .138, 380, 20, 16]],
  // The fan opens, then three volleys follow at 0.45, 0.62 and 0.79 s.
  ultimate: [1050,
    ['air', 390, 2650, .29, 594, 0, 365], ['sine', 270, 1290, .072, 537, 0, 345],
    ['air', 2790, 600, .38, 212, 450, 10], ['triangle', 272, 86, .13, 168, 450],
    ['air', 2790, 600, .42, 245, 620, 10], ['triangle', 272, 86, .15, 183, 620],
    ['air', 2790, 470, .46, 370, 790, 10], ['triangle', 272, 65, .18, 355, 790]],
  win: [600,
    ['air', 480, 2900, .23, 731, 0, 155], ['sine', 1180, 1210, .071, 879, 129, 13],
    ['sine', 1890, 1870, .027, 620, 132, 9]],
  loss: [600,
    ['air', 1300, 190, .34, 660, 0, 42], ['triangle', 218, 64, .133, 685, 0, 31]]
}

type Mixer = { ctx: AudioContext, bus: GainNode, air: AudioBuffer }
let mixer: Mixer | undefined
let enabled = true
const next = new Map<string, number>()
const volume = .46

// Called from a pointer or keyboard event, never from the rendering loop.
export function unlockSound(): void {
  if (!enabled || typeof window === 'undefined') return
  try {
    if (!mixer || mixer.ctx.state === 'closed') {
      const Audio = window.AudioContext ||
        (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!Audio) return
      const ctx = new Audio()
      const bus = ctx.createGain()
      const soft = ctx.createBiquadFilter()
      const limiter = ctx.createDynamicsCompressor()
      bus.gain.value = volume
      soft.type = 'lowpass'
      soft.frequency.value = 5700
      soft.Q.value = -.5
      limiter.threshold.value = -18
      limiter.knee.value = 9
      limiter.ratio.value = 6
      limiter.attack.value = .003
      limiter.release.value = .12
      bus.connect(soft).connect(limiter).connect(ctx.destination)
      // One shared noise sample, independent start offsets for overlapping shots.
      const air = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
      const data = air.getChannelData(0)
      let seed = 14591
      for (let i = 0; i < data.length; i++) {
        seed = (seed * 16807) % 2147483647
        data[i] = seed / 1073741824 - 1
      }
      next.clear()
      mixer = { ctx, bus, air }
    }
    if (mixer.ctx.state !== 'running') void mixer.ctx.resume().catch(() => {})
  } catch { /* No audio device or a locked WebView should not block the game. */ }
}

export function enableSound(on: boolean): void {
  enabled = on
  if (!mixer || mixer.ctx.state === 'closed') return
  const { ctx, bus } = mixer
  bus.gain.setTargetAtTime(on ? volume : 0, ctx.currentTime, .006)
  if (!on) next.clear()
}

function render({ ctx, bus, air }: Mixer, now: number,
  [kind, from, to, level, duration, delay = 0, attack = 2]: Layer): void {
  const start = now + delay / 1000
  const stop = start + duration / 1000
  const peak = start + attack / 1000
  const env = ctx.createGain()
  env.gain.setValueAtTime(0, start)
  env.gain.linearRampToValueAtTime(level, peak)
  env.gain.exponentialRampToValueAtTime(level * .009, stop - .005)
  env.gain.linearRampToValueAtTime(0, stop)
  env.connect(bus)

  if (kind === 'air') {
    const src = ctx.createBufferSource()
    const band = ctx.createBiquadFilter()
    src.buffer = air
    band.type = 'bandpass'
    band.Q.value = .84
    band.frequency.setValueAtTime(from, start)
    band.frequency.exponentialRampToValueAtTime(to, stop)
    src.connect(band).connect(env)
    src.start(start, (start * 1.618) % .21)
    src.stop(stop)
  } else {
    const src = ctx.createOscillator()
    src.type = kind
    src.frequency.setValueAtTime(from, start)
    src.frequency.exponentialRampToValueAtTime(to, stop)
    src.connect(env)
    src.start(start)
    src.stop(stop)
  }
}

export function playSound(name: string): void {
  if (!enabled || !mixer || mixer.ctx.state === 'closed' ||
    !Object.prototype.hasOwnProperty.call(effects, name)) return
  const now = mixer.ctx.currentTime
  if ((next.get(name) || 0) > now) return
  const effect = effects[name]
  next.set(name, now + effect[0] / 1000)
  for (let i = 1; i < effect.length; i++) render(mixer, now + .004, effect[i] as Layer)
}
