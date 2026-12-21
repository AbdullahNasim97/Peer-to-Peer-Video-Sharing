import React from 'react';
import { X, Check, Palette } from 'lucide-react';
import { useTheme, type ThemeId } from '../context/ThemeContext';
import { useEscapeKey } from '../hooks/useEscapeKey';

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

export const ThemeSelectorModal: React.FC<ThemeSelectorModalProps> = ({ isOpen, onClose }) => {
  const { theme, setTheme, availableThemes } = useTheme();

  useEscapeKey(onClose, isOpen);

  if (!isOpen) return null;

  return (
    <div className="modal-overlay" onClick={onClose} style={{ zIndex: 10500 }}>
      <div
        className="glass-panel modal-content"
        onClick={(e) => e.stopPropagation()}
        style={{
          maxWidth: '620px',
          width: '92%',
          maxHeight: '85vh',
          display: 'flex',
          flexDirection: 'column',
          padding: '1.5rem',
          borderRadius: 'var(--radius-xl)',
          gap: '1.25rem',
        }}
      >
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div
              style={{
                width: '36px',
                height: '36px',
                borderRadius: 'var(--radius-md)',
                background: 'var(--brand-tint)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--brand-light)',
              }}
            >
              <Palette size={20} />
            </div>
            <div>
              <h2 style={{ fontSize: '1.25rem', fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}>
                Visual Themes
              </h2>
              <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                Personalize your screen sharing studio interface
              </p>
            </div>
          </div>
          <button
            className="btn btn-icon"
            onClick={onClose}
            style={{ width: '32px', height: '32px', borderRadius: '50%' }}
            title="Close"
            aria-label="Close"
          >
            <X size={16} />
          </button>
        </div>

        {/* Theme Grid */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))',
            gap: '0.85rem',
            overflowY: 'auto',
            paddingRight: '4px',
          }}
        >
          {availableThemes.map((item) => {
            const isSelected = theme === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTheme(item.id as ThemeId)}
                aria-pressed={isSelected}
                style={{
                  textAlign: 'left',
                  background: isSelected ? 'var(--bg-hover)' : 'var(--bg-surface)',
                  border: isSelected ? '2px solid var(--border-focus)' : '1px solid var(--border-default)',
                  borderRadius: 'var(--radius-lg)',
                  padding: '1rem',
                  cursor: 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.75rem',
                  position: 'relative',
                  transition: 'all 0.15s ease-in-out',
                  boxShadow: isSelected ? '0 0 16px var(--brand-glow)' : 'var(--shadow-sm)',
                }}
              >
                {/* Top Row: Title + Badge */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <span style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--text-primary)' }}>
                      {item.name}
                    </span>
                    <span
                      style={{
                        fontSize: '0.65rem',
                        fontWeight: 600,
                        padding: '1px 6px',
                        borderRadius: '9999px',
                        background: 'var(--bg-elevated)',
                        color: 'var(--text-muted)',
                        border: '1px solid var(--border-subtle)',
                      }}
                    >
                      {item.badge}
                    </span>
                  </div>
                  {isSelected && (
                    <div
                      style={{
                        width: '20px',
                        height: '20px',
                        borderRadius: '50%',
                        background: 'var(--brand)',
                        color: '#ffffff',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <Check size={12} strokeWidth={3} />
                    </div>
                  )}
                </div>

                <p style={{ margin: 0, fontSize: '0.76rem', color: 'var(--text-secondary)', lineHeight: 1.35 }}>
                  {item.description}
                </p>

                {/* Miniature preview of the app in this theme */}
                <ThemePreview colors={item.colors} />
              </button>
            );
          })}
        </div>

        {/* Footer */}
        <div style={{ display: 'flex', justifyContent: 'flex-end', paddingTop: '0.5rem', borderTop: '1px solid var(--border-subtle)' }}>
          <button className="btn btn-primary" onClick={onClose} style={{ minWidth: '90px' }}>
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
