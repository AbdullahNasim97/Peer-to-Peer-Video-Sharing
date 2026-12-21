import { Component, type ReactNode, type ErrorInfo } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class AppErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('[App Crash Caught by AppErrorBoundary]:', error, errorInfo);
  }

  handleReload = () => {
    window.location.hash = '';
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            height: '100dvh',
            width: '100vw',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'var(--bg-canvas, #090d16)',
            color: 'var(--text-primary, #f8fafc)',
            padding: '2rem',
            textAlign: 'center',
            boxSizing: 'border-box',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              maxWidth: '460px',
              width: '100%',
              background: 'var(--bg-surface, #0f172a)',
              border: '1px solid var(--border-default, #334155)',
              borderRadius: 'var(--radius-xl, 16px)',
              padding: '2rem',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '1.25rem',
              boxShadow: 'var(--shadow-lg, 0 10px 25px rgba(0,0,0,0.5))',
            }}
          >
            <div
              style={{
                width: '48px',
                height: '48px',
                borderRadius: '50%',
                background: 'rgba(239, 68, 68, 0.15)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: 'var(--danger, #f43f5e)',
              }}
            >
              <AlertTriangle size={24} />
            </div>

            <div>
              <h2 style={{ margin: '0 0 0.5rem 0', fontSize: '1.25rem', fontWeight: 600 }}>
                Application Encountered an Error
              </h2>
              <p
                style={{
                  margin: 0,
                  fontSize: '0.875rem',
                  color: 'var(--text-secondary, #94a3b8)',
                  lineHeight: 1.5,
                }}
              >
                An unexpected interface issue occurred. Nearcast prevented a full app crash.
              </p>
              {this.state.error && (
                <div
                  style={{
                    marginTop: '1rem',
                    padding: '0.75rem',
                    background: 'var(--bg-elevated, #1e293b)',
                    borderRadius: 'var(--radius-md, 8px)',
                    fontSize: '0.75rem',
                    color: 'var(--text-muted, #64748b)',
                    fontFamily: 'monospace',
                    wordBreak: 'break-all',
                    textAlign: 'left',
                    maxHeight: '80px',
                    overflowY: 'auto',
                  }}
                >
                  {this.state.error.message || String(this.state.error)}
                </div>
              )}
            </div>

            <button
              type="button"
              className="btn btn-primary"
              onClick={this.handleReload}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                padding: '0.6rem 1.5rem',
                fontSize: '0.875rem',
              }}
            >
              <RefreshCw size={15} />
              <span>Reload Nearcast</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
