import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = { hasError: false };

  public static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  public componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('ZOYA AI Runtime Error:', error, info);
  }

  public render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-dvh flex-col items-center justify-center bg-[#EBF2FA] px-6 text-center text-[#172033]">
          <div className="neu-card max-w-sm rounded-[28px] p-6">
            <h1 className="font-display text-xl font-bold">Something went wrong</h1>
            <p className="mt-2 text-sm text-[#5A6782]">
              ZOYA AI hit an unexpected error. Tap below to reload safely.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="neu-pink-btn mt-5 min-h-[44px] rounded-xl px-6 text-sm font-semibold"
            >
              Reload App
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
