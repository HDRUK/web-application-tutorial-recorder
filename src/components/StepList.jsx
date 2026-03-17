import { useEffect, useRef } from 'react';
import StepItem from './StepItem';

export default function StepList({ steps, mode, onUpdateNarration, onDeleteStep }) {
  const listRef = useRef(null);
  const isRecording = mode === 'recording';

  // Auto-scroll to latest step while recording
  useEffect(() => {
    if (isRecording && listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [steps.length, isRecording]);

  if (steps.length === 0) {
    return (
      <div className="steps-empty">
        <p>No steps recorded yet.</p>
        <p>Enter a URL above and click Record to begin, or load a saved script.</p>
      </div>
    );
  }

  return (
    <div className="steps-container">
      <div className="steps-header">
        <span>Steps ({steps.length})</span>
        {isRecording && <span className="recording-badge">● Recording</span>}
      </div>
      <div className="steps-list" ref={listRef}>
        {steps.map((step, index) => (
          <StepItem
            key={step.id}
            step={step}
            index={index}
            isLatest={isRecording && index === steps.length - 1}
            onUpdateNarration={onUpdateNarration}
            onDelete={onDeleteStep}
            readonly={mode === 'playing' || mode === 'exporting'}
          />
        ))}
      </div>
    </div>
  );
}
