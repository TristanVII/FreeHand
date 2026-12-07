import type { Point } from "./model.ts"

export type Spring = { dx: number; dy: number; vx: number; vy: number }

function pressure(x: number, y: number) {
  return Math.max(0, 1 - (x * x + y * y) / (100 * 100)) ** 3
}

// Only an approaching pointer adds momentum. A stationary pointer lets the spring return home.
export function spring(s: Spring, x: number, y: number, from: Point | null, to: Point | null, dt: number) {
  if (to && from !== to) {
    let rx = x - to.x
    let ry = y - to.y
    const mx = from ? to.x - from.x : 0
    const my = from ? to.y - from.y : 0
    const travel = mx * mx + my * my
    // Sample the closest pass between frames so fast sweeps don't skip dots.
    if (travel) {
      const t = Math.max(0, Math.min(1, -(rx * mx + ry * my) / travel))
      rx += t * mx
      ry += t * my
    }
    const gain = pressure(rx, ry) - (from ? pressure(x - from.x, y - from.y) : 0)
    if (gain > 0) {
      if (!rx && !ry) {
        rx = mx || (my ? 0 : 1)
        ry = my
      }
      const kick = (940 * gain) / Math.hypot(rx, ry)
      s.vx += rx * kick
      s.vy += ry * kick
    }
  }
  if (!s.dx && !s.dy && !s.vx && !s.vy) return

  // Substeps keep the rebound stable on slow frames and after tab suspension.
  const steps = Math.ceil(Math.min(dt, 0.06) * 120)
  const step = steps ? Math.min(dt, 0.06) / steps : 0
  for (let i = 0; i < steps; i++) {
    s.vx -= (s.dx * 230 + s.vx * 18) * step
    s.vy -= (s.dy * 230 + s.vy * 18) * step
    s.dx += s.vx * step
    s.dy += s.vy * step
  }
  if (Math.abs(s.dx) + Math.abs(s.dy) + Math.abs(s.vx) + Math.abs(s.vy) < 0.02) {
    s.dx = s.dy = s.vx = s.vy = 0
  }
}
