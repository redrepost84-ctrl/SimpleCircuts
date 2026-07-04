const { app, BrowserWindow, ipcMain, dialog, shell } = require('electron');
const path = require('path');
const fs = require('fs');

// Resolve the Saves directory relative to the app (works both dev and packaged)
const SAVES_DIR = app.isPackaged
    ? path.join(path.dirname(app.getPath('exe')), 'Saves')
    : path.join(__dirname, 'Saves');

const JSONS_DIR   = path.join(SAVES_DIR, 'JSONs');
const CONTRAP_DIR = path.join(SAVES_DIR, 'Contraptions');

// Ensure save dirs exist on startup
function ensureDirs() {
    [SAVES_DIR, JSONS_DIR, CONTRAP_DIR].forEach(d => {
        if (!fs.existsSync(d)) fs.mkdirSync(d, { recursive: true });
    });
}

function createWindow() {
    ensureDirs();

    const win = new BrowserWindow({
        width: 1280,
        height: 800,
        minWidth: 800,
        minHeight: 600,
        title: 'SimpleCircuits',
        icon: path.join(__dirname, 'assets', 'icons', 'logo.png'),
        backgroundColor: '#0a0a0a',
        webPreferences: {
            preload: path.join(__dirname, 'electron-preload.js'),
            contextIsolation: true,
            nodeIntegration: false,
        }
    });

    win.loadFile('index.html');
    win.setMenuBarVisibility(false);
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
});

app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
});

// ── IPC: Save JSON ────────────────────────────────────────────────────────────
ipcMain.handle('save-json', async (event, jsonString) => {
    const { filePath, canceled } = await dialog.showSaveDialog({
        title: 'Save Circuit',
        defaultPath: path.join(JSONS_DIR, `circuit-${Date.now()}.json`),
        filters: [{ name: 'SimpleCircuits JSON', extensions: ['json'] }]
    });
    if (canceled || !filePath) return { ok: false };
    fs.writeFileSync(filePath, jsonString, 'utf8');
    return { ok: true, filePath };
});

// ── IPC: Open JSON ────────────────────────────────────────────────────────────
ipcMain.handle('open-json', async () => {
    const { filePaths, canceled } = await dialog.showOpenDialog({
        title: 'Open Circuit',
        defaultPath: JSONS_DIR,
        filters: [{ name: 'SimpleCircuits JSON', extensions: ['json'] }],
        properties: ['openFile']
    });
    if (canceled || !filePaths.length) return { ok: false };
    const content = fs.readFileSync(filePaths[0], 'utf8');
    return { ok: true, content, filePath: filePaths[0] };
});

// ── IPC: Save Contraption ──────────────────────────────────────────────────────
ipcMain.handle('save-contraption', async (event, jsonString) => {
    const { filePath, canceled } = await dialog.showSaveDialog({
        title: 'Save Contraption',
        defaultPath: path.join(CONTRAP_DIR, `contraption-${Date.now()}.json`),
        filters: [{ name: 'SimpleCircuits Contraption', extensions: ['json'] }]
    });
    if (canceled || !filePath) return { ok: false };
    fs.writeFileSync(filePath, jsonString, 'utf8');
    return { ok: true, filePath };
});

// ── IPC: Open Contraption ──────────────────────────────────────────────────────
ipcMain.handle('open-contraption', async () => {
    const { filePaths, canceled } = await dialog.showOpenDialog({
        title: 'Open Contraption',
        defaultPath: CONTRAP_DIR,
        filters: [{ name: 'SimpleCircuits Contraption', extensions: ['json'] }],
        properties: ['openFile']
    });
    if (canceled || !filePaths.length) return { ok: false };
    const content = fs.readFileSync(filePaths[0], 'utf8');
    return { ok: true, content, filePath: filePaths[0] };
});

// ── IPC: Get save paths ───────────────────────────────────────────────────────
ipcMain.handle('get-save-dirs', () => ({
    saves: SAVES_DIR,
    jsons: JSONS_DIR,
    contraptions: CONTRAP_DIR
}));

// ── IPC: Open Saves folder in Explorer ───────────────────────────────────────
ipcMain.handle('open-saves-folder', () => {
    shell.openPath(SAVES_DIR);
});