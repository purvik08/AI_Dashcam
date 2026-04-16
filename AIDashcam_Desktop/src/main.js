const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');
const express = require('express');
const cors = require('cors');
const axios = require('axios');

let mainWindow;

// --- Express Server Setup ---
const server = express();
server.use(cors());
server.use(express.json());

// Relay Express events to Electron UI
function notifyUI(channel, data) {
    if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send(channel, data);
    }
}

// Global state for AI interactions
let userApiKey = "";

server.post('/api/telemetry', (req, res) => {
    notifyUI('telemetry-update', req.body);
    res.json({ status: "success" });
});

server.post('/api/chat', async (req, res) => {
    notifyUI('chat-log', { type: "incoming", payload: req.body });
    
    let expression = 0; // neutral
    let mood = "#00FFFF"; // cyan
    let drive_x = 0;
    let drive_y = 0;
    
    if (userApiKey && userApiKey.length > 10 && userApiKey.startsWith("sk-")) {
       try {
           const openAIRes = await axios.post('https://api.openai.com/v1/chat/completions', req.body, {
               headers: { 'Authorization': `Bearer ${userApiKey}`, 'Content-Type': 'application/json' }
           });
           const replyText = openAIRes.data.choices[0].message.content;
           try {
               const parsedAI = JSON.parse(replyText);
               res.json(parsedAI);
               notifyUI('chat-log', { type: "outgoing", payload: parsedAI });
               return;
           } catch(e) {
               console.log("Failed to parse strict JSON from OpenAI", e);
           }
       } catch (err) {
           console.log("OpenAI API Error", err.response ? err.response.data : err.message);
       }
    }

    // Fallback Mock Response:
    const mockReponse = {
        reply: "I am ready and listening.",
        expression: 1, // happy
        drive_x: 0,
        drive_y: 50, // slightly forward
        pan_deg: 90,
        tilt_deg: 90,
        mood: "#FF00FF", // magenta
        play_sound: false,
        sound_id: 1
    };
    
    notifyUI('chat-log', { type: "outgoing", payload: mockReponse });
    res.json(mockReponse);
});

server.listen(8080, '0.0.0.0', () => {
    console.log("Dashcam AI Server running on port 8080");
});

// --- Electron Window Setup ---
function createWindow() {
    mainWindow = new BrowserWindow({
        width: 1100,
        height: 750,
        webPreferences: {
            preload: path.join(__dirname, 'preload.js'),
            contextIsolation: true,
            nodeIntegration: false
        },
        backgroundColor: '#1e1e2f',
        show: false
    });

    mainWindow.loadFile(path.join(__dirname, 'index.html'));
    
    mainWindow.once('ready-to-show', () => {
        mainWindow.show();
    });
}

app.whenReady().then(() => {
    createWindow();

    app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) {
            createWindow();
        }
    });
});

app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
        app.quit();
    }
});

ipcMain.on('save-api-key', (event, key) => {
    userApiKey = key;
    console.log("Updated API Key");
});

const fs = require('fs');
const os = require('os');

ipcMain.on('save-snapshot', (event, base64Data) => {
    const desktopPath = path.join(os.homedir(), 'Desktop');
    const b64Data = base64Data.replace(/^data:image\/jpeg;base64,/, "");
    const filepath = path.join(desktopPath, `dashcam_snap_${Date.now()}.jpg`);
    fs.writeFile(filepath, b64Data, 'base64', (err) => {
        if (err) console.error("Snapshot save failed:", err);
        else console.log("Snapshot saved to:", filepath);
    });
});

ipcMain.on('save-recording', (event, arrayBuffer) => {
    const desktopPath = path.join(os.homedir(), 'Desktop');
    const filepath = path.join(desktopPath, `dashcam_rec_${Date.now()}.webm`);
    fs.writeFile(filepath, Buffer.from(arrayBuffer), (err) => {
        if (err) console.error("Recording save failed:", err);
        else console.log("Recording saved to:", filepath);
    });
});
