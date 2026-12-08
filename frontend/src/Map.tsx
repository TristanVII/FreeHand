import { useEffect, useRef, useState, useLayoutEffect } from "react"
import { BookOpen, Shapes, Lightbulb, Layers3, UserRound, Orbit, Folder, FileText, Image } from "lucide-react"
import { type Branch, type Point, root } from "./model.ts"
import { blend, cardLimit, curveCard, fit, project, uncurveCard, zoomAt, zoomLimit, type Camera } from "./camera.ts"
import { QuietButton } from "./Buttons.tsx"
import { particles } from "./particles.ts"

const icons = [Orbit, Lightbulb, Shapes, Layers3, UserRound, BookOpen]
export function Icon({ node: b }: { node: Branch }) {
  const Glyph =
    b.kind === "image" ? Image : b.kind === "note" ? FileText : (icons[Number(b.id.slice(1))] ?? Folder)
  return <Glyph size={16} strokeWidth={1.75} />
}
type Marker = { curve?: number; b: Branch; x: number; y: number; opacity: number; size: number }
type Props = {
  home: Branch
  focus: Branch
  revision: number
  locate?: Branch
  open: (b: Branch) => void
  menu: (b: Branch) => void
  onZoom: (percent: number, b: Branch) => void
  api: { current: ((factor: number) => void) | null }
}
export function MapView(props: Props) {
  const host = useRef<HTMLDivElement>(null)
  const latest = useRef(props)
  latest.current = props
  const go = useRef<((target: Branch) => void) | null>(null)
  const [markers, setMarkers] = useState<Marker[]>([])
  const labels = useRef(new Map<string, HTMLButtonElement>())
  const last = useRef<Marker[]>([])
  const [error, setError] = useState(false)
  function position() {
    const w = innerWidth
    const h = innerHeight
    const distance = (m: Marker) => Math.hypot(m.x - w / 2, m.y - h / 2)
    const cardScale = (m: Marker) => Math.min(1, m.size / 112, (w - 32) / 268)
    let center: Marker | undefined
    for (const m of last.current) {
      if (m.b.kind === "group" || m.opacity < 0.05 || m.x < 0 || m.y < 0 || m.x > w || m.y > h) continue
      if (!center || distance(m) < distance(center)) center = m
    }
    for (const m of last.current) {
      const el = labels.current.get(m.b.id)
      if (!el) continue
      const card = m.b.kind !== "group"
      const focus = m === center
      const depth = card ? blend(distance(m) / (Math.hypot(w, h) * 0.52)) : 0
      const scale = card ? cardScale(m) : 1
      el.classList.toggle("focused", focus)
      el.style.transform = `translate3d(${m.x}px,${m.y}px,0) translate(-50%,-50%) scale(${scale})`
      if (card) {
        const emphasis = focus ? 1 : (0.47 - depth * 0.15) * (m.curve ?? 1)
        el.style.setProperty("--card-scale", String(emphasis))
        el.style.setProperty("--blur", (focus ? 0 : depth ** 2 * 1.2) + "px")
      }
      el.style.opacity = String(focus ? 1 : m.opacity * (1 - depth * 0.65))
      if (!card) el.style.pointerEvents = m.opacity > 0.42 ? "auto" : "none"
      el.tabIndex = focus || m.opacity > 0.42 ? 0 : -1
    }
  }
  useLayoutEffect(position, [markers])
  useEffect(() => {
    const div = host.current!
    let closed = false,
      frame = 0
    let layer: Awaited<ReturnType<typeof particles>> | undefined
    let w = innerWidth,
      h = innerHeight
    let cam = fit(latest.current.focus, w, h)
    let limit = zoomLimit(latest.current.home, w, h)
    let visible = latest.current.focus
    function maxZoom() {
      // Panning into a sparser group must not turn the next zoom-in into a zoom-out.
      if (!visible.children.length || visible.children.some((c) => c.kind === "group")) return limit
      return Math.max(cam.zoom, zoomLimit(visible, w, h))
    }
    let destination: Camera | undefined
    let glide: Camera | undefined
    let start = 0,
      initial = cam
    let previous = "",
      tree: Branch | undefined
    const motion = matchMedia("(prefers-reduced-motion: reduce)")
    let reduced = motion.matches
    let cursor: Point | null = null
    let lastDraw = 0,
      wakeUntil = 0,
      dots = 0
    function leave() {
      cursor = null
      wakeUntil = performance.now() + 750
    }
    function preference() {
      reduced = motion.matches
      leave()
      schedule()
    }
    function render() {
      if (!layer) return
      const { home } = latest.current
      const base = fit(home, w, h).zoom
      if (tree && tree !== home) limit = zoomLimit(home, w, h)
      const active: Marker[] = []
      layer.start(w, h)
      const cards: Marker[] = []
      let closest = home,
        best = Infinity
      function visit(b: Branch, alpha: number, labels: number) {
        const { x, y } = project(b, cam, w, h)
        const size = b.size * cam.zoom
        const margin = size >= 55 ? Math.max(size, Math.max(w, h) * 0.45) : size
        if (alpha < 0.01 || x < -margin || x > w + margin || y < -margin || y > h + margin) return
        if (b.kind !== "group") {
          const show = labels * blend((size - 30) / 55)
          const diameter = Math.min(7, 1.16 + size * 0.24)
          if (show < 1) layer!.mark(b, x, y, diameter, alpha * (1 - show))
          if (show > 0) {
            const point = curveCard({ x, y }, size, w, h)
            const opacity = alpha * show * point.fade
            if (opacity > 0.01) cards.push({ b, x: point.x, y: point.y, opacity, size, curve: point.scale })
          }
          return
        }
        const relative = size / Math.min(w / 1.2, (h - 108) / 0.92)
        const ratio =
          b.parent === root ? Math.min(0.82 * relative, (cam.zoom / base - 0.95) * 0.95) : relative * 0.8
        const dist = Math.hypot((x - w / 2) / size, (y - h / 2) / size)
        const fade = blend((ratio - 0.39) / 0.28)
        // At close range the camera may be over the edge of a region while its center is off screen.
        const edge = 0.46 + 0.2 * blend(ratio - 0.8)
        const unrelated = blend((dist - edge) / 0.23) * blend((ratio - 0.4) / 0.23)
        alpha *= 1 - unrelated * 0.78
        if (ratio > (visible.id === b.id ? 0.49 : 0.54) && dist < 0.65 && size * (0.5 + dist) < best) {
          closest = b
          best = size * (0.5 + dist)
        }
        const opacity = labels * alpha * (b.children.length ? 1 - fade : 1)
        if (size > 48 && active.length < 150 && opacity > 0.08) active.push({ b, x, y, size, opacity })
        for (const child of b.children) visit(child, alpha, labels * fade * (1 - unrelated))
      }
      for (const b of home.children) visit(b, 1, 1)
      // Keep central cards when more previews are in range than the DOM budget permits.
      if (cards.length > 100) {
        const distance = (m: Marker) => (m.x - w / 2) ** 2 + (m.y - h / 2) ** 2
        cards.sort((a, b) => distance(a) - distance(b))
        for (const m of cards.splice(100)) layer.mark(m.b, m.x, m.y, 7, m.opacity)
      }
      active.push(...cards)
      if (w < 750) {
        const placed: Marker[] = []
        for (const m of active) {
          if (m.b.kind !== "group" || m.opacity < 0.42 || m.x < 0 || m.x > w) continue
          const width = Math.min(w * 0.44, 62 + m.b.title.length * 6.5)
          m.x = Math.max(width / 2 + 4, Math.min(w - width / 2 - 4, m.x))
          for (const p of placed) {
            const span = (width + Math.min(w * 0.44, 62 + p.b.title.length * 6.5)) / 2
            if (Math.abs(p.x - m.x) < span && Math.abs(p.y - m.y) < 34) m.y = p.y + (m.y >= p.y ? 35 : -35)
          }
          placed.push(m)
        }
      }
      dots = layer.end()
      last.current = active
      // Only changes in membership need a React render. Move existing labels directly during camera motion.
      const signature = active.map((m) => m.b.id).join("|")
      if (signature !== previous || tree !== home) {
        tree = home
        previous = signature
        setMarkers(active)
      }
      position()
      visible = closest
      const percent = Math.round((cam.zoom / base) * 100)
      const output = div.dataset.zoom
      if (output !== String(percent) || div.dataset.focus !== visible.id) {
        div.dataset.zoom = String(percent)
        div.dataset.focus = visible.id
        latest.current.onZoom(percent, visible)
      }
    }
    let dirty = true
    function tick(now: number) {
      frame = 0
      if (destination) {
        const t = blend((now - start) / 710)
        const zoom = initial.zoom * (destination.zoom / initial.zoom) ** t
        // Interpolate in inverse zoom so the destination follows a straight line on screen.
        const progress =
          initial.zoom === destination.zoom
            ? t
            : (1 / zoom - 1 / initial.zoom) / (1 / destination.zoom - 1 / initial.zoom)
        cam = {
          zoom,
          x: initial.x + (destination.x - initial.x) * progress,
          y: initial.y + (destination.y - initial.y) * progress,
        }
        if (t >= 1) {
          cam = destination
          destination = undefined
        }
      } else if (glide) {
        const a = 0.32
        cam = {
          // Interpolate world units per pixel with position to keep the cursor anchored on every frame.
          zoom: 1 / ((1 - a) / cam.zoom + a / glide.zoom),
          x: cam.x + (glide.x - cam.x) * a,
          y: cam.y + (glide.y - cam.y) * a,
        }
        if (Math.abs(glide.zoom / cam.zoom - 1) < 0.001) {
          cam = glide
          glide = undefined
        }
      }
      if (dirty) render()
      if (dirty || now < wakeUntil || now - lastDraw >= 32) {
        layer?.draw(now, (now - lastDraw) / 1000, cursor, reduced)
        lastDraw = now
      }
      dirty = !!(destination || glide)
      if (dirty || (dots && !reduced)) frame = requestAnimationFrame(tick)
    }
    function schedule() {
      dirty = true
      if (!frame) frame = requestAnimationFrame(tick)
    }
    function stop() {
      destination = undefined
      glide = undefined
    }
    go.current = (b) => {
      stop()
      initial = cam
      start = performance.now()
      destination = fit(b, w, h)
      const item = latest.current.locate
      if (item && item.parent === b.id) {
        destination = { x: item.x, y: item.y, zoom: Math.max(destination.zoom, cardLimit(item, w, h)) }
      }
      if (reduced || (cam.zoom === destination.zoom && cam.x === destination.x && cam.y === destination.y)) {
        cam = destination
        stop()
      }
      schedule()
    }
    function zoom(factor: number, x = w / 2, y = h / 2) {
      destination = undefined
      const base = fit(latest.current.home, w, h).zoom
      glide = zoomAt(glide ?? cam, { x: x - w / 2, y: y - h / 2 }, factor, base * 0.4, maxZoom())
      if (reduced) {
        cam = glide
        stop()
      }
      schedule()
    }
    props.api.current = zoom
    function wheel(e: WheelEvent) {
      e.preventDefault()
      if (!reduced) cursor = { x: e.clientX, y: e.clientY }
      // A gentle vertical scroll is still zoom, even with slight sideways trackpad drift.
      if (!e.ctrlKey && (e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY))) {
        stop()
        cam.x += (e.shiftKey ? e.deltaY : e.deltaX) / cam.zoom
        cam.y += (e.shiftKey ? 0 : e.deltaY) / cam.zoom
        schedule()
      } else
        zoom(
          Math.exp(-Math.max(-1, Math.min(1, e.deltaY * (e.ctrlKey ? 0.012 : 0.002)))),
          e.clientX,
          e.clientY,
        )
    }
    const touches = new Map<number, Point>()
    let grabbed: Marker | undefined
    let moved = false,
      origin: Point = { x: 0, y: 0 }
    function down(e: PointerEvent) {
      if (e.button !== 0) return
      stop()
      origin = { x: e.clientX, y: e.clientY }
      if (!touches.size) moved = false
      const card = (e.target as Element).closest(".card")
      grabbed = !touches.size && card ? last.current.find((m) => labels.current.get(m.b.id) === card) : undefined
      touches.set(e.pointerId, origin)
      if (!(e.target as HTMLElement).closest("button")) div.setPointerCapture(e.pointerId)
    }
    function move(e: PointerEvent) {
      const p = touches.get(e.pointerId)
      if (!p) {
        if (!reduced && e.pointerType !== "touch") {
          cursor = { x: e.clientX, y: e.clientY }
          wakeUntil = performance.now() + 750
        }
        return
      }
      leave()
      const x = e.clientX,
        y = e.clientY
      if (!moved && Math.hypot(x - origin.x, y - origin.y) < 4) return
      moved = true
      div.setPointerCapture(e.pointerId)
      div.classList.add("dragging")
      const other = [...touches].find(([id]) => id !== e.pointerId)?.[1]
      if (other) {
        const ratio =
          Math.hypot(other.x - x, other.y - y) / Math.max(1, Math.hypot(other.x - p.x, other.y - p.y))
        cam = zoomAt(
          cam,
          { x: (p.x + other.x - w) / 2, y: (p.y + other.y - h) / 2 },
          ratio,
          fit(latest.current.home, w, h).zoom * 0.4,
          maxZoom(),
        )
      }
      if (grabbed) {
        const target = { x: grabbed.x + x - origin.x, y: grabbed.y + y - origin.y }
        const offset = uncurveCard(target, grabbed.size, w, h)
        cam.x = grabbed.b.x - offset.x / cam.zoom
        cam.y = grabbed.b.y - offset.y / cam.zoom
      } else {
        cam.x -= (x - p.x) / cam.zoom / (other ? 2 : 1)
        cam.y -= (y - p.y) / cam.zoom / (other ? 2 : 1)
      }
      touches.set(e.pointerId, { x, y })
      schedule()
    }
    function up(e: PointerEvent) {
      touches.delete(e.pointerId)
      if (!touches.size) div.classList.remove("dragging")
    }
    function hit(e: MouseEvent) {
      if (moved && e.detail) {
        e.stopPropagation()
        return
      }
      if ((e.target as HTMLElement).closest("button")) return
      const m = last.current.find(
        (m) =>
          m.b.kind === "group" &&
          m.opacity > 0.48 &&
          Math.hypot(e.clientX - m.x, (e.clientY - m.y) * 1.3) < m.size * 0.46,
      )
      if (m) latest.current.open(m.b)
    }
    function resize() {
      w = innerWidth
      h = innerHeight
      stop()
      limit = zoomLimit(latest.current.home, w, h)
      cam = fit(latest.current.focus, w, h)
      schedule()
    }
    div.addEventListener("wheel", wheel, { passive: false })
    div.addEventListener("pointerleave", leave)
    window.addEventListener("blur", leave)
    motion.addEventListener("change", preference)
    div.addEventListener("pointerdown", down)
    div.addEventListener("pointermove", move)
    div.addEventListener("pointerup", up)
    div.addEventListener("pointercancel", up)
    div.addEventListener("click", hit, true)
    window.addEventListener("resize", resize)
    particles(div)
      .then((result) => {
        if (closed) {
          result.dispose()
          return
        }
        layer = result
        schedule()
      })
      .catch((err) => {
        console.error(err)
        setError(true)
      })
    return () => {
      closed = true
      layer?.dispose()
      cancelAnimationFrame(frame)
      window.removeEventListener("resize", resize)
      div.removeEventListener("wheel", wheel)
      div.removeEventListener("pointerleave", leave)
      window.removeEventListener("blur", leave)
      motion.removeEventListener("change", preference)
      div.removeEventListener("pointerdown", down)
      div.removeEventListener("pointermove", move)
      div.removeEventListener("pointerup", up)
      div.removeEventListener("pointercancel", up)
      div.removeEventListener("click", hit, true)
    }
  }, [])
  useEffect(() => {
    go.current?.(props.focus)
  }, [props.revision])
  return (
    <div ref={host} className="surface" aria-label="Spatial memory map">
      {error && (
        <p className="failure">
          Enable hardware acceleration to view the map. Your nodes are available in Outline.
        </p>
      )}
      {markers.map(({ b }) => {
        const group = b.kind === "group"
        return (
          <QuietButton
            key={b.id}
            ref={(el) => {
              if (el) labels.current.set(b.id, el)
              else labels.current.delete(b.id)
            }}
            className={group ? "marker" : "card"}
            onClick={() => props.open(b)}
            onContextMenu={(e) => {
              e.preventDefault()
              props.menu(b)
            }}
          >
            {group ? (
              <>
                <Icon node={b} />
                <strong>{b.title}</strong>
                <small>{b.count.toLocaleString("en-US")}</small>
              </>
            ) : (
              <span className="memory">
                {b.image ? (
                  <img draggable={false} src={b.image} alt="" />
                ) : (
                  <span className="note-heading">
                    <Icon node={b} />
                    <strong>{b.title}</strong>
                  </span>
                )}
                {b.image ? <strong>{b.title}</strong> : <span className="excerpt">{b.body}</span>}
              </span>
            )}
          </QuietButton>
        )
      })}
    </div>
  )
}
