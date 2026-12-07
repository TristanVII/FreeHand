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
export type Branch = Entry & Point & { size: number; count: number; children: Branch[] }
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
  [-54, -234, 255],
  [385, -145, 359],
  [-32, 18, 414],
  [-390, 185, 300],
  [368, 180, 329],
]
export function layout(entries: Entry[], edits: Edits, portrait = false) {
  const nodes = new Map<string, Branch>()
  function add(e: Entry) {
    nodes.set(e.id, { ...e, x: 0, y: 0, size: 0, count: 0, children: [] })
  }
  add({ id: root, title: "Memory map", body: "", kind: "group", parent: "" })
  for (const e of entries) if (edits[e.id] !== null) add(edits[e.id] ?? e)
  for (const e of Object.values(edits)) if (e && !nodes.has(e.id)) add(e)
  for (const node of nodes.values()) nodes.get(node.parent)?.children.push(node)
  const home = nodes.get(root)!
  home.size = 1320
  function place(parent: Branch) {
    if (parent.kind !== "group") {
      parent.count = 1
      return
    }
    const kids = parent.children,
      n = kids.length
    const columns = Math.min(n, Math.ceil(Math.sqrt(n * 1.45))),
      rows = Math.ceil(n / columns)
    let extra = 0
    const rand = random(parent.id),
      rotation = rand() * 6.28
    kids.forEach((b, i) => {
      if (parent === home) {
        const index = topics.findIndex((_, j) => b.id === "g" + j)

        const [x, y, size] = anchors[index] ?? [
          ((extra % 3) - 1) * 400,
          450 + Math.floor(extra / 3) * 255,
          260,
        ]
        if (index < 0) extra++
        if (portrait) {
          b.x = (i % 2 ? 1 : -1) * 172
          b.y = (Math.floor(i / 2) - 1) * 239 + (i % 2 ? 40 : -40)
          b.size = 285
        } else {
          b.x = x
          b.y = y
          b.size = size
        }
      } else if (n <= 9 && kids.some((k) => k.kind === "group")) {
        const angle = rotation + (i * 2 * Math.PI) / (n > 4 ? n - 1 : n)
        const r = n === 1 || (i === n - 1 && n > 4) ? 0 : 0.34 + rand() * 0.05
        b.x = parent.x + Math.cos(angle) * parent.size * r
        b.y = parent.y + Math.sin(angle) * parent.size * r * 0.74
        b.size = parent.size * (n === 1 ? 0.62 : n < 5 ? 0.41 : n > 7 ? 0.276 : 0.315)
      } else {
        const pitch = parent.size / Math.max(columns, 1)
        b.x = parent.x + ((i % columns) - (columns - 1) / 2) * pitch
        b.y = parent.y + (Math.floor(i / columns) - (rows - 1) / 2) * pitch * 0.93
        b.size = pitch * 0.86
      }
      place(b)
      parent.count += b.count
    })
  }
  place(home)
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
