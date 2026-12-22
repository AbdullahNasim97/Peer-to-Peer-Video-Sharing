import { Check, Palette } from 'lucide-react';
import { useTheme, type ThemeId } from '../context/ThemeContext';
import { Dialog } from './Dialog';

interface ThemeSelectorModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface ThemeColors {
  bg: string;
  surface: string;
  primary: string;
  accent: string;
}

/** Relative luminance check so preview "text" lines stay visible on light and dark themes. */
function isLight(hex: string) {
  const n = parseInt(hex.replace('#', '').slice(0, 6), 16);
  if (Number.isNaN(n)) return false;
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return 0.299 * r + 0.587 * g + 0.114 * b > 160;
}

function ThemePreview({ colors }: { colors: ThemeColors }) {
  const line = isLight(colors.bg) ? 'rgba(15, 23, 42, 0.18)' : 'rgba(255, 255, 255, 0.16)';
  const edge = isLight(colors.bg) ? 'rgba(15, 23, 42, 0.12)' : 'rgba(255, 255, 255, 0.08)';
  return (
    <div className="theme-preview" aria-hidden="true" style={{ background: colors.bg, borderColor: edge }}>
      <div className="tp-bar" style={{ background: colors.surface, borderColor: edge }}>
        <span className="tp-dot" style={{ background: colors.primary }} />
        <span className="tp-line" style={{ width: 28, background: line }} />
        <span style={{ flex: 1 }} />
        <span className="tp-line" style={{ width: 14, background: line }} />
        <span className="tp-line" style={{ width: 14, background: line }} />
      </div>
      <div className="tp-body">
        <div className="tp-panel" style={{ background: colors.surface, borderColor: edge }}>
          <span className="tp-line" style={{ width: '70%', background: line }} />
          <span className="tp-line" style={{ width: '45%', background: line }} />
          <span className="tp-btn" style={{ background: colors.primary }} />
        </div>
        <div className="tp-panel tp-wide" style={{ background: colors.surface, borderColor: edge }}>
          <span className="tp-line" style={{ width: '40%', background: line }} />
          <span className="tp-card" style={{ borderColor: edge }}>
            <span className="tp-dot" style={{ background: colors.accent }} />
            <span className="tp-line" style={{ width: '50%', background: line }} />
          </span>
        </div>
      </div>
    </div>
  );
}

export function ThemeSelectorModal({ isOpen, onClose }: ThemeSelectorModalProps) {
  const { theme, setTheme, availableThemes } = useTheme();
  if (!isOpen) return null;

  return (
    <Dialog
      title="Themes"
      icon={<Palette size={18} aria-hidden="true" />}
      size="md"
      onClose={onClose}
      footer={<button className="btn btn-primary" onClick={onClose}>Done</button>}
    >
      <div className="theme-grid">
        {availableThemes.map((item) => {
          const isSelected = theme === item.id;
          return (
            <button
              key={item.id}
              type="button"
              className="theme-card"
              onClick={() => setTheme(item.id as ThemeId)}
              aria-pressed={isSelected}
            >
              <span className="theme-card-head">
                <span className="theme-name">{item.name}</span>
                <span className="badge">{item.badge}</span>
                {isSelected && <span className="theme-check"><Check size={12} strokeWidth={3} /></span>}
              </span>
              <span className="theme-desc">{item.description}</span>
              <ThemePreview colors={item.colors} />
            </button>
          );
        })}
      </div>
    </Dialog>
  );
}
