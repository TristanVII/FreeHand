import { Application, Texture, Particle, ParticleContainer } from "pixi.js"
import { random, type Branch, type Point } from "./model.ts"
import { pulseTint, spring } from "./motion.ts"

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
  // Share one soft ring across the entire map, including the bloom outside its rim.
  dot.width = dot.height = 64
  const ctx = dot.getContext("2d")!
  const ring = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
  ring.addColorStop(0, "#343434ff")
  ring.addColorStop(0.12, "#555555cc")
  ring.addColorStop(0.22, "#ffffff88")
  ring.addColorStop(0.31, "#ffffffff")
  ring.addColorStop(0.38, "#ffffffed")
  ring.addColorStop(0.45, "#ffffff36")
  ring.addColorStop(0.65, "#ffffff0d")
  ring.addColorStop(1, "#ffffff00")
  ctx.fillStyle = ring
  ctx.fillRect(0, 0, 64, 64)
  const texture = Texture.from(dot)
  const layer = new ParticleContainer({
    dynamicProperties: { position: true, vertex: true, color: true, rotation: false },
  })
  app.stage.addChild(layer)
  function createDot(node: Branch) {
    const rand = random(node.id)
    const weight = rand()
    // Anchor the light to map coordinates so it stays with the nodes during zoom and pan.
    const band = node.x * 0.037 + node.y * 0.024 + 1.6 * Math.sin(node.y * 0.044 - node.x * 0.016)
    return { x: 0, y: 0, d: 0, alpha: 0, weight, band, phase: rand() * Math.PI * 2, dx: 0, dy: 0, vx: 0, vy: 0 }
  }
  // Culling changes draw order. Only sprites can be reused by index, springs belong to their nodes.
  const states = new WeakMap<Branch, ReturnType<typeof createDot>>()
  const visible: ReturnType<typeof createDot>[] = []
  const sprites: Particle[] = []
  let previous: Point | null = null
  function mark(node: Branch, x: number, y: number, d: number, alpha: number) {
    let dot = states.get(node)
    if (!dot) {
      dot = createDot(node)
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
      const { x, y, weight, phase } = dot
      if (reduced) dot.dx = dot.dy = dot.vx = dot.vy = 0
      else spring(dot, x, y, previous, cursor, dt)
      const field = Math.min(1, (dot.dx * dot.dx + dot.dy * dot.dy) / 900)
      const light = Math.sin(dot.band - (reduced ? 0 : time * 1.15) + phase * 0.14)
      const wave = reduced ? 0 : light
      const drift = reduced ? 0 : Math.sin(time * 1.24 + phase)
      const pulse = wave * 0.65 + drift * 0.35
      sprite.x = x + dot.dx + wave * 0.84 + drift * 0.36
      sprite.y = y + dot.dy + drift * 0.75 - wave * 0.49
      const glow = Math.max(field, Math.max(0, light) ** 3)
      const size = 0.94 + weight * 0.44 + pulse * 0.09 + glow * 0.24
      sprite.scaleX = sprite.scaleY = dot.d * size / 25
      sprite.alpha = dot.alpha * Math.min(1, 0.76 + weight * 0.22 + glow * 0.24)
      sprite.tint = pulseTint(glow)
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
