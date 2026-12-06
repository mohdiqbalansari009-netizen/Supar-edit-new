import { Component, type ErrorInfo, type ReactNode } from 'react';

interface AppErrorBoundaryProps {
  children: ReactNode;
}

interface AppErrorBoundaryState {
  hasError: boolean;
  message: string;
}

const HISTORY_STORAGE_KEY = 'yt_shorts_seo_master_history_v1';

export class AppErrorBoundary extends Component<AppErrorBoundaryProps, AppErrorBoundaryState> {
  state: AppErrorBoundaryState = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): AppErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected rendering error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('SUPER EDIT runtime error:', error, info.componentStack);
  }

  handleResetAndReload = () => {
    try {
      window.localStorage.removeItem(HISTORY_STORAGE_KEY);
    } catch {
      // Ignore storage errors in private/restricted browsers
    }
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-screen bg-[#05060b] text-slate-100 flex items-center justify-center p-6">
        <div className="w-full max-w-md border border-slate-800 bg-[#0b0d17] rounded-2xl p-6 space-y-4">
          <div className="text-base font-bold text-white font-display">
            SUPER EDIT — Recovery Mode
          </div>
          <p className="text-xs text-slate-300 leading-relaxed">
            The interface encountered a runtime error while rendering. You can reload cleanly or
            reset cached local history below.
          </p>
          <div className="p-3 rounded-lg bg-black/50 border border-rose-500/30 text-[11px] font-mono text-rose-300 break-words">
            {this.state.message}
          </div>
          <div className="flex flex-wrap gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 text-xs font-semibold text-white bg-gradient-to-r from-violet-600 via-blue-600 to-sky-500 rounded-lg cursor-pointer"
            >
              Reload Studio
            </button>
            <button
              type="button"
              onClick={this.handleResetAndReload}
              className="px-4 py-2 text-xs font-medium text-slate-200 bg-slate-900 border border-slate-700 rounded-lg cursor-pointer"
            >
              Clear Local Cache &amp; Reload
            </button>
          </div>
        </div>
      </div>
    );
  }
}
