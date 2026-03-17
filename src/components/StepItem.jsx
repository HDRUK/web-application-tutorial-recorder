import { useRef, useEffect } from 'react';

const STEP_ICONS = {
  navigate: '→',
  click: '↖',
  fill: '✎',
  select: '▾',
  check: '☑',
  keypress: '⌨',
  scroll: '↕',
  upload: '⇑',
};

function describeStep(step) {
  switch (step.type) {
    case 'navigate':
      return `Navigate → ${step.url}`;
    case 'click': {
      const label = step.text ? `"${step.text.slice(0, 50)}"` : step.selector;
      return `Click ${step.tag ? `<${step.tag}>` : ''} ${label}`;
    }
    case 'fill':
      return `Fill ${step.label || step.selector} = "${step.value}"`;
    case 'select':
      return `Select "${step.text}" in ${step.label || step.selector}`;
    case 'check':
      return `${step.checked ? 'Check' : 'Uncheck'} ${step.label || step.selector}`;
    case 'keypress':
      return `Key: ${step.key}`;
    case 'scroll':
      return `Scroll to (${step.x}, ${step.y})`;
    case 'upload':
      return `Upload: ${(step.files || []).join(', ')}`;
    default:
      return step.type;
  }
}

export default function StepItem({ step, index, isLatest, onUpdateNarration, onDelete, readonly }) {
  const inputRef = useRef(null);

  // Focus the narration field as soon as this step appears during recording
  useEffect(() => {
    if (isLatest && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isLatest]);

  return (
    <div className={`step-item${isLatest ? ' step-item--active' : ''}`}>
      <div className="step-header">
        <span className="step-number">{index + 1}</span>
        <span className="step-icon">{STEP_ICONS[step.type] || '•'}</span>
        <span className="step-desc" title={describeStep(step)}>
          {describeStep(step)}
        </span>
        {!readonly && (
          <button
            className="step-delete"
            onClick={() => onDelete(step.id)}
            title="Remove this step"
          >
            ×
          </button>
        )}
      </div>

      <input
        ref={inputRef}
        type="text"
        className="narration-input"
        placeholder="Narration for this step (optional)…"
        value={step.narration || ''}
        onChange={(e) => onUpdateNarration(step.id, e.target.value)}
        disabled={readonly}
      />
    </div>
  );
}
