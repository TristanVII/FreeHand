import { type Branch, type Point, root } from "./model.ts"
export type Camera = Point & { zoom: number }
// Use the same card spacing across differently sized islands.
export function cardLimit(item: Branch, w: number, h: number) {
  return Math.min(155, Math.max(98, Math.min(w * 0.29, h * 0.2))) / item.size
}

export function zoomLimit(group: Branch, w: number, h: number): number {
  if (group.kind !== "group") return cardLimit(group, w, h)
  let limit = fit(group, w, h).zoom
  for (const child of group.children) limit = Math.max(limit, zoomLimit(child, w, h))
  return limit
}

export function fit(b: Branch, w: number, h: number): Camera {
  const mobile = w / h < 0.94
  const leaf = b.children.length > 0 && b.children.every((c) => c.kind !== "group")
  const wide = b.id === root
  const width = wide ? (mobile ? 690 : 1280) : b.size * 1.2
  let height = wide ? (mobile ? 838 : 707) : b.size * 0.92
  let { x, y } = b
  if (wide) {
    const bottom = Math.max(height / 2, ...b.children.map((c) => c.y + c.size * 0.4))
    y = (bottom - height / 2) / 2
    height += y * 2
  }
  const zoom = Math.min(w / width, (h - (wide ? 68 : 108)) / height)
  return { x, y, zoom: leaf ? Math.max(zoom, cardLimit(b.children[0], w, h) * 0.76) : zoom }
}
export function project(p: Point, c: Camera, w: number, h: number) {
  return { x: (p.x - c.x) * c.zoom + w / 2, y: (p.y - c.y) * c.zoom + h / 2 }
}
export function zoomAt(c: Camera, p: Point, factor: number, min: number, max: number) {
  const zoom = Math.min(max, Math.max(min, c.zoom * factor))
  return { zoom, x: c.x + p.x * (1 / c.zoom - 1 / zoom), y: c.y + p.y * (1 / c.zoom - 1 / zoom) }
}
export function blend(t: number) {
  t = Math.min(1, Math.max(0, t))
  return t * t * (3 - 2 * t)
}

// Compress the outer cards toward an ellipse while leaving the center at full scale.
function curvature(size: number) {
  return 0.85 * blend((size - 55) / 45)
}

export function curveCard(p: Point, size: number, w: number, h: number) {
  const x = p.x - w / 2
  const y = p.y - h / 2
  const r = Math.hypot(x / (w * 0.5), y / (h * 0.5))
  const scale = 1 / Math.sqrt(1 + curvature(size) * r * r)
  const fade = 1 - blend((r - 0.75) / 1.15) * blend((size - 55) / 45)
  return { x: w / 2 + x * scale, y: h / 2 + y * scale, scale, fade }
}

// Invert the projection for a grabbed card. Limit travel beyond the visible ellipse.
export function uncurveCard(p: Point, size: number, w: number, h: number) {
  const x = p.x - w / 2
  const y = p.y - h / 2
  const r = Math.hypot(x / (w * 0.5), y / (h * 0.5))
  const scale = Math.sqrt(Math.max(0.24, 1 - curvature(size) * r * r))
  return { x: x / scale, y: y / scale }
}
