import { type Branch, type Point, root } from "./model.ts"
export type Camera = Point & { zoom: number }
export function fit(b: Branch, w: number, h: number): Camera {
  const mobile = w / h < 0.94
  const leaf = b.children.length > 0 && b.children.every((c) => c.kind !== "group")
  const wide = b.id === root
  let width = wide ? (mobile ? 690 : 1280) : b.size * 1.2
  let height = wide ? (mobile ? 838 : 707) : b.size * 0.92
  let { x, y } = b
  if (wide) {
    const bottom = Math.max(height / 2, ...b.children.map((c) => c.y + c.size * 0.4))
    y = (bottom - height / 2) / 2
    height += y * 2
  }
  const zoom = Math.min(w / width, (h - (wide ? 68 : 108)) / height)
  return { x, y, zoom: leaf ? Math.max(zoom, Math.min(128, w * 0.34) / b.children[0].size) : zoom }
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
