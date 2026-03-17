// Helper: parse any background colour string into { hex, opacity }
function parseBackground(bg = '') {
  if (bg.startsWith('#')) return { hex: bg, opacity: 1 };
  const m = bg.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
  if (!m) return { hex: '#000000', opacity: 0.8 };
  const r = parseInt(m[1]).toString(16).padStart(2, '0');
  const g = parseInt(m[2]).toString(16).padStart(2, '0');
  const b = parseInt(m[3]).toString(16).padStart(2, '0');
  return { hex: `#${r}${g}${b}`, opacity: m[4] !== undefined ? parseFloat(m[4]) : 1 };
}

function buildBackground(hex, opacity) {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgba(${r},${g},${b},${opacity})`;
}

export default function OverlaySettings({ style, onChange, onClose }) {
  const update = (key, value) => onChange({ ...style, [key]: value });

  const { hex: bgHex, opacity: bgOpacity } = parseBackground(style.backgroundColor);

  return (
    <div className="overlay-settings">
      <div className="overlay-settings-header">
        <h3>Narration Overlay Style</h3>
        <button className="btn-close" onClick={onClose} title="Close">×</button>
      </div>

      <div className="overlay-settings-body">
        <label className="setting-field">
          <span>Background</span>
          <input
            type="color"
            value={bgHex}
            onChange={(e) => update('backgroundColor', buildBackground(e.target.value, bgOpacity))}
          />
        </label>

        <label className="setting-field">
          <span>Opacity</span>
          <div className="range-row">
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={bgOpacity}
              onChange={(e) =>
                update('backgroundColor', buildBackground(bgHex, parseFloat(e.target.value)))
              }
            />
            <span className="range-val">{Math.round(bgOpacity * 100)}%</span>
          </div>
        </label>

        <label className="setting-field">
          <span>Text colour</span>
          <input
            type="color"
            value={style.color || '#ffffff'}
            onChange={(e) => update('color', e.target.value)}
          />
        </label>

        <label className="setting-field">
          <span>Font size</span>
          <select
            value={style.fontSize || '16px'}
            onChange={(e) => update('fontSize', e.target.value)}
          >
            {['12px', '14px', '16px', '18px', '20px', '24px'].map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
        </label>

        <label className="setting-field">
          <span>Font family</span>
          <select
            value={style.fontFamily || 'system-ui, sans-serif'}
            onChange={(e) => update('fontFamily', e.target.value)}
          >
            <option value="system-ui, sans-serif">System</option>
            <option value="Georgia, serif">Serif</option>
            <option value="'Courier New', monospace">Monospace</option>
          </select>
        </label>
      </div>

      {/* Live preview */}
      <div
        className="overlay-preview"
        style={{
          backgroundColor: style.backgroundColor,
          color: style.color,
          fontSize: style.fontSize,
          fontFamily: style.fontFamily,
          padding: style.padding || '14px 24px',
        }}
      >
        Preview: This is how narration text will appear during playback.
      </div>
    </div>
  );
}
