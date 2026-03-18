const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');
const fs = require('fs');
const os = require('os');
const open = require('open');

const Recorder = require('./recorder');
const Player = require('./player');
const Exporter = require('./exporter');

const app = express();
const httpServer = http.createServer(app);
const io = new Server(httpServer);

app.use(express.json({ limit: '50mb' }));
app.use(express.static(path.join(__dirname, 'dist')));

// Temp directory for recorded videos
const VIDEO_DIR = path.join(os.tmpdir(), 'tutorial-recorder-videos');
fs.mkdirSync(VIDEO_DIR, { recursive: true });
console.log('[server] Video directory:', VIDEO_DIR);

let recorder = null;
let player = null;

// ── Recording ─────────────────────────────────────────────────────────────────

app.post('/api/start-recording', async (req, res) => {
  const { url } = req.body;
  if (!url) return res.json({ success: false, error: 'URL is required' });
  try {
    recorder = new Recorder({
      onStep: (step) => io.emit('step-captured', step),
    });
    await recorder.start(url);
    res.json({ success: true });
  } catch (err) {
    recorder = null;
    res.json({ success: false, error: err.message });
  }
});

app.post('/api/stop-recording', async (req, res) => {
  if (!recorder) return res.json({ success: false, error: 'No active recording' });
  try {
    const steps = await recorder.stop();
    recorder = null;
    res.json({ success: true, steps });
  } catch (err) {
    recorder = null;
    res.json({ success: false, error: err.message });
  }
});

// ── Playback ──────────────────────────────────────────────────────────────────

app.post('/api/start-playback', async (req, res) => {
  const { script } = req.body;
  if (!script) return res.json({ success: false, error: 'Script is required' });
  try {
    player = new Player();
    console.log('[playback] Starting Playwright playback...');
    const webmPath = await player.play(script, VIDEO_DIR);
    player = null;

    console.log('[playback] webmPath returned:', webmPath);

    if (!webmPath) {
      throw new Error('Playwright did not produce a video file. Ensure the session lasted long enough to record frames.');
    }
    if (!fs.existsSync(webmPath)) {
      throw new Error(`Playwright video path does not exist on disk: ${webmPath}`);
    }

    const webmSize = fs.statSync(webmPath).size;
    console.log(`[playback] webm file exists, size: ${webmSize} bytes`);

    const mp4Name = `recording-${Date.now()}.mp4`;
    const mp4Path = path.join(VIDEO_DIR, mp4Name);
    console.log('[playback] Converting to MP4:', mp4Path);

    const exporter = new Exporter();
    await exporter.toMp4(webmPath, mp4Path);

    if (!fs.existsSync(mp4Path)) {
      throw new Error('ffmpeg conversion produced no output file.');
    }
    console.log(`[playback] MP4 ready, size: ${fs.statSync(mp4Path).size} bytes`);

    // Clean up the source webm
    try { fs.unlinkSync(webmPath); } catch (_) {}

    io.emit('playback-complete', { filename: mp4Name });
    res.json({ success: true, filename: mp4Name });
  } catch (err) {
    player = null;
    console.error('[playback] Error:', err.message);
    io.emit('playback-error', { error: err.message });
    res.json({ success: false, error: err.message });
  }
});

// ── Explicit download route (avoids static-file 404 ambiguity) ───────────────

app.get('/api/download/:filename', (req, res) => {
  const filename = path.basename(req.params.filename); // prevent path traversal
  const filePath = path.join(VIDEO_DIR, filename);
  console.log('[download] Request for:', filePath);
  if (!fs.existsSync(filePath)) {
    console.error('[download] File not found:', filePath);
    return res.status(404).json({ error: 'File not found' });
  }
  res.download(filePath, 'tutorial.mp4', (err) => {
    if (err) console.error('[download] Send error:', err.message);
  });
});

// ── Catch-all: serve the React app ───────────────────────────────────────────

app.get('*', (_req, res) => {
  res.sendFile(path.join(__dirname, 'src', 'index.html'));
});

// ── Start ─────────────────────────────────────────────────────────────────────

function startServer(port) {
  return new Promise((resolve, reject) => {
    httpServer
      .listen(port, '127.0.0.1', () => {
        const actual = httpServer.address().port;
        console.log(`[server] Listening on http://localhost:${actual}`);
        resolve(actual);
      })
      .on('error', (err) => {
        // Port in use — let the OS pick a free one
        if (err.code === 'EADDRINUSE') {
          httpServer.listen(0, '127.0.0.1', () => {
            resolve(httpServer.address().port);
          });
        } else {
          reject(err);
        }
      });
  });
}

module.exports = { startServer };

// Standalone mode: `node server.js` or `npm run standalone`
if (require.main === module) {
  const PORT = process.env.PORT || 3535;
  startServer(PORT).then((port) => {
    const url = `http://localhost:${port}`;
    console.log(`Tutorial Recorder running at ${url}`);
    open(url).catch(() => console.log(`Open your browser at ${url}`));
  });
}
