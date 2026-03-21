const { app, BrowserWindow, ipcMain, desktopCapturer, dialog } = require('electron');
const path = require('path');
const { spawn } = require('child_process');
const fs = require('fs');

let mainWindow;
let inputProcess;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 400,
    height: 300,
    show: false, // hidden for production remote agent
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js')
    }
  });

  mainWindow.loadFile('index.html');
}

app.whenReady().then(() => {
  const exePath = app.isPackaged 
    ? path.join(process.resourcesPath, 'agent-input.exe')
    : path.join(__dirname, 'agent-input.exe');

  if (fs.existsSync(exePath)) {
    inputProcess = spawn(exePath);
  } else {
    console.error("agent-input.exe not found at " + exePath);
  }

  ipcMain.handle('DESKTOP_CAPTURER_GET_SOURCES', async (event, opts) => {
    const sources = await desktopCapturer.getSources(opts);
    return sources;
  });

  ipcMain.on('AGENT_INPUT', (event, data) => {
    if (inputProcess && inputProcess.stdin) {
      inputProcess.stdin.write(JSON.stringify(data) + '\n');
    }
  });

  ipcMain.on('SHOW_CREDENTIALS', (event, data) => {
    dialog.showMessageBox({
      title: 'Remotely - Credenciais de Acesso',
      message: `Código: ${data.code}\nSenha: ${data.password}\n\nForneça estas credenciais ao técnico.`,
      type: 'info'
    });
  });

  createWindow();
});

app.on('window-all-closed', function () {
  if (process.platform !== 'darwin') app.quit();
});

app.on('quit', () => {
  if (inputProcess) {
    inputProcess.kill();
  }
});
