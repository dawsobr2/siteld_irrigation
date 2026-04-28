import { useState, useRef } from 'react';
import { X, Bug, Lightbulb, Send, Loader2, AlertCircle, Camera, ImagePlus, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { supabase } from '../lib/supabase';
import { logAudit, AUDIT_ACTIONS, AUDIT_ENTITIES } from '../lib/auditLog';

interface FeedbackModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentPage?: string;
  prefill?: {
    type: 'bug' | 'feature';
    title?: string;
    description?: string;
    errorDetails?: Record<string, unknown>;
  };
}

export function FeedbackModal({ isOpen, onClose, currentPage, prefill }: FeedbackModalProps) {
  const { t } = useTranslation('common');
  const [type, setType] = useState<'bug' | 'feature'>(prefill?.type || 'bug');
  const [title, setTitle] = useState(prefill?.title || '');
  const [description, setDescription] = useState(prefill?.description || '');
  const [priority, setPriority] = useState<'low' | 'medium' | 'high' | 'critical'>('medium');
  const [screenshots, setScreenshots] = useState<{ file: File; preview: string }[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);

  if (!isOpen) return null;

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;
    const newScreenshots = Array.from(files).map((file) => ({
      file,
      preview: URL.createObjectURL(file),
    }));
    setScreenshots((prev) => [...prev, ...newScreenshots].slice(0, 5));
    e.target.value = '';
  };

  const removeScreenshot = (index: number) => {
    setScreenshots((prev) => {
      const updated = [...prev];
      URL.revokeObjectURL(updated[index].preview);
      updated.splice(index, 1);
      return updated;
    });
  };

  const uploadScreenshots = async (feedbackId: string): Promise<string[]> => {
    const urls: string[] = [];
    for (let i = 0; i < screenshots.length; i++) {
      const ss = screenshots[i];
      const ext = ss.file.name.split('.').pop() || 'jpg';
      const path = `${feedbackId}/${Date.now()}_${i}.${ext}`;
      const { error } = await supabase.storage
        .from('feedback-screenshots')
        .upload(path, ss.file, { upsert: true });
      if (!error) {
        const { data } = supabase.storage.from('feedback-screenshots').getPublicUrl(path);
        urls.push(data.publicUrl);
      }
    }
    return urls;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim()) {
      setError(t('feedback.validationError'));
      return;
    }

    setSaving(true);
    setError(null);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Not authenticated');

      const feedbackId = crypto.randomUUID();

      let screenshotUrls: string[] = [];
      if (screenshots.length > 0) {
        screenshotUrls = await uploadScreenshots(feedbackId);
      }

      const { error: insertError } = await supabase.from('feedback').insert({
        id: feedbackId,
        user_id: user.id,
        type,
        title: title.trim(),
        description: description.trim(),
        priority,
        page_context: currentPage || '',
        user_agent: navigator.userAgent,
        error_details: prefill?.errorDetails || null,
        screenshot_urls: screenshotUrls,
      });

      if (insertError) throw insertError;

      logAudit({
        action: AUDIT_ACTIONS.CREATE,
        entityType: AUDIT_ENTITIES.FEEDBACK,
        entityId: feedbackId,
        entityLabel: title.trim(),
        details: { type, priority },
        pageContext: currentPage || 'feedback',
      });
      setSuccess(true);
      setTimeout(() => {
        resetForm();
        onClose();
      }, 1500);
    } catch (err) {
      console.error('Error submitting feedback:', err);
      setError(t('feedback.submitError'));
    } finally {
      setSaving(false);
    }
  };

  const resetForm = () => {
    setType('bug');
    setTitle('');
    setDescription('');
    setPriority('medium');
    screenshots.forEach((ss) => URL.revokeObjectURL(ss.preview));
    setScreenshots([]);
    setError(null);
    setSuccess(false);
  };

  const handleClose = () => {
    resetForm();
    onClose();
  };

  const priorityKeys = ['low', 'medium', 'high', 'critical'] as const;
  const priorityColors: Record<string, string> = {
    low: 'bg-gray-100 text-gray-700 border-gray-300',
    medium: 'bg-blue-50 text-blue-700 border-blue-300',
    high: 'bg-amber-50 text-amber-700 border-amber-300',
    critical: 'bg-red-50 text-red-700 border-red-300',
  };
  const prioritySelectedColors: Record<string, string> = {
    low: 'bg-gray-200 text-gray-800 border-gray-500 ring-2 ring-gray-300',
    medium: 'bg-blue-100 text-blue-800 border-blue-500 ring-2 ring-blue-200',
    high: 'bg-amber-100 text-amber-800 border-amber-500 ring-2 ring-amber-200',
    critical: 'bg-red-100 text-red-800 border-red-500 ring-2 ring-red-200',
  };
  const priorityLabels: Record<string, string> = {
    low: t('feedback.priorityLow'),
    medium: t('feedback.priorityMedium'),
    high: t('feedback.priorityHigh'),
    critical: t('feedback.priorityCritical'),
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
          <h2 className="text-lg font-semibold text-theme-primary">{t('feedback.modalTitle')}</h2>
          <button
            onClick={handleClose}
            className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {success ? (
          <div className="p-8 text-center">
            <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
              <Send className="w-8 h-8 text-green-600" />
            </div>
            <h3 className="text-lg font-semibold text-theme-primary mb-2">{t('feedback.successTitle')}</h3>
            <p className="text-gray-600">{t('feedback.successMessage')}</p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="flex flex-col min-h-0">
            <div className="overflow-y-auto px-6 py-4 space-y-5">
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setType('bug')}
                  className={`flex items-center gap-3 px-4 py-3 rounded-lg border-2 transition-all ${
                    type === 'bug'
                      ? 'border-red-400 bg-red-50 text-red-800'
                      : 'border-gray-200 bg-white text-gray-600 hover:border-gray-300 hover:bg-gray-50'
                  }`}
                >
                  <Bug size={20} className={type === 'bug' ? 'text-red-500' : 'text-gray-400'} />
                  <div className="text-left">
                    <p className="font-medium text-sm">{t('feedback.typeBug')}</p>
                    <p className="text-xs opacity-70">{t('feedback.typeBugDesc')}</p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setType('feature')}
                  className={`flex items-center gap-3 px-4 py-3 rounded-lg border-2 transition-all ${
                    type === 'feature'
                      ? 'border-teal-400 bg-teal-50 text-teal-800'
                      : 'border-gray-200 bg-white text-gray-600 hover:border-gray-300 hover:bg-gray-50'
                  }`}
                >
                  <Lightbulb size={20} className={type === 'feature' ? 'text-teal-500' : 'text-gray-400'} />
                  <div className="text-left">
                    <p className="font-medium text-sm">{t('feedback.typeFeature')}</p>
                    <p className="text-xs opacity-70">{t('feedback.typeFeatureDesc')}</p>
                  </div>
                </button>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">{t('feedback.titleLabel')}</label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder={type === 'bug' ? t('feedback.titlePlaceholderBug') : t('feedback.titlePlaceholderFeature')}
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm"
                  maxLength={200}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">{t('feedback.descriptionLabel')}</label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder={type === 'bug' ? t('feedback.descriptionPlaceholderBug') : t('feedback.descriptionPlaceholderFeature')}
                  rows={4}
                  className="w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent text-sm resize-none"
                />
              </div>

              {type === 'bug' && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">{t('feedback.priorityLabel')}</label>
                  <div className="flex gap-2">
                    {priorityKeys.map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setPriority(p)}
                        className={`px-3 py-1.5 rounded-md border text-xs font-medium transition-all ${
                          priority === p ? prioritySelectedColors[p] : priorityColors[p]
                        }`}
                      >
                        {priorityLabels[p]}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">{t('feedback.screenshotsLabel')}</label>
                {screenshots.length > 0 && (
                  <div className="flex gap-2 flex-wrap mb-3">
                    {screenshots.map((ss, i) => (
                      <div key={i} className="relative group w-20 h-20 rounded-lg overflow-hidden border border-gray-200">
                        <img src={ss.preview} alt="" className="w-full h-full object-cover" />
                        <button
                          type="button"
                          onClick={() => removeScreenshot(i)}
                          className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center"
                        >
                          <Trash2 size={16} className="text-white" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                {screenshots.length < 5 && (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => cameraInputRef.current?.click()}
                      className="flex items-center gap-1.5 px-3 py-2 border border-gray-300 rounded-lg text-xs font-medium text-gray-700 hover:bg-gray-50 transition-colors"
                    >
                      <Camera size={14} />
                      {t('feedback.camera')}
                    </button>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="flex items-center gap-1.5 px-3 py-2 border border-gray-300 rounded-lg text-xs font-medium text-gray-700 hover:bg-gray-50 transition-colors"
                    >
                      <ImagePlus size={14} />
                      {t('feedback.gallery')}
                    </button>
                    <input
                      ref={cameraInputRef}
                      type="file"
                      accept="image/*"
                      capture="environment"
                      onChange={handleFileSelect}
                      className="hidden"
                    />
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/heic,image/heif,image/gif"
                      multiple
                      onChange={handleFileSelect}
                      className="hidden"
                    />
                  </div>
                )}
              </div>

              {prefill?.errorDetails && (
                <div className="bg-gray-50 border border-gray-200 rounded-lg p-3">
                  <p className="text-xs font-medium text-gray-500 mb-1">{t('feedback.errorDetailsCaptured')}</p>
                  <p className="text-xs text-gray-400 font-mono truncate">
                    {(prefill.errorDetails as { message?: string }).message || t('feedback.runtimeError')}
                  </p>
                </div>
              )}

              {error && (
                <div className="flex items-center gap-2 text-red-600 text-sm">
                  <AlertCircle size={16} />
                  {error}
                </div>
              )}
            </div>

            <div className="px-6 py-4 bg-gray-50 rounded-b-xl flex items-center justify-end gap-3 border-t border-gray-200">
              <button
                type="button"
                onClick={handleClose}
                disabled={saving}
                className="px-4 py-2 text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50 transition-colors font-medium text-sm disabled:opacity-50"
              >
                {t('actions.cancel')}
              </button>
              <button
                type="submit"
                disabled={saving || !title.trim() || !description.trim()}
                className="px-5 py-2 text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors font-medium text-sm flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {saving ? (
                  <>
                    <Loader2 size={16} className="animate-spin" />
                    {t('feedback.submitting')}
                  </>
                ) : (
                  <>
                    <Send size={16} />
                    {t('actions.submit')}
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
