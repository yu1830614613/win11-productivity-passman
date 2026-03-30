const { app, BrowserWindow, ipcMain, clipboard, dialog } = require('electron')
const path = require('path')

const isDev = !app.isPackaged
let mainWindow

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 960,
    minWidth: 1240,
    minHeight: 820,
    backgroundColor: '#0b1220',
    title: 'Win11 Productivity Passman',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  })

  mainWindow.setMenu(null)

  if (isDev) {
    const devServerUrl = process.env.DEV_SERVER_URL || 'http://127.0.0.1:5175'
    mainWindow.loadURL(devServerUrl)
    mainWindow.webContents.openDevTools({ mode: 'detach' })
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist-renderer', 'index.html'))
  }
}

ipcMain.handle('clipboard:writeText', (_, text) => {
  clipboard.writeText(String(text ?? ''))
  return true
})

ipcMain.handle('dialog:confirm', async (_, options) => {
  const result = await dialog.showMessageBox(mainWindow, {
    type: 'question',
    buttons: ['取消', '确认'],
    defaultId: 1,
    cancelId: 0,
    ...options,
  })
  return result.response === 1
})

app.whenReady().then(() => {
  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
