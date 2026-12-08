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
  // Offset the cool, translucent base from the white highlight so there's no circular rim.
  dot.width = dot.height = 64
  const ctx = dot.getContext("2d")!
  const shade = ctx.createRadialGradient(33, 35, 0, 33, 35, 28)
  shade.addColorStop(0, "#787f9894")
  shade.addColorStop(0.55, "#9299ad44")
  shade.addColorStop(1, "#bbc4d300")
  ctx.fillStyle = shade
  ctx.fillRect(0, 0, 64, 64)
  const light = ctx.createRadialGradient(29, 27, 0, 31, 30, 23)
  light.addColorStop(0, "#fff")
  light.addColorStop(0.25, "#ffffffff")
  light.addColorStop(0.53, "#fffcf6a0")
  light.addColorStop(1, "#f8faff00")
  ctx.fillStyle = light
  ctx.fillRect(0, 0, 64, 64)
  const texture = Texture.from(dot)
  const layer = new ParticleContainer({
    dynamicProperties: { position: true, vertex: true, color: true, rotation: false },
  })
  app.stage.addChild(layer)
  function createDot(node: Branch, parent: Branch) {
    const rand = random(node.id)
    const depth = domeDepth(node, parent) * 0.62 + rand() * 0.38
    const grain = 0.63 + rand() ** 2 * 0.8
    // Anchor the drift to map coordinates so it stays with the nodes during zoom and pan.
    const band = node.x * 0.037 + node.y * 0.024 + 1.6 * Math.sin(node.y * 0.044 - node.x * 0.016)
    return {
      x: 0, y: 0, d: 0, alpha: 0, depth, grain, band, phase: rand() * Math.PI * 2,
      dx: 0, dy: 0, vx: 0, vy: 0,
    }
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
      const parallax = reduced ? 0 : (depth - 0.5) * Math.sin(time * 0.63 + dot.band * 0.16)
      sprite.x = x + dot.dx + wave * 0.75 + drift * 0.32 + parallax * 1.6
      sprite.y = y + dot.dy + drift * 0.64 - wave * 0.42 - parallax * 0.7
      const size = dot.grain * (1.04 + depth * 0.72 + field * 0.12)
      sprite.scaleX = sprite.scaleY = dot.d * size / 31
      sprite.alpha = dot.alpha * Math.min(1, 0.68 + depth * 0.44 + field * 0.1)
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
