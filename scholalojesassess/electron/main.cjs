const { app, BrowserWindow, desktopCapturer, screen, session } = require('electron');
const path = require('path');

let mainWindow = null;
let stageWindow = null;

function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1024,
    minHeight: 680,
    title: 'DevAMathLab',
    backgroundColor: '#090d16',
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      backgroundThrottling: false
    }
  });

  const devUrl = process.env.ELECTRON_DEV_URL;
  if (devUrl) {
    mainWindow.loadURL(devUrl);
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }

  // Handle opening 2nd Screen Stage (?view=stage) cleanly and place on 2nd monitor if connected
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    const isStage = url.includes('view=stage');
    if (!isStage) {
      return { action: 'allow' };
    }

    const displays = screen.getAllDisplays();
    const primary = screen.getPrimaryDisplay();
    const external = displays.find(d => d.id !== primary.id);
    const bounds = external ? external.workArea : primary.workArea;

    return {
      action: 'allow',
      overrideBrowserWindowOptions: {
        x: bounds.x + (external ? 0 : 40),
        y: bounds.y + (external ? 0 : 40),
        width: external ? bounds.width : Math.min(1280, bounds.width - 80),
        height: external ? bounds.height : Math.min(760, bounds.height - 80),
        title: 'CLEAN STAGE — DevAMathLab',
        backgroundColor: '#070a12',
        autoHideMenuBar: true,
        webPreferences: {
          contextIsolation: true,
          nodeIntegration: false,
          backgroundThrottling: false
        }
      }
    };
  });

  mainWindow.webContents.on('did-create-window', (childWin, details) => {
    if (details.url && details.url.includes('view=stage')) {
      stageWindow = childWin;
      const displays = screen.getAllDisplays();
      const primary = screen.getPrimaryDisplay();
      const external = displays.find(d => d.id !== primary.id);
      if (external) {
        childWin.maximize();
      }
      childWin.on('closed', () => {
        if (stageWindow === childWin) stageWindow = null;
      });
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
    if (stageWindow && !stageWindow.isDestroyed()) {
      stageWindow.close();
    }
  });
}

app.whenReady().then(() => {
  // Enable native desktop/window capture for Tab/Stage recording inside Electron
  if (session.defaultSession && session.defaultSession.setDisplayMediaRequestHandler) {
    session.defaultSession.setDisplayMediaRequestHandler(async (_request, callback) => {
      try {
        const sources = await desktopCapturer.getSources({ types: ['window', 'screen'] });
        const stageSource =
          sources.find(s => s.name.includes('CLEAN STAGE')) ||
          sources.find(s => s.name.includes('DevAMathLab')) ||
          sources[0];
        callback(stageSource ? { video: stageSource } : {});
      } catch {
        callback({});
      }
    });
  }

  createMainWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
