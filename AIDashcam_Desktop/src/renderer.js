// Navigation logic
const navDashboard = document.getElementById('nav-dashboard');
const navVision = document.getElementById('nav-vision');
const navSettings = document.getElementById('nav-settings');

const viewDashboard = document.getElementById('view-dashboard');
const viewVision = document.getElementById('view-vision');
const viewSettings = document.getElementById('view-settings');

function activate(nav, view) {
    [navDashboard, navVision, navSettings].forEach(n => n.classList.remove('active'));
    [viewDashboard, viewVision, viewSettings].forEach(v => v.classList.remove('active'));
    nav.classList.add('active');
    view.classList.add('active');
}

navDashboard.addEventListener('click', (e) => { e.preventDefault(); activate(navDashboard, viewDashboard); });
navVision.addEventListener('click', (e) => { e.preventDefault(); activate(navVision, viewVision); });
navSettings.addEventListener('click', (e) => { e.preventDefault(); activate(navSettings, viewSettings); });

// Telemetry Updates
window.api.onTelemetry((data) => {
    if(data.distance_cm !== undefined) {
        document.getElementById('val-distance').innerText = data.distance_cm.toFixed(1);
    }
    if(data.free_heap !== undefined) {
        document.getElementById('val-heap').innerText = Math.round(data.free_heap / 1024);
    }
    if(data.cpu_temp !== undefined) {
        document.getElementById('val-temp').innerText = data.cpu_temp.toFixed(1);
    }
    if(data.ambient_lux !== undefined) {
        document.getElementById('val-lux').innerText = data.ambient_lux;
    }
    if(data.uptime_s !== undefined) {
        const upMins = Math.floor(data.uptime_s / 60);
        const upSecs = data.uptime_s % 60;
        document.getElementById('val-uptime').innerText = `${upMins}m ${upSecs}s`;
    }
});

// Chat Log Updates
const logsContainer = document.getElementById('logs-container');
const logsCount = document.getElementById('logs-count');
let totalLogs = 0;

window.api.onChatLog((data) => {
    const { type, payload } = data;
    
    const emptyState = logsContainer.querySelector('.empty-state');
    if(emptyState) {
        emptyState.remove();
    }

    const logEl = document.createElement('div');
    logEl.classList.add('log-item');
    logEl.classList.add(type === 'incoming' ? 'log-incoming' : 'log-outgoing');
    
    let formattedText = "";
    try {
        formattedText = JSON.stringify(payload, null, 2);
    } catch(e) {
        formattedText = String(payload);
    }

    // prevent XSS via mapping
    const map = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' };
    formattedText = formattedText.replace(/[&<>"']/g, function(m) { return map[m]; });

    logEl.innerHTML = `<strong>${type.toUpperCase()} REQUEST:</strong>\n${formattedText}`;
    
    logsContainer.prepend(logEl);
    
    totalLogs++;
    logsCount.innerText = `${totalLogs} Events`;
    
    if (logsContainer.children.length > 50) {
        logsContainer.lastElementChild.remove();
    }
});

// Settings save
const btnSaveKey = document.getElementById('btn-save-key');
const inputApiKey = document.getElementById('input-api-key');
const inputIp = document.getElementById('input-dashcam-ip');
const statusKey = document.getElementById('status-key');

btnSaveKey.addEventListener('click', () => {
    const key = inputApiKey.value.trim();
    const ip = inputIp.value.trim();
    
    if (key) window.api.saveApiKey(key);
    
    if (ip) {
        document.getElementById('vid-stream').src = `http://${ip}:81/stream`;
    }
    
    statusKey.innerText = "Settings saved successfully!";
    setTimeout(() => { statusKey.innerText = ""; }, 3000);
});

// Vision Web Cam Logic
const vidStream = document.getElementById('vid-stream');
const vidCanvas = document.getElementById('vid-canvas');
const btnSnapshot = document.getElementById('btn-snapshot');
const btnRecord = document.getElementById('btn-record');
const recDot = document.getElementById('rec-dot');

// Snapshot logic
btnSnapshot.addEventListener('click', () => {
    const ctx = vidCanvas.getContext('2d');
    vidCanvas.width = vidStream.naturalWidth || 640;
    vidCanvas.height = vidStream.naturalHeight || 480;
    ctx.drawImage(vidStream, 0, 0, vidCanvas.width, vidCanvas.height);
    const dataUrl = vidCanvas.toDataURL('image/jpeg', 0.9);
    window.api.saveSnapshot(dataUrl);
});

// Recording logic
let mediaRecorder;
let recordedChunks = [];
let isRecording = false;
let drawInterval;

btnRecord.addEventListener('click', () => {
    if (!isRecording) {
        // Start Record
        isRecording = true;
        btnRecord.innerText = "⏹ Stop Recording";
        btnRecord.classList.add('recording');
        recDot.style.display = 'flex';
        recordedChunks = [];

        // Draw loop
        vidCanvas.width = vidStream.naturalWidth || 640;
        vidCanvas.height = vidStream.naturalHeight || 480;
        const ctx = vidCanvas.getContext('2d');
        
        drawInterval = setInterval(() => {
            ctx.drawImage(vidStream, 0, 0, vidCanvas.width, vidCanvas.height);
        }, 1000 / 25); // 25 fps

        const stream = vidCanvas.captureStream(25);
        mediaRecorder = new MediaRecorder(stream, { mimeType: 'video/webm' });
        
        mediaRecorder.ondataavailable = (e) => {
            if (e.data.size > 0) recordedChunks.push(e.data);
        };
        
        mediaRecorder.onstop = async () => {
            const blob = new Blob(recordedChunks, { type: 'video/webm' });
            const arrayBuffer = await blob.arrayBuffer();
            window.api.saveRecording(arrayBuffer);
        };

        mediaRecorder.start();
    } else {
        // Stop Record
        isRecording = false;
        btnRecord.innerText = "🔴 Start Recording";
        btnRecord.classList.remove('recording');
        recDot.style.display = 'none';
        
        clearInterval(drawInterval);
        mediaRecorder.stop();
    }
});
