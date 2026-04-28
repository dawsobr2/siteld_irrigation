import { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import i18next from 'i18next';
import { FeedbackModal } from './FeedbackModal';

interface ErrorBoundaryProps {
  children: ReactNode;
  currentPage?: string;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
  showFeedbackModal: boolean;
  feedbackSubmitted: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
      showFeedbackModal: false,
      feedbackSubmitted: false,
    };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    this.setState({ errorInfo });
    console.error('ErrorBoundary caught:', error, errorInfo);
  }

  handleReload = () => {
    this.setState({
      hasError: false,
      error: null,
      errorInfo: null,
      showFeedbackModal: false,
      feedbackSubmitted: false,
    });
  };

  handleOpenFeedback = () => {
    this.setState({ showFeedbackModal: true });
  };

  handleCloseFeedback = () => {
    this.setState({ showFeedbackModal: false, feedbackSubmitted: true });
  };

  render() {
    if (this.state.hasError) {
      const { error, errorInfo, showFeedbackModal, feedbackSubmitted } = this.state;
      const t = (key: string) => i18next.t(key, { ns: 'common' });

      const errorDetails = {
        message: error?.message || 'Unknown error',
        stack: error?.stack?.substring(0, 1000) || '',
        componentStack: errorInfo?.componentStack?.substring(0, 500) || '',
        timestamp: new Date().toISOString(),
        url: window.location.href,
      };

      return (
        <div className="min-h-screen bg-gray-50 flex items-center justify-center p-6">
          <div className="max-w-md w-full">
            <div className="bg-white rounded-xl shadow-lg border border-gray-200 overflow-hidden">
              <div className="bg-red-50 border-b border-red-100 px-6 py-5 flex items-center gap-4">
                <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center flex-shrink-0">
                  <AlertTriangle className="w-6 h-6 text-red-600" />
                </div>
                <div>
                  <h2 className="text-lg font-semibold text-theme-primary">{t('feedback.errorBoundaryTitle')}</h2>
                  <p className="text-sm text-gray-600 mt-0.5">{t('feedback.errorBoundaryMessage')}</p>
                </div>
              </div>

              <div className="px-6 py-5 space-y-4">
                <div className="bg-gray-50 rounded-lg p-3 border border-gray-200">
                  <p className="text-xs font-mono text-gray-500 break-all line-clamp-3">
                    {error?.message || t('feedback.errorBoundaryMessage')}
                  </p>
                </div>

                {feedbackSubmitted && (
                  <div className="bg-green-50 border border-green-200 rounded-lg px-4 py-3">
                    <p className="text-sm text-green-700 font-medium">
                      {t('feedback.errorBoundaryReportSubmitted')}
                    </p>
                  </div>
                )}

                <div className="flex gap-3">
                  <button
                    onClick={this.handleReload}
                    className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium text-sm"
                  >
                    <RefreshCw size={16} />
                    {t('feedback.tryAgain')}
                  </button>
                  {!feedbackSubmitted && (
                    <button
                      onClick={this.handleOpenFeedback}
                      className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-white border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition-colors font-medium text-sm"
                    >
                      {t('feedback.reportBug')}
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>

          <FeedbackModal
            isOpen={showFeedbackModal}
            onClose={this.handleCloseFeedback}
            currentPage={this.props.currentPage}
            prefill={{
              type: 'bug',
              title: `Error: ${error?.message?.substring(0, 100) || 'Unknown error'}`,
              description: `${t('feedback.errorDetailsCaptured')}\n\nError: ${error?.message || 'Unknown'}\n\nPage: ${this.props.currentPage || 'Unknown'}`,
              errorDetails,
            }}
          />
        </div>
      );
    }

    return this.props.children;
  }
}
