import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorSummary: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = {
      hasError: false,
      errorSummary: '',
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorSummary: error?.message ? String(error.message).slice(0, 180) : 'Unexpected application error',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('Application ErrorBoundary caught an error:', error, info.componentStack);
  }

  private handleRecover = () => {
    this.setState({ hasError: false, errorSummary: '' });
  };

  private handleReload = () => {
    if (typeof window !== 'undefined') {
      window.location.reload();
    }
  };

  render() {
    if (this.state.hasError) {
      const isAr =
        typeof document !== 'undefined'
          ? document.documentElement.lang !== 'en'
          : true;

      return (
        <div className="min-h-screen flex items-center justify-center p-4 bg-[#F8FAFC] dark:bg-[#0A1120] text-[#0F172A] dark:text-[#F8FAFC]">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#10192A] border border-slate-200 dark:border-slate-800 shadow-lg p-6 text-center space-y-4">
            <div className="w-12 h-12 mx-auto rounded-xl bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 flex items-center justify-center border border-amber-200 dark:border-amber-800">
              <AlertTriangle className="w-6 h-6" />
            </div>

            <div className="space-y-1.5">
              <h1 className="text-lg font-extrabold text-[#002B49] dark:text-[#38BDF8]">
                {isAr
                  ? 'حدث خطأ تشغيلي غير متوقع'
                  : 'Unexpected Operational Error'}
              </h1>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {isAr
                  ? 'تم احتواء الخطأ لحماية بيانات الجلسة والإحداثيات. يمكنك إعادة المحاولة أو تحديث الصفحة.'
                  : 'The error was safely contained to protect session and coordinate integrity. You can retry or reload the workspace.'}
              </p>
            </div>

            <div className="flex items-center justify-center gap-2.5 pt-2">
              <button
                type="button"
                onClick={this.handleRecover}
                className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition cursor-pointer"
              >
                {isAr ? 'العودة للواجهة' : 'Try Recover'}
              </button>
              <button
                type="button"
                onClick={this.handleReload}
                className="px-4 py-2 rounded-xl bg-[#002B49] dark:bg-blue-600 text-white text-xs font-bold flex items-center gap-1.5 hover:opacity-90 transition cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{isAr ? 'إعادة التحميل' : 'Reload App'}</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
