import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabase';
import { logAudit, AUDIT_ACTIONS, AUDIT_ENTITIES, computeChanges } from '../lib/auditLog';
import { Plus, CreditCard as Edit2, Trash2, X, Save, Monitor, ChevronDown, ChevronUp, Grid3x3, MapPin } from 'lucide-react';
import { ConfirmModal } from './ConfirmModal';
import { WaterScheduleManager, WaterSchedule } from './WaterScheduleManager';
import { PhotoInput } from './PhotoInput';
import { PHOTO_BUCKETS, uploadPhotoFile, deleteExistingPhotos } from '../lib/photoUpload';
import { MiniMapPreview } from './MiniMapPreview';
import type { GPSLocation } from '../lib/googleMaps';

interface Zone {
  id: string;
  controller_id: string;
  zone_number: number;
  type: string;
  location: string;
  photo_url: string | null;
  gps_location: GPSLocation | null;
}

interface Manufacturer {
  id: string;
  name: string;
}

interface ZoneTypeOption {
  id: string;
  name: string;
  is_default: boolean;
}

interface Controller {
  id: string;
  job_site_id: string;
  controller_number: number;
  description: string;
  location: string;
  photo_url: string | null;
  manufacturer_id: string | null;
  model: string | null;
  water_start_times: WaterSchedule;
  gps_location: GPSLocation | null;
  notes: string | null;
  created_at: string;
  zones: Zone[];
  controller_manufacturers?: {
    name: string;
  };
}

interface JobSiteControllersProps {
  jobSiteId: string;
  jobSiteName: string;
  onDataChange?: () => void;
}

export function JobSiteControllers({ jobSiteId, jobSiteName, onDataChange }: JobSiteControllersProps) {
  const [controllers, setControllers] = useState<Controller[]>([]);
  const [manufacturers, setManufacturers] = useState<Manufacturer[]>([]);
  const [zoneTypes, setZoneTypes] = useState<ZoneTypeOption[]>([]);
  const [defaultZoneType, setDefaultZoneType] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [isAdding, setIsAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [expandedController, setExpandedController] = useState<string | null>(null);
  const [editingZoneId, setEditingZoneId] = useState<string | null>(null);
  const [addingZoneToController, setAddingZoneToController] = useState<string | null>(null);
  const [bulkAddingToController, setBulkAddingToController] = useState<string | null>(null);
  const [selectedZones, setSelectedZones] = useState<Set<string>>(new Set());
  const [bulkManageModal, setBulkManageModal] = useState<{ controllerId: string; zones: Zone[] } | null>(null);
  const [bulkDeleteConfirmModal, setBulkDeleteConfirmModal] = useState<{ zones: Zone[] } | null>(null);
  const [isDeletingZones, setIsDeletingZones] = useState(false);
  const [bulkUpdateFormData, setBulkUpdateFormData] = useState({
    type: '',
    location: ''
  });
  const [bulkZoneFormData, setBulkZoneFormData] = useState({
    start_number: '',
    end_number: '',
    type: '',
    location_pattern: ''
  });
  const [formData, setFormData] = useState({
    controller_number: '',
    description: '',
    location: '',
    manufacturer_id: '',
    model: '',
    water_start_times: { programs: [] } as WaterSchedule,
    gps_location: null as GPSLocation | null,
    notes: '',
    photo: null as File | null
  });
  const [zoneFormData, setZoneFormData] = useState({
    zone_number: '',
    type: '',
    location: '',
    gps_location: null as GPSLocation | null,
    photo: null as File | null
  });
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [zonePhotoPreview, setZonePhotoPreview] = useState<string | null>(null);
  const [deleteControllerConfirm, setDeleteControllerConfirm] = useState<{ id: string; description: string } | null>(null);
  const [deleteZoneConfirm, setDeleteZoneConfirm] = useState<{ id: string; number: number } | null>(null);
  const [bulkAddResultModal, setBulkAddResultModal] = useState<{ success: boolean; message: string } | null>(null);

  useEffect(() => {
    loadControllers();
    loadManufacturers();
    loadZoneTypes();
  }, [jobSiteId]);

  const loadManufacturers = async () => {
    try {
      const { data, error } = await supabase
        .from('controller_manufacturers')
        .select('id, name')
        .order('name');

      if (error) throw error;
      setManufacturers(data || []);
    } catch (err) {
      console.error('Error loading manufacturers:', err);
    }
  };

  const loadZoneTypes = async () => {
    try {
      const { data, error } = await supabase
        .from('zone_types')
        .select('*')
        .order('name');

      if (error) throw error;
      setZoneTypes(data || []);

      const defaultType = data?.find(type => type.is_default);
      if (defaultType) {
        setDefaultZoneType(defaultType.name);
      }
    } catch (err) {
      console.error('Error loading zone types:', err);
    }
  };

  const loadControllers = async () => {
    try {
      const { data, error } = await supabase
        .from('controllers')
        .select(`
          *,
          controller_manufacturers (
            name
          ),
          zones (
            id,
            controller_id,
            zone_number,
            type,
            location,
            photo_url,
            gps_location
          )
        `)
        .eq('job_site_id', jobSiteId)
        .order('controller_number');

      if (error) throw error;

      const controllersWithSortedZones = (data || []).map(controller => ({
        ...controller,
        water_start_times: controller.water_start_times || { programs: [] },
        zones: (controller.zones || []).sort((a: Zone, b: Zone) => a.zone_number - b.zone_number)
      }));

      setControllers(controllersWithSortedZones);
    } catch (err) {
      console.error('Error loading controllers:', err);
    } finally {
      setLoading(false);
    }
  };

  const uploadPhoto = async (controllerId: string, file: File): Promise<string | null> => {
    try {
      const fileExt = file.name.split('.').pop();
      const folder = `controllers/${controllerId}`;
      await deleteExistingPhotos(PHOTO_BUCKETS.CONTROLLER, folder);
      return await uploadPhotoFile(file, PHOTO_BUCKETS.CONTROLLER, `${folder}/photo.${fileExt}`);
    } catch (err) {
      console.error('Error uploading photo:', err);
      return null;
    }
  };

  const uploadZonePhoto = async (zoneId: string, file: File): Promise<string | null> => {
    try {
      const fileExt = file.name.split('.').pop();
      const folder = `zones/${zoneId}`;
      await deleteExistingPhotos(PHOTO_BUCKETS.ZONE, folder);
      return await uploadPhotoFile(file, PHOTO_BUCKETS.ZONE, `${folder}/photo.${fileExt}`);
    } catch (err) {
      console.error('Error uploading zone photo:', err);
      return null;
    }
  };

  const deleteControllerPhoto = async (controllerId: string) => {
    try {
      await deleteExistingPhotos(PHOTO_BUCKETS.CONTROLLER, `controllers/${controllerId}`);
      await supabase.from('controllers').update({ photo_url: null }).eq('id', controllerId);
      setPhotoPreview(null);
      setFormData({ ...formData, photo: null });
      await loadControllers();
    } catch (err) {
      console.error('Error deleting controller photo:', err);
      alert('Failed to delete photo');
    }
  };

  const deleteZonePhoto = async (zoneId: string) => {
    try {
      await deleteExistingPhotos(PHOTO_BUCKETS.ZONE, `zones/${zoneId}`);
      await supabase.from('zones').update({ photo_url: null }).eq('id', zoneId);
      setZonePhotoPreview(null);
      setZoneFormData({ ...zoneFormData, photo: null });
      await loadControllers();
    } catch (err) {
      console.error('Error deleting zone photo:', err);
      alert('Failed to delete photo');
    }
  };

  const handleSaveController = async () => {
    if (!formData.controller_number.trim() || !formData.description.trim() || !formData.location.trim()) {
      alert('Please fill in all required fields');
      return;
    }

    const controllerNum = parseInt(formData.controller_number);
    if (isNaN(controllerNum) || controllerNum < 1) {
      alert('Controller number must be a positive number');
      return;
    }

    try {
      if (editingId) {
        let photoUrl = controllers.find(c => c.id === editingId)?.photo_url;

        if (formData.photo) {
          const uploadedUrl = await uploadPhoto(editingId, formData.photo);
          if (uploadedUrl) photoUrl = uploadedUrl;
        }

        const { error } = await supabase
          .from('controllers')
          .update({
            controller_number: controllerNum,
            description: formData.description.trim(),
            location: formData.location.trim(),
            manufacturer_id: formData.manufacturer_id || null,
            model: formData.model.trim() || null,
            water_start_times: formData.water_start_times,
            gps_location: formData.gps_location,
            notes: formData.notes.trim() || null,
            photo_url: photoUrl
          })
          .eq('id', editingId);

        if (error) throw error;
        const editedCtrl = controllers.find(c => c.id === editingId);
        logAudit({
          action: AUDIT_ACTIONS.UPDATE,
          entityType: AUDIT_ENTITIES.CONTROLLER,
          entityId: editingId,
          entityLabel: `Controller ${controllerNum} - ${formData.description.trim()}`,
          parentEntityType: AUDIT_ENTITIES.PROPERTY,
          parentEntityId: jobSiteId,
          parentEntityLabel: jobSiteName,
          details: computeChanges(
            { controller_number: editedCtrl?.controller_number, description: editedCtrl?.description, location: editedCtrl?.location, manufacturer_id: editedCtrl?.manufacturer_id, model: editedCtrl?.model, photo_url: editedCtrl?.photo_url },
            { controller_number: controllerNum, description: formData.description.trim(), location: formData.location.trim(), manufacturer_id: formData.manufacturer_id || null, model: formData.model.trim() || null, photo_url: photoUrl }
          ),
          pageContext: 'controllers',
        });
      } else {
        const { data: newController, error } = await supabase
          .from('controllers')
          .insert({
            job_site_id: jobSiteId,
            controller_number: controllerNum,
            description: formData.description.trim(),
            location: formData.location.trim(),
            manufacturer_id: formData.manufacturer_id || null,
            model: formData.model.trim() || null,
            water_start_times: formData.water_start_times,
            gps_location: formData.gps_location,
            notes: formData.notes.trim() || null
          })
          .select()
          .single();

        if (error) throw error;

        if (formData.photo && newController) {
          const photoUrl = await uploadPhoto(newController.id, formData.photo);
          if (photoUrl) {
            await supabase
              .from('controllers')
              .update({ photo_url: photoUrl })
              .eq('id', newController.id);
          }
        }
        logAudit({
          action: AUDIT_ACTIONS.CREATE,
          entityType: AUDIT_ENTITIES.CONTROLLER,
          entityId: newController.id,
          entityLabel: `Controller ${controllerNum} - ${formData.description.trim()}`,
          parentEntityType: AUDIT_ENTITIES.PROPERTY,
          parentEntityId: jobSiteId,
          parentEntityLabel: jobSiteName,
          details: { controller_number: controllerNum, description: formData.description.trim(), location: formData.location.trim(), manufacturer_id: formData.manufacturer_id || null, model: formData.model.trim() || null },
          pageContext: 'controllers',
        });
      }

      resetControllerForm();
      await loadControllers();
      onDataChange?.();
    } catch (err) {
      console.error('Error saving controller:', err);
      alert('Failed to save controller');
    }
  };

  const handleSaveZone = async (controllerId: string) => {
    if (!zoneFormData.zone_number.trim() || !zoneFormData.type.trim() || !zoneFormData.location.trim()) {
      alert('Please fill in all required fields');
      return;
    }

    const zoneNum = parseInt(zoneFormData.zone_number);
    if (isNaN(zoneNum) || zoneNum < 1) {
      alert('Zone number must be a positive number');
      return;
    }

    try {
      if (editingZoneId) {
        const controller = controllers.find(c => c.id === controllerId);
        const zone = controller?.zones.find(z => z.id === editingZoneId);
        let photoUrl = zone?.photo_url;

        if (zoneFormData.photo) {
          const uploadedUrl = await uploadZonePhoto(editingZoneId, zoneFormData.photo);
          if (uploadedUrl) photoUrl = uploadedUrl;
        }

        const { error } = await supabase
          .from('zones')
          .update({
            zone_number: zoneNum,
            type: zoneFormData.type,
            location: zoneFormData.location.trim(),
            gps_location: zoneFormData.gps_location,
            photo_url: photoUrl
          })
          .eq('id', editingZoneId);

        if (error) throw error;
        logAudit({
          action: AUDIT_ACTIONS.UPDATE,
          entityType: AUDIT_ENTITIES.ZONE,
          entityId: editingZoneId,
          entityLabel: `Zone ${zoneNum}`,
          parentEntityType: AUDIT_ENTITIES.CONTROLLER,
          parentEntityId: controllerId,
          details: computeChanges(
            { zone_number: zone?.zone_number, type: zone?.type, location: zone?.location, photo_url: zone?.photo_url },
            { zone_number: zoneNum, type: zoneFormData.type, location: zoneFormData.location.trim(), photo_url: photoUrl }
          ),
          pageContext: 'zones',
        });
      } else {
        const { data: newZone, error } = await supabase
          .from('zones')
          .insert({
            controller_id: controllerId,
            zone_number: zoneNum,
            type: zoneFormData.type,
            location: zoneFormData.location.trim(),
            gps_location: zoneFormData.gps_location
          })
          .select()
          .single();

        if (error) throw error;

        if (zoneFormData.photo && newZone) {
          const photoUrl = await uploadZonePhoto(newZone.id, zoneFormData.photo);
          if (photoUrl) {
            await supabase
              .from('zones')
              .update({ photo_url: photoUrl })
              .eq('id', newZone.id);
          }
        }
        logAudit({
          action: AUDIT_ACTIONS.CREATE,
          entityType: AUDIT_ENTITIES.ZONE,
          entityId: newZone.id,
          entityLabel: `Zone ${zoneNum}`,
          parentEntityType: AUDIT_ENTITIES.CONTROLLER,
          parentEntityId: controllerId,
          details: { zone_number: zoneNum, type: zoneFormData.type, location: zoneFormData.location.trim() },
          pageContext: 'zones',
        });
      }

      resetZoneForm();
      await loadControllers();
      onDataChange?.();
    } catch (err) {
      console.error('Error saving zone:', err);
      alert('Failed to save zone');
    }
  };

  const handleBulkAddZones = async (controllerId: string) => {
    if (!bulkZoneFormData.start_number || !bulkZoneFormData.end_number || !bulkZoneFormData.type) {
      alert('Please fill in start number, end number, and zone type');
      return;
    }

    const startNum = parseInt(bulkZoneFormData.start_number);
    const endNum = parseInt(bulkZoneFormData.end_number);

    if (isNaN(startNum) || isNaN(endNum) || startNum < 1 || endNum < startNum) {
      alert('Invalid zone number range. Start must be >= 1 and end must be >= start');
      return;
    }

    const zoneCount = endNum - startNum + 1;
    if (zoneCount > 100) {
      alert('Maximum 100 zones can be added at once');
      return;
    }

    try {
      const zonesToInsert = [];
      for (let i = startNum; i <= endNum; i++) {
        const location = bulkZoneFormData.location_pattern
          ? bulkZoneFormData.location_pattern.replace('{number}', i.toString())
          : `Zone ${i}`;

        zonesToInsert.push({
          controller_id: controllerId,
          zone_number: i,
          type: bulkZoneFormData.type,
          location: location
        });
      }

      const { error } = await supabase
        .from('zones')
        .insert(zonesToInsert);

      if (error) throw error;

      logAudit({
        action: AUDIT_ACTIONS.CREATE,
        entityType: AUDIT_ENTITIES.ZONE,
        entityLabel: `${zoneCount} zones (${startNum}-${endNum})`,
        parentEntityType: AUDIT_ENTITIES.CONTROLLER,
        parentEntityId: controllerId,
        details: { zoneCount, startNum, endNum },
        pageContext: 'zones',
      });
      resetBulkZoneForm();
      await loadControllers();
      onDataChange?.();
      setBulkAddResultModal({
        success: true,
        message: `Successfully added ${zoneCount} zones`
      });
    } catch (err) {
      console.error('Error bulk adding zones:', err);
      setBulkAddResultModal({
        success: false,
        message: 'Failed to bulk add zones. Please try again.'
      });
    }
  };

  const toggleZoneSelection = (zoneId: string) => {
    const newSelected = new Set(selectedZones);
    if (newSelected.has(zoneId)) {
      newSelected.delete(zoneId);
    } else {
      newSelected.add(zoneId);
    }
    setSelectedZones(newSelected);
  };

  const toggleAllZonesInController = (controllerId: string) => {
    const controller = controllers.find(c => c.id === controllerId);
    if (!controller) return;

    const controllerZoneIds = controller.zones.map(z => z.id);
    const allSelected = controllerZoneIds.every(id => selectedZones.has(id));

    const newSelected = new Set(selectedZones);
    if (allSelected) {
      controllerZoneIds.forEach(id => newSelected.delete(id));
    } else {
      controllerZoneIds.forEach(id => newSelected.add(id));
    }
    setSelectedZones(newSelected);
  };

  const openBulkManageModal = (controllerId: string) => {
    const controller = controllers.find(c => c.id === controllerId);
    if (!controller) return;

    const selectedZonesInController = controller.zones.filter(z => selectedZones.has(z.id));
    setBulkManageModal({ controllerId, zones: selectedZonesInController });
    setBulkUpdateFormData({ type: '', location: '' });
  };

  const handleBulkUpdateZones = async () => {
    if (!bulkManageModal) return;

    if (!bulkUpdateFormData.type && !bulkUpdateFormData.location) {
      alert('Please enter at least one field to update');
      return;
    }

    try {
      const updates: any = {};
      if (bulkUpdateFormData.type) updates.type = bulkUpdateFormData.type;
      if (bulkUpdateFormData.location) updates.location = bulkUpdateFormData.location;

      const zoneIds = bulkManageModal.zones.map(z => z.id);

      const { error } = await supabase
        .from('zones')
        .update(updates)
        .in('id', zoneIds);

      if (error) throw error;

      logAudit({
        action: AUDIT_ACTIONS.UPDATE,
        entityType: AUDIT_ENTITIES.ZONE,
        entityLabel: `${zoneIds.length} zones`,
        details: { updates, count: zoneIds.length },
        pageContext: 'zones',
      });
      setBulkManageModal(null);
      setSelectedZones(new Set());
      await loadControllers();
      onDataChange?.();
      setBulkAddResultModal({
        success: true,
        message: `Successfully updated ${zoneIds.length} zones`
      });
    } catch (err) {
      console.error('Error bulk updating zones:', err);
      setBulkAddResultModal({
        success: false,
        message: 'Failed to bulk update zones. Please try again.'
      });
    }
  };

  const handleBulkDeleteSelectedZonesRequest = () => {
    if (!bulkManageModal) return;
    setBulkDeleteConfirmModal({ zones: bulkManageModal.zones });
  };

  const handleBulkDeleteSelectedZones = async () => {
    if (!bulkDeleteConfirmModal) return;

    setIsDeletingZones(true);

    try {
      const zoneIds = bulkDeleteConfirmModal.zones.map(z => z.id);

      const { error } = await supabase
        .from('zones')
        .delete()
        .in('id', zoneIds);

      if (error) throw error;

      logAudit({
        action: AUDIT_ACTIONS.DELETE,
        entityType: AUDIT_ENTITIES.ZONE,
        entityLabel: `${zoneIds.length} zones`,
        details: { count: zoneIds.length },
        pageContext: 'zones',
      });
      for (const zoneId of zoneIds) {
        await deleteExistingPhotos(PHOTO_BUCKETS.ZONE, `zones/${zoneId}`);
      }

      setBulkDeleteConfirmModal(null);
      setBulkManageModal(null);
      setSelectedZones(new Set());
      await loadControllers();
      onDataChange?.();
      setBulkAddResultModal({
        success: true,
        message: `Successfully deleted ${zoneIds.length} zones`
      });
    } catch (err) {
      console.error('Error bulk deleting zones:', err);
      setBulkDeleteConfirmModal(null);
      setBulkAddResultModal({
        success: false,
        message: 'Failed to bulk delete zones. Please try again.'
      });
    } finally {
      setIsDeletingZones(false);
    }
  };

  const handleDeleteController = async () => {
    if (!deleteControllerConfirm) return;

    try {
      const { error } = await supabase
        .from('controllers')
        .delete()
        .eq('id', deleteControllerConfirm.id);

      if (error) throw error;

      logAudit({
        action: AUDIT_ACTIONS.DELETE,
        entityType: AUDIT_ENTITIES.CONTROLLER,
        entityId: deleteControllerConfirm.id,
        entityLabel: deleteControllerConfirm.description,
        parentEntityType: AUDIT_ENTITIES.PROPERTY,
        parentEntityId: jobSiteId,
        parentEntityLabel: jobSiteName,
        pageContext: 'controllers',
      });
      await deleteExistingPhotos(PHOTO_BUCKETS.CONTROLLER, `controllers/${deleteControllerConfirm.id}`);

      setDeleteControllerConfirm(null);
      await loadControllers();
      onDataChange?.();
    } catch (err) {
      console.error('Error deleting controller:', err);
      alert('Failed to delete controller');
    }
  };

  const handleDeleteZone = async () => {
    if (!deleteZoneConfirm) return;

    try {
      const { error } = await supabase
        .from('zones')
        .delete()
        .eq('id', deleteZoneConfirm.id);

      if (error) throw error;

      logAudit({
        action: AUDIT_ACTIONS.DELETE,
        entityType: AUDIT_ENTITIES.ZONE,
        entityId: deleteZoneConfirm.id,
        entityLabel: `Zone ${deleteZoneConfirm.number}`,
        pageContext: 'zones',
      });
      await deleteExistingPhotos(PHOTO_BUCKETS.ZONE, `zones/${deleteZoneConfirm.id}`);

      setDeleteZoneConfirm(null);
      await loadControllers();
      onDataChange?.();
    } catch (err) {
      console.error('Error deleting zone:', err);
      alert('Failed to delete zone');
    }
  };

  const startEditController = (controller: Controller) => {
    setEditingId(controller.id);
    setFormData({
      controller_number: controller.controller_number.toString(),
      description: controller.description,
      location: controller.location,
      manufacturer_id: controller.manufacturer_id || '',
      model: controller.model || '',
      water_start_times: controller.water_start_times || { programs: [] },
      gps_location: controller.gps_location || null,
      notes: controller.notes || '',
      photo: null
    });
    setPhotoPreview(controller.photo_url);
    setIsAdding(false);
  };

  const startEditZone = (zone: Zone) => {
    setEditingZoneId(zone.id);
    setZoneFormData({
      zone_number: zone.zone_number.toString(),
      type: zone.type,
      location: zone.location,
      gps_location: zone.gps_location || null,
      photo: null
    });
    setZonePhotoPreview(zone.photo_url);
    setAddingZoneToController(null);
  };

  const resetControllerForm = () => {
    setIsAdding(false);
    setEditingId(null);
    setFormData({
      controller_number: '',
      description: '',
      location: '',
      manufacturer_id: '',
      model: '',
      water_start_times: { programs: [] },
      gps_location: null,
      notes: '',
      photo: null
    });
    setPhotoPreview(null);
  };

  const resetZoneForm = () => {
    setAddingZoneToController(null);
    setEditingZoneId(null);
    setZoneFormData({ zone_number: '', type: defaultZoneType, location: '', gps_location: null, photo: null });
    setZonePhotoPreview(null);
  };

  const startAddZone = (controllerId: string) => {
    setAddingZoneToController(controllerId);
    setEditingZoneId(null);
    setZoneFormData({ zone_number: '', type: defaultZoneType, location: '', gps_location: null, photo: null });
    setZonePhotoPreview(null);
  };

  const captureZoneGPSLocation = () => {
    if (!navigator.geolocation) {
      alert('Geolocation is not supported by your browser');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setZoneFormData((prev) => ({
          ...prev,
          gps_location: {
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
          },
        }));
      },
      (error) => {
        console.error('Error getting location:', error);
        alert('Unable to get your location. Please ensure location permissions are enabled.');
      }
    );
  };

  const resetBulkZoneForm = () => {
    setBulkAddingToController(null);
    setBulkZoneFormData({ start_number: '', end_number: '', type: defaultZoneType, location_pattern: '' });
  };

  const startBulkAddZones = (controllerId: string) => {
    setBulkAddingToController(controllerId);
    setAddingZoneToController(null);
    setEditingZoneId(null);
    setBulkZoneFormData({ start_number: '', end_number: '', type: defaultZoneType, location_pattern: '' });
  };

  const toggleController = (controllerId: string) => {
    setExpandedController(expandedController === controllerId ? null : controllerId);
  };

  const handleWaterScheduleChange = (schedule: WaterSchedule) => {
    setFormData((prev) => ({
      ...prev,
      water_start_times: schedule,
    }));
  };

  const captureGPSLocation = () => {
    if (!navigator.geolocation) {
      alert('Geolocation is not supported by your browser');
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const gpsLocation: GPSLocation = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        };
        setFormData((prev) => ({
          ...prev,
          gps_location: gpsLocation,
        }));
      },
      (error) => {
        console.error('Error getting location:', error);
        alert('Unable to get your location. Please ensure location permissions are enabled.');
      }
    );
  };

  if (loading) {
    return <div className="text-gray-500">Loading controllers...</div>;
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold text-theme-primary">Controllers for {jobSiteName}</h3>
          <p className="text-sm text-gray-600">Manage controllers and their zones</p>
        </div>
        {!isAdding && !editingId && (
          <button
            onClick={() => setIsAdding(true)}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
          >
            <Plus size={18} />
            Add Controller
          </button>
        )}
      </div>

      {(isAdding || editingId) && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
          <h4 className="font-semibold text-gray-800 mb-4">
            {editingId ? 'Edit Controller' : 'New Controller'}
          </h4>
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Manufacturer
                </label>
                <select
                  value={formData.manufacturer_id}
                  onChange={(e) => setFormData({ ...formData, manufacturer_id: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                >
                  <option value="">Select Manufacturer</option>
                  {manufacturers.map(mfr => (
                    <option key={mfr.id} value={mfr.id}>{mfr.name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Model
                </label>
                <input
                  type="text"
                  value={formData.model}
                  onChange={(e) => setFormData({ ...formData, model: e.target.value })}
                  placeholder="e.g., ICC2-1200"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Controller Number *
                </label>
                <input
                  type="number"
                  min="1"
                  value={formData.controller_number}
                  onChange={(e) => setFormData({ ...formData, controller_number: e.target.value })}
                  placeholder="e.g., 1"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Description *
                </label>
                <input
                  type="text"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="e.g., Main Entrance"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Location *
                </label>
                <input
                  type="text"
                  value={formData.location}
                  onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                  placeholder="e.g., Near Gate 5"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
            </div>
          </div>
          <div className="mt-4">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div>
                <PhotoInput
                  label="Controller Photo"
                  preview={photoPreview}
                  placeholderIcon={<Monitor size={24} className="text-gray-400" />}
                  onFileChange={(file, preview) => {
                    setFormData(fd => ({ ...fd, photo: file }));
                    setPhotoPreview(preview);
                  }}
                  onDelete={editingId
                    ? () => deleteControllerPhoto(editingId)
                    : () => { setPhotoPreview(null); setFormData(fd => ({ ...fd, photo: null })); }
                  }
                />
              </div>
              <div className="flex gap-4">
                <div className="flex-1">
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    GPS Coordinates
                  </label>
                  {formData.gps_location ? (
                    <div className="space-y-2">
                      <div className="text-sm text-gray-600">
                        <div className="flex items-center gap-2">
                          <MapPin size={16} className="text-green-600" />
                          <span>Lat: {formData.gps_location.latitude.toFixed(6)}</span>
                        </div>
                        <div className="flex items-center gap-2 mt-1">
                          <MapPin size={16} className="text-green-600" />
                          <span>Lng: {formData.gps_location.longitude.toFixed(6)}</span>
                        </div>
                      </div>
                      <button
                        onClick={captureGPSLocation}
                        className="flex items-center gap-2 px-3 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm"
                      >
                        <MapPin size={16} />
                        Update Location
                      </button>
                    </div>
                  ) : (
                    <button
                      onClick={captureGPSLocation}
                      className="flex items-center gap-2 px-3 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors text-sm"
                    >
                      <MapPin size={16} />
                      Set GPS Location
                    </button>
                  )}
                </div>
                {formData.gps_location && (
                  <div className="flex-1">
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      Location Map
                    </label>
                    <MiniMapPreview
                      latitude={formData.gps_location.latitude}
                      longitude={formData.gps_location.longitude}
                    />
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="mt-4 border-t border-gray-200 pt-4">
            <WaterScheduleManager
              schedule={formData.water_start_times}
              onChange={handleWaterScheduleChange}
            />
          </div>

          <div className="mt-4 border-t border-gray-200 pt-4">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Notes
            </label>
            <textarea
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
              rows={4}
              className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-vertical"
              placeholder="Add any additional notes or observations about this controller..."
            />
          </div>

          <div className="flex gap-3 mt-4">
            <button
              onClick={handleSaveController}
              className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
            >
              <Save size={18} />
              Save
            </button>
            <button
              onClick={resetControllerForm}
              className="flex items-center gap-2 px-4 py-2 bg-gray-400 text-white rounded-lg hover:bg-gray-500 transition-colors"
            >
              <X size={18} />
              Cancel
            </button>
          </div>
        </div>
      )}

      <div className="space-y-3">
        {controllers.map((controller) => (
          <div
            key={controller.id}
            className="bg-white border border-gray-200 rounded-lg overflow-hidden"
          >
            <div className="p-4 flex items-center justify-between hover:bg-gray-50">
              <div className="flex items-center gap-4 flex-1">
                <button
                  onClick={() => toggleController(controller.id)}
                  className="p-1 hover:bg-gray-200 rounded transition-colors"
                >
                  {expandedController === controller.id ? (
                    <ChevronUp size={20} className="text-gray-600" />
                  ) : (
                    <ChevronDown size={20} className="text-gray-600" />
                  )}
                </button>
                {controller.photo_url ? (
                  <img
                    src={controller.photo_url}
                    alt={controller.description}
                    className="w-16 h-16 object-cover rounded-lg"
                  />
                ) : (
                  <div className="w-16 h-16 bg-gray-100 rounded-lg flex items-center justify-center">
                    <Monitor size={24} className="text-gray-300" />
                  </div>
                )}
                <div>
                  {(controller.controller_manufacturers?.name || controller.model) && (
                    <div className="flex items-center gap-2 mb-1">
                      {controller.controller_manufacturers?.name && (
                        <span className="text-xs px-2 py-0.5 bg-blue-100 text-blue-700 rounded-full font-medium">
                          {controller.controller_manufacturers.name}
                        </span>
                      )}
                      {controller.model && (
                        <span className="text-xs text-gray-600">
                          {controller.model}
                        </span>
                      )}
                    </div>
                  )}
                  <div className="flex items-center gap-2">
                    <h4 className="font-semibold text-gray-800">Controller {controller.controller_number}</h4>
                    <span className="text-sm text-gray-500">- {controller.description}</span>
                  </div>
                  <p className="text-sm text-gray-600">{controller.location}</p>
                  <p className="text-xs text-gray-500 mt-1">{controller.zones.length} zones</p>
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => startEditController(controller)}
                  className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                  title="Edit Controller"
                >
                  <Edit2 size={18} />
                </button>
                <button
                  onClick={() => setDeleteControllerConfirm({ id: controller.id, description: controller.description })}
                  className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                  title="Delete Controller"
                >
                  <Trash2 size={18} />
                </button>
              </div>
            </div>

            {expandedController === controller.id && (
              <div className="border-t border-gray-200 bg-gray-50 p-4">
                <div className="flex items-center justify-between mb-3">
                  <h5 className="font-semibold text-gray-700">Zones</h5>
                  {!addingZoneToController && !editingZoneId && !bulkAddingToController && (
                    <div className="flex gap-2">
                      <button
                        onClick={() => startAddZone(controller.id)}
                        className="flex items-center gap-2 px-3 py-1.5 text-sm bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
                      >
                        <Plus size={16} />
                        Add Zone
                      </button>
                      <button
                        onClick={() => startBulkAddZones(controller.id)}
                        className="flex items-center gap-2 px-3 py-1.5 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                      >
                        <Grid3x3 size={16} />
                        Bulk Add
                      </button>
                      {controller.zones.some(z => selectedZones.has(z.id)) && (
                        <button
                          onClick={() => openBulkManageModal(controller.id)}
                          className="flex items-center gap-2 px-3 py-1.5 text-sm bg-amber-600 text-white rounded-lg hover:bg-amber-700 transition-colors"
                        >
                          <Edit2 size={16} />
                          Manage Zones ({controller.zones.filter(z => selectedZones.has(z.id)).length})
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {(addingZoneToController === controller.id || editingZoneId) && (
                  <div className="bg-green-50 border border-green-200 rounded-lg p-3 mb-3">
                    <h6 className="font-semibold text-gray-800 mb-3 text-sm">
                      {editingZoneId ? 'Edit Zone' : 'New Zone'}
                    </h6>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">
                          Zone Number *
                        </label>
                        <input
                          type="number"
                          min="1"
                          value={zoneFormData.zone_number}
                          onChange={(e) => setZoneFormData({ ...zoneFormData, zone_number: e.target.value })}
                          className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">
                          Type *
                        </label>
                        <select
                          value={zoneFormData.type}
                          onChange={(e) => setZoneFormData({ ...zoneFormData, type: e.target.value })}
                          className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                        >
                          <option value="">Select Type</option>
                          {zoneTypes.map((type) => (
                            <option key={type.id} value={type.name}>
                              {type.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">
                          Location *
                        </label>
                        <input
                          type="text"
                          value={zoneFormData.location}
                          onChange={(e) => setZoneFormData({ ...zoneFormData, location: e.target.value })}
                          placeholder="e.g., Front lawn"
                          className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-green-500 focus:border-transparent"
                        />
                      </div>
                    </div>
                    <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div>
                        <PhotoInput
                          label="Zone Photo"
                          preview={zonePhotoPreview}
                          placeholderIcon={<Grid3x3 size={20} className="text-gray-400" />}
                          onFileChange={(file, preview) => {
                            setZoneFormData(fd => ({ ...fd, photo: file }));
                            setZonePhotoPreview(preview);
                          }}
                          onDelete={editingZoneId
                            ? () => deleteZonePhoto(editingZoneId)
                            : () => { setZonePhotoPreview(null); setZoneFormData(fd => ({ ...fd, photo: null })); }
                          }
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-2">
                          GPS Location
                        </label>
                        {zoneFormData.gps_location ? (
                          <div className="space-y-1.5">
                            <div className="text-xs text-gray-600 bg-gray-50 border border-gray-200 rounded-lg px-2 py-1.5 font-mono">
                              {zoneFormData.gps_location.latitude.toFixed(6)}, {zoneFormData.gps_location.longitude.toFixed(6)}
                            </div>
                            <div className="flex gap-2">
                              <button
                                type="button"
                                onClick={captureZoneGPSLocation}
                                className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                              >
                                <MapPin size={13} />
                                Update
                              </button>
                              <button
                                type="button"
                                onClick={() => setZoneFormData(prev => ({ ...prev, gps_location: null }))}
                                className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs bg-gray-400 text-white rounded-lg hover:bg-gray-500 transition-colors"
                              >
                                <X size={13} />
                                Clear
                              </button>
                            </div>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={captureZoneGPSLocation}
                            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                          >
                            <MapPin size={13} />
                            Set GPS Location
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="flex gap-2 mt-3">
                      <button
                        onClick={() => handleSaveZone(controller.id)}
                        className="flex items-center gap-2 px-3 py-1.5 text-sm bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
                      >
                        <Save size={16} />
                        Save
                      </button>
                      <button
                        onClick={resetZoneForm}
                        className="flex items-center gap-2 px-3 py-1.5 text-sm bg-gray-400 text-white rounded-lg hover:bg-gray-500 transition-colors"
                      >
                        <X size={16} />
                        Cancel
                      </button>
                    </div>
                  </div>
                )}

                {bulkAddingToController === controller.id && (
                  <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 mb-3">
                    <h6 className="font-semibold text-gray-800 mb-3 text-sm">
                      Bulk Add Zones
                    </h6>
                    <div className="space-y-3">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-medium text-gray-700 mb-1">
                            Start Zone Number *
                          </label>
                          <input
                            type="number"
                            min="1"
                            value={bulkZoneFormData.start_number}
                            onChange={(e) => setBulkZoneFormData({ ...bulkZoneFormData, start_number: e.target.value })}
                            placeholder="e.g., 1"
                            className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-medium text-gray-700 mb-1">
                            End Zone Number *
                          </label>
                          <input
                            type="number"
                            min="1"
                            value={bulkZoneFormData.end_number}
                            onChange={(e) => setBulkZoneFormData({ ...bulkZoneFormData, end_number: e.target.value })}
                            placeholder="e.g., 24"
                            className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">
                          Zone Type *
                        </label>
                        <select
                          value={bulkZoneFormData.type}
                          onChange={(e) => setBulkZoneFormData({ ...bulkZoneFormData, type: e.target.value })}
                          className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        >
                          <option value="">Select Type</option>
                          {zoneTypes.map((type) => (
                            <option key={type.id} value={type.name}>
                              {type.name}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-gray-700 mb-1">
                          Location Pattern (Optional)
                        </label>
                        <input
                          type="text"
                          value={bulkZoneFormData.location_pattern}
                          onChange={(e) => setBulkZoneFormData({ ...bulkZoneFormData, location_pattern: e.target.value })}
                          placeholder="e.g., Area A Zone {number}"
                          className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                        />
                        <p className="text-xs text-gray-500 mt-1">
                          Use {'{number}'} as a placeholder for the zone number. Leave blank to use "Zone X" as default.
                        </p>
                      </div>
                      {bulkZoneFormData.start_number && bulkZoneFormData.end_number &&
                       parseInt(bulkZoneFormData.start_number) <= parseInt(bulkZoneFormData.end_number) && (
                        <div className="bg-white border border-gray-300 rounded-lg p-2">
                          <p className="text-xs font-medium text-gray-700 mb-1">
                            Preview: Will create {parseInt(bulkZoneFormData.end_number) - parseInt(bulkZoneFormData.start_number) + 1} zones
                          </p>
                          <p className="text-xs text-gray-600">
                            Example: Zone {bulkZoneFormData.start_number} - {
                              bulkZoneFormData.location_pattern
                                ? bulkZoneFormData.location_pattern.replace('{number}', bulkZoneFormData.start_number)
                                : `Zone ${bulkZoneFormData.start_number}`
                            }
                          </p>
                        </div>
                      )}
                    </div>
                    <div className="flex gap-2 mt-3">
                      <button
                        onClick={() => handleBulkAddZones(controller.id)}
                        className="flex items-center gap-2 px-3 py-1.5 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                      >
                        <Save size={16} />
                        Create Zones
                      </button>
                      <button
                        onClick={resetBulkZoneForm}
                        className="flex items-center gap-2 px-3 py-1.5 text-sm bg-gray-400 text-white rounded-lg hover:bg-gray-500 transition-colors"
                      >
                        <X size={16} />
                        Cancel
                      </button>
                    </div>
                  </div>
                )}

                {controller.zones.length > 0 && (
                  <div className="flex items-center gap-2 mb-2">
                    <input
                      type="checkbox"
                      checked={controller.zones.every(z => selectedZones.has(z.id))}
                      onChange={() => toggleAllZonesInController(controller.id)}
                      className="w-4 h-4 text-blue-600 rounded focus:ring-2 focus:ring-blue-500"
                    />
                    <span className="text-sm text-gray-600">Select All</span>
                  </div>
                )}

                <div className="space-y-2">
                  {controller.zones.length === 0 ? (
                    <div className="text-center py-6 text-gray-500 text-sm">
                      No zones yet. Add your first zone.
                    </div>
                  ) : (
                    controller.zones.map((zone) => (
                      <div
                        key={zone.id}
                        className="bg-white border border-gray-200 rounded-lg p-3 flex items-center justify-between hover:shadow-sm transition-shadow"
                      >
                        <div className="flex items-center gap-3">
                          <input
                            type="checkbox"
                            checked={selectedZones.has(zone.id)}
                            onChange={() => toggleZoneSelection(zone.id)}
                            className="w-4 h-4 text-blue-600 rounded focus:ring-2 focus:ring-blue-500"
                          />
                          {zone.photo_url ? (
                            <img
                              src={zone.photo_url}
                              alt={`Zone ${zone.zone_number}`}
                              className="w-12 h-12 object-cover rounded-lg"
                            />
                          ) : (
                            <div className="w-12 h-12 bg-gray-100 rounded-lg flex items-center justify-center">
                              <Grid3x3 size={20} className="text-gray-300" />
                            </div>
                          )}
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-semibold text-gray-800 text-sm">Zone {zone.zone_number}</span>
                              <span className="text-xs px-2 py-0.5 bg-gray-100 text-gray-600 rounded">
                                {zone.type}
                              </span>
                              {zone.gps_location && (
                                <span className="flex items-center gap-0.5 text-xs text-green-600" title="GPS tagged">
                                  <MapPin size={11} />
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-gray-600">{zone.location}</p>
                          </div>
                        </div>
                        <div className="flex gap-2">
                          <button
                            onClick={() => startEditZone(zone)}
                            className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                            title="Edit Zone"
                          >
                            <Edit2 size={16} />
                          </button>
                          <button
                            onClick={() => setDeleteZoneConfirm({ id: zone.id, number: zone.zone_number })}
                            className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                            title="Delete Zone"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      {controllers.length === 0 && !isAdding && (
        <div className="text-center py-12 bg-gray-50 rounded-lg">
          <Monitor size={48} className="mx-auto text-gray-300 mb-4" />
          <h4 className="text-lg font-semibold text-theme-secondary mb-2">No controllers yet</h4>
          <p className="text-gray-500">Add your first controller to get started</p>
        </div>
      )}

      <ConfirmModal
        isOpen={deleteControllerConfirm !== null}
        title="Delete Controller"
        message={`Delete controller "${deleteControllerConfirm?.description}"? This will also delete all associated zones.`}
        confirmText="Delete"
        cancelText="Cancel"
        variant="danger"
        onConfirm={handleDeleteController}
        onCancel={() => setDeleteControllerConfirm(null)}
      />

      <ConfirmModal
        isOpen={deleteZoneConfirm !== null}
        title="Delete Zone"
        message={`Delete Zone ${deleteZoneConfirm?.number}? This action cannot be undone.`}
        confirmText="Delete"
        cancelText="Cancel"
        variant="danger"
        onConfirm={handleDeleteZone}
        onCancel={() => setDeleteZoneConfirm(null)}
      />

      <ConfirmModal
        isOpen={bulkAddResultModal !== null}
        title={bulkAddResultModal?.success ? 'Zones Added' : 'Error Adding Zones'}
        message={bulkAddResultModal?.message || ''}
        confirmText="OK"
        cancelText="OK"
        variant={bulkAddResultModal?.success ? 'success' : 'danger'}
        onConfirm={() => setBulkAddResultModal(null)}
        onCancel={() => setBulkAddResultModal(null)}
      />

      {bulkManageModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6 border-b border-gray-200">
              <h3 className="text-xl font-semibold text-theme-primary">Manage Selected Zones</h3>
              <p className="text-sm text-gray-600 mt-1">
                {bulkManageModal.zones.length} zone{bulkManageModal.zones.length !== 1 ? 's' : ''} selected
              </p>
            </div>

            <div className="p-6">
              <div className="bg-gray-50 rounded-lg p-4 mb-6">
                <h4 className="font-semibold text-gray-700 mb-2 text-sm">Selected Zones:</h4>
                <div className="flex flex-wrap gap-2">
                  {bulkManageModal.zones.map((zone) => (
                    <span key={zone.id} className="px-2 py-1 bg-blue-100 text-blue-800 rounded text-xs">
                      Zone {zone.zone_number}
                    </span>
                  ))}
                </div>
              </div>

              <div className="space-y-4">
                <h4 className="font-semibold text-gray-700 text-sm">Bulk Update Properties</h4>
                <p className="text-xs text-gray-600">Leave fields empty to keep existing values</p>

                <div className="space-y-3">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Zone Type
                    </label>
                    <select
                      value={bulkUpdateFormData.type}
                      onChange={(e) => setBulkUpdateFormData({ ...bulkUpdateFormData, type: e.target.value })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    >
                      <option value="">Keep existing types</option>
                      {zoneTypes.map((type) => (
                        <option key={type.id} value={type.name}>
                          {type.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                      Location
                    </label>
                    <input
                      type="text"
                      value={bulkUpdateFormData.location}
                      onChange={(e) => setBulkUpdateFormData({ ...bulkUpdateFormData, location: e.target.value })}
                      placeholder="Keep existing locations"
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                  </div>
                </div>
              </div>
            </div>

            <div className="p-6 border-t border-gray-200 flex gap-3">
              <button
                onClick={handleBulkUpdateZones}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
              >
                <Save size={18} />
                Update Zones
              </button>
              <button
                onClick={handleBulkDeleteSelectedZonesRequest}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
              >
                <Trash2 size={18} />
                Delete Zones
              </button>
              <button
                onClick={() => setBulkManageModal(null)}
                className="px-4 py-2 bg-gray-400 text-white rounded-lg hover:bg-gray-500 transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={bulkDeleteConfirmModal !== null}
        title="Delete Selected Zones"
        message={`Delete ${bulkDeleteConfirmModal?.zones.length || 0} selected zone${bulkDeleteConfirmModal?.zones.length !== 1 ? 's' : ''}? This action cannot be undone.`}
        confirmText="Delete Zones"
        cancelText="Cancel"
        variant="danger"
        isLoading={isDeletingZones}
        loadingText="Deleting zones..."
        onConfirm={handleBulkDeleteSelectedZones}
        onCancel={() => setBulkDeleteConfirmModal(null)}
      />
    </div>
  );
}
