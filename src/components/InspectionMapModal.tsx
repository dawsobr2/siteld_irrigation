import { useState, useEffect } from 'react';
import { X, Map } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { PropertyMap, MapLegend, MapDevice } from './PropertyMap';
import type { GPSLocation } from '../lib/googleMaps';

interface InspectionMapModalProps {
  jobSiteId: string;
  jobSiteName: string;
}

export function InspectionMapButton({ jobSiteId, jobSiteName }: InspectionMapModalProps) {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <button
        onClick={() => setIsOpen(true)}
        className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium bg-blue-50 text-blue-700 border border-blue-200 rounded-lg hover:bg-blue-100 transition-colors"
        title="View property map"
      >
        <Map size={14} />
        <span className="hidden sm:inline">Map</span>
      </button>

      {isOpen && (
        <InspectionMapModal
          jobSiteId={jobSiteId}
          jobSiteName={jobSiteName}
          onClose={() => setIsOpen(false)}
        />
      )}
    </>
  );
}

interface ModalProps extends InspectionMapModalProps {
  onClose: () => void;
}

function InspectionMapModal({ jobSiteId, jobSiteName, onClose }: ModalProps) {
  const [propertyLocation, setPropertyLocation] = useState<GPSLocation | null>(null);
  const [devices, setDevices] = useState<MapDevice[]>([]);
  const [loading, setLoading] = useState(true);
  const [noLocation, setNoLocation] = useState(false);

  useEffect(() => {
    loadMapData();
  }, [jobSiteId]);

  const loadMapData = async () => {
    setLoading(true);
    try {
      const { data: site } = await supabase
        .from('job_sites')
        .select('gps_location')
        .eq('id', jobSiteId)
        .maybeSingle();

      if (!site?.gps_location?.latitude) {
        setNoLocation(true);
        setLoading(false);
        return;
      }

      setPropertyLocation(site.gps_location);

      const controllerIds = await supabase
        .from('controllers')
        .select('id')
        .eq('job_site_id', jobSiteId)
        .then(({ data }) => (data || []).map((c: any) => c.id));

      const [controllersRes, metersRes, doubleChecksRes, zonesRes] = await Promise.all([
        supabase
          .from('controllers')
          .select('id, description, location, gps_location')
          .eq('job_site_id', jobSiteId),
        supabase
          .from('water_meters')
          .select('id, meter_number, location, gps_location')
          .eq('job_site_id', jobSiteId),
        supabase
          .from('double_checks')
          .select('id, description, gps_location')
          .eq('job_site_id', jobSiteId),
        controllerIds.length > 0
          ? supabase
              .from('zones')
              .select('id, zone_number, location, gps_location')
              .in('controller_id', controllerIds)
          : Promise.resolve({ data: [] }),
      ]);

      const deviceList: MapDevice[] = [];

      (controllersRes.data || []).forEach((c: any) => {
        if (c.gps_location?.latitude && c.gps_location?.longitude) {
          deviceList.push({
            id: c.id,
            type: 'controller',
            label: c.description || c.location || 'Controller',
            gps_location: c.gps_location,
          });
        }
      });

      (zonesRes.data || []).forEach((z: any) => {
        if (z.gps_location?.latitude && z.gps_location?.longitude) {
          deviceList.push({
            id: z.id,
            type: 'zone',
            label: `Zone ${z.zone_number}${z.location ? ` - ${z.location}` : ''}`,
            gps_location: z.gps_location,
          });
        }
      });

      (metersRes.data || []).forEach((m: any) => {
        if (m.gps_location?.latitude && m.gps_location?.longitude) {
          deviceList.push({
            id: m.id,
            type: 'water_meter',
            label: m.meter_number ? `Meter #${m.meter_number}` : m.location || 'Water Meter',
            gps_location: m.gps_location,
          });
        }
      });

      (doubleChecksRes.data || []).forEach((d: any) => {
        if (d.gps_location?.latitude && d.gps_location?.longitude) {
          deviceList.push({
            id: d.id,
            type: 'double_check',
            label: d.description || 'Double Check',
            gps_location: d.gps_location,
          });
        }
      });

      setDevices(deviceList);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
      <div
        className="absolute inset-0 bg-black bg-opacity-60"
        onClick={onClose}
      />

      <div className="relative w-full sm:max-w-3xl sm:mx-4 sm:rounded-xl overflow-hidden shadow-2xl flex flex-col bg-white h-full sm:h-[75vh]">
        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200 bg-white flex-shrink-0">
          <div>
            <h2 className="text-base font-bold text-theme-primary">{jobSiteName}</h2>
            <p className="text-xs text-gray-500 mt-0.5">
              {devices.length} device{devices.length !== 1 ? 's' : ''} with GPS
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors text-gray-500"
          >
            <X size={20} />
          </button>
        </div>

        <div className="flex-1 min-h-0 overflow-hidden">
          {loading ? (
            <div className="flex items-center justify-center h-64 text-gray-500 text-sm gap-2">
              <div className="w-4 h-4 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
              Loading map...
            </div>
          ) : noLocation ? (
            <div className="flex flex-col items-center justify-center h-64 text-center px-6">
              <div className="w-12 h-12 bg-gray-100 rounded-full flex items-center justify-center mb-3">
                <Map size={22} className="text-gray-400" />
              </div>
              <p className="text-gray-700 font-medium text-sm">No GPS location set</p>
              <p className="text-gray-500 text-xs mt-1">
                Set a GPS location on the property to view the map.
              </p>
            </div>
          ) : propertyLocation ? (
            <div className="flex flex-col h-full">
              <div className="flex-1 min-h-0">
                <PropertyMap
                  propertyLocation={propertyLocation}
                  propertyName={jobSiteName}
                  devices={devices}
                  height="100%"
                />
              </div>
              <div className="px-4 py-2 border-t border-gray-100 bg-white flex-shrink-0">
                <MapLegend devices={devices} />
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
