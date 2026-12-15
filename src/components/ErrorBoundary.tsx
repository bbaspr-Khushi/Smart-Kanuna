import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Unexpected application error.',
    };
  }

  override render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FBF9F5] dark:bg-[#0E1116] text-[#1C1917] dark:text-[#F5F3EE] flex items-center justify-center p-6">
          <div className="max-w-lg w-full rounded-2xl border border-[#E5DEC9] dark:border-[#2B3340] bg-white dark:bg-[#161B22] p-6 shadow-sm">
            <div className="flex items-center gap-2.5 text-[#991B1B] dark:text-[#FCA5A5]">
              <AlertTriangle className="w-5 h-5 shrink-0" aria-hidden="true" />
              <h1 className="font-editorial text-xl font-semibold">
                Smart Kanuna — Safe Recovery
              </h1>
            </div>
            <p className="mt-3 text-sm text-[#57534E] dark:text-[#B4BCC8] leading-relaxed">
              Your local IndexedDB records remain safely preserved. Reload the workspace to recover cleanly.
            </p>
            <pre className="mt-3 p-3 rounded-lg bg-[#F2EDE4] dark:bg-[#0E1116] text-xs font-mono text-[#44403C] dark:text-[#8B949E] overflow-x-auto">
              {this.state.message}
            </pre>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 min-h-[42px] px-4 py-2 rounded-lg text-xs font-semibold text-white bg-[#8B1E24] hover:opacity-95 inline-flex items-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              Reload Application
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
