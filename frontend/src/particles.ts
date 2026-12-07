import { Application, Texture, Particle, ParticleContainer } from "pixi.js"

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
  function mark(x: number, y: number, d: number, a: number) {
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
    p.tint = 0x192e2a
  }
  return {
    start(w: number, h: number) {
      used = 0
      if (app.screen.width !== w || app.screen.height !== h) app.renderer.resize(w, h)
    },
    mark,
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
