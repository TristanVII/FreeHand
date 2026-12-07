import { Application, Texture, Particle, ParticleContainer } from "pixi.js"
import { random, type Branch } from "./model.ts"

export async function particles(host: HTMLElement) {
  const app = new Application()
  await app.init({
    backgroundAlpha: 0,
    autoStart: false,
    resolution: Math.min(2, Math.max(1, 3200 / innerWidth)),
    autoDensity: true,
    antialias: true,
    resizeTo: undefined,
  })
  host.prepend(app.canvas)
  const dot = document.createElement("canvas")
  dot.width = dot.height = 24
  const ctx = dot.getContext("2d")!
  ctx.fillStyle = "#fff"
  ctx.beginPath()
  ctx.arc(12, 12, 11, 0, Math.PI * 2)
  ctx.fill()
  const texture = Texture.from(dot)
  const layer = new ParticleContainer({
    dynamicProperties: { position: true, vertex: true, color: true, rotation: false },
  })
  app.stage.addChild(layer)
  const pool: Particle[] = []
  let used = 0
  function point(x: number, y: number, d: number, a: number, accent = false) {
    let p = pool[used]
    if (!p) {
      p = new Particle({ texture, anchorX: 0.5, anchorY: 0.5 })
      pool.push(p)
      layer.addParticle(p)
    }
    used++
    p.x = x
    p.y = y
    p.scaleX = p.scaleY = d / 22
    p.alpha = a
    p.tint = accent ? 0x038c7a : 0x192e2a
  }
  // The same seed keeps the islands fixed through edits and camera changes.
  const cache = new WeakMap<Branch, Float32Array>()
  function cloud(b: Branch) {
    const existing = cache.get(b)
    if (existing) return existing
    const rand = random(b.id)
    const count = Math.min(11000, Math.round(180 + Math.sqrt(b.count) * 74 + b.count * 2.1))
    const pts = new Float32Array(count * 5)
    const phase = rand() * 6.28,
      tilt = (rand() - 0.5) * 0.74
    const knots = Array.from({ length: 14 }, (_, i) => {
      const t = phase + i * 2.4,
        r = i === 0 ? 0 : Math.sqrt(rand()) * 0.39
      return [Math.cos(t) * r, Math.sin(t) * r * 0.64, 0.045 + rand() * 0.112, rand() * Math.PI]
    })
    for (let i = 0; i < pts.length; i += 5) {
      const [cx, cy, w, angle] = knots[Math.floor(rand() ** 1.32 * knots.length)]
      const t = rand() * Math.PI * 2
      const r = Math.sqrt(-2 * Math.log(0.0001 + rand() * 0.9998)) * w
      const u = Math.cos(t) * r,
        v = Math.sin(t) * r * 0.39
      let x = cx + u * Math.cos(angle) - v * Math.sin(angle)
      let y = cy + u * Math.sin(angle) + v * Math.cos(angle)
      const warp = (a: number, b: number) =>
        0.062 * Math.sin(12 * a + 4 * b + phase) +
        0.028 * Math.sin(24 * b - 9 * a) +
        0.009 * Math.sin(55 * a + 21 * b)
      x += warp(y, x)
      y += warp(x, -y) * 0.84
      const s = rand() < 0.045 ? 1.35 : 0.91
      pts[i] = (x * Math.cos(tilt) - y * Math.sin(tilt)) * s
      pts[i + 1] = (x * Math.sin(tilt) + y * Math.cos(tilt)) * s
      pts[i + 2] = 1.04 + rand() * 1.41
      pts[i + 3] = (0.39 + rand() * 0.61) * Math.min(1, 0.24 / (r + 0.01))
      pts[i + 4] = rand()
    }
    cache.set(b, pts)
    return pts
  }
  return {
    start(w: number, h: number) {
      used = 0
      if (app.screen.width !== w || app.screen.height !== h) app.renderer.resize(w, h)
    },
    draw(b: Branch, x: number, y: number, size: number, alpha: number) {
      if (alpha < 0.005 || x < -size || y < -size || x > innerWidth + size || y > innerHeight + size) return
      const pts = cloud(b),
        width = app.screen.width,
        height = app.screen.height
      const scale = Math.min(1.28, Math.max(0.86, size / 335))
      for (let i = 0; i < pts.length; i += 5) {
        const px = x + pts[i] * size,
          py = y + pts[i + 1] * size
        if (px < 0 || py < 0 || px > width || py > height) continue
        point(px, py, pts[i + 2] * scale, pts[i + 3] * alpha, pts[i + 4] < 0.024)
      }
    },
    mark(x: number, y: number, size: number, alpha: number) {
      point(x, y, size, alpha)
    },
    end() {
      for (let i = used; i < pool.length; i++) pool[i].alpha = 0
      app.render()
    },
    dispose() {
      app.destroy(true, { children: true })
      texture.destroy(true)
    },
  }
}
