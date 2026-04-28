import { useState, useEffect } from 'react';
import { InspectionFormData, ControllerFormData } from '../types/inspection';
import { ControllerTable } from './ControllerTable';
import { Save, Loader2 } from 'lucide-react';
import { supabase } from '../lib/supabase';

interface InspectionFormProps {
  onSubmit: (data: InspectionFormData) => Promise<void>;
}

export function InspectionForm({ onSubmit }: InspectionFormProps) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [workCodes, setWorkCodes] = useState<Array<{ code: string; description: string; is_default: boolean }>>([]);
  const [jobSites, setJobSites] = useState<Array<{ id: string; name: string }>>([]);
  const [defaultWorkCode, setDefaultWorkCode] = useState<string>('No Issues Found');
  const [defaultZoneType, setDefaultZoneType] = useState<string>('spray');
  const [selectedJobSiteId, setSelectedJobSiteId] = useState<string>('');
  const [userEmail, setUserEmail] = useState<string>('');
  const [formData, setFormData] = useState<InspectionFormData>({
    job_site_name: '',
    month: new Date().toISOString().slice(0, 7),
    technicians: [''],
    controllers: [],
  });

  useEffect(() => {
    const fetchUserAndData = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (user?.email) {
        setUserEmail(user.email);
        setFormData(prev => ({
          ...prev,
          technicians: [user.email]
        }));
      }
    };

    const fetchWorkCodes = async () => {
      const { data, error } = await supabase
        .from('work_codes_system')
        .select('code, description, is_default, work_code_types!inner(type_name)')
        .eq('work_code_types.type_name', 'Zone')
        .order('code');

      if (data && !error) {
        setWorkCodes(data);
        const defaultCode = data.find(wc => wc.is_default);
        if (defaultCode) {
          setDefaultWorkCode(defaultCode.code);
        }
      }
    };

    const fetchJobSites = async () => {
      const { data, error } = await supabase
        .from('job_sites')
        .select('id, name')
        .eq('active', true)
        .order('name');

      if (data && !error) {
        setJobSites(data);
      }
    };

    const fetchDefaultZoneType = async () => {
      try {
        const { data, error } = await supabase
          .from('zone_types')
          .select('name')
          .eq('is_default', true)
          .maybeSingle();

        if (error) throw error;
        if (data) {
          setDefaultZoneType(data.name);
        }
      } catch (error) {
        console.error('Error fetching default zone type:', error);
      }
    };

    fetchUserAndData();
    fetchWorkCodes();
    fetchJobSites();
    fetchDefaultZoneType();
  }, []);

  useEffect(() => {
    const loadControllersAndZones = async () => {
      if (!selectedJobSiteId) {
        setFormData({ ...formData, controllers: [] });
        return;
      }

      const { data: controllersData, error: controllersError } = await supabase
        .from('controllers')
        .select('id, controller_number, description, location')
        .eq('job_site_id', selectedJobSiteId)
        .order('controller_number');

      if (controllersError || !controllersData) return;

      const controllersWithZones = await Promise.all(
        controllersData.map(async (controller) => {
          const { data: zonesData } = await supabase
            .from('zones')
            .select('zone_number, type')
            .eq('controller_id', controller.id)
            .order('zone_number');

          return {
            tempId: `controller-${controller.id}`,
            description: controller.description,
            location: controller.location,
            notes: '',
            photo: null,
            zones: (zonesData || []).map(zone => ({
              tempId: `zone-${controller.id}-${zone.zone_number}`,
              zone_number: zone.zone_number,
              type: zone.type as 'rotor' | 'spray' | 'drip',
              work_codes: defaultWorkCode,
              notes: '',
              photos: [],
              photo_urls: [],
            })),
          };
        })
      );

      setFormData({ ...formData, controllers: controllersWithZones });
    };

    loadControllersAndZones();
  }, [selectedJobSiteId, defaultWorkCode]);

  const handleAddController = () => {
    const newController: ControllerFormData = {
      tempId: `controller-${Date.now()}`,
      description: '',
      location: '',
      notes: '',
      photo: null,
      zones: [],
    };
    setFormData({ ...formData, controllers: [...formData.controllers, newController] });
  };

  const handleUpdateController = (index: number, updatedController: ControllerFormData) => {
    const newControllers = [...formData.controllers];
    newControllers[index] = updatedController;
    setFormData({ ...formData, controllers: newControllers });
  };

  const handleDeleteController = (index: number) => {
    const newControllers = formData.controllers.filter((_, i) => i !== index);
    setFormData({ ...formData, controllers: newControllers });
  };

  const handleAddZone = (controllerIndex: number) => {
    const controller = formData.controllers[controllerIndex];
    const newZone = {
      tempId: `zone-${Date.now()}`,
      zone_number: controller.zones.length + 1,
      type: defaultZoneType,
      work_codes: defaultWorkCode,
      notes: '',
      photos: [],
      photo_urls: [],
    };
    const updatedController = {
      ...controller,
      zones: [...controller.zones, newZone],
    };
    handleUpdateController(controllerIndex, updatedController);
  };

  const handleUpdateZone = (controllerIndex: number, zoneIndex: number, updatedZone: any) => {
    const controller = formData.controllers[controllerIndex];
    const newZones = [...controller.zones];
    newZones[zoneIndex] = updatedZone;
    handleUpdateController(controllerIndex, { ...controller, zones: newZones });
  };

  const handleDeleteZone = (controllerIndex: number, zoneIndex: number) => {
    const controller = formData.controllers[controllerIndex];
    const newZones = controller.zones.filter((_, i) => i !== zoneIndex);
    handleUpdateController(controllerIndex, { ...controller, zones: newZones });
  };

  const handleTechnicianChange = (index: number, value: string) => {
    const newTechnicians = [...formData.technicians];
    newTechnicians[index] = value;
    setFormData({ ...formData, technicians: newTechnicians });
  };

  const handleAddTechnician = () => {
    setFormData({ ...formData, technicians: [...formData.technicians, ''] });
  };

  const handleRemoveTechnician = (index: number) => {
    if (formData.technicians.length > 1) {
      const newTechnicians = formData.technicians.filter((_, i) => i !== index);
      setFormData({ ...formData, technicians: newTechnicians });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.job_site_name.trim()) {
      alert('Please enter a property name');
      return;
    }

    if (formData.controllers.length === 0) {
      alert('Please add at least one controller');
      return;
    }

    const validTechnicians = formData.technicians.filter(t => t.trim());
    if (validTechnicians.length === 0) {
      alert('Please enter at least one technician name');
      return;
    }

    setIsSubmitting(true);
    try {
      await onSubmit({
        ...formData,
        technicians: validTechnicians,
      });

      setFormData({
        job_site_name: '',
        month: new Date().toISOString().slice(0, 7),
        technicians: [''],
        controllers: [],
      });
    } catch (error) {
      console.error('Error submitting form:', error);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6 max-w-4xl mx-auto p-4">
      <div className="bg-white rounded-lg shadow-md p-6">
        <h2 className="text-2xl font-bold text-theme-primary mb-6">Irrigation Inspection Report</h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Property Name *
            </label>
            <select
              required
              value={selectedJobSiteId}
              onChange={(e) => {
                const siteId = e.target.value;
                const siteName = jobSites.find(s => s.id === siteId)?.name || '';
                setSelectedJobSiteId(siteId);
                setFormData({ ...formData, job_site_name: siteName });
              }}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="">Select a property...</option>
              {jobSites.map((site) => (
                <option key={site.id} value={site.id}>
                  {site.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Month *
            </label>
            <input
              type="month"
              required
              value={formData.month}
              onChange={(e) => setFormData({ ...formData, month: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>
        </div>

        <div className="mt-4">
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Technician(s) *
          </label>
          <div className="space-y-2">
            {formData.technicians.map((tech, index) => (
              <div key={index} className="flex gap-2">
                <input
                  type="text"
                  value={tech}
                  onChange={(e) => handleTechnicianChange(index, e.target.value)}
                  placeholder="Technician name"
                  className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
                {formData.technicians.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleRemoveTechnician(index)}
                    className="px-3 py-2 text-red-600 hover:text-red-700"
                  >
                    Remove
                  </button>
                )}
              </div>
            ))}
            <button
              type="button"
              onClick={handleAddTechnician}
              className="text-sm text-blue-600 hover:text-blue-700"
            >
              + Add Another Technician
            </button>
          </div>
        </div>
      </div>

      <div className="space-y-4">
        <div className="bg-white rounded-lg shadow-md p-4">
          <div className="flex justify-between items-center mb-4">
            <div>
              <h3 className="text-xl font-bold text-theme-primary">Controllers & Zones</h3>
              <p className="text-sm text-gray-600 mt-1">
                {formData.controllers.length} controller{formData.controllers.length !== 1 ? 's' : ''} • {formData.controllers.reduce((sum, c) => sum + c.zones.length, 0)} zone{formData.controllers.reduce((sum, c) => sum + c.zones.length, 0) !== 1 ? 's' : ''}
              </p>
            </div>
          </div>

          {formData.controllers.length > 0 ? (
            <ControllerTable
              controllers={formData.controllers}
              onAddController={handleAddController}
              onUpdateController={handleUpdateController}
              onDeleteController={handleDeleteController}
              onAddZone={handleAddZone}
              onUpdateZone={handleUpdateZone}
              onDeleteZone={handleDeleteZone}
              workCodes={workCodes}
            />
          ) : (
            <div className="text-center py-12 border-2 border-dashed border-gray-300 rounded-lg">
              <p className="text-gray-500 mb-4">No controllers added yet</p>
              <button
                type="button"
                onClick={handleAddController}
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
              >
                Add First Controller
              </button>
            </div>
          )}
        </div>
      </div>

      {formData.controllers.length > 0 && (
        <div className="sticky bottom-4 bg-white rounded-lg shadow-lg p-4 border border-gray-200">
          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:bg-gray-400 disabled:cursor-not-allowed font-semibold"
          >
            {isSubmitting ? (
              <>
                <Loader2 size={20} className="animate-spin" />
                Submitting Report...
              </>
            ) : (
              <>
                <Save size={20} />
                Submit Report
              </>
            )}
          </button>
        </div>
      )}
    </form>
  );
}
