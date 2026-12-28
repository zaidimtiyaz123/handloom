import React from 'react';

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
      message: error?.message || 'An unexpected display error occurred.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#FAF5EE] text-[#2B1A14] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-[#E4D3B0] rounded-2xl p-6 shadow-md space-y-3 text-center">
            <h1 className="font-serif text-xl font-bold text-[#4A1020]">
              Unable to load Digital Handloom Design Network
            </h1>
            <p className="text-sm text-[#7A6656]">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-xl bg-[#4A1020] text-[#E3C77E] text-sm font-semibold cursor-pointer"
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
