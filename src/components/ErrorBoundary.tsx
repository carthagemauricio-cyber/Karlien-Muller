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

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('Application ErrorBoundary:', error, info);
  }

  render() {
    if (this.state.hasError) {
      let isEn = false;
      try {
        const stored =
          typeof window !== 'undefined' && window.localStorage
            ? window.localStorage.getItem('reavivamento_lang')
            : null;
        const docLang =
          typeof document !== 'undefined' ? document.documentElement.lang : '';
        isEn = Boolean((stored || docLang || '').toLowerCase().startsWith('en'));
      } catch {
        isEn = false;
      }

      return (
        <div className="min-h-screen bg-[#EAF3EF] dark:bg-[#11241C] flex items-center justify-center px-4 py-4">
          <div className="max-w-lg w-full bg-white dark:bg-[#193328] border border-[#D6E5DC] dark:border-[#294638] rounded-xl p-3.5 text-center shadow-lg">
            <div className="w-12 h-12 rounded-full bg-[#FBF5E3] dark:bg-[#2A2210] text-[#8B6C12] dark:text-[#E2C879] flex items-center justify-center mx-auto mb-4">
              <AlertTriangle size={24} />
            </div>
            <h1 className="font-display text-[16px] font-semibold text-[#243B32] dark:text-[#F4F8F5] mb-2">
              {isEn ? 'Something unexpected happened' : 'Algo inesperado ocorreu'}
            </h1>
            <p className="text-sm text-[#64766D] dark:text-[#B6C9BE] mb-2.5">
              {isEn
                ? 'The application encountered a temporary error. Please reload the page to continue.'
                : 'O sistema encontrou uma falha temporária. Pode recarregar a página para continuar a navegação.'}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-3 py-2.5 rounded-xl bg-[#075B46] text-white text-sm font-semibold hover:bg-[#064536] transition-colors"
            >
              <RotateCcw size={16} />
              {isEn ? 'Reload Page' : 'Recarregar Página'}
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
