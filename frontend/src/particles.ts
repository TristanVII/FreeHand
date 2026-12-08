import { Application, Texture, Particle, ParticleContainer } from "pixi.js"
import { random, type Branch, type Point } from "./model.ts"
import { domeDepth, spring } from "./motion.ts"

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
  // Bake the light and shadow once so every point still draws in the same particle batch.
  dot.width = dot.height = 64
  const ctx = dot.getContext("2d")!
  const pearl = ctx.createRadialGradient(27, 26, 2, 32, 32, 17)
  pearl.addColorStop(0, "#ffffff")
  pearl.addColorStop(0.56, "#ffffff")
  pearl.addColorStop(0.82, "#edf0f5")
  pearl.addColorStop(0.95, "#b5bec9")
  pearl.addColorStop(1, "#eef0f4")
  ctx.shadowColor = "rgba(31, 40, 55, 0.68)"
  ctx.shadowBlur = 8
  ctx.shadowOffsetY = 5
  ctx.fillStyle = pearl
  ctx.beginPath()
  ctx.arc(32, 32, 17, 0, 2 * Math.PI)
  ctx.fill()
  const texture = Texture.from(dot)
  const layer = new ParticleContainer({
    dynamicProperties: { position: true, vertex: true, color: true, rotation: false },
  })
  app.stage.addChild(layer)
  function createDot(node: Branch, parent: Branch) {
    const rand = random(node.id)
    const depth = domeDepth(node, parent) * 0.62 + rand() * 0.38
    // Anchor the light to map coordinates so it stays with the nodes during zoom and pan.
    const band = node.x * 0.037 + node.y * 0.024 + 1.6 * Math.sin(node.y * 0.044 - node.x * 0.016)
    return { x: 0, y: 0, d: 0, alpha: 0, depth, band, phase: rand() * Math.PI * 2, dx: 0, dy: 0, vx: 0, vy: 0 }
  }
  // Culling changes draw order. Only sprites can be reused by index, springs belong to their nodes.
  const states = new WeakMap<Branch, ReturnType<typeof createDot>>()
  const visible: ReturnType<typeof createDot>[] = []
  const sprites: Particle[] = []
  let previous: Point | null = null
  function mark(node: Branch, parent: Branch, x: number, y: number, d: number, alpha: number) {
    let dot = states.get(node)
    if (!dot) {
      dot = createDot(node, parent)
      states.set(node, dot)
    }
    if (visible.length === sprites.length) {
      const sprite = new Particle({ texture, anchorX: 0.5, anchorY: 0.5 })
      layer.addParticle(sprite)
      sprites.push(sprite)
    }
    visible.push(dot)
    dot.x = x
    dot.y = y
    dot.d = d
    dot.alpha = alpha
  }

  // Reuse the projected positions between camera changes. Idle motion never updates React or the layout.
  function draw(now: number, dt: number, cursor: Point | null, reduced: boolean) {
    const time = now * 0.001
    for (let i = 0; i < visible.length; i++) {
      const dot = visible[i]
      const sprite = sprites[i]
      const { x, y, depth, phase } = dot
      if (reduced) dot.dx = dot.dy = dot.vx = dot.vy = 0
      else spring(dot, x, y, previous, cursor, dt)
      const field = Math.min(1, (dot.dx * dot.dx + dot.dy * dot.dy) / 900)
      const wave = reduced ? 0 : Math.sin(dot.band - time * 1.15 + phase * 0.14)
      const drift = reduced ? 0 : Math.sin(time * 1.24 + phase)
      const pulse = wave * 0.65 + drift * 0.35
      const parallax = reduced ? 0 : (depth - 0.5) * Math.sin(time * 0.63 + dot.band * 0.16)
      sprite.x = x + dot.dx + wave * 0.75 + drift * 0.32 + parallax * 1.6
      sprite.y = y + dot.dy + drift * 0.64 - wave * 0.42 - parallax * 0.7
      const size = 0.93 + depth * 0.68 + pulse * 0.06 + field * 0.12
      sprite.scaleX = sprite.scaleY = dot.d * size / 34
      sprite.alpha = dot.alpha * Math.min(1, 0.86 + depth * 0.22 + pulse * 0.04 + field * 0.1)
    }
    previous = cursor
    app.render()
  }
  return {
    start(w: number, h: number) {
      visible.length = 0
      if (app.screen.width !== w || app.screen.height !== h) app.renderer.resize(w, h)
    },
    mark,
    draw,
    end() {
      for (let i = visible.length; i < sprites.length; i++) sprites[i].alpha = 0
      return visible.length
    },
    dispose() {
      app.destroy(true, { children: true })
      texture.destroy(true)
    },
  }
}
