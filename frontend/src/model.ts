export type Entry = {
  id: string
  parent: string
  title: string
  kind: "group" | "note" | "image"
  body: string
  image?: string
}
export type Edits = Record<string, Entry | null>
export type Point = { x: number; y: number }
export type Branch = Entry & Point & { size: number; count: number; slots: number; children: Branch[] }
export const root = "home"
const topics = [
  [
    "Research",
    "Machine learning",
    "Neuroscience",
    "Human factors",
    "Robotics",
    "Climate",
    "Spatial computing",
  ],
  ["Ideas", "Experiments", "Sketchbook", "Inventions", "Open questions", "Concepts", "Weekend builds"],
  ["Inspiration", "Photography", "Architecture", "Typography", "Materials", "Art direction", "Color studies"],
  [
    "Projects",
    "Atlas",
    "Studio tools",
    "Freehand",
    "Observatory",
    "Field guide",
    "Archive",
    "Signal",
    "Orbit",
  ],
  ["Personal", "Travel", "Journal", "Home", "Health", "People", "Goals"],
  ["Library", "Books", "Essays", "Talks", "Tutorials", "Papers", "Collections"],
]
const sections = ["Highlights", "References", "Observations", "Drafts", "Field notes", "Studies"]
const subjects = [
  "Light",
  "Contrast",
  "Motion",
  "Shape",
  "Scale",
  "Rhythm",
  "Space",
  "Structure",
  "Time",
  "Depth",
]
const details = [
  "Soft edges",
  "Repeated forms",
  "Natural patterns",
  "First impressions",
  "Small changes",
  "Hidden layers",
]
const notes = [
  "Start with the simplest arrangement. What stands out before any labels appear?",
  "Compare two versions side by side. Keep the part that makes the relationship easier to see.",
  "The most useful detail sits at the boundary between two groups. Look at it from a distance first.",
  "Return to this example after the next prototype. Record what changed and what stayed familiar.",
  "A small shift in perspective reveals a second pattern. Capture both views in the next study.",
  "Leave room for a pause between steps. Check whether the sequence still makes sense without instructions.",
]
export function seed() {
  const data: Entry[] = []
  function group(id: string, parent: string, title: string) {
    data.push({ id, parent, title, kind: "group", body: "" })
  }
  topics.forEach(([name, ...categories], i) => {
    const key = "g" + i
    group(key, root, name)
    categories.forEach((category, j) => {
      const sub = key + "-" + j
      group(sub, key, category)
      sections.forEach((section, k) => {
        const parent = sub + "-" + k
        group(parent, sub, section)
        const n = [55, 38, 57, 60, 45, 52][i] - ((j * 3 + k * 7) % 9)
        for (let t = 0; t < n; t++) {
          const image = (t + 2 * j + k) % 8 === 0
          const title = subjects[t % 10] + " · " + details[Math.floor(t / 10)]
          data.push({
            id: parent + "-" + t,
            parent,
            title,
            kind: image ? "image" : "note",
            body: category + " / " + section + " — " + notes[(t + j + k) % notes.length],
            image: image ? "./study-" + ((Math.floor(t / 8) + j + i + k) % 4) + ".svg" : undefined,
          })
        }
      })
    })
  })
  return data
}
export function random(id: string) {
  let s = 1779033703
  for (const c of id) s = Math.imul(s ^ c.charCodeAt(0), 3432918353)
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0
    return s / 4294967296
  }
}
const anchors = [
  [-415, -142, 343],
  [-66, -224, 255],
  [385, -145, 359],
  [-32, 44, 414],
  [-390, 185, 300],
  [368, 180, 329],
]
// Rank a jittered triangular lattice against a wavy boundary. Only real memories occupy sites.
function island(group: Branch) {
  const count = group.slots
  if (count === 1) return { sites: [{ x: group.x, y: group.y }], pitch: group.size * 0.46 }
  const rand = random(group.id)
  const phase = rand() * 2 * Math.PI
  const extent = Math.ceil(Math.sqrt(count) * 0.79)
  const sin = Math.sin(phase)
  const cos = Math.cos(phase)
  const points = []
  for (let row = -extent; row <= extent; row++) {
    for (let col = -extent; col <= extent; col++) {
      const u = col + (row & 1) * 0.5 + (rand() - 0.5) * 0.28
      const v = row * 0.866 + (rand() - 0.5) * 0.28
      const x = u * cos - v * sin
      const y = u * sin + v * cos
      const angle = Math.atan2(y, x)
      const radius =
        1 +
        0.11 * Math.sin(3 * angle + phase) +
        0.09 * Math.cos(5 * angle - phase) +
        0.06 * Math.sin(8 * angle + phase) +
        0.045 * Math.cos(11 * angle - phase)
      points.push({ x, y, score: Math.hypot(x, y / 0.86) / radius })
    }
  }
  const chosen = points.sort((a, b) => a.score - b.score).slice(0, count)
  const radius = chosen.reduce((r, p) => Math.max(r, Math.abs(p.x), Math.abs(p.y) / 0.8), 0)
  const pitch = group.size * Math.min(0.8 / Math.sqrt(count), 0.5 / radius)
  const sites = chosen.map((p) => ({ x: group.x + p.x * pitch, y: group.y + p.y * pitch }))
  return { sites, pitch }
}

// An empty group needs a place for its label, but contributes no dots.
function measure(b: Branch): number {
  if (b.kind !== "group") b.count = 1
  let slots = 0
  for (const child of b.children) {
    slots += measure(child)
    b.count += child.count
  }
  b.slots = Math.max(1, slots)
  return b.slots
}

function partition(groups: Branch[], sites: Point[], pitch: number, rand: () => number) {
  if (groups.every((b) => b.kind !== "group")) {
    groups.forEach((item, i) => {
      item.x = sites[i].x
      item.y = sites[i].y
      item.size = pitch * 0.53
    })
    return
  }
  let left = Infinity,
    right = -Infinity,
    top = Infinity,
    bottom = -Infinity
  for (const p of sites) {
    left = Math.min(left, p.x)
    right = Math.max(right, p.x)
    top = Math.min(top, p.y)
    bottom = Math.max(bottom, p.y)
  }
  const width = right - left
  const height = bottom - top
  if (groups.length > 1) {
    // Split along the longer axis. Curved cuts give adjacent regions complementary edges.
    const middle = Math.ceil(groups.length / 2)
    const cut = groups.slice(0, middle).reduce((sum, group) => sum + group.slots, 0)
    const phase = rand() * 6.28
    const span = Math.max(width, height)
    const score = (p: Point) => {
      const [u, v] = width > height ? [p.x, p.y] : [p.y, p.x]
      return u + span * 0.056 * Math.sin(phase + 8 * v / span)
    }
    sites.sort((a, b) => score(a) - score(b))
    partition(groups.slice(0, middle), sites.slice(0, cut), pitch, rand)
    partition(groups.slice(middle), sites.slice(cut), pitch, rand)
    return
  }
  const group = groups[0]
  group.x = sites.reduce((a, p) => a + p.x, 0) / sites.length
  group.y = sites.reduce((a, p) => a + p.y, 0) / sites.length
  group.size = Math.max(width, height * 1.15) + pitch
  const inset = group.children.length === 1 ? 0.46 : 0.875
  for (const p of sites) {
    p.x = group.x + (p.x - group.x) * inset
    p.y = group.y + (p.y - group.y) * inset
  }
  partition(group.children, sites, pitch * inset, rand)
}

export function layout(entries: Entry[], edits: Edits, portrait = false) {
  const nodes = new Map<string, Branch>()
  function add(e: Entry) {
    nodes.set(e.id, { ...e, x: 0, y: 0, size: 0, count: 0, slots: 0, children: [] })
  }
  add({ id: root, title: "Memory map", body: "", kind: "group", parent: "" })
  for (const e of entries) if (edits[e.id] !== null) add(edits[e.id] ?? e)
  for (const e of Object.values(edits)) if (e && !nodes.has(e.id)) add(e)
  for (const node of nodes.values()) nodes.get(node.parent)?.children.push(node)
  const home = nodes.get(root)!
  home.size = 1320
  measure(home)
  let extra = 0
  home.children.forEach((b, i) => {
    const index = topics.findIndex((_, j) => b.id === "g" + j)
    const [x, y, size] = anchors[index] ?? [
      ((extra % 3) - 1) * 400,
      450 + Math.floor(extra / 3) * 255,
      260,
    ]
    if (index < 0) extra++
    b.x = portrait ? (i % 2 ? 1 : -1) * 172 : x
    b.y = portrait ? (Math.floor(i / 2) - 1) * 269 + (i % 2 ? 32 : -32) : y
    b.size = portrait ? 268 : size
    const { sites, pitch } = island(b)
    partition(b.children, sites, pitch, random(b.id))
  })
  return { nodes, home }
}
export function pathTo(b: Branch, nodes: Map<string, Branch>) {
  const path = [b]
  while (path[0].parent) path.unshift(nodes.get(path[0].parent)!)
  return path
}
export function removeTree(edits: Edits, b: Branch) {
  const next = { ...edits }
  function remove(node: Branch) {
    next[node.id] = null
    node.children.forEach(remove)
  }
  remove(b)
  return next
}
