// Physics and UI share a fixed 16:9 coordinate system. All time values are seconds.
export const W = 1280, H = 720, FLOOR = 589, DT = 1 / 120
export const TITLE = '空洞骑士3 小王历险记'
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(v, hi))
export const lerp = (a, b, t) => a + (b - a) * t
export const smooth = t => t * t * (3 - 2 * t)
export const toward = (x, target, amount) => x + clamp(target - x, -amount, amount)
export const sign = v => v < 0 ? -1 : 1
export const within = (a, b, r) => Math.abs(a - b) < r
export const dist = (x, y, a, b) => Math.hypot(a - x, b - y)
export function rng(seed) {
  let x = seed >>> 0
  return () => ((x = (Math.imul(x, 1664525) + 1013904223) >>> 0) / 4294967296)
}
export const clock = t => Math.floor(t / 60) + '′' + String(Math.floor(t % 60)).padStart(2, '0') + '″'
export const actions = ['left', 'right', 'up', 'down', 'jump', 'hit', 'dash', 'heal', 'cast', 'talk', 'map', 'pause']
export const empty = Object.freeze({held: {}, pressed: {}, released: {}})
export function readPad(now, previous) {
  const pressed = {}, released = {}
  for (const k of actions) {
    if (now[k] && !previous[k]) pressed[k] = true
    if (!now[k] && previous[k]) released[k] = true
  }
  return { held:now, pressed, released }
}
