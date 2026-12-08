import { chromium } from "playwright-core"
import assert from "node:assert/strict"
import { preview } from "vite"

const server = await preview({ preview: { host: "127.0.0.1", port: 0 } })
let browser
try {
  browser = await chromium.launch({ channel: "chrome", args: ["--enable-unsafe-swiftshader"] })
  const page = await browser.newPage({ reducedMotion: "reduce", viewport: { width: 1360, height: 820 } })
  page.setDefaultTimeout(5000)
  const errors = []
  page.on("pageerror", (err) => errors.push(err.message))
  await page.goto(server.resolvedUrls.local[0])
  const click = (name) => page.getByRole("button", { name, exact: true }).click()
  const text = (t) => page.getByText(t, { exact: true }).first().click()
  const name = (t) => page.getByPlaceholder("Node name").fill(t)
  const crumb = (t) => page.locator(".crumb").getByText(t, { exact: true }).waitFor()
  await page.locator(".marker").first().waitFor()
  assert.equal(await page.locator(".marker").count(), 6)
  const backdrop = await page.locator("#root").evaluate((el) => getComputedStyle(el).background)
  assert.match(backdrop, /rgb\(246, 244, 239\)/)
  assert.match(backdrop, /rgb\(235, 223, 205\)/)
  const cursor = (selector) => page.locator(selector).first().evaluate((el) => getComputedStyle(el).cursor)
  assert.equal(await cursor(".marker"), "default")
  await page.mouse.move(50, 400)
  await page.mouse.down()
  await page.mouse.move(60, 400)
  assert.equal(await cursor(".dragging canvas"), "default")
  await page.mouse.up()
  const controls = page.locator(".find, .segmented, .hints, .zoom")
  assert.equal(await controls.filter({ visible: true }).count(), 0)
  await click("Map controls")
  assert.equal(await controls.filter({ visible: true }).count(), 4)
  await click("Map controls")
  assert.equal(await controls.filter({ visible: true }).count(), 0)
  await page.keyboard.press("i")
  assert.equal(await controls.filter({ visible: true }).count(), 4)
  await page.keyboard.press("i")
  assert.equal(await controls.filter({ visible: true }).count(), 0)
  await click("Map controls")
  await text("Projects")
  await text("Atlas")
  await text("Highlights")
  const focused = page.locator(".card.focused")
  await focused.waitFor()
  const assertCenter = async () => {
    const cards = await page.locator(".card").evaluateAll((elements) =>
      elements.map((el) => {
        const rect = el.getBoundingClientRect()
        const x = rect.left + rect.width / 2 - innerWidth / 2
        const y = rect.top + rect.height / 2 - innerHeight / 2
        return {
          center: el.classList.contains("focused"),
          distance: Math.hypot(x, y),
          width: el.querySelector(".memory").getBoundingClientRect().width,
        }
      }),
    )
    cards.sort((a, b) => a.distance - b.distance)
    assert.equal(cards.filter((c) => c.center).length, 1)
    assert.ok(cards[0].center && cards[0].width > cards[1].width)
  }
  await assertCenter()
  const level = () => page.locator(".surface").getAttribute("data-zoom")
  const start = await level()
  await page.mouse.move(680, 410)
  await page.mouse.wheel(0, -600)
  await page.waitForFunction((initial) => document.querySelector(".surface").dataset.zoom !== initial, start)
  const maximum = await level()
  await click("Zoom in")
  await page.keyboard.press("=")
  await page.mouse.wheel(0, -600)
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))))
  assert.equal(await level(), maximum)
  await assertCenter()
  // Small scrolls at the zoom limit must not turn into vertical pans.
  const atLimit = await focused.boundingBox()
  const gentle = async (deltaY) => {
    await page.locator(".surface").evaluate(async (el, deltaY) => {
      el.dispatchEvent(new WheelEvent("wheel", { deltaX: 0.5, deltaY, clientX: 680, clientY: 410 }))
      await new Promise(requestAnimationFrame)
    }, deltaY)
  }
  await gentle(-8)
  assert.deepEqual(await focused.boundingBox(), atLimit)
  await gentle(8)
  assert.ok(Number(await level()) < Number(maximum))
  await gentle(-8)
  assert.equal(await level(), maximum)
  assert.deepEqual(await focused.boundingBox(), atLimit)
  // With motion enabled, moving across a card must not pull it away from its map position.
  await page.emulateMedia({ reducedMotion: "no-preference" })
  for (const button of await page.locator(".brand button").all()) {
    await button.hover({ position: { x: 6, y: 8 } })
    assert.equal(await button.evaluate((el) => getComputedStyle(el).translate), "none")
    assert.equal(await button.evaluate((el) => el.style.getPropertyValue("--pull-x")), "")
  }
  const preview = focused.locator(".memory")
  const rim = (el) => ["::before", "::after"].map((part) => getComputedStyle(el, part).animationName)
  assert.deepEqual(await preview.evaluate(rim), ["rim-pulse", "rim-orbit"])
  assert.deepEqual(await page.locator(".card:not(.focused) .memory").first().evaluate(rim), ["none", "none"])
  const before = await preview.boundingBox()
  await page.mouse.move(before.x + 24, before.y + 24)
  await preview.evaluate(async (el) => {
    await new Promise(requestAnimationFrame)
    const animations = el.closest("button").getAnimations({ subtree: true })
    await Promise.all(animations.filter((a) => a.effect.getTiming().iterations !== Infinity).map((a) => a.finished))
  })
  const after = await preview.boundingBox()
  assert.ok(Math.abs(after.x - before.x) < 0.1 && Math.abs(after.y - before.y) < 0.1)
  await page.emulateMedia({ reducedMotion: "reduce" })
  const image = page.locator('.card img[src*="study-2"]').first()
  const box = await image.locator("..").boundingBox()
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.move(680, 410, { steps: 6 })
  await page.mouse.up()
  await focused.locator("img").waitFor()
  assert.deepEqual(await preview.evaluate(rim), ["none", "none"])
  await assertCenter()
  await focused.locator("img").click()
  await page.locator(".preview").waitFor()
  await click("Close")
  await page.keyboard.press("Escape")
  await crumb("Atlas")
  await click("Back")
  await crumb("Highlights")
  await click("Forward")
  await crumb("Atlas")
  await page.keyboard.press("Home")
  await crumb("Memory map")
  await click("New node")
  assert.equal(await cursor("dialog input"), "default")
  await page.getByPlaceholder("Node name").press("i")
  assert.equal(await page.getByPlaceholder("Node name").inputValue(), "i")
  assert.equal(await controls.filter({ visible: true }).count(), 4)
  await name("Sketches")
  await click("Create node")
  await crumb("Sketches")
  await click("New node")
  await name("Test note")
  await page.locator("textarea").fill("Something to remember")
  await click("Create node")
  await text("Test note")
  await click("Edit")
  await name("Updated note")
  await click("Save changes")
  await click("New node")
  await text("image")
  await page
    .locator("input[type=file]")
    .setInputFiles({
      name: "Map.png",
      mimeType: "image/png",
      buffer: await page.screenshot({ clip: { x: 10, y: 10, width: 80, height: 60 } }),
    })
  await page.locator(".upload img").waitFor()
  await click("Create node")
  await page.reload()
  await page.locator(".marker").first().waitFor()
  await text("Sketches")
  await page.locator(".card img").first().click()
  await page.locator(".preview").waitFor()
  await click("Close")
  await click("Map controls")
  await click("Search")
  await page.getByPlaceholder("Search memories").press("i")
  assert.equal(await controls.filter({ visible: true }).count(), 4)
  await page.getByPlaceholder("Search memories").fill("Something to remember")
  await page.locator("dialog .row").filter({ hasText: "Updated note" }).click()
  await click("Delete")
  await click("Delete node")
  await click("Undo")
  await page.locator(".card").getByText("Updated note").waitFor()
  await click("Group options")
  await click("Delete")
  await click("Delete node")
  await crumb("Memory map")
  await page.reload()
  await page.locator(".marker").first().waitFor()
  assert.equal(await page.locator(".marker").count(), 6)

  // Zoom over a dense patch of Projects. Sample the particle layer before the browser clears its frame.
  await page.emulateMedia({ reducedMotion: "no-preference" })
  await page.reload()
  await page.locator(".marker").first().waitFor()
  await page.mouse.move(527, 516)
  const frames = await page.evaluate(async () => {
    const canvas = document.querySelector(".surface canvas")
    const scale = canvas.width / innerWidth
    const sample = document.createElement("canvas").getContext("2d", { willReadFrequently: true })
    const next = () => new Promise(requestAnimationFrame)
    for (let i = 0; i < 36; i++) await next()
    canvas.dispatchEvent(new WheelEvent("wheel", { deltaY: -405, clientX: 527, clientY: 516, bubbles: true }))
    const frames = []
    for (let i = 0; i < 12; i++) {
      await next()
      sample.clearRect(0, 0, 110, 110)
      sample.drawImage(canvas, 472 * scale, 461 * scale, 110 * scale, 110 * scale, 0, 0, 110, 110)
      const hasDots = (start, width) =>
        sample.getImageData(start, start, width, width).data.some((v, k) => k % 4 === 3 && v > 20)
      frames.push({ surrounding: hasDots(0, 110), center: hasDots(39, 32) })
    }
    return frames
  })
  assert.ok(frames.every((f) => f.surrounding && !f.center), JSON.stringify(frames))
  assert.deepEqual(errors, [])
  console.log("Map navigation, text, image upload, search, local persistence, undo and deletion passed.")
} finally {
  await browser?.close()
  await server.close()
}
