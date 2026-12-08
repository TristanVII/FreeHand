import { type ComponentProps, useEffect, useMemo, useRef, useState } from "react"
import { PulsingBorder } from "@paper-design/shaders-react"
import { createRoot } from "react-dom/client"
import { get, set } from "idb-keyval"
import {
  ArrowLeft,
  ArrowRight,
  ChevronDown,
  ChevronRight,
  Plus,
  Minus,
  Search,
  Scan,
  Trash2,
  X,
  Image,
  FileText,
  Folder,
  Mouse,
  Move,
  MousePointer2,
  Network,
  ListTree,
  Ellipsis,
  Pencil,
  Upload,
  Check,
} from "lucide-react"
import { layout, seed, removeTree, root, pathTo, type Branch, type Entry, type Edits } from "./model.ts"
import { MapView, Icon } from "./Map.tsx"
import "./style.css"

const data = seed()
const number = (n: number) => n.toLocaleString("en-US")
const storageKey = "freehand-memory-v1"
type Panel = "search" | "new" | "edit" | "view" | "delete" | "outline" | "path" | null
const kinds = { group: Folder, note: FileText, image: Image }
function ActionButton({ children, onClick, ...props }: ComponentProps<"button">) {
  const spin = useRef<Animation | null>(null)
  const [animate, setAnimate] = useState(false)
  useEffect(() => {
    const motion = matchMedia("(prefers-reduced-motion: no-preference)")
    const update = () => setAnimate(motion.matches)
    update()
    motion.addEventListener("change", update)
    return () => motion.removeEventListener("change", update)
  }, [])
  return (
    <div className="action-button">
      <button
        {...props}
        onClick={(event) => {
          const border = event.currentTarget.nextElementSibling
          if (border) {
            spin.current?.cancel()
            spin.current = border.animate(
              [{ "--action-spin": "0deg" }, { "--action-spin": "360deg" }],
              { duration: 1100, easing: "linear" },
            )
          }
          onClick?.(event)
        }}
      >
        {children}
      </button>
      {animate && (
        <PulsingBorder
          aria-hidden="true"
          className="action-border"
          colors={["#976438", "#e6af7d", "#bd8754"]}
          colorBack="#00000000"
          scale={1}
          roundness={1}
          thickness={0.045}
          softness={0}
          intensity={0.3}
          bloom={0.025}
          smoke={0}
          spots={3}
          spotSize={1}
          pulse={0.12}
          speed={0}
          minPixelRatio={4}
          maxPixelCount={32000}
        />
      )}
    </div>
  )
}

function Logo() {
  return (
    <svg viewBox="0 0 40 40" width="34" height="34" aria-hidden="true">
      {Array.from({ length: 12 }, (_, i) => (
        <ellipse
          key={i}
          cx="20"
          cy="11.6"
          rx="4.15"
          ry="9.9"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.65"
          transform={"rotate(" + i * 30 + " 20 20)"}
        />
      ))}
    </svg>
  )
}
function App({ saved }: { saved: Edits }) {
  const [edits, setEdits] = useState(saved)
  const [portrait, orient] = useState(innerWidth / innerHeight < 0.94)
  const { nodes, home } = useMemo(() => layout(data, edits, portrait), [edits, portrait])
  const [focused, focus] = useState(root)
  const current = nodes.get(focused) ?? home
  const path = pathTo(current, nodes)
  const [revision, update] = useState(0)
  const [controls, setControls] = useState(false)
  const [panel, show] = useState<Panel>(null)
  const [selected, select] = useState(root)
  const subject = nodes.get(selected) ?? current
  const percent = useRef<HTMLButtonElement>(null)
  const locate = useRef<string | null>(null)
  const [query, search] = useState("")
  const [draft, write] = useState<Entry>(home)
  const [message, report] = useState("")
  const [busy, lock] = useState(false)
  const [outline, expand] = useState(root)
  const directory = nodes.get(outline) ?? home
  const api = useRef<((n: number) => void) | null>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const history = useRef({ ids: [root], pos: 0 })
  const [undo, restore] = useState<Edits | null>(null)
  function display(next: Panel) {
    report("")
    show(next)
    search("")
  }
  function navigate(id: string, record = true, item: string | null = null) {
    locate.current = item
    if (record && id !== focused) {
      const h = history.current
      h.ids = h.ids.slice(0, h.pos + 1)
      if (h.ids[h.pos] !== focused) {
        h.ids.push(focused)
        h.pos++
      }
      h.ids.push(id)
      h.pos++
    }
    focus(id)
    update((x) => x + 1)
    display(null)
  }
  function step(by: number) {
    const h = history.current
    let p = h.pos + by
    while (p >= 0 && p < h.ids.length) {
      if (nodes.has(h.ids[p])) {
        h.pos = p
        navigate(h.ids[p], false)
        return
      }
      p += by
    }
  }
  function open(b: Branch) {
    if (b.kind === "group") {
      navigate(b.id)
      return
    }
    select(b.id)
    display("view")
  }
  function edit(b: Branch) {
    select(b.id)
    const { id, title, parent, kind, body, image } = b
    write({ id, title, parent, kind, body, image })
    display("edit")
  }
  function create(parent = focused) {
    write({ id: crypto.randomUUID(), parent, title: "", kind: parent === root ? "group" : "note", body: "" })
    display("new")
  }
  async function save(next: Edits, id: string, deleted = false, item: string | null = null) {
    lock(true)
    try {
      await set(storageKey, next)
      restore(deleted ? edits : null)
      setEdits(next)
      navigate(id, true, item)
    } catch {
      report("Could not save to this device. Check available storage and try again.")
    } finally {
      lock(false)
    }
  }
  function submit() {
    const title = draft.title.trim()
    if (!title) {
      report("Enter a name.")
      return
    }
    if (draft.kind === "image" && !draft.image) {
      report("Choose an image.")
      return
    }
    const entry = { ...draft, title, image: draft.kind === "image" ? draft.image : undefined }
    const parent = nodes.get(entry.parent)!
    const goTo = entry.kind === "group" ? entry.id : parent.id
    save({ ...edits, [entry.id]: entry }, goTo, false, entry.kind === "group" ? null : entry.id)
  }
  async function upload(file?: File) {
    if (!file) return
    if (!["image/png", "image/jpeg", "image/webp", "image/gif", "image/avif"].includes(file.type)) {
      report("Choose a PNG, JPG, WebP, GIF or AVIF file.")
      return
    }
    lock(true)
    try {
      const reader = new FileReader()
      const image = await new Promise<string>((resolve, reject) => {
        reader.onload = () => resolve(String(reader.result))
        reader.onerror = reject
        reader.readAsDataURL(file)
      })
      const img = document.createElement("img")
      img.src = image
      await img.decode()
      write((d) => ({ ...d, image, title: d.title || file.name.replace(/\.[^.]+$/, "").slice(0, 80) }))
      report("")
    } catch {
      report("This image could not be read. Try a different file.")
    } finally {
      lock(false)
    }
  }
  useEffect(() => {
    const resize = () => orient(innerWidth / innerHeight < 0.94)
    window.addEventListener("resize", resize)
    return () => window.removeEventListener("resize", resize)
  }, [])
  useEffect(() => {
    update((x) => x + 1)
  }, [portrait])
  useEffect(() => {
    const el = dialog.current!
    if (panel) {
      el.showModal()
      el.querySelector<HTMLElement>("[data-focus]")?.focus()
    } else el.close()
  }, [panel])
  useEffect(() => {
    if (!undo) return
    const timer = setTimeout(() => restore(null), 8000)
    return () => clearTimeout(timer)
  }, [undo])
  useEffect(() => {
    function magnet(e: PointerEvent) {
      if (e.buttons || e.pointerType === "touch") return
      const button = e.target instanceof Element && e.target.closest<HTMLButtonElement>("button:enabled")
      if (!button || button.matches(".card, nav button, .action-button button")) return
      const rect = button.getBoundingClientRect()
      const x = (e.clientX - rect.left) / rect.width - 0.5
      const y = (e.clientY - rect.top) / rect.height - 0.5
      button.style.setProperty("--pull-x", x * 7 + "px")
      button.style.setProperty("--pull-y", y * 5 + "px")
    }
    window.addEventListener("pointermove", magnet)
    return () => window.removeEventListener("pointermove", magnet)
  }, [])
  useEffect(() => {
    function keys(e: KeyboardEvent) {
      if (busy) return
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault()
        if (!panel) display("search")
        return
      }
      if (panel) return
      if (e.key.toLowerCase() === "i" && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey && !e.isComposing) {
        setControls((shown) => !shown)
      }
      if (e.key === "Escape") navigate(current.parent || root)
      if (e.key === "Home") navigate(root)
      if (e.key === "+" || e.key === "=") api.current?.(1.3)
      if (e.key === "-") api.current?.(1 / 1.3)
      if (e.altKey && ["ArrowLeft", "ArrowRight"].includes(e.key)) {
        e.preventDefault()
        step(e.key === "ArrowLeft" ? -1 : 1)
      }
    }
    window.addEventListener("keydown", keys)
    return () => window.removeEventListener("keydown", keys)
  })
  const searchHits = useMemo(() => {
    if (panel !== "search") return []
    const q = query.trim().toLowerCase()
    if (!q) return home.children
    const result: Branch[] = []
    for (const b of nodes.values()) {
      if (b.id !== root && (b.title + " " + b.body).toLowerCase().includes(q)) result.push(b)
      if (result.length === 80) break
    }
    return result
  }, [panel, query, nodes])
  const list = panel === "search" ? searchHits : panel === "path" ? path : directory.children
  const h = history.current
  const group = subject.kind === "group"
  return (
    <>
      <MapView
        home={home}
        focus={current}
        revision={revision}
        api={api}
        locate={nodes.get(locate.current ?? "")}
        open={open}
        menu={(b) => {
          select(b.id)
          display("view")
        }}
        onZoom={(z, b) => {
          if (percent.current) percent.current.textContent = number(z) + "%"
          focus(b.id)
        }}
      />
      <nav className="pages" aria-label="Pages">
        <ActionButton aria-current="page" onClick={() => navigate(root)}>
          Memory map
        </ActionButton>
      </nav>
      <header>
        <nav className="brand" aria-label="Breadcrumb">
          <button className="logo" aria-label="Home" onClick={() => navigate(root)}>
            <Logo />
            <b>Freehand</b>
          </button>
          <span className="slash">/</span>
          {current !== home && (
            <button className="up" title="Up one level" onClick={() => navigate(current.parent)}>
              <ArrowLeft />
            </button>
          )}
          {path.slice(0, -1).map((ancestor) => (
            <span className="ancestor" key={ancestor.id}>
              <button onClick={() => navigate(ancestor.id)}>{ancestor.title}</button>
              <ChevronRight aria-hidden="true" />
            </span>
          ))}
          <button
            aria-current="location"
            className="crumb"
            onClick={() => {
              expand(current.id)
              display(current === home ? "outline" : "path")
            }}
          >
            <span>{current.title}</span>
            <ChevronDown size={15} />
          </button>
          {current !== home && (
            <button
              aria-label="Group options"
              onClick={() => {
                select(current.id)
                display("view")
              }}
            >
              <Ellipsis />
            </button>
          )}
        </nav>
        <div className="tools">
          <button hidden={!controls} className="find glass" aria-label="Search" onClick={() => display("search")}>
            <Search />
            <span>Search</span>
            <kbd>{navigator.platform.includes("Mac") ? "⌘" : "Ctrl "}K</kbd>
          </button>
          <ActionButton aria-label="New node" onClick={() => create()}>
            <Plus />
            <span>New node</span>
          </ActionButton>
        </div>
      </header>
      {!current.children.length && (
        <div className="empty">
          <p>{current === home ? "Your memory map is empty" : "No nodes in this group yet"}</p>
          <ActionButton onClick={() => create()}>
            <Plus />
            Add a node
          </ActionButton>
        </div>
      )}
      <footer>
        <button
          className="glass info"
          aria-label="Map controls"
          aria-expanded={controls}
          aria-keyshortcuts="i"
          title={controls ? "Hide map controls (I)" : "Show map controls (I)"}
          onClick={() => setControls(!controls)}
        >
          i
        </button>
        <div hidden={!controls} className="glass segmented">
          <button className="chosen" aria-label="Map" onClick={() => navigate(current.id)}>
            <Network />
            <span>Map</span>
          </button>
          <button
            aria-label="Outline"
            onClick={() => {
              expand(current.id)
              display("outline")
            }}
          >
            <ListTree />
            <span>Outline</span>
          </button>
        </div>
        <div hidden={!controls} className="hints">
          <span>
            <Move />
            Drag to pan
          </span>
          <span>
            <Mouse />
            Scroll to zoom
          </span>
          <span>
            <MousePointer2 />
            Click to explore
          </span>
        </div>
        <div hidden={!controls} className="glass zoom">
          {h.ids.length > 1 && (
            <>
              <button aria-label="Back" disabled={!h.pos} onClick={() => step(-1)}>
                <ArrowLeft />
              </button>
              <button aria-label="Forward" disabled={h.pos === h.ids.length - 1} onClick={() => step(1)}>
                <ArrowRight />
              </button>
              <i />
            </>
          )}
          <button aria-label="Zoom out" onClick={() => api.current?.(1 / 1.4)}>
            <Minus />
          </button>
          <button ref={percent} className="percentage" title="Reset zoom" onClick={() => navigate(root)}>
            100%
          </button>
          <button aria-label="Zoom in" onClick={() => api.current?.(1.4)}>
            <Plus />
          </button>
          <i />
          <button aria-label="Fit map" onClick={() => navigate(root)}>
            <Scan />
          </button>
        </div>
      </footer>
      {undo && (
        <aside>
          Node deleted <button onClick={() => save(undo, current.id)}>Undo</button>
        </aside>
      )}
      {message && !panel && <aside role="alert">{message}</aside>}
      <dialog
        ref={dialog}
        onCancel={(e) => {
          e.preventDefault()
          if (!busy) display(null)
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget && !busy) display(null)
        }}
        aria-label={panel ?? "Node"}
      >
        <section>
          <button className="close" disabled={busy} aria-label="Close" onClick={() => display(null)}>
            <X />
          </button>
          {(panel === "outline" || panel === "search" || panel === "path") && (
            <>
              {panel === "search" ? (
                <label className="search">
                  <Search />
                  <input
                    data-focus
                    placeholder="Search memories"
                    aria-label="Search memories"
                    value={query}
                    onChange={(e) => search(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && list.length) open(list[0])
                    }}
                  />
                </label>
              ) : (
                <h2>
                  {panel === "path" ? (
                    "Location"
                  ) : (
                    <>
                      {directory.parent && (
                        <button aria-label="Parent group" onClick={() => expand(directory.parent)}>
                          <ArrowLeft />
                        </button>
                      )}
                      {directory.title}
                    </>
                  )}
                </h2>
              )}
              <div className="results">
                {!list.length && (
                  <p>{panel === "search" ? "No matching memories" : "This group is empty."}</p>
                )}
                {list.map((b) => (
                  <div className="row" key={b.id}>
                    <button onClick={() => open(b)}>
                      <Icon node={b} />
                      <span>
                        {b.title}
                        {panel === "search" && query && (
                          <small>
                            {pathTo(b, nodes)
                              .slice(0, -1)
                              .map((n) => n.title)
                              .join(" / ")}
                          </small>
                        )}
                      </span>
                      {b.kind === "group" && <small>{number(b.count)}</small>}
                    </button>
                    {panel === "outline" && (
                      <>
                        <button
                          aria-label={"Options for " + b.title}
                          onClick={() => {
                            select(b.id)
                            display("view")
                          }}
                        >
                          <Ellipsis />
                        </button>
                        {b.kind === "group" && (
                          <button aria-label={"Expand " + b.title} onClick={() => expand(b.id)}>
                            <ChevronRight />
                          </button>
                        )}
                      </>
                    )}
                  </div>
                ))}
              </div>
              {panel === "outline" && (
                <div className="actions">
                  <small>{number(directory.count)} memories</small>
                  <ActionButton onClick={() => create(directory.id)}>
                    <Plus />
                    New node
                  </ActionButton>
                </div>
              )}
            </>
          )}
          {(panel === "new" || panel === "edit") && (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                submit()
              }}
            >
              <h2>{panel === "new" ? "New node" : "Edit node"}</h2>
              {panel === "new" && (
                <div className="types">
                  {(Object.keys(kinds) as Entry["kind"][]).map((k) => {
                    const Glyph = kinds[k]
                    return (
                      <button
                        type="button"
                        key={k}
                        className={draft.kind === k ? "chosen" : ""}
                        onClick={() => {
                          write({ ...draft, kind: k })
                          report("")
                        }}
                      >
                        <Glyph />
                        {k}
                      </button>
                    )
                  })}
                </div>
              )}
              <label>
                Name
                <input
                  data-focus
                  required
                  placeholder="Node name"
                  maxLength={80}
                  value={draft.title}
                  onChange={(e) => write({ ...draft, title: e.target.value })}
                />
              </label>
              {panel === "new" && (
                <label>
                  Location
                  <select value={draft.parent} onChange={(e) => write({ ...draft, parent: e.target.value })}>
                    {Array.from(nodes.values())
                      .filter((b) => b.kind === "group")
                      .map((b) => (
                        <option key={b.id} value={b.id}>
                          {pathTo(b, nodes)
                            .map((p) => p.title)
                            .join(" / ")}
                        </option>
                      ))}
                  </select>
                </label>
              )}
              {draft.kind === "image" && (
                <label className="upload">
                  {draft.image && <img src={draft.image} alt="Selected file" />}
                  <Upload />
                  {draft.image ? "Change image" : "Choose image"}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif,image/avif"
                    onChange={(e) => upload(e.target.files?.[0])}
                  />
                </label>
              )}
              {draft.kind !== "group" && (
                <label>
                  {draft.kind === "note" ? "Text" : "Caption"}
                  <textarea
                    placeholder="Write a memory…"
                    value={draft.body}
                    onChange={(e) => write({ ...draft, body: e.target.value })}
                  />
                </label>
              )}
              <div className="actions">
                <small>Saved on this device</small>
                <ActionButton disabled={busy}>
                  <Check />
                  {panel === "new" ? "Create node" : "Save changes"}
                </ActionButton>
              </div>
            </form>
          )}
          {panel === "view" && (
            <>
              <small>
                {pathTo(subject, nodes)
                  .slice(0, -1)
                  .map((p) => p.title)
                  .join(" / ")}
              </small>
              <h2>
                <Icon node={subject} />
                {subject.title}
              </h2>
              {subject.image && <img className="preview" src={subject.image} alt={subject.title} />}
              <p className="body">
                {group
                  ? number(subject.children.length) + " nodes · " + number(subject.count) + " memories"
                  : subject.body}
              </p>
              <div className="actions">
                <button className="danger" onClick={() => display("delete")}>
                  <Trash2 />
                  Delete
                </button>
                <button onClick={() => edit(subject)}>
                  <Pencil />
                  Edit
                </button>
                {group && (
                  <ActionButton onClick={() => create(subject.id)}>
                    <Plus />
                    New node
                  </ActionButton>
                )}
                {!group && (
                  <ActionButton onClick={() => navigate(subject.parent, true, subject.id)}>
                    Show on map
                  </ActionButton>
                )}
              </div>
            </>
          )}
          {panel === "delete" && (
            <>
              <h2>Delete {subject.title}?</h2>
              <p>
                {group
                  ? "This removes the group and all " + number(subject.count) + " memories inside it."
                  : "This removes the memory from your map."}
              </p>
              <div className="actions">
                <button onClick={() => display("view")}>Cancel</button>
                <button
                  className="remove"
                  disabled={busy}
                  onClick={() => save(removeTree(edits, subject), subject.parent, true)}
                >
                  <Trash2 />
                  Delete node
                </button>
              </div>
            </>
          )}
          {message && <p role="alert">{message}</p>}
        </section>
      </dialog>
    </>
  )
}
const mount = createRoot(document.getElementById("root")!)
get<Edits>(storageKey)
  .then((saved) => mount.render(<App saved={saved ?? {}} />))
  .catch(() =>
    mount.render(<p className="failure">Local storage is unavailable. Enable it and reload the map.</p>),
  )
