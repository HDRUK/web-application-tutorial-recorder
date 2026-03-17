import { useState, useEffect, useCallback } from 'react';
import { api } from './api';
import Controls from './components/Controls';
import StepList from './components/StepList';
import OverlaySettings from './components/OverlaySettings';
import StatusBar from './components/StatusBar';

const DEFAULT_OVERLAY_STYLE = {
  backgroundColor: 'rgba(0,0,0,0.8)',
  color: '#ffffff',
  fontSize: '16px',
  fontFamily: 'system-ui, sans-serif',
  padding: '14px 24px',
};

export default function App() {
  const [mode, setMode] = useState('idle'); // idle | recording | reviewing | playing | exporting
  const [url, setUrl] = useState('');
  const [steps, setSteps] = useState([]);
  const [downloadUrl, setDownloadUrl] = useState(null);
  const [overlayStyle, setOverlayStyle] = useState(DEFAULT_OVERLAY_STYLE);
  const [showOverlaySettings, setShowOverlaySettings] = useState(false);
  const [error, setError] = useState(null);
  const [statusMsg, setStatusMsg] = useState('');

  useEffect(() => {
    const unsubStep = api.onStepCaptured((step) => {
      setSteps((prev) => [...prev, step]);
    });

    const unsubPlayback = api.onPlaybackComplete(({ filename }) => {
      setDownloadUrl(`/api/download/${filename}`);
      setMode('reviewing');
      setStatusMsg('Playback complete — ready to download.');
    });

    const unsubError = api.onPlaybackError(({ error }) => {
      setError(error);
      setMode('reviewing');
      setStatusMsg('');
    });

    return () => {
      unsubStep();
      unsubPlayback();
      unsubError();
    };
  }, []);

  const handleStartRecording = useCallback(async () => {
    if (!url) return;
    setError(null);
    setStatusMsg('');
    setSteps([]);
    setDownloadUrl(null);

    const result = await api.startRecording(url);
    if (result.success) {
      setMode('recording');
    } else {
      setError(result.error);
    }
  }, [url]);

  const handleStopRecording = useCallback(async () => {
    const result = await api.stopRecording();
    if (result.success) {
      // Merge: use the server's canonical step list but keep any narrations
      // the user already typed in the UI (matched by step ID).
      setSteps((prev) => {
        const narrations = new Map(prev.map((s) => [s.id, s.narration]));
        return result.steps.map((s) => ({
          ...s,
          narration: narrations.get(s.id) || s.narration || '',
        }));
      });
      setMode('reviewing');
      setStatusMsg(`Recorded ${result.steps.length} steps.`);
    } else {
      setError(result.error);
      setMode('idle');
    }
  }, []);

  const handleUpdateNarration = useCallback((stepId, narration) => {
    setSteps((prev) => prev.map((s) => (s.id === stepId ? { ...s, narration } : s)));
  }, []);

  const handleDeleteStep = useCallback((stepId) => {
    setSteps((prev) => prev.filter((s) => s.id !== stepId));
  }, []);

  const handleStartPlayback = useCallback(async () => {
    setMode('playing');
    setStatusMsg('Playing back and converting to MP4…');
    const script = { startUrl: url, steps, overlayStyle };
    const result = await api.startPlayback(script);
    if (!result.success) {
      setError(result.error);
      setMode('reviewing');
      setStatusMsg('');
    }
    // success path handled by onPlaybackComplete socket event
  }, [url, steps, overlayStyle]);

  const handleDownloadVideo = useCallback(() => {
    if (!downloadUrl) return;
    const a = document.createElement('a');
    a.href = downloadUrl;
    a.download = 'tutorial.mp4';
    a.click();
  }, [downloadUrl]);

  const handleSaveScript = useCallback(() => {
    api.saveScript({ startUrl: url, steps, overlayStyle });
  }, [url, steps, overlayStyle]);

  const handleLoadScript = useCallback(async () => {
    try {
      const script = await api.loadScript();
      setUrl(script.startUrl || '');
      setSteps(script.steps || []);
      setOverlayStyle(script.overlayStyle || DEFAULT_OVERLAY_STYLE);
      setMode('reviewing');
      setStatusMsg(`Loaded ${script.steps?.length || 0} steps.`);
    } catch (err) {
      setError(err.message);
    }
  }, []);

  const handleReset = useCallback(() => {
    setMode('idle');
    setUrl('');
    setSteps([]);
    setDownloadUrl(null);
    setError(null);
    setStatusMsg('');
  }, []);

  return (
    <div className="app">
      <header className="app-header">
        <span className="app-title">Tutorial Recorder</span>
        <button
          className="btn-icon"
          onClick={() => setShowOverlaySettings((v) => !v)}
          title="Overlay style settings"
        >
          ⚙ Style
        </button>
      </header>

      {showOverlaySettings && (
        <OverlaySettings
          style={overlayStyle}
          onChange={setOverlayStyle}
          onClose={() => setShowOverlaySettings(false)}
        />
      )}

      <Controls
        mode={mode}
        url={url}
        onUrlChange={setUrl}
        onStartRecording={handleStartRecording}
        onStopRecording={handleStopRecording}
        onStartPlayback={handleStartPlayback}
        onDownloadVideo={handleDownloadVideo}
        onSaveScript={handleSaveScript}
        onLoadScript={handleLoadScript}
        onReset={handleReset}
        hasSteps={steps.length > 0}
        hasVideo={!!downloadUrl}
      />

      {error && (
        <div className="error-banner">
          <span>{error}</span>
          <button onClick={() => setError(null)}>×</button>
        </div>
      )}

      <StepList
        steps={steps}
        mode={mode}
        onUpdateNarration={handleUpdateNarration}
        onDeleteStep={handleDeleteStep}
      />

      <StatusBar mode={mode} stepCount={steps.length} message={statusMsg} />
    </div>
  );
}
