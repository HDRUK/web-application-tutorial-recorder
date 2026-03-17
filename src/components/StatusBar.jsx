const MODE_LABELS = {
  idle: 'Idle',
  recording: 'Recording',
  reviewing: 'Review',
  playing: 'Playing',
  exporting: 'Exporting',
};

export default function StatusBar({ mode, stepCount, message }) {
  const autoLabel =
    mode === 'recording'
      ? `Recording… ${stepCount} step${stepCount !== 1 ? 's' : ''} captured`
      : mode === 'playing'
      ? 'Playing back — please wait…'
      : mode === 'exporting'
      ? 'Exporting to MP4…'
      : message || (stepCount > 0 ? `${stepCount} steps ready` : 'Ready');

  return (
    <div className={`status-bar status-bar--${mode}`}>
      <span className="status-mode">{MODE_LABELS[mode] || mode}</span>
      <span className="status-text">{autoLabel}</span>
    </div>
  );
}
