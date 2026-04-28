import { useState } from 'react';
import { ClipboardList, MoreVertical, CreditCard as Edit2, Trash2, Plus } from 'lucide-react';

interface Controller {
  id: string;
  controller_number: number;
  description: string;
  location: string;
  photo_url: string | null;
  zoneCount: number;
}

interface ControllerListProps {
  controllers: Controller[];
  onInspect: (controller: Controller) => void;
  onEdit: (controller: Controller) => void;
  onDelete: (controllerId: string) => void;
  onAdd: () => void;
}

export function ControllerList({ controllers, onInspect, onEdit, onDelete, onAdd }: ControllerListProps) {
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  return (
    <div className="space-y-3">
      <div className="flex justify-end mb-4">
        <button
          onClick={onAdd}
          className="flex items-center gap-2 px-6 py-3 bg-green-600 text-white rounded-lg hover:bg-green-700 font-semibold shadow-md"
        >
          <Plus size={20} />
          Add Controller
        </button>
      </div>
      {controllers.map((controller) => (
        <div
          key={controller.id}
          className="bg-white rounded-xl shadow-md border border-gray-200 p-4 hover:shadow-lg transition-shadow relative"
        >
          <div className="flex items-center gap-4">
            <div className="flex-shrink-0 w-24 h-24 bg-gray-100 rounded-lg overflow-hidden border-2 border-gray-200">
              {controller.photo_url ? (
                <img
                  src={controller.photo_url}
                  alt={`Controller ${controller.controller_number}`}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-gray-400">
                  <ClipboardList size={40} strokeWidth={1.5} />
                </div>
              )}
            </div>
            <div className="flex-1">
              <div className="flex items-baseline gap-3 mb-2">
                <h3 className="text-xl font-bold text-theme-primary">
                  Controller #{controller.controller_number}
                </h3>
                <span className="text-sm text-gray-500 font-medium">
                  {controller.zoneCount} {controller.zoneCount === 1 ? 'zone' : 'zones'}
                </span>
              </div>
              <p className="text-gray-700 font-medium">{controller.description}</p>
              <p className="text-gray-600 text-sm mt-1">{controller.location}</p>
            </div>
            <div className="flex items-center gap-2 ml-4">
              <button
                onClick={() => onInspect(controller)}
                className="flex items-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 font-semibold shadow-md hover:shadow-lg transition-all"
              >
                <ClipboardList size={20} />
                Inspect
              </button>
              <button
                onClick={() => setOpenMenuId(openMenuId === controller.id ? null : controller.id)}
                className="p-3 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
              >
                <MoreVertical size={24} />
              </button>
            </div>
          </div>

          {openMenuId === controller.id && (
            <>
              <div
                className="fixed inset-0 z-40"
                onClick={() => setOpenMenuId(null)}
              ></div>
              <div className="absolute right-4 top-16 z-50 bg-white rounded-lg shadow-xl border-2 border-gray-200 py-2 min-w-[180px]">
                <button
                  onClick={() => {
                    setOpenMenuId(null);
                    onEdit(controller);
                  }}
                  className="w-full flex items-center gap-3 px-4 py-3 text-left text-gray-700 hover:bg-gray-100 transition-colors"
                >
                  <Edit2 size={18} />
                  <span className="font-medium">Edit Controller</span>
                </button>
                <div className="border-t border-gray-200 my-1"></div>
                <button
                  onClick={() => {
                    setOpenMenuId(null);
                    onDelete(controller.id);
                  }}
                  className="w-full flex items-center gap-3 px-4 py-3 text-left text-red-600 hover:bg-red-50 transition-colors"
                >
                  <Trash2 size={18} />
                  <span className="font-medium">Delete Controller</span>
                </button>
              </div>
            </>
          )}
        </div>
      ))}
    </div>
  );
}
