import type { Point } from "./model.ts"

export type Spring = { dx: number; dy: number; vx: number; vy: number }

// Each group forms a shallow dome. Keep depth in map coordinates so zoom never changes it.
export function domeDepth(node: Point, parent: Point & { size: number }) {
  const x = (node.x - parent.x) / parent.size
  const y = (node.y - parent.y) / parent.size
  return Math.sqrt(Math.max(0, 1 - 4 * (x * x + y * y)))
}

export function orbDiameter(projectedSize: number) {
  return Math.min(16, 1.0 + projectedSize * 0.51)
}

const radius = 120

export function spring(s: Spring, x: number, y: number, from: Point | null, to: Point | null, dt: number) {
  let pushX = 0
  let pushY = 0
  if (to) {
    let rx = x - to.x
    let ry = y - to.y
    // Sample the closest pass between frames so fast sweeps don't skip dots.
    if (from && from !== to) {
      const mx = to.x - from.x
      const my = to.y - from.y
      const travel = mx * mx + my * my
      if (travel > 0) {
        const t = Math.max(0, Math.min(1, -(rx * mx + ry * my) / travel))
        rx += t * mx
        ry += t * my
      }
    }
    const distance = Math.sqrt(rx * rx + ry * ry)
    if (distance < radius) {
      // The resting position sets the clearance. The displaced direction lets dots slide around the pointer.
      const offset = 38 * (1 - distance / radius) ** 2
      // Limit carry so a dot cannot stay trapped on the wrong side after a direct crossing.
      const carry = Math.min(1, (distance * 0.8) / (Math.hypot(s.dx, s.dy) || 1))
      const dx = rx + carry * s.dx
      const dy = ry + carry * s.dy
      const length = Math.hypot(dx, dy)
      pushX = length ? (dx / length) * offset : offset
      pushY = length ? (dy / length) * offset : 0
    }
  }
  if (!pushX && !pushY && !s.dx && !s.dy && !s.vx && !s.vy) return

  // A faster outward response keeps the cursor clear. The return is softer.
  const pushing = pushX !== 0 || pushY !== 0
  const stiffness = pushing ? 580 : 210
  const damping = pushing ? 38 : 21
  const elapsed = Math.min(dt, 0.06)
  const steps = Math.ceil(elapsed * 120)
  const step = steps ? elapsed / steps : 0
  for (let i = 0; i < steps; i++) {
    s.vx += ((pushX - s.dx) * stiffness - s.vx * damping) * step
    s.vy += ((pushY - s.dy) * stiffness - s.vy * damping) * step
    s.dx += s.vx * step
    s.dy += s.vy * step
  }
  if (!pushing && Math.abs(s.dx) + Math.abs(s.dy) + Math.abs(s.vx) + Math.abs(s.vy) < 0.02) {
    s.dx = s.dy = s.vx = s.vy = 0
  }
}
