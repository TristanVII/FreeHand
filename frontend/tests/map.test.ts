import { test } from "node:test"
import assert from "node:assert/strict"
import { layout, pathTo, seed, removeTree, root, type Entry } from "../src/model.ts"
import { spring } from "../src/motion.ts"
import { curveCard, fit, project, uncurveCard, zoomAt } from "../src/camera.ts"

test("sample groups are deterministic and contain at least ten thousand memories", () => {
  const data = seed(),
    a = layout(data, {}),
    b = layout(data, {})
  assert.ok(a.home.count >= 10000)
  assert.equal(a.home.children.length, 6)
  assert.equal(a.nodes.size, data.length + 1)
  for (const item of a.nodes.values()) {
    assert.equal(item.x, b.nodes.get(item.id)?.x)
    assert.equal(item.y, b.nodes.get(item.id)?.y)
    assert.ok(Number.isFinite(item.size) && item.size > 0)
  }
})
test("nested edits, subtree deletion and undo keep the rest of the map intact", () => {
  function entry(id: string, parent: string, kind: Entry["kind"]): Entry {
    return { id, title: id, parent, kind, body: "" }
  }
  const edits = {
    a: entry("a", root, "group"),
    b: entry("b", "a", "group"),
    c: entry("c", "b", "image"),
    d: entry("d", "a", "note"),
  }
  const { nodes, home } = layout([], edits)
  assert.equal(home.count, 2)
  assert.deepEqual(
    pathTo(nodes.get("c")!, nodes).map((b) => b.id),
    [root, "a", "b", "c"],
  )
  const after = layout([], removeTree(edits, nodes.get("b")!))
  assert.equal(after.home.count, 1)
  assert.deepEqual([...after.nodes.keys()], [root, "a", "d"])
  assert.equal(layout([], edits).home.count, 2)
})
test("camera keeps the point under the pointer still across zoom", () => {
  const c = fit(layout(seed(), {}).home, 1280, 800)
  const b = { x: 34, y: 113 }
  const p = project(b, c, 1280, 800)
  const next = zoomAt(c, { x: p.x - 640, y: p.y - 400 }, 3, 0.1, 100)
  assert.deepEqual(project(b, next, 1280, 800), p)
})

test("each memory has a distinct site inside its island in both orientations", () => {
  const data = seed()
  for (const portrait of [false, true]) {
    const { home, nodes } = layout(data, {}, portrait)
    const locations = new Set<string>()
    for (const node of nodes.values()) {
      if (node.kind === "group") continue
      const path = pathTo(node, nodes)
      const island = path[1]
      assert.ok(Math.abs(node.x - island.x) <= island.size * 0.5)
      assert.ok(Math.abs(node.y - island.y) <= island.size * 0.4)
      for (const parent of path.slice(1, -1)) {
        assert.ok(Math.hypot(node.x - parent.x, node.y - parent.y) < parent.size * 0.65)
      }
      locations.add([node.x, node.y].join(","))
    }
    assert.equal(locations.size, home.count)
  }
})

test("a stationary cursor maintains clearance until it moves away", () => {
  const cursor = { x: 0, y: 0 }
  for (const dt of [1 / 120, 1 / 30, 0.5]) {
    for (const x of [0, 5, 20, 70, 120, 150]) {
      const s = { dx: 0, dy: 0, vx: 0, vy: 0 }
      spring(s, x, 0, null, cursor, dt)
      for (let i = 0; i < 240; i++) spring(s, x, 0, cursor, cursor, dt)
      assert.ok(x + s.dx > 37)
      assert.equal(s.dy, 0)
      if (x >= 120) assert.equal(s.dx, 0)
      else assert.ok(s.dx > 0)
      const far = { x: -200, y: 0 }
      spring(s, x, 0, cursor, far, dt)
      for (let i = 0; i < 240; i++) spring(s, x, 0, far, far, dt)
      assert.deepEqual(s, { dx: 0, dy: 0, vx: 0, vy: 0 })
    }
  }
})

test("a fast sweep pushes dots on opposite sides apart", () => {
  for (const y of [-15, 15]) {
    const s = { dx: 0, dy: 0, vx: 0, vy: 0 }
    spring(s, 0, y, { x: -160, y: 0 }, { x: 160, y: 0 }, 1 / 60)
    assert.equal(s.dx, 0)
    assert.ok(s.dy * y > 0)
  }
})

test("a dot clears the new cursor position after a direct crossing", () => {
  const s = { dx: 0, dy: 0, vx: 0, vy: 0 }
  const left = { x: -12, y: 0 }
  const right = { x: 20, y: 0 }
  for (let i = 0; i < 60; i++) spring(s, 0, 0, left, left, 1 / 60)
  assert.ok(s.dx > 20)
  spring(s, 0, 0, left, right, 1 / 60)
  for (let i = 0; i < 60; i++) spring(s, 0, 0, right, right, 1 / 60)
  assert.ok(s.dx < -20)
})

test("the card view curves symmetrically at close zoom and leaves the center fixed", () => {
  const at = (x: number, y: number, size = 155) => curveCard({ x, y }, size, 1200, 800)
  assert.deepEqual(at(600, 400), { x: 600, y: 400, scale: 1, fade: 1 })
  assert.deepEqual(at(1200, 400, 50), { x: 1200, y: 400, scale: 1, fade: 1 })
  const right = at(1200, 400)
  assert.equal(right.x + at(0, 400).x, 1200)
  assert.equal(right.scale, at(600, 800).scale)
  const offset = uncurveCard(at(1380, 540), 155, 1200, 800)
  assert.ok(Math.abs(offset.x - 780) < 1e-6 && Math.abs(offset.y - 140) < 1e-6)
  assert.ok(right.x < 1200 && right.x > at(900, 400).x)
  assert.ok(right.fade < 1 && at(1800, 400).fade === 0)
})
