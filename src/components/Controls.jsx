export default function Controls({
  mode,
  url,
  onUrlChange,
  onStartRecording,
  onStopRecording,
  onStartPlayback,
  onDownloadVideo,
  onSaveScript,
  onLoadScript,
  onReset,
  hasSteps,
  hasVideo,
}) {
  const isRecording = mode === 'recording';
  const isBusy = mode === 'playing' || mode === 'exporting';

  return (
    <div className="controls">
      <div className="url-row">
        <input
          className="url-input"
          type="url"
          placeholder="https://example.com"
          value={url}
          onChange={(e) => onUrlChange(e.target.value)}
          disabled={isRecording || isBusy}
          onKeyDown={(e) => e.key === 'Enter' && !isRecording && !isBusy && onStartRecording()}
        />

        {!isRecording && !isBusy && (
          <button
            className="btn btn-record"
            onClick={onStartRecording}
            disabled={!url.trim()}
            title="Start recording"
          >
            ● Record
          </button>
        )}

        {isRecording && (
          <button className="btn btn-stop" onClick={onStopRecording} title="Stop recording">
            ■ Stop
          </button>
        )}
      </div>

      <div className="action-row">
        <button
          className="btn btn-secondary"
          onClick={onLoadScript}
          disabled={isRecording || isBusy}
          title="Load a saved script"
        >
          ↑ Load
        </button>

        {hasSteps && (
          <>
            <button
              className="btn btn-secondary"
              onClick={onSaveScript}
              disabled={isRecording || isBusy}
              title="Download script as JSON"
            >
              ↓ Save
            </button>

            <button
              className="btn btn-primary"
              onClick={onStartPlayback}
              disabled={isBusy || isRecording}
              title="Replay and record video"
            >
              ▶ Replay
            </button>

            {hasVideo && (
              <button
                className="btn btn-success"
                onClick={onDownloadVideo}
                title="Download the recorded MP4"
              >
                ↓ Download MP4
              </button>
            )}

            <button
              className="btn btn-danger-outline"
              onClick={onReset}
              disabled={isRecording || isBusy}
              title="Clear and start over"
            >
              ✕ Reset
            </button>
          </>
        )}
      </div>
    </div>
  );
}
