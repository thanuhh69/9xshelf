import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

/**
 * Top-level safety net so unexpected runtime errors never leave a blank white screen.
 */
export class AppErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'An unexpected rendering error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[9X Shelf] Uncaught UI error:', error, info.componentStack);
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#FFFDF8] px-6 text-center text-[#1F2A44]">
        <div className="max-w-md rounded-3xl border border-[#E6E8EF] bg-white p-8 shadow-card">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#3457C9]">
            9X Shelf by Quantum9X
          </p>
          <h1 className="mt-2 font-serif text-2xl font-bold text-[#1F2A44]">
            Something went wrong loading this view
          </h1>
          <p className="mt-2 text-sm text-[#5B6578]">
            Please refresh the page to continue. If this persists, contact support@quantum9x.com.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-xl bg-[#F2B84B] px-5 py-2.5 text-sm font-semibold text-[#1F2A44] shadow-sm transition-colors hover:bg-[#E7AA3B]"
            >
              Reload Page
            </button>
            <a
              href="/"
              className="rounded-xl border border-[#E6E8EF] bg-white px-5 py-2.5 text-sm font-semibold text-[#1F2A44] transition-colors hover:border-[#3457C9]"
            >
              Go Home
            </a>
          </div>
        </div>
      </div>
    );
  }
}
