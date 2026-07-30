import React, { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export default class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('WorkLogger Uncaught React Error:', error, errorInfo);
  }

  private handleReload = () => {
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="flex-1 flex items-center justify-center p-8 bg-[#1a1a1a] text-[#f8fafc]">
          <div className="bg-[#242424] border border-[#f87171]/40 rounded-2xl p-8 max-w-md w-full space-y-4 text-center shadow-2xl">
            <div className="w-12 h-12 bg-[#991b1b]/20 text-[#f87171] rounded-full flex items-center justify-center mx-auto text-xl font-bold">
              ⚠️
            </div>
            <h2 className="text-lg font-bold text-[#f8fafc]">Something went wrong</h2>
            <p className="text-xs text-[#94a3b8] leading-relaxed">
              An unhandled rendering error occurred in the application component interface.
            </p>

            {this.state.error && (
              <div className="bg-[#1a1a1a] border border-[#3d3d3d] rounded-xl p-3 text-[11px] font-mono text-[#f87171] text-left overflow-x-auto max-h-32">
                {this.state.error.message}
              </div>
            )}

            <button
              type="button"
              onClick={this.handleReload}
              className="px-5 py-2.5 bg-[#6ee7b7] hover:bg-[#34d399] text-[#064e3b] font-bold rounded-xl text-xs transition-all active:scale-95 w-full"
            >
              Reload Application
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
