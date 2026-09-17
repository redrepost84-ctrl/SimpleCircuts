const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
    saveJson:        (json) => ipcRenderer.invoke('save-json', json),
    openJson:        ()     => ipcRenderer.invoke('open-json'),
    saveContraption: (json) => ipcRenderer.invoke('save-contraption', json),
    openContraption: ()     => ipcRenderer.invoke('open-contraption'),
    getSaveDirs:     ()     => ipcRenderer.invoke('get-save-dirs'),
    openSavesFolder: ()     => ipcRenderer.invoke('open-saves-folder'),
    isElectron:      true,
});