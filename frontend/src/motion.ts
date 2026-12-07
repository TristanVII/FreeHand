import type { Point } from "./model.ts"

export type Spring = { dx: number; dy: number; vx: number; vy: number }

// Measure from the resting position so the pointer never chases a displaced dot.
export function spring(s: Spring, x: number, y: number, cursor: Point | null, dt: number) {
  const rx = cursor ? x - cursor.x : 0
  const ry = cursor ? y - cursor.y : 0
  const distance = rx * rx + ry * ry
  const field = cursor && distance < 12100 ? (1 - distance / 12100) ** 3 : 0
  if (!field && !s.dx && !s.dy && !s.vx && !s.vy) return

  const force = (field * 19) / Math.sqrt(100 + distance)
  // Substeps keep the rebound stable on slow frames and after tab suspension.
  const steps = Math.ceil(Math.min(dt, 0.06) * 120)
  const step = steps ? Math.min(dt, 0.06) / steps : 0
  for (let i = 0; i < steps; i++) {
    s.vx += ((rx * force - s.dx) * 380 - s.vx * 21) * step
    s.vy += ((ry * force - s.dy) * 380 - s.vy * 21) * step
    s.dx += s.vx * step
    s.dy += s.vy * step
  }
  if (!field && Math.abs(s.dx) + Math.abs(s.dy) + Math.abs(s.vx) + Math.abs(s.vy) < 0.02) {
    s.dx = s.dy = s.vx = s.vy = 0
  }
}
