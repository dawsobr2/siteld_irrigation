import { useState } from 'react';
import { ControllerFormData } from '../types/inspection';
import { ZoneTable } from './ZoneTable';
import { Trash2, ChevronDown, ChevronUp, Plus, Image, X } from 'lucide-react';

interface ControllerTableProps {
  controllers: ControllerFormData[];
  onAddController: () => void;
  onUpdateController: (index: number, controller: ControllerFormData) => void;
  onDeleteController: (index: number) => void;
  onAddZone: (controllerIndex: number) => void;
  onUpdateZone: (controllerIndex: number, zoneIndex: number, zone: any) => void;
  onDeleteZone: (controllerIndex: number, zoneIndex: number) => void;
  workCodes: Array<{ code: string; description: string; is_default: boolean }>;
}

export function ControllerTable({
  controllers,
  onAddController,
  onUpdateController,
  onDeleteController,
  onAddZone,
  onUpdateZone,
  onDeleteZone,
  workCodes,
}: ControllerTableProps) {
  const [expandedController, setExpandedController] = useState<number | null>(null);
  const [cameraController, setCameraController] = useState<number | null>(null);

  const handlePhotoCapture = (controllerIndex: number, file: File) => {
    const controller = controllers[controllerIndex];
    onUpdateController(controllerIndex, { ...controller, photo: file });
    setCameraController(null);
  };

  const handleRemovePhoto = (controllerIndex: number) => {
    const controller = controllers[controllerIndex];
    onUpdateController(controllerIndex, { ...controller, photo: null });
  };

  return (
    <div className="space-y-4">
      <div>
        <div className="bg-blue-600 text-white grid grid-cols-[50px_80px_1fr_1fr_1fr] gap-2 px-4 py-3 rounded-t-lg">
          <div className="font-semibold"></div>
          <div className="font-semibold">Controller</div>
          <div className="font-semibold">Description</div>
          <div className="font-semibold">Location</div>
          <div className="font-semibold">Notes</div>
        </div>

        <div className="space-y-1">
          {controllers.map((controller, index) => (
            <div key={controller.tempId} className="border border-gray-200 rounded">
              <div className="grid grid-cols-[50px_80px_1fr_1fr_1fr] gap-2 px-4 py-3 items-center hover:bg-gray-50">
                <button
                  type="button"
                  onClick={() => setExpandedController(expandedController === index ? null : index)}
                  className="p-1 hover:bg-gray-200 rounded w-8 h-8 flex items-center justify-center"
                >
                  {expandedController === index ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                </button>
                <div className="font-bold text-theme-primary">#{index + 1}</div>
                <input
                  type="text"
                  value={controller.description}
                  onChange={(e) =>
                    onUpdateController(index, { ...controller, description: e.target.value })
                  }
                  className="px-3 py-2 border border-gray-300 rounded focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="e.g., Main controller"
                />
                <input
                  type="text"
                  value={controller.location}
                  onChange={(e) => onUpdateController(index, { ...controller, location: e.target.value })}
                  className="px-3 py-2 border border-gray-300 rounded focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="e.g., North side"
                />
                <input
                  type="text"
                  value={controller.notes}
                  onChange={(e) => onUpdateController(index, { ...controller, notes: e.target.value })}
                  className="px-3 py-2 border border-gray-300 rounded focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="Add notes..."
                />
              </div>

              {expandedController === index && (
                <div className="bg-gray-50 px-4 py-4 border-t border-gray-200">
                  <div className="space-y-4">
                    <div>
                      <label className="block text-sm font-semibold text-gray-700 mb-2">
                        Controller Photo
                      </label>
                      <div className="flex items-end gap-3">
                        {controller.photo && (
                          <div className="relative">
                            <img
                              src={URL.createObjectURL(controller.photo)}
                              alt="Controller"
                              className="w-24 h-24 object-cover rounded border border-gray-300"
                            />
                            <button
                              type="button"
                              onClick={() => handleRemovePhoto(index)}
                              className="absolute -top-2 -right-2 p-1 bg-red-600 text-white rounded-full hover:bg-red-700"
                            >
                              <X size={14} />
                            </button>
                          </div>
                        )}

                        {!controller.photo && cameraController !== index ? (
                          <button
                            type="button"
                            onClick={() => setCameraController(index)}
                            className="flex items-center gap-2 px-3 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                          >
                            <Image size={18} />
                            Take Photo
                          </button>
                        ) : cameraController === index && !controller.photo ? (
                          <div className="flex gap-2">
                            <input
                              type="file"
                              accept="image/*"
                              capture="environment"
                              onChange={(e) => {
                                const files = e.target.files;
                                if (files && files.length > 0) {
                                  handlePhotoCapture(index, files[0]);
                                }
                              }}
                              className="flex-1 px-3 py-2 border border-gray-300 rounded text-sm"
                            />
                            <button
                              type="button"
                              onClick={() => setCameraController(null)}
                              className="px-3 py-2 text-gray-600 hover:text-gray-800 text-sm"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : null}
                      </div>
                    </div>

                    <div className="border-t border-gray-300 pt-4">
                      <h4 className="font-bold text-theme-primary mb-3">Zones for Controller {index + 1}</h4>
                      <ZoneTable
                        zones={controller.zones}
                        controllerIndex={index}
                        onAddZone={() => onAddZone(index)}
                        onUpdateZone={(zoneIndex, zone) => onUpdateZone(index, zoneIndex, zone)}
                        onDeleteZone={(zoneIndex) => onDeleteZone(index, zoneIndex)}
                        workCodes={workCodes}
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      <button
        type="button"
        onClick={onAddController}
        className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-semibold"
      >
        <Plus size={20} />
        Add Controller
      </button>
    </div>
  );
}
