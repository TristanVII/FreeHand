import { Application, CanvasSource, Texture, Particle, ParticleContainer } from "pixi.js"
import { random, type Branch, type Point } from "./model.ts"
import { domeDepth, spring } from "./motion.ts"

const radius = 60

// Keep the color soft inside a defined silhouette, even when the map scales down.
function orbTexture() {
  const canvas = document.createElement("canvas")
  canvas.width = canvas.height = 128
  const ctx = canvas.getContext("2d")!
  ctx.translate(64, 64)
  ctx.scale(radius, radius)
  ctx.beginPath()
  ctx.moveTo(-1, -0.08)
  ctx.bezierCurveTo(-1.04, -0.67, -0.44, -1.04, 0.08, -0.98)
  ctx.bezierCurveTo(0.68, -0.94, 1.04, -0.58, 0.99, 0.03)
  ctx.bezierCurveTo(0.96, 0.7, 0.51, 1.06, -0.03, 0.98)
  ctx.bezierCurveTo(-0.6, 0.92, -0.96, 0.51, -1, -0.08)
  ctx.clip()
  ctx.fillStyle = "#a0a9aeac"
  ctx.fillRect(-1, -1, 2, 2)

  function wash(x: number, y: number, spread: number, color: string) {
    const gradient = ctx.createRadialGradient(x, y, 0, x, y, spread)
    gradient.addColorStop(0, color)
    gradient.addColorStop(1, color.slice(0, 7) + "00")
    ctx.fillStyle = gradient
    ctx.fillRect(-1, -1, 2, 2)
  }
  wash(-0.38, -0.43, 1.32, "#f8faf6dc")
  wash(-0.38, 0.05, 0.66, "#94efd4e8")
  wash(0.34, 0.32, 0.62, "#a8d1ffed")
  wash(0.02, 0.63, 0.41, "#ffc0d7e8")
  wash(0.32, -0.49, 0.52, "#c5b7f7e0")
  wash(-0.05, -0.71, 0.52, "#ffd0bde6")
  wash(0.1, -0.53, 0.35, "#fff4f8cf")
  wash(-0.03, -0.06, 0.56, "#c9f5ffcc")
  const source = new CanvasSource({ resource: canvas, autoGenerateMipmaps: true, mipmapFilter: "nearest" })
  return new Texture({ source })
}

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
  const texture = orbTexture()
  const layer = new ParticleContainer({
    dynamicProperties: { position: true, vertex: true, color: true, rotation: true },
  })
  app.stage.addChild(layer)
  function createDot(node: Branch, parent: Branch) {
    const rand = random(node.id)
    const depth = domeDepth(node, parent) * 0.62 + rand() * 0.38
    const grain = 0.8 + rand() ** 2 * 0.55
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
      sprite.scaleX = (dot.d * size) / (2 * radius)
      sprite.scaleY = sprite.scaleX * (0.76 + depth * 0.14 + drift * 0.025)
      sprite.rotation = (phase - Math.PI) * 0.13 + wave * 0.09
      sprite.alpha = dot.alpha * Math.min(1, 0.86 + depth * 0.22 + field * 0.1)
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
