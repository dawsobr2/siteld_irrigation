import { useState } from 'react';
import { AlertTriangle, Bug, Zap, Database, Globe, Code, Send, Loader2, Eye, X } from 'lucide-react';
import { supabase } from '../lib/supabase';

interface ErrorPayload {
  message: string;
  stack: string;
  componentStack: string;
  timestamp: string;
  url: string;
  errorCode?: string;
  statusCode?: number;
  context?: string;
}

interface SimulatedError {
  type: string;
  label: string;
  description: string;
  icon: typeof Bug;
  color: string;
  bgColor: string;
  borderColor: string;
  generate: () => ErrorPayload;
}

const ERROR_SCENARIOS: SimulatedError[] = [
  {
    type: 'runtime',
    label: 'Runtime Error',
    description: 'Uncaught TypeError accessing a property on undefined',
    icon: Zap,
    color: 'text-red-600',
    bgColor: 'bg-red-50',
    borderColor: 'border-red-200',
    generate: () => ({
      message: "TypeError: Cannot read properties of undefined (reading 'map')",
      stack: `TypeError: Cannot read properties of undefined (reading 'map')
    at ZoneInspectionForm (ZoneInspectionForm.tsx:142:28)
    at renderWithHooks (react-dom.development.js:16305:18)
    at mountIndeterminateComponent (react-dom.development.js:20074:13)
    at beginWork (react-dom.development.js:21587:16)
    at HTMLUnknownElement.callCallback (react-dom.development.js:4164:14)`,
      componentStack: `
    at ZoneInspectionForm (ZoneInspectionForm.tsx:142:28)
    at div
    at InspectionReportWorkflow (InspectionReportWorkflow.tsx:88:5)
    at ErrorBoundary (ErrorBoundary.tsx:19:5)`,
      timestamp: new Date().toISOString(),
      url: window.location.href,
      context: 'Zone inspection form rendering with missing zone data',
    }),
  },
  {
    type: 'network',
    label: 'Network / API Error',
    description: 'Failed Supabase query or network timeout',
    icon: Globe,
    color: 'text-amber-600',
    bgColor: 'bg-amber-50',
    borderColor: 'border-amber-200',
    generate: () => ({
      message: 'FetchError: Failed to fetch - network request to Supabase timed out',
      stack: `FetchError: Failed to fetch
    at async loadInspectionReport (inspectionService.ts:45:18)
    at async InspectionReportWorkflow.loadData (InspectionReportWorkflow.tsx:67:7)
    at async Promise.all (index 0)`,
      componentStack: `
    at InspectionReportWorkflow (InspectionReportWorkflow.tsx:67:7)
    at Layout (Layout.tsx:22:3)
    at ErrorBoundary (ErrorBoundary.tsx:19:5)`,
      timestamp: new Date().toISOString(),
      url: window.location.href,
      statusCode: 504,
      errorCode: 'PGRST301',
      context: 'Loading inspection report data from Supabase',
    }),
  },
  {
    type: 'database',
    label: 'Database / RLS Error',
    description: 'Row-level security policy violation or constraint error',
    icon: Database,
    color: 'text-blue-600',
    bgColor: 'bg-blue-50',
    borderColor: 'border-blue-200',
    generate: () => ({
      message: 'PostgrestError: new row violates row-level security policy for table "inspection_reports"',
      stack: `PostgrestError: new row violates row-level security policy for table "inspection_reports"
    at handleError (supabase.ts:28:11)
    at async saveInspectionReport (inspectionService.ts:112:5)
    at async InspectionReportWorkflow.handleSave (InspectionReportWorkflow.tsx:195:3)`,
      componentStack: `
    at InspectionReportWorkflow (InspectionReportWorkflow.tsx:195:3)
    at div
    at Layout (Layout.tsx:22:3)`,
      timestamp: new Date().toISOString(),
      url: window.location.href,
      statusCode: 403,
      errorCode: '42501',
      context: 'User attempted to save an inspection report they do not own',
    }),
  },
  {
    type: 'render',
    label: 'Component Render Error',
    description: 'React rendering crash from invalid state / infinite loop',
    icon: Code,
    color: 'text-teal-600',
    bgColor: 'bg-teal-50',
    borderColor: 'border-teal-200',
    generate: () => ({
      message: 'Invariant Violation: Maximum update depth exceeded. This can happen when a component calls setState inside useEffect without a dependency array.',
      stack: `Error: Maximum update depth exceeded
    at checkForNestedUpdates (react-dom.development.js:27279:11)
    at scheduleUpdateOnFiber (react-dom.development.js:25508:3)
    at dispatchSetState (react-dom.development.js:17527:7)
    at ControllerInspectionForm (ControllerInspectionForm.tsx:54:5)
    at renderWithHooks (react-dom.development.js:16305:18)`,
      componentStack: `
    at ControllerInspectionForm (ControllerInspectionForm.tsx:54:5)
    at div
    at InspectionPage (InspectionPage.tsx:33:7)
    at ErrorBoundary (ErrorBoundary.tsx:19:5)`,
      timestamp: new Date().toISOString(),
      url: window.location.href,
      context: 'Infinite re-render loop in controller inspection form',
    }),
  },
];

export function ErrorSimulatorButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border-2 border-dashed border-amber-300 bg-amber-50 hover:bg-amber-100 transition-colors"
      title="Open Error Simulator"
    >
      <AlertTriangle size={14} className="text-amber-600" />
      <span className="text-xs font-medium text-amber-700">Test Errors</span>
    </button>
  );
}

export function ErrorSimulatorModal({ isOpen, onClose, onSubmitted }: { isOpen: boolean; onClose: () => void; onSubmitted?: () => void }) {
  const [selectedScenario, setSelectedScenario] = useState<string | null>(null);
  const [preview, setPreview] = useState<ErrorPayload | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSelectScenario = (type: string) => {
    const scenario = ERROR_SCENARIOS.find((s) => s.type === type);
    if (!scenario) return;
    setSelectedScenario(type);
    setPreview(scenario.generate());
    setSubmitted(false);
    setSubmitError(null);
  };

  const handleSubmitTestBug = async () => {
    if (!preview || !selectedScenario) return;

    setSubmitting(true);
    setSubmitError(null);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      const scenario = ERROR_SCENARIOS.find((s) => s.type === selectedScenario);

      const { error } = await supabase.from('feedback').insert({
        id: crypto.randomUUID(),
        user_id: user.id,
        type: 'bug',
        title: `[TEST] ${scenario?.label}: ${preview.message.substring(0, 80)}`,
        description: `This is a simulated error submitted from the Error Simulator test tool.\n\nScenario: ${scenario?.label}\n${scenario?.description}\n\nError Message:\n${preview.message}\n\nContext:\n${preview.context || 'N/A'}`,
        priority: 'low',
        page_context: 'feedback-management (Error Simulator)',
        user_agent: navigator.userAgent,
        error_details: preview,
      });

      if (error) throw error;
      setSubmitted(true);
      onSubmitted?.();
    } catch (err) {
      console.error('Error submitting test feedback:', err);
      setSubmitError(err instanceof Error ? err.message : 'Failed to submit');
    } finally {
      setSubmitting(false);
    }
  };

  const handleClose = () => {
    setSelectedScenario(null);
    setPreview(null);
    setSubmitted(false);
    setSubmitError(null);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" onClick={handleClose}>
      <div
        className="bg-white rounded-xl shadow-2xl w-full max-w-2xl max-h-[85vh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200 flex-shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-amber-100 rounded-lg flex items-center justify-center">
              <AlertTriangle size={16} className="text-amber-600" />
            </div>
            <div>
              <h2 className="text-sm font-semibold text-gray-900">Error Simulator</h2>
              <p className="text-xs text-gray-500">Generate sample error bug reports for testing</p>
            </div>
          </div>
          <button onClick={handleClose} className="p-1.5 rounded-lg hover:bg-gray-100 transition-colors">
            <X size={18} className="text-gray-400" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          <div className="grid grid-cols-2 gap-2">
            {ERROR_SCENARIOS.map((scenario) => {
              const Icon = scenario.icon;
              const isSelected = selectedScenario === scenario.type;
              return (
                <button
                  key={scenario.type}
                  onClick={() => handleSelectScenario(scenario.type)}
                  className={`flex items-start gap-2.5 px-3 py-2.5 rounded-lg border-2 text-left transition-all ${
                    isSelected
                      ? `${scenario.bgColor} ${scenario.borderColor}`
                      : 'bg-white border-gray-200 hover:border-gray-300 hover:bg-gray-50'
                  }`}
                >
                  <div className={`mt-0.5 flex-shrink-0 ${isSelected ? scenario.color : 'text-gray-400'}`}>
                    <Icon size={16} />
                  </div>
                  <div className="min-w-0">
                    <p className={`text-xs font-medium ${isSelected ? 'text-gray-900' : 'text-gray-700'}`}>
                      {scenario.label}
                    </p>
                    <p className="text-[11px] text-gray-500 mt-0.5 line-clamp-1">{scenario.description}</p>
                  </div>
                </button>
              );
            })}
          </div>

          {preview && (
            <div className="space-y-3">
              <div className="flex items-center gap-1.5">
                <Eye size={12} className="text-gray-400" />
                <p className="text-[10px] font-semibold text-gray-500 uppercase tracking-wider">Captured Error Details</p>
                <span className="text-[10px] font-mono text-gray-400 ml-auto">{JSON.stringify(preview).length} bytes</span>
              </div>

              <div className="bg-gray-900 rounded-lg overflow-hidden">
                <pre className="p-3 text-[11px] text-gray-100 font-mono overflow-x-auto max-h-48 leading-relaxed whitespace-pre-wrap break-all">
                  {JSON.stringify(preview, null, 2)}
                </pre>
              </div>

              <div className="grid grid-cols-4 gap-2">
                <DetailCard label="Type" value="bug" />
                <DetailCard label="Priority" value="low" />
                <DetailCard label="Page" value="feedback-management" />
                <DetailCard label="Timestamp" value={new Date(preview.timestamp).toLocaleTimeString()} />
              </div>

              {submitted ? (
                <div className="bg-green-50 border border-green-200 rounded-lg px-4 py-3 flex items-center gap-2">
                  <Send size={12} className="text-green-600 flex-shrink-0" />
                  <p className="text-sm text-green-700 font-medium">
                    Test bug report submitted. Refresh the feedback list to see it.
                  </p>
                </div>
              ) : (
                <div className="flex items-center gap-3">
                  <button
                    onClick={handleSubmitTestBug}
                    disabled={submitting}
                    className="flex items-center gap-2 px-4 py-2 bg-amber-600 text-white rounded-lg hover:bg-amber-700 transition-colors text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {submitting ? (
                      <>
                        <Loader2 size={14} className="animate-spin" />
                        Submitting...
                      </>
                    ) : (
                      <>
                        <Send size={14} />
                        Submit Test Bug Report
                      </>
                    )}
                  </button>
                  <p className="text-xs text-gray-400">Creates a real entry tagged [TEST]</p>
                </div>
              )}

              {submitError && (
                <div className="bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                  <p className="text-sm text-red-700">{submitError}</p>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function DetailCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-gray-50 rounded-lg border border-gray-200 px-2.5 py-1.5">
      <p className="text-[10px] font-medium text-gray-400 uppercase tracking-wider mb-0.5">{label}</p>
      <p className="text-[11px] text-gray-700 font-mono truncate" title={value}>{value}</p>
    </div>
  );
}
