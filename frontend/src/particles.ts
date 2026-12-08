import { Application, CanvasSource, Texture, Particle, ParticleContainer } from "pixi.js"
import { random, type Branch, type Point } from "./model.ts"
import { domeDepth, spring } from "./motion.ts"

const radius = 30

// Bake the sphere normals once. The highlight and reflected light stay inside the silhouette.
function orbTexture() {
  const canvas = document.createElement("canvas")
  const width = 64
  canvas.width = canvas.height = width
  const ctx = canvas.getContext("2d")!
  const pixels = ctx.createImageData(width, width)
  for (let i = 0; i < width * width; i++) {
    const x = ((i % width) + 0.5 - width / 2) / radius
    const y = (Math.floor(i / width) + 0.5 - width / 2) / radius
    const r = Math.hypot(x, y)
    if (r >= 1) continue
    const z = Math.sqrt(1 - r * r)
    const diffuse = Math.max(0, 0.77 * z - 0.52 * y - 0.37 * x)
    const glint = Math.max(0, 0.86 * z - 0.41 * y - 0.3 * x) ** 38
    const bounce = Math.max(0, y) * (1 - z) ** 2
    const light = 97 * diffuse + 70 * glint + 94 * bounce
    pixels.data[i * 4] = 148 + light
    pixels.data[i * 4 + 1] = 157 + light * 0.94
    pixels.data[i * 4 + 2] = 174 + light * 0.81
    pixels.data[i * 4 + 3] = 255 * Math.min(1, (1 - r) * radius)
  }
  ctx.putImageData(pixels, 0, 0)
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
    dynamicProperties: { position: true, vertex: true, color: true, rotation: false },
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
      sprite.scaleX = sprite.scaleY = (dot.d * size) / (2 * radius)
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
