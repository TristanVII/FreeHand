const { app, BrowserWindow, Menu } = require("electron")
const path = require("node:path")
app.setName("Freehand Map")
app.setPath("userData", path.join(app.getPath("appData"), "Freehand Map"))
function open() {
  const win = new BrowserWindow({
    width: 1460,
    height: 930,
    minWidth: 660,
    minHeight: 500,
    backgroundColor: "#e6e3dd",
    webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false },
  })
  win.webContents.setWindowOpenHandler(() => ({ action: "deny" }))
  win.webContents.on("will-navigate", (e) => e.preventDefault())
  win.loadFile(path.join(__dirname, "dist", "index.html"))
}
app.whenReady().then(() => {
  if (process.platform !== "darwin") Menu.setApplicationMenu(null)
  open()
  app.on("activate", () => {
    if (!BrowserWindow.getAllWindows().length) open()
  })
})
app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit()
})
