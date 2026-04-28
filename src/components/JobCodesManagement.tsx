import { useState, useEffect, useMemo } from 'react';
import { Plus, CreditCard as Edit, Trash2, Save, X, Star, Languages, Code } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { supabase } from '../lib/supabase';
import { ConfirmModal } from './ConfirmModal';
import { DataTable, type ColumnDef } from './DataTable';
import { logAudit, AUDIT_ACTIONS, AUDIT_ENTITIES, computeChanges } from '../lib/auditLog';

interface WorkCodeType {
  id: string;
  work_code_id: string;
  type_name: string;
}

interface WorkCodeTranslationRow {
  work_code_id: string;
  locale: string;
  translated_code: string;
  translated_description: string;
}

interface WorkCode {
  id: string;
  code: string;
  description: string;
  is_default: boolean;
  is_issue: boolean;
  aspire_catalog_item_id: number | null;
  created_at: string;
  types: string[];
  translated_code_es: string;
  translated_description_es: string;
}

const ALL_TYPES = ['Zone', 'Controller', 'DoubleCheck'] as const;

const TYPE_KEY_MAP: Record<string, string> = {
  Zone: 'workCodes.types.zone',
  Controller: 'workCodes.types.controller',
  DoubleCheck: 'workCodes.types.doubleCheck',
};

export function JobCodesManagement() {
  const { t } = useTranslation('common');
  const [workCodes, setWorkCodes] = useState<WorkCode[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState<{ id: string; code: string } | null>(null);
  const [formData, setFormData] = useState({
    code: '',
    description: '',
    is_default: false,
    is_issue: true,
    types: ['Zone'] as string[],
    translated_code_es: '',
    translated_description_es: '',
  });

  useEffect(() => {
    fetchWorkCodes();
  }, []);

  const fetchWorkCodes = async () => {
    setLoading(true);
    try {
      const [codesRes, typesRes, translationsRes] = await Promise.all([
        supabase
          .from('work_codes_system')
          .select('id, code, description, is_default, is_issue, aspire_catalog_item_id, created_at')
          .order('code'),
        supabase.from('work_code_types').select('*'),
        supabase
          .from('work_code_translations')
          .select('work_code_id, locale, translated_code, translated_description')
          .eq('locale', 'es'),
      ]);

      if (codesRes.error) throw codesRes.error;
      if (typesRes.error) throw typesRes.error;

      const typesByCodeId = new Map<string, string[]>();
      (typesRes.data || []).forEach((wct: WorkCodeType) => {
        if (!typesByCodeId.has(wct.work_code_id)) {
          typesByCodeId.set(wct.work_code_id, []);
        }
        typesByCodeId.get(wct.work_code_id)!.push(wct.type_name);
      });

      const translationsByCodeId = new Map<string, WorkCodeTranslationRow>();
      (translationsRes.data || []).forEach((tr: WorkCodeTranslationRow) => {
        translationsByCodeId.set(tr.work_code_id, tr);
      });

      const merged: WorkCode[] = (codesRes.data || []).map(wc => {
        const tr = translationsByCodeId.get(wc.id);
        return {
          ...wc,
          types: typesByCodeId.get(wc.id) || [],
          translated_code_es: tr?.translated_code || '',
          translated_description_es: tr?.translated_description || '',
        };
      });

      setWorkCodes(merged);
    } catch (error) {
      console.error('Error fetching work codes:', error);
      alert(t('workCodes.failedToLoad'));
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = () => {
    setIsAdding(true);
    setEditingId(null);
    setFormData({ code: '', description: '', is_default: false, is_issue: true, types: ['Zone'], translated_code_es: '', translated_description_es: '' });
  };

  const handleEdit = (workCode: WorkCode) => {
    setEditingId(workCode.id);
    setIsAdding(false);
    setFormData({
      code: workCode.code,
      description: workCode.description,
      is_default: workCode.is_default,
      is_issue: workCode.is_issue,
      types: workCode.types.length > 0 ? [...workCode.types] : ['Zone'],
      translated_code_es: workCode.translated_code_es,
      translated_description_es: workCode.translated_description_es,
    });
  };

  const handleCancel = () => {
    setIsAdding(false);
    setEditingId(null);
    setFormData({ code: '', description: '', is_default: false, is_issue: true, types: ['Zone'], translated_code_es: '', translated_description_es: '' });
  };

  const toggleType = (type: string) => {
    setFormData(prev => {
      const has = prev.types.includes(type);
      if (has && prev.types.length === 1) return prev;
      return {
        ...prev,
        types: has ? prev.types.filter(tp => tp !== type) : [...prev.types, type],
      };
    });
  };

  const saveTypes = async (workCodeId: string, types: string[]) => {
    await supabase.from('work_code_types').delete().eq('work_code_id', workCodeId);

    if (types.length > 0) {
      const rows = types.map(tp => ({ work_code_id: workCodeId, type_name: tp }));
      const { error } = await supabase.from('work_code_types').insert(rows);
      if (error) throw error;
    }
  };

  const saveTranslation = async (workCodeId: string) => {
    if (formData.translated_code_es.trim() || formData.translated_description_es.trim()) {
      await supabase.from('work_code_translations').upsert({
        work_code_id: workCodeId,
        locale: 'es',
        translated_code: formData.translated_code_es.trim(),
        translated_description: formData.translated_description_es.trim(),
        updated_at: new Date().toISOString(),
      }, { onConflict: 'work_code_id,locale' });
    } else {
      await supabase.from('work_code_translations').delete().eq('work_code_id', workCodeId).eq('locale', 'es');
    }
  };

  const handleSave = async () => {
    if (!formData.code.trim() || !formData.description.trim()) {
      alert(t('workCodes.fillAllFields'));
      return;
    }
    if (formData.types.length === 0) {
      alert(t('workCodes.selectAtLeastOneType'));
      return;
    }

    try {
      if (isAdding) {
        const { data, error } = await supabase
          .from('work_codes_system')
          .insert([{ code: formData.code, description: formData.description, is_default: formData.is_default, is_issue: formData.is_issue }])
          .select('id')
          .single();
        if (error) throw error;
        if (data) {
          await saveTypes(data.id, formData.types);
          await saveTranslation(data.id);
          logAudit({
            action: AUDIT_ACTIONS.CREATE,
            entityType: AUDIT_ENTITIES.WORK_CODE,
            entityId: data.id,
            entityLabel: formData.code,
            details: { description: formData.description, types: formData.types, is_default: formData.is_default, is_issue: formData.is_issue },
            pageContext: 'job-codes',
          });
        }
      } else if (editingId) {
        const { error } = await supabase
          .from('work_codes_system')
          .update({ code: formData.code, description: formData.description, is_default: formData.is_default, is_issue: formData.is_issue })
          .eq('id', editingId);
        if (error) throw error;
        await saveTypes(editingId, formData.types);
        await saveTranslation(editingId);
        const origCode = workCodes.find(wc => wc.id === editingId);
        logAudit({
          action: AUDIT_ACTIONS.UPDATE,
          entityType: AUDIT_ENTITIES.WORK_CODE,
          entityId: editingId,
          entityLabel: formData.code,
          details: computeChanges(
            { code: origCode?.code, description: origCode?.description, is_default: origCode?.is_default, is_issue: origCode?.is_issue, types: origCode?.types },
            { code: formData.code, description: formData.description, is_default: formData.is_default, is_issue: formData.is_issue, types: formData.types }
          ),
          pageContext: 'job-codes',
        });
      }

      await fetchWorkCodes();
      handleCancel();
    } catch (error: any) {
      console.error('Error saving work code:', error);
      if (error.code === '23505') {
        alert(t('workCodes.duplicateCode'));
      } else {
        alert(t('workCodes.failedToSave'));
      }
    }
  };

  const handleDelete = async () => {
    if (!deleteConfirm) return;
    try {
      const { error } = await supabase.from('work_codes_system').delete().eq('id', deleteConfirm.id);
      if (error) throw error;
      logAudit({
        action: AUDIT_ACTIONS.DELETE,
        entityType: AUDIT_ENTITIES.WORK_CODE,
        entityId: deleteConfirm.id,
        entityLabel: deleteConfirm.code,
        pageContext: 'job-codes',
      });
      setDeleteConfirm(null);
      await fetchWorkCodes();
    } catch (error) {
      console.error('Error deleting work code:', error);
      alert(t('workCodes.failedToDelete'));
    }
  };

  const handleSetDefault = async (id: string) => {
    try {
      await supabase.from('work_codes_system').update({ is_default: false }).neq('id', id);
      const { error } = await supabase.from('work_codes_system').update({ is_default: true }).eq('id', id);
      if (error) throw error;
      const wc = workCodes.find(w => w.id === id);
      logAudit({
        action: AUDIT_ACTIONS.UPDATE,
        entityType: AUDIT_ENTITIES.WORK_CODE,
        entityId: id,
        entityLabel: wc?.code || '',
        details: { is_default: true },
        pageContext: 'job-codes',
      });
      await fetchWorkCodes();
    } catch (error) {
      console.error('Error setting default work code:', error);
      alert(t('workCodes.failedToSetDefault'));
    }
  };

  const typeBadge = (type: string) => {
    const colors: Record<string, string> = {
      Controller: 'bg-blue-100 text-blue-800',
      DoubleCheck: 'bg-amber-100 text-amber-800',
      Zone: 'bg-teal-100 text-teal-800',
    };
    return (
      <span key={type} className={`inline-block px-2 py-0.5 rounded text-xs font-medium ${colors[type] || 'bg-gray-100 text-gray-800'}`}>
        {t(TYPE_KEY_MAP[type] || type)}
      </span>
    );
  };

  const typeCheckboxes = (selected: string[], onToggle: (type: string) => void, idPrefix: string) => (
    <div className="flex flex-wrap gap-3">
      {ALL_TYPES.map(type => {
        const checked = selected.includes(type);
        return (
          <label key={type} className="flex items-center gap-1.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={checked}
              onChange={() => onToggle(type)}
              className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500"
              id={`${idPrefix}_${type}`}
            />
            <span className="text-sm text-gray-700">{t(TYPE_KEY_MAP[type])}</span>
          </label>
        );
      })}
    </div>
  );

  const columns: ColumnDef<WorkCode>[] = useMemo(() => [
    {
      key: 'code',
      label: t('workCodes.code'),
      render: (wc) => (
        <span className="text-sm font-medium text-gray-800">{wc.code}</span>
      ),
    },
    {
      key: 'description',
      label: t('workCodes.description'),
      render: (wc) => (
        <span className="text-sm text-gray-600 truncate block max-w-[200px]">{wc.description}</span>
      ),
    },
    {
      key: 'translation',
      label: t('workCodes.spanishTranslation'),
      headerClassName: 'hidden lg:table-cell',
      cellClassName: 'hidden lg:table-cell',
      render: (wc) => wc.translated_code_es ? (
        <span className="text-sm text-gray-600">{wc.translated_code_es}</span>
      ) : (
        <span className="text-xs text-gray-400 italic">-</span>
      ),
    },
    {
      key: 'types',
      label: t('workCodes.appliesTo'),
      headerClassName: 'hidden md:table-cell',
      cellClassName: 'hidden md:table-cell',
      render: (wc) => (
        <div className="flex flex-wrap gap-1">
          {wc.types.length > 0
            ? wc.types.map(tp => typeBadge(tp))
            : <span className="text-xs text-gray-400">{t('workCodes.none')}</span>}
        </div>
      ),
    },
    {
      key: 'is_default',
      label: t('workCodes.default'),
      headerClassName: 'text-center hidden sm:table-cell',
      cellClassName: 'text-center hidden sm:table-cell',
      render: (wc) => (
        <button
          onClick={(e) => { e.stopPropagation(); if (!wc.is_default) handleSetDefault(wc.id); }}
          className={`p-1 rounded transition-colors ${wc.is_default ? 'text-yellow-500' : 'text-gray-300 hover:text-yellow-500'}`}
          title={wc.is_default ? t('workCodes.defaultCode') : t('workCodes.setAsDefault')}
          disabled={wc.is_default}
        >
          <Star size={16} fill={wc.is_default ? 'currentColor' : 'none'} />
        </button>
      ),
    },
    {
      key: 'is_issue',
      label: t('workCodes.isIssue'),
      headerClassName: 'text-center hidden sm:table-cell',
      cellClassName: 'text-center hidden sm:table-cell',
      render: (wc) => (
        <span className={`inline-block px-2 py-0.5 rounded text-xs font-medium ${
          wc.is_issue ? 'bg-red-100 text-red-800' : 'bg-green-100 text-green-800'
        }`}>
          {wc.is_issue ? t('workCodes.yes') : t('workCodes.no')}
        </span>
      ),
    },
    {
      key: 'actions',
      label: '',
      headerClassName: 'w-20',
      render: (wc) => (
        <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          <button
            onClick={() => handleEdit(wc)}
            className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-md transition-colors"
            title={t('actions.edit')}
          >
            <Edit size={16} />
          </button>
          <button
            onClick={() => setDeleteConfirm({ id: wc.id, code: wc.code })}
            className="p-1.5 text-red-600 hover:bg-red-50 rounded-md transition-colors"
            title={t('actions.delete')}
          >
            <Trash2 size={16} />
          </button>
        </div>
      ),
    },
  ], [t, workCodes]);

  const renderExpandedRow = (wc: WorkCode) => {
    if (editingId !== wc.id) return null;
    return (
      <div className="bg-blue-50 rounded-lg border border-blue-200 p-4 space-y-3" onClick={(e) => e.stopPropagation()}>
        <h3 className="text-sm font-semibold text-gray-800">{t('workCodes.editCode')}</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">{t('workCodes.codeRequired')}</label>
            <input
              type="text"
              value={formData.code}
              onChange={(e) => setFormData({ ...formData, code: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">{t('workCodes.descriptionRequired')}</label>
            <input
              type="text"
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>
        </div>
        <div>
          <label className="block text-xs font-medium text-gray-700 mb-1">{t('workCodes.appliesToRequired')}</label>
          {typeCheckboxes(formData.types, toggleType, `edit_${wc.id}`)}
        </div>
        <div className="border-t border-blue-200 pt-3">
          <div className="flex items-center gap-2 mb-2">
            <Languages size={14} className="text-blue-600" />
            <span className="text-xs font-medium text-gray-700">{t('workCodes.spanishTranslation')}</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">{t('workCodes.translatedCode')}</label>
              <input
                type="text"
                value={formData.translated_code_es}
                onChange={(e) => setFormData({ ...formData, translated_code_es: e.target.value })}
                placeholder={t('workCodes.translatedCodePlaceholder')}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">{t('workCodes.translatedDescription')}</label>
              <input
                type="text"
                value={formData.translated_description_es}
                onChange={(e) => setFormData({ ...formData, translated_description_es: e.target.value })}
                placeholder={t('workCodes.translatedDescriptionPlaceholder')}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
            </div>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id={`is_default_edit_${wc.id}`}
              checked={formData.is_default}
              onChange={(e) => setFormData({ ...formData, is_default: e.target.checked })}
              className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500"
            />
            <label htmlFor={`is_default_edit_${wc.id}`} className="text-sm text-gray-700">{t('workCodes.setAsDefaultCode')}</label>
          </div>
          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id={`is_issue_edit_${wc.id}`}
              checked={formData.is_issue}
              onChange={(e) => setFormData({ ...formData, is_issue: e.target.checked })}
              className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500"
            />
            <label htmlFor={`is_issue_edit_${wc.id}`} className="text-sm text-gray-700">{t('workCodes.representsIssue')}</label>
          </div>
        </div>
        <div className="flex gap-2 pt-1">
          <button
            onClick={handleSave}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm font-medium"
          >
            <Save size={16} />
            {t('actions.save')}
          </button>
          <button
            onClick={handleCancel}
            className="flex items-center gap-2 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors text-sm font-medium"
          >
            <X size={16} />
            {t('actions.cancel')}
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="max-w-7xl mx-auto h-full flex flex-col overflow-hidden">
      <div className="flex items-center justify-between mb-4 flex-shrink-0">
        <div>
          <h2 className="text-2xl font-bold text-theme-primary">{t('workCodes.title')}</h2>
          <p className="text-sm text-gray-600 mt-1">{t('workCodes.subtitle')}</p>
        </div>
        {!isAdding && (
          <button
            onClick={handleAdd}
            className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors shadow-sm"
          >
            <Plus size={18} />
            {t('workCodes.addCode')}
          </button>
        )}
      </div>

      {isAdding && (
        <div className="mb-3 p-4 bg-blue-50 rounded-lg border border-blue-200 flex-shrink-0">
          <h3 className="text-sm font-semibold text-gray-800 mb-3">{t('workCodes.addNew')}</h3>
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">{t('workCodes.codeRequired')}</label>
                <input
                  type="text"
                  value={formData.code}
                  onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                  placeholder={t('workCodes.codePlaceholder')}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">{t('workCodes.descriptionRequired')}</label>
                <input
                  type="text"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder={t('workCodes.descriptionPlaceholder')}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">{t('workCodes.appliesToRequired')}</label>
              {typeCheckboxes(formData.types, toggleType, 'new')}
            </div>
            <div className="border-t border-blue-200 pt-3">
              <div className="flex items-center gap-2 mb-2">
                <Languages size={14} className="text-blue-600" />
                <span className="text-xs font-medium text-gray-700">{t('workCodes.spanishTranslation')}</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">{t('workCodes.translatedCode')}</label>
                  <input
                    type="text"
                    value={formData.translated_code_es}
                    onChange={(e) => setFormData({ ...formData, translated_code_es: e.target.value })}
                    placeholder={t('workCodes.translatedCodePlaceholder')}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-1">{t('workCodes.translatedDescription')}</label>
                  <input
                    type="text"
                    value={formData.translated_description_es}
                    onChange={(e) => setFormData({ ...formData, translated_description_es: e.target.value })}
                    placeholder={t('workCodes.translatedDescriptionPlaceholder')}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="is_default_new"
                  checked={formData.is_default}
                  onChange={(e) => setFormData({ ...formData, is_default: e.target.checked })}
                  className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500"
                />
                <label htmlFor="is_default_new" className="text-sm text-gray-700">{t('workCodes.setAsDefaultCode')}</label>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="is_issue_new"
                  checked={formData.is_issue}
                  onChange={(e) => setFormData({ ...formData, is_issue: e.target.checked })}
                  className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500"
                />
                <label htmlFor="is_issue_new" className="text-sm text-gray-700">{t('workCodes.representsIssue')}</label>
              </div>
            </div>
            <div className="flex gap-2">
              <button
                onClick={handleSave}
                className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm font-medium"
              >
                <Save size={16} />
                {t('actions.save')}
              </button>
              <button
                onClick={handleCancel}
                className="flex items-center gap-2 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors text-sm font-medium"
              >
                <X size={16} />
                {t('actions.cancel')}
              </button>
            </div>
          </div>
        </div>
      )}

      <DataTable
        data={workCodes}
        columns={columns}
        keyField="id"
        loading={loading}
        emptyIcon={<Code size={40} className="text-gray-300" />}
        emptyTitle={t('workCodes.noWorkCodes')}
        onRowClick={(wc) => {
          if (editingId === wc.id) {
            handleCancel();
          } else {
            handleEdit(wc);
          }
        }}
        expandedId={editingId}
        expandedRow={renderExpandedRow}
      />

      <ConfirmModal
        isOpen={deleteConfirm !== null}
        title={t('workCodes.deleteTitle')}
        message={t('workCodes.confirmDelete', { code: deleteConfirm?.code })}
        confirmText={t('actions.delete')}
        cancelText={t('actions.cancel')}
        variant="danger"
        onConfirm={handleDelete}
        onCancel={() => setDeleteConfirm(null)}
      />
    </div>
  );
}
