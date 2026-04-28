import { useState } from 'react';
import { JobSiteControllers } from './JobSiteControllers';
import { JobSiteDoubleChecks } from './JobSiteDoubleChecks';
import { JobSiteWaterMeters } from './JobSiteWaterMeters';

interface JobSiteDevicesProps {
  jobSiteId: string;
  jobSiteName: string;
  onDataChange?: () => void;
}

type DeviceType = 'controllers' | 'doublechecks' | 'watermeters';

export function JobSiteDevices({ jobSiteId, jobSiteName, onDataChange }: JobSiteDevicesProps) {
  const [activeTab, setActiveTab] = useState<DeviceType>('controllers');

  return (
    <div className="space-y-4">
      <div className="border-b border-gray-200">
        <div className="flex gap-4">
          <button
            onClick={() => setActiveTab('controllers')}
            className={`px-4 py-2 font-medium border-b-2 transition-colors ${
              activeTab === 'controllers'
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-gray-600 hover:text-gray-800 hover:border-gray-300'
            }`}
          >
            Controllers & Zones
          </button>
          <button
            onClick={() => setActiveTab('doublechecks')}
            className={`px-4 py-2 font-medium border-b-2 transition-colors ${
              activeTab === 'doublechecks'
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-gray-600 hover:text-gray-800 hover:border-gray-300'
            }`}
          >
            Double Checks
          </button>
          <button
            onClick={() => setActiveTab('watermeters')}
            className={`px-4 py-2 font-medium border-b-2 transition-colors ${
              activeTab === 'watermeters'
                ? 'border-blue-600 text-blue-600'
                : 'border-transparent text-gray-600 hover:text-gray-800 hover:border-gray-300'
            }`}
          >
            Water Meters
          </button>
        </div>
      </div>

      <div>
        {activeTab === 'controllers' && (
          <JobSiteControllers jobSiteId={jobSiteId} jobSiteName={jobSiteName} onDataChange={onDataChange} />
        )}
        {activeTab === 'doublechecks' && (
          <JobSiteDoubleChecks jobSiteId={jobSiteId} jobSiteName={jobSiteName} onDataChange={onDataChange} />
        )}
        {activeTab === 'watermeters' && (
          <JobSiteWaterMeters jobSiteId={jobSiteId} jobSiteName={jobSiteName} onDataChange={onDataChange} />
        )}
      </div>
    </div>
  );
}
