import { useState, type ReactNode } from 'react';
import { X, AlertTriangle, CheckCircle, Info, Loader2, Bug } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { FeedbackModal } from './FeedbackModal';

export interface ErrorContext {
  error?: unknown;
  componentName?: string;
  action?: string;
  pageContext?: string;
}

interface ConfirmModalProps {
  isOpen: boolean;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  onConfirm: () => void;
  onCancel: () => void;
  variant?: 'danger' | 'warning' | 'info' | 'success';
  isLoading?: boolean;
  loadingText?: string;
  errorContext?: ErrorContext;
  children?: ReactNode;
}

function buildErrorDetails(ctx: ErrorContext, title: string, message: string): Record<string, unknown> {
  const err = ctx.error;
  let errorMessage = 'Unknown';
  let errorStack = '';
  let errorCode = '';

  if (err instanceof Error) {
    errorMessage = err.message;
    errorStack = err.stack?.substring(0, 1500) || '';
  } else if (typeof err === 'object' && err !== null) {
    const obj = err as Record<string, unknown>;
    errorMessage = String(obj.message || obj.error_description || obj.details || JSON.stringify(err).substring(0, 500));
    errorCode = String(obj.code || obj.status || '');
  } else if (err !== undefined) {
    errorMessage = String(err);
  }

  return {
    message: errorMessage,
    stack: errorStack,
    code: errorCode,
    dialogTitle: title,
    dialogMessage: message,
    component: ctx.componentName || '',
    action: ctx.action || '',
    page: ctx.pageContext || '',
    timestamp: new Date().toISOString(),
    url: window.location.href,
    userAgent: navigator.userAgent,
  };
}

export function ConfirmModal({
  isOpen,
  title,
  message,
  confirmText = 'Confirm',
  cancelText = 'Cancel',
  onConfirm,
  onCancel,
  variant = 'danger',
  isLoading = false,
  loadingText = 'Processing...',
  errorContext,
  children,
}: ConfirmModalProps) {
  const { t } = useTranslation('common');
  const [showFeedback, setShowFeedback] = useState(false);

  if (!isOpen && !showFeedback) return null;

  const variantConfig = {
    danger: {
      icon: AlertTriangle,
      iconClass: 'text-red-600',
      iconBg: 'bg-red-100',
      button: 'bg-red-600 hover:bg-red-700',
    },
    warning: {
      icon: AlertTriangle,
      iconClass: 'text-yellow-600',
      iconBg: 'bg-yellow-100',
      button: 'bg-yellow-600 hover:bg-yellow-700',
    },
    info: {
      icon: Info,
      iconClass: 'text-blue-600',
      iconBg: 'bg-blue-100',
      button: 'bg-blue-600 hover:bg-blue-700',
    },
    success: {
      icon: CheckCircle,
      iconClass: 'text-green-600',
      iconBg: 'bg-green-100',
      button: 'bg-green-600 hover:bg-green-700',
    },
  };

  const styles = variantConfig[variant];
  const IconComponent = styles.icon;
  const isErrorModal = !!errorContext;
  const errorDetails = errorContext ? buildErrorDetails(errorContext, title, message) : undefined;

  const handleReportBug = () => {
    setShowFeedback(true);
  };

  const handleFeedbackClose = () => {
    setShowFeedback(false);
    onCancel();
  };

  if (showFeedback && errorDetails) {
    return (
      <FeedbackModal
        isOpen={true}
        onClose={handleFeedbackClose}
        currentPage={errorContext?.pageContext}
        prefill={{
          type: 'bug',
          title: `${title}: ${message}`.substring(0, 200),
          description: `${message}\n\n${errorContext?.action ? `Action: ${errorContext.action}\n` : ''}${errorContext?.componentName ? `Component: ${errorContext.componentName}\n` : ''}`,
          errorDetails,
        }}
      />
    );
  }

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-2xl max-w-md w-full animate-scale-in">
        <div className="p-6">
          <div className="flex items-start gap-4">
            <div className={`flex-shrink-0 w-12 h-12 rounded-full ${styles.iconBg} flex items-center justify-center`}>
              <IconComponent className={styles.iconClass} size={24} />
            </div>
            <div className="flex-1">
              <h3 className="text-lg font-semibold text-theme-primary mb-2">{title}</h3>
              <p className="text-gray-600">{message}</p>
              {children && <div className="mt-3">{children}</div>}
            </div>
            <button
              onClick={onCancel}
              disabled={isLoading}
              className="flex-shrink-0 text-gray-400 hover:text-gray-600 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        <div className="px-6 py-4 bg-gray-50 rounded-b-xl flex items-center justify-between gap-3">
          {isErrorModal ? (
            <button
              onClick={handleReportBug}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-gray-600 bg-white border border-gray-300 rounded-lg hover:bg-gray-100 hover:text-red-600 hover:border-red-300 transition-colors"
            >
              <Bug size={14} />
              {t('feedback.reportBug')}
            </button>
          ) : (
            <div />
          )}
          <div className="flex items-center gap-3">
            <button
              onClick={onCancel}
              disabled={isLoading}
              className="px-4 py-2 text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors font-medium disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {cancelText}
            </button>
            <button
              onClick={onConfirm}
              disabled={isLoading}
              className={`px-4 py-2 text-white rounded-lg transition-colors font-medium flex items-center gap-2 ${styles.button} disabled:opacity-50 disabled:cursor-not-allowed`}
            >
              {isLoading && <Loader2 className="animate-spin" size={18} />}
              {isLoading ? loadingText : confirmText}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
