import { io } from 'socket.io-client';

const socket = io();

async function post(path, body) {
  const res = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  return res.json();
}

export const api = {
  // Recording
  startRecording: (url) => post('/api/start-recording', { url }),
  stopRecording: () => post('/api/stop-recording', {}),

  // Playback (server handles webm→mp4 conversion, returns a download URL)
  startPlayback: (script) => post('/api/start-playback', { script }),

  // Script persistence — handled entirely in the browser
  saveScript(script) {
    const blob = new Blob([JSON.stringify(script, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'tutorial-script.json';
    a.click();
    URL.revokeObjectURL(url);
  },

  loadScript() {
    return new Promise((resolve, reject) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = '.json,application/json';
      input.onchange = () => {
        const file = input.files[0];
        if (!file) return reject(new Error('No file selected'));
        const reader = new FileReader();
        reader.onload = (e) => {
          try {
            resolve(JSON.parse(e.target.result));
          } catch {
            reject(new Error('Invalid JSON file'));
          }
        };
        reader.onerror = () => reject(new Error('Failed to read file'));
        reader.readAsText(file);
      };
      input.click();
    });
  },

  // Real-time events from the server
  onStepCaptured(callback) {
    socket.on('step-captured', callback);
    return () => socket.off('step-captured', callback);
  },

  onPlaybackComplete(callback) {
    socket.on('playback-complete', callback);
    return () => socket.off('playback-complete', callback);
  },

  onPlaybackError(callback) {
    socket.on('playback-error', callback);
    return () => socket.off('playback-error', callback);
  },
};
