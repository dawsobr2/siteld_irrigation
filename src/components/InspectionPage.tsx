import { useState, useEffect, useCallback, useRef } from 'react';
import { ChevronLeft, Save, Loader2, AlertTriangle, X } from 'lucide-react';
import { InspectionMapButton } from './InspectionMapModal';
import { useTranslation } from 'react-i18next';
import { supabase } from '../lib/supabase';
import { ControllerList } from './ControllerList';
import { ZoneInspectionModal } from './ZoneInspectionModal';
import { ControllerFormModal } from './ControllerFormModal';
import { InspectionSummaryModal } from './InspectionSummaryModal';
import { InspectionFormData } from '../types/inspection';
import { saveDraftReport, deleteDraftReport, checkForDraftReport, DraftInspection } from '../services/inspectionService';
import { ConfirmModal } from './ConfirmModal';
import { EVENT_CATEGORIES, createLogger } from '../lib/eventLog';
import { verifiedDelete } from '../lib/verifiedMutation';

const log = createLogger('InspectionPage');

interface WorkCodeTranslation {
  work_code_id: string;
  locale: string;
  translated_code: string;
  translated_description: string;
}

interface InspectionPageProps {
  setup: {
    jobSiteName: string;
    jobSiteId: string;
    month: string;
    technicians: string[];
  };
  draftData?: DraftInspection | null;
  onBack: () => void;
  onSubmit: (data: InspectionFormData) => Promise<void>;
}

interface Controller {
  id: string;
  controller_number: number;
  description: string;
  location: string;
  photo_url: string | null;
  zoneCount: number;
  zones: Array<{
    id: string;
    zone_number: number;
    type: string;
    work_codes: string;
    notes: string;
    photo_urls: string[];
    issues?: Array<{
      tempId: string;
      work_code: string;
      notes: string;
      photo_urls: string[];
    }>;
  }>;
}

export function InspectionPage({ setup, draftData, onBack, onSubmit }: InspectionPageProps) {
  const { i18n } = useTranslation();
  const [controllers, setControllers] = useState<Controller[]>([]);
  const [selectedController, setSelectedController] = useState<Controller | null>(null);
  const [editingController, setEditingController] = useState<Controller | null>(null);
  const [showAddController, setShowAddController] = useState(false);
  const [workCodes, setWorkCodes] = useState<Array<{ code: string; description: string }>>([]);
  const [defaultWorkCode, setDefaultWorkCode] = useState<string>('No Issues Found');
  const [translations, setTranslations] = useState<WorkCodeTranslation[]>([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [uninspectedZones, setUninspectedZones] = useState<Array<{ controller: number; zone: number }>>([]);
  const [currentDraftId, setCurrentDraftId] = useState<string | null>(draftData?.reportId || null);
  const [isSavingDraft, setIsSavingDraft] = useState(false);
  const [isSavingZones, setIsSavingZones] = useState(false);
  const [showSummaryModal, setShowSummaryModal] = useState(false);
  const [deleteControllerConfirm, setDeleteControllerConfirm] = useState<{ id: string; description: string } | null>(null);

  useEffect(() => {
    const fetchWorkCodes = async () => {
      log.debug('fetchWorkCodes started', { jobSiteId: setup.jobSiteId }, EVENT_CATEGORIES.DATA_LOAD);
      const { data, error } = await supabase
        .from('work_codes_system')
        .select('code, description, work_code_types!inner(type_name)')
        .eq('work_code_types.type_name', 'Zone')
        .order('code');

      if (error) {
        log.error('Failed to fetch work codes', { error: error.message, code: error.code }, EVENT_CATEGORIES.API_ERROR);
      }

      if (data && !error) {
        setWorkCodes(data);
        log.info('Work codes loaded successfully', { count: data.length }, EVENT_CATEGORIES.DATA_LOAD);
        const defaultCode = data.find(wc => wc.code === 'No Issues Found');
        if (defaultCode) {
          setDefaultWorkCode(defaultCode.code);
        } else {
          log.warn('Default work code "No Issues Found" not found in work codes', { availableCodes: data.map(wc => wc.code) }, EVENT_CATEGORIES.UNEXPECTED_STATE);
        }
      }
      log.debug('fetchWorkCodes completed', undefined, EVENT_CATEGORIES.DATA_LOAD);
    };

    const loadControllersAndZones = async () => {
      log.debug('loadControllersAndZones started', { jobSiteId: setup.jobSiteId, hasDraftData: !!draftData }, EVENT_CATEGORIES.DATA_LOAD);
      if (draftData) {
        log.info('Loading controllers from draft data', { controllerCount: draftData.controllers.length, reportId: draftData.reportId }, EVENT_CATEGORIES.DATA_LOAD);
        const controllersWithZones = draftData.controllers.map(controller => {
          log.debug('Processing draft controller', { controllerId: controller.id, controllerNumber: controller.controller_number, zoneCount: controller.zones.length }, EVENT_CATEGORIES.DATA_LOAD);
          controller.zones.forEach((zone: any) => {
            log.debug('Processing draft zone', { zoneNumber: zone.zone_number, issueCount: zone.issues?.length || 0 }, EVENT_CATEGORIES.DATA_LOAD);
          });
          return {
            id: controller.id,
            controller_number: controller.controller_number,
            description: controller.description,
            location: controller.location,
            photo_url: controller.photo_url,
            zoneCount: controller.zones.length,
            zones: controller.zones,
          };
        });
        log.info('Controllers loaded from draft', { controllerCount: controllersWithZones.length }, EVENT_CATEGORIES.DATA_LOAD);
        setControllers(controllersWithZones);
      } else {
        const { data: controllersData, error: controllersError } = await supabase
          .from('controllers')
          .select('id, controller_number, name, description, location, photo_url')
          .eq('job_site_id', setup.jobSiteId)
          .order('controller_number');

        if (controllersError || !controllersData) {
          log.error('Failed to load controllers from database', { error: controllersError?.message, code: controllersError?.code, jobSiteId: setup.jobSiteId }, EVENT_CATEGORIES.API_ERROR);
          return;
        }

        log.debug('Controllers fetched from database', { count: controllersData.length }, EVENT_CATEGORIES.DATA_LOAD);

        const controllersWithZones = await Promise.all(
          controllersData.map(async (controller) => {
            const { data: zonesData } = await supabase
              .from('zones')
              .select('id, zone_number, type, location, photo_url')
              .eq('controller_id', controller.id)
              .order('zone_number');

            const zones = (zonesData || []).map(zone => ({
              id: zone.id,
              zone_number: zone.zone_number,
              type: zone.type,
              work_codes: '',
              notes: '',
              photo_urls: zone.photo_urls || [],
            }));

            return {
              id: controller.id,
              controller_number: controller.controller_number,
              description: controller.description,
              location: controller.location,
              photo_url: controller.photo_url,
              zoneCount: zones.length,
              zones,
            };
          })
        );

        log.info('Controllers and zones loaded from database', { controllerCount: controllersWithZones.length, totalZones: controllersWithZones.reduce((sum, c) => sum + c.zoneCount, 0) }, EVENT_CATEGORIES.DATA_LOAD);
        setControllers(controllersWithZones);
      }
      log.debug('loadControllersAndZones completed', undefined, EVENT_CATEGORIES.DATA_LOAD);
    };

    fetchWorkCodes();
    loadControllersAndZones();
  }, [setup.jobSiteId, defaultWorkCode, draftData]);

  useEffect(() => {
    const loadTranslations = async () => {
      log.debug('loadTranslations started', { language: i18n.language }, EVENT_CATEGORIES.DATA_LOAD);
      if (i18n.language === 'en') {
        log.debug('Skipping translation load for English locale', undefined, EVENT_CATEGORIES.DATA_LOAD);
        setTranslations([]);
        return;
      }
      const { data, error } = await supabase
        .from('work_code_translations')
        .select('work_code_id, locale, translated_code, translated_description')
        .eq('locale', i18n.language);
      if (error) {
        log.error('Failed to load translations', { error: error.message, locale: i18n.language }, EVENT_CATEGORIES.API_ERROR);
      } else {
        log.info('Translations loaded', { locale: i18n.language, count: data?.length || 0 }, EVENT_CATEGORIES.DATA_LOAD);
      }
      setTranslations(data || []);
    };
    loadTranslations();
  }, [i18n.language]);

  const handleSaveZones = async (updatedZones: any[]) => {
    if (!selectedController) {
      log.warn('handleSaveZones called with no selected controller', undefined, EVENT_CATEGORIES.UNEXPECTED_STATE);
      return;
    }

    setIsSavingZones(true);

    log.debug('handleSaveZones started', { controllerId: selectedController.id, controllerNumber: selectedController.controller_number, zoneCount: updatedZones.length }, EVENT_CATEGORIES.SAVE_OPERATION);
    updatedZones.forEach((zone, idx) => {
      log.debug('Zone received for save', { index: idx, zoneNumber: zone.zone_number, issueCount: zone.issues?.length || 0 }, EVENT_CATEGORIES.SAVE_OPERATION);
    });

    const processedZones = updatedZones.map(zone => {
      if (zone.issues && zone.issues.length > 0) {
        const workCodesArray = zone.issues.map((issue: any) => issue.work_code);
        return {
          ...zone,
          work_codes: workCodesArray.join(', ')
        };
      }
      return zone;
    });

    log.debug('Zones processed', { processedCount: processedZones.length }, EVENT_CATEGORIES.SAVE_OPERATION);

    const updatedControllers = controllers.map((c) =>
      c.id === selectedController.id
        ? { ...c, zones: processedZones, zoneCount: processedZones.length }
        : c
    );

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      log.error('No authenticated user found when saving zones', undefined, EVENT_CATEGORIES.AUTH_ERROR);
      alert('You must be logged in to save zones.');
      setIsSavingZones(false);
      return;
    }

    try {
      log.debug('Saving draft report', { currentDraftId, jobSiteId: setup.jobSiteId, userId: user.id }, EVENT_CATEGORIES.SAVE_OPERATION);
      const draftId = await saveDraftReport(
        currentDraftId,
        setup.jobSiteId,
        setup.jobSiteName,
        setup.month,
        setup.technicians,
        updatedControllers,
        user.id
      );
      log.info('Draft saved successfully', { draftId, isNewDraft: !currentDraftId }, EVENT_CATEGORIES.SAVE_OPERATION);

      if (!currentDraftId) {
        setCurrentDraftId(draftId);
      }

      log.debug('Reloading draft data after save', { userId: user.id, month: setup.month }, EVENT_CATEGORIES.DATA_LOAD);
      const reloadedDraft = await checkForDraftReport(user.id, setup.month);
      if (reloadedDraft) {
        log.info('Draft data reloaded successfully', { controllerCount: reloadedDraft.controllers.length }, EVENT_CATEGORIES.DATA_LOAD);
        const controllersWithZones = reloadedDraft.controllers.map(controller => ({
          id: controller.id,
          controller_number: controller.controller_number,
          description: controller.description,
          location: controller.location,
          photo_url: controller.photo_url,
          zoneCount: controller.zones.length,
          zones: controller.zones,
        }));
        setControllers(controllersWithZones);
      } else {
        log.warn('No draft found after reload, using local updated controllers', { month: setup.month }, EVENT_CATEGORIES.UNEXPECTED_STATE);
        setControllers(updatedControllers);
      }
    } catch (error) {
      log.error('Failed to save zones', { error: error instanceof Error ? error.message : String(error), controllerId: selectedController.id }, EVENT_CATEGORIES.API_ERROR);
      alert(`Failed to save zones: ${error instanceof Error ? error.message : 'Unknown error'}`);
      setIsSavingZones(false);
      return;
    }

    log.debug('handleSaveZones completed', { controllerId: selectedController.id }, EVENT_CATEGORIES.SAVE_OPERATION);
    setIsSavingZones(false);
  };

  const handleAddController = async (controllerData: any) => {
    log.debug('handleAddController started', { controllerNumber: controllerData.controller_number, jobSiteId: setup.jobSiteId }, EVENT_CATEGORIES.USER_ACTION);
    const { data, error } = await supabase
      .from('controllers')
      .insert({
        job_site_id: setup.jobSiteId,
        controller_number: controllerData.controller_number,
        description: controllerData.description,
        location: controllerData.location,
        photo_url: controllerData.photo_url,
      })
      .select()
      .single();

    if (error) {
      log.error('Failed to add controller', { error: error.message, code: error.code, controllerNumber: controllerData.controller_number }, EVENT_CATEGORIES.API_ERROR);
      alert('Failed to add controller: ' + error.message);
      return;
    }

    if (data) {
      log.info('Controller added successfully', { controllerId: data.id, controllerNumber: data.controller_number }, EVENT_CATEGORIES.USER_ACTION);
      setControllers([
        ...controllers,
        {
          id: data.id,
          controller_number: data.controller_number,
          description: data.description,
          location: data.location,
          photo_url: data.photo_url,
          zoneCount: 0,
          zones: [],
        },
      ]);
      setShowAddController(false);
    }
  };

  const handleEditController = async (controllerData: any) => {
    if (!editingController) {
      log.warn('handleEditController called with no editing controller', undefined, EVENT_CATEGORIES.UNEXPECTED_STATE);
      return;
    }

    log.debug('handleEditController started', { controllerId: editingController.id, controllerNumber: editingController.controller_number }, EVENT_CATEGORIES.USER_ACTION);
    const { error } = await supabase
      .from('controllers')
      .update({
        description: controllerData.description,
        location: controllerData.location,
        photo_url: controllerData.photo_url,
      })
      .eq('id', editingController.id);

    if (error) {
      log.error('Failed to update controller', { error: error.message, code: error.code, controllerId: editingController.id }, EVENT_CATEGORIES.API_ERROR);
      alert('Failed to update controller: ' + error.message);
      return;
    }

    log.info('Controller updated successfully', { controllerId: editingController.id, controllerNumber: editingController.controller_number }, EVENT_CATEGORIES.USER_ACTION);
    setControllers(
      controllers.map((c) =>
        c.id === editingController.id
          ? {
              ...c,
              description: controllerData.description,
              location: controllerData.location,
              photo_url: controllerData.photo_url,
            }
          : c
      )
    );
    setEditingController(null);
  };

  const handleDeleteController = async () => {
    if (!deleteControllerConfirm) {
      log.warn('handleDeleteController called with no controller to confirm', undefined, EVENT_CATEGORIES.UNEXPECTED_STATE);
      return;
    }

    log.debug('handleDeleteController started', { controllerId: deleteControllerConfirm.id, description: deleteControllerConfirm.description }, EVENT_CATEGORIES.USER_ACTION);
    try {
      await verifiedDelete({
        table: 'controllers',
        match: { id: deleteControllerConfirm.id },
        context: 'InspectionPage.handleDeleteController',
      });
      log.info('Controller deleted successfully', { controllerId: deleteControllerConfirm.id, description: deleteControllerConfirm.description }, EVENT_CATEGORIES.USER_ACTION);
      setControllers(controllers.filter((c) => c.id !== deleteControllerConfirm.id));
      setDeleteControllerConfirm(null);
    } catch (error: any) {
      const category = error?.name === 'RLSRejectionError' ? EVENT_CATEGORIES.RLS_REJECTION : EVENT_CATEGORIES.API_ERROR;
      log.error(`Failed to delete controller: ${error?.message || 'Unknown error'}`, { controllerId: deleteControllerConfirm.id, errorName: error?.name }, category);
      alert('Failed to delete controller: ' + (error?.message || 'Unknown error'));
    }
  };

  const controllersRef = useRef(controllers);
  const draftIdRef = useRef(currentDraftId);
  const setupRef = useRef(setup);
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isSavingRef = useRef(false);

  useEffect(() => { controllersRef.current = controllers; }, [controllers]);
  useEffect(() => { draftIdRef.current = currentDraftId; }, [currentDraftId]);
  useEffect(() => { setupRef.current = setup; }, [setup]);

  const flushSave = useCallback(async () => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
      debounceTimerRef.current = null;
    }

    const snap = controllersRef.current;
    if (snap.length === 0 || isSavingRef.current) {
      log.debug('flushSave skipped', { controllerCount: snap.length, alreadySaving: isSavingRef.current }, EVENT_CATEGORIES.SAVE_OPERATION);
      return;
    }

    log.debug('flushSave started', { controllerCount: snap.length, currentDraftId: draftIdRef.current }, EVENT_CATEGORIES.SAVE_OPERATION);
    isSavingRef.current = true;
    setIsSavingDraft(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        log.warn('No authenticated user found during auto-save', undefined, EVENT_CATEGORIES.AUTH_ERROR);
        return;
      }

      const s = setupRef.current;
      const draftId = await saveDraftReport(
        draftIdRef.current,
        s.jobSiteId,
        s.jobSiteName,
        s.month,
        s.technicians,
        snap,
        user.id
      );

      log.info('Auto-save draft completed', { draftId, isNewDraft: !draftIdRef.current }, EVENT_CATEGORIES.SAVE_OPERATION);

      if (!draftIdRef.current) {
        setCurrentDraftId(draftId);
      }
    } catch (error) {
      log.error('Failed to auto-save draft', { error: error instanceof Error ? error.message : String(error) }, EVENT_CATEGORIES.API_ERROR);
    } finally {
      isSavingRef.current = false;
      setIsSavingDraft(false);
    }
  }, []);

  useEffect(() => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    debounceTimerRef.current = setTimeout(() => {
      debounceTimerRef.current = null;
      flushSave();
    }, 3000);

    return () => {
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }
    };
  }, [controllers, flushSave]);

  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        flushSave();
      }
    };

    const handleBeforeUnload = () => {
      flushSave();
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [flushSave]);

  const handleSubmit = async () => {
    log.debug('handleSubmit started', { controllerCount: controllers.length, totalZones }, EVENT_CATEGORIES.WORKFLOW);
    const foundUninspectedZones: Array<{ controller: number; zone: number }> = [];

    controllers.forEach((controller) => {
      controller.zones.forEach((zone) => {
        const hasIssues = zone.issues && zone.issues.length > 0 &&
          zone.issues.some((issue: any) => issue.work_code && issue.work_code.trim() !== '');
        const hasWorkCodes = zone.work_codes && zone.work_codes.trim() !== '';

        if (!hasIssues && !hasWorkCodes) {
          foundUninspectedZones.push({
            controller: controller.controller_number,
            zone: zone.zone_number,
          });
        }
      });
    });

    if (foundUninspectedZones.length > 0) {
      log.warn('Submission blocked due to uninspected zones', { uninspectedCount: foundUninspectedZones.length, uninspectedZones: foundUninspectedZones }, EVENT_CATEGORIES.VALIDATION_ERROR);
      setUninspectedZones(foundUninspectedZones);
      return;
    }

    log.info('All zones inspected, showing summary modal', { controllerCount: controllers.length, totalZones }, EVENT_CATEGORIES.WORKFLOW);
    setShowSummaryModal(true);
  };

  const handleConfirmSubmit = async () => {
    log.debug('handleConfirmSubmit started', { jobSiteId: setup.jobSiteId, controllerCount: controllers.length, currentDraftId }, EVENT_CATEGORIES.WORKFLOW);
    setIsSubmitting(true);
    try {
      const formData: InspectionFormData = {
        job_site_id: setup.jobSiteId,
        job_site_name: setup.jobSiteName,
        month: setup.month,
        technicians: setup.technicians,
        controllers: controllers.map((controller) => ({
          tempId: controller.id,
          description: controller.description,
          location: controller.location,
          notes: '',
          photo: null,
          zones: controller.zones.map((zone) => ({
            tempId: zone.id,
            id: zone.id,
            zone_number: zone.zone_number,
            type: zone.type as 'rotor' | 'spray' | 'drip',
            work_codes: zone.work_codes,
            notes: zone.notes,
            photos: [],
            photo_urls: zone.photo_urls,
          })),
        })),
      };

      log.debug('Submitting inspection form data', { jobSiteId: formData.job_site_id, controllerCount: formData.controllers.length, totalZones: formData.controllers.reduce((sum, c) => sum + c.zones.length, 0) }, EVENT_CATEGORIES.WORKFLOW);
      await onSubmit(formData);
      log.info('Inspection submitted successfully', { jobSiteId: setup.jobSiteId, jobSiteName: setup.jobSiteName, month: setup.month }, EVENT_CATEGORIES.WORKFLOW);

      if (currentDraftId) {
        log.debug('Deleting draft after successful submission', { draftId: currentDraftId }, EVENT_CATEGORIES.SAVE_OPERATION);
        await deleteDraftReport(currentDraftId);
        log.info('Draft deleted after submission', { draftId: currentDraftId }, EVENT_CATEGORIES.SAVE_OPERATION);
      }

      setShowSummaryModal(false);
    } catch (error: any) {
      log.error(`Failed to submit inspection: ${error?.message || 'Unknown error'}`, { jobSiteId: setup.jobSiteId, error: error?.message }, EVENT_CATEGORIES.API_ERROR);
      alert('Failed to submit inspection. Please try again.');
    } finally {
      setIsSubmitting(false);
      log.debug('handleConfirmSubmit completed', { jobSiteId: setup.jobSiteId }, EVENT_CATEGORIES.WORKFLOW);
    }
  };

  const totalZones = controllers.reduce((sum, c) => sum + c.zoneCount, 0);
  const inspectedZones = controllers.reduce(
    (sum, c) => sum + c.zones.filter((z) => {
      if (z.issues && z.issues.length > 0) {
        return z.issues.some((issue: any) => issue.work_code && issue.work_code.trim() !== '');
      }
      return z.work_codes || z.notes || z.photo_urls.length > 0;
    }).length,
    0
  );

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-blue-50">
      <div className="bg-white shadow-md border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <button
              onClick={onBack}
              className="flex items-center gap-2 px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-lg font-medium"
            >
              <ChevronLeft size={20} />
              Back to Setup
            </button>
            <div className="text-center flex-1">
              <div className="flex items-center justify-center gap-2">
                <h1 className="text-2xl font-bold text-theme-primary">{setup.jobSiteName}</h1>
                <InspectionMapButton jobSiteId={setup.jobSiteId} jobSiteName={setup.jobSiteName} />
              </div>
              <p className="text-sm text-gray-600 mt-1">
                {setup.month} • {setup.technicians.join(', ')}
              </p>
            </div>
            <div className="w-32 flex justify-end items-center">
              {isSavingDraft && (
                <div className="flex items-center gap-2 text-sm text-gray-600">
                  <Loader2 size={16} className="animate-spin" />
                  <span>Saving...</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 py-6">
        <div className="bg-white rounded-xl shadow-md p-6 mb-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold text-theme-primary">Inspection Progress</h2>
              <p className="text-gray-600 mt-1">
                {inspectedZones} of {totalZones} zones inspected
              </p>
            </div>
            <div className="text-right">
              <div className="text-3xl font-bold text-blue-600">
                {totalZones > 0 ? Math.round((inspectedZones / totalZones) * 100) : 0}%
              </div>
              <div className="text-sm text-gray-600">Complete</div>
            </div>
          </div>
          <div className="mt-4 bg-gray-200 rounded-full h-3 overflow-hidden">
            <div
              className="bg-gradient-to-r from-blue-500 to-blue-600 h-full transition-all duration-500"
              style={{
                width: `${totalZones > 0 ? (inspectedZones / totalZones) * 100 : 0}%`,
              }}
            ></div>
          </div>
        </div>

        <div className="bg-white rounded-xl shadow-md p-6 mb-6">
          <h2 className="text-xl font-bold text-theme-primary mb-4">Controllers</h2>
          <ControllerList
            controllers={controllers}
            onInspect={(controller) => setSelectedController(controller)}
            onEdit={(controller) => setEditingController(controller)}
            onDelete={(controllerId) => {
              const controller = controllers.find(c => c.id === controllerId);
              if (controller) {
                setDeleteControllerConfirm({ id: controllerId, description: controller.description });
              }
            }}
            onAdd={() => setShowAddController(true)}
          />
        </div>

        <div className="sticky bottom-4 bg-white rounded-xl shadow-xl p-4 border-2 border-gray-200">
          <button
            onClick={handleSubmit}
            disabled={isSubmitting}
            className="w-full flex items-center justify-center gap-2 px-6 py-4 bg-green-600 text-white rounded-xl hover:bg-green-700 disabled:bg-gray-400 disabled:cursor-not-allowed font-semibold text-lg shadow-md"
          >
            {isSubmitting ? (
              <>
                <Loader2 size={24} className="animate-spin" />
                Submitting Report...
              </>
            ) : (
              <>
                <Save size={24} />
                Submit Inspection Report
              </>
            )}
          </button>
        </div>
      </div>

      {selectedController && (
        <ZoneInspectionModal
          controllerId={selectedController.id}
          controllerNumber={selectedController.controller_number}
          controllerDescription={selectedController.description}
          zones={selectedController.zones}
          workCodes={workCodes}
          translations={translations}
          onClose={() => setSelectedController(null)}
          onSave={handleSaveZones}
          isSaving={isSavingZones}
        />
      )}

      {(showAddController || editingController) && (
        <ControllerFormModal
          controller={editingController || undefined}
          existingNumbers={controllers.map((c) => c.controller_number)}
          onClose={() => {
            setShowAddController(false);
            setEditingController(null);
          }}
          onSave={editingController ? handleEditController : handleAddController}
          onPhotoUpdate={(photoUrl) => {
            if (editingController) {
              setControllers(
                controllers.map((c) =>
                  c.id === editingController.id
                    ? { ...c, photo_url: photoUrl }
                    : c
                )
              );
              setEditingController({ ...editingController, photo_url: photoUrl });
            }
          }}
        />
      )}

      {uninspectedZones.length > 0 && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-xl shadow-2xl max-w-2xl w-full max-h-[80vh] overflow-hidden">
            <div className="bg-red-600 text-white px-6 py-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <AlertTriangle size={28} />
                <h2 className="text-xl font-bold">Incomplete Inspection</h2>
              </div>
              <button
                onClick={() => setUninspectedZones([])}
                className="text-white hover:bg-red-700 rounded-lg p-2 transition-colors"
              >
                <X size={24} />
              </button>
            </div>

            <div className="p-6">
              <p className="text-gray-700 text-lg mb-4">
                The following zones have not been inspected. Please select a work code for all zones before submitting the report.
              </p>

              <div className="bg-gray-50 rounded-lg p-4 max-h-96 overflow-y-auto">
                <div className="space-y-2">
                  {uninspectedZones.map((zone, index) => (
                    <div
                      key={index}
                      className="bg-white rounded-lg px-4 py-3 border border-gray-200 flex items-center gap-3"
                    >
                      <div className="bg-red-100 text-red-700 rounded-full w-8 h-8 flex items-center justify-center font-bold text-sm">
                        {index + 1}
                      </div>
                      <span className="text-gray-800 font-medium">
                        Controller {zone.controller}, Zone {zone.zone}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="mt-6 flex justify-end">
                <button
                  onClick={() => setUninspectedZones([])}
                  className="px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-semibold transition-colors"
                >
                  Continue Inspection
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showSummaryModal && (
        <InspectionSummaryModal
          jobSiteName={setup.jobSiteName}
          month={setup.month}
          technicians={setup.technicians}
          controllers={controllers}
          onConfirm={handleConfirmSubmit}
          onCancel={() => setShowSummaryModal(false)}
          isSubmitting={isSubmitting}
        />
      )}

      <ConfirmModal
        isOpen={deleteControllerConfirm !== null}
        title="Delete Controller"
        message={`Are you sure you want to delete controller "${deleteControllerConfirm?.description}"? This will also delete all associated zones.`}
        confirmText="Delete"
        cancelText="Cancel"
        variant="danger"
        onConfirm={handleDeleteController}
        onCancel={() => setDeleteControllerConfirm(null)}
      />
    </div>
  );
}
