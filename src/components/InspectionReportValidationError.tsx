import { X, AlertTriangle, ChevronRight } from 'lucide-react';

export interface ValidationErrorItem {
  message: string;
  deviceType: 'controller' | 'doublecheck' | 'zone';
  deviceId: string;
  controllerId?: string;
  zoneNumber?: number;
}

interface InspectionReportValidationErrorProps {
  isOpen: boolean;
  errors: ValidationErrorItem[];
  onClose: () => void;
  onErrorClick: (error: ValidationErrorItem) => void;
}

export function InspectionReportValidationError({
  isOpen,
  errors,
  onClose,
  onErrorClick,
}: InspectionReportValidationErrorProps) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full max-h-[85vh] flex flex-col animate-scale-in">
        <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="flex-shrink-0 w-10 h-10 rounded-full bg-red-100 flex items-center justify-center">
              <AlertTriangle className="text-red-600" size={20} />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-theme-primary">Cannot Submit Report</h3>
              <p className="text-sm text-gray-600">Please complete all required inspections</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="flex-shrink-0 text-gray-400 hover:text-gray-600 transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        <div className="px-6 py-4 overflow-y-auto flex-1">
          <p className="text-sm text-gray-700 mb-4 font-medium">
            The following items need to be inspected. Click on an item to fix it:
          </p>
          <div className="space-y-2">
            {errors.map((error, index) => (
              <button
                key={index}
                onClick={() => {
                  onErrorClick(error);
                  onClose();
                }}
                className="w-full flex items-start gap-3 p-3 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 transition-colors text-left group"
              >
                <div className="flex-shrink-0 w-6 h-6 rounded-full bg-red-600 text-white flex items-center justify-center text-xs font-bold mt-0.5">
                  {index + 1}
                </div>
                <p className="text-sm text-gray-800 flex-1 leading-relaxed">{error.message}</p>
                <ChevronRight size={18} className="flex-shrink-0 text-gray-400 group-hover:text-gray-600 transition-colors mt-0.5" />
              </button>
            ))}
          </div>
        </div>

        <div className="px-6 py-4 bg-gray-50 border-t border-gray-200 rounded-b-xl flex items-center justify-end flex-shrink-0">
          <button
            onClick={onClose}
            className="px-6 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors font-medium"
          >
            OK
          </button>
        </div>
      </div>
    </div>
  );
}
