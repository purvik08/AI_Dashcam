const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
    onTelemetry: (callback) => ipcRenderer.on('telemetry-update', (_event, value) => callback(value)),
    onChatLog: (callback) => ipcRenderer.on('chat-log', (_event, value) => callback(value)),
    saveApiKey: (key) => ipcRenderer.send('save-api-key', key),
    saveSnapshot: (base64) => ipcRenderer.send('save-snapshot', base64),
    saveRecording: (buffer) => ipcRenderer.send('save-recording', buffer)
});
