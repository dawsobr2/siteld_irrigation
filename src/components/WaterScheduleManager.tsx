import { useState } from 'react';
import { Plus, CreditCard as Edit, Trash2, Save, X } from 'lucide-react';

export interface WaterProgram {
  program: 'A' | 'B' | 'C' | 'D';
  programName: string;
  startTime: string;
  duration: number;
  days: string[];
}

export type WaterSchedule = {
  programs: WaterProgram[];
};

interface WaterScheduleManagerProps {
  schedule: WaterSchedule;
  onChange: (schedule: WaterSchedule) => void;
}

const daysOfWeek = [
  { key: 'Sun', label: 'S' },
  { key: 'Mon', label: 'M' },
  { key: 'Tue', label: 'T' },
  { key: 'Wed', label: 'W' },
  { key: 'Thu', label: 'T' },
  { key: 'Fri', label: 'F' },
  { key: 'Sat', label: 'S' },
];

const programLetters: ('A' | 'B' | 'C' | 'D')[] = ['A', 'B', 'C', 'D'];

const programColors: Record<string, string> = {
  A: 'bg-blue-100 text-blue-700 border-blue-300',
  B: 'bg-emerald-100 text-emerald-700 border-emerald-300',
  C: 'bg-amber-100 text-amber-700 border-amber-300',
  D: 'bg-rose-100 text-rose-700 border-rose-300',
};

const defaultProgramNames: Record<string, string> = {
  A: 'Turf',
  B: 'Shrubs/Color/Trees',
  C: 'Drip',
  D: 'Other',
};

export function WaterScheduleManager({ schedule, onChange }: WaterScheduleManagerProps) {
  const [isAdding, setIsAdding] = useState(false);
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [formData, setFormData] = useState({
    program: 'A' as 'A' | 'B' | 'C' | 'D',
    programName: '',
    startTime: '06:00',
    duration: 15,
    days: [] as string[],
  });

  const programs = schedule.programs || [];

  const getUsedPrograms = (): Set<string> => {
    return new Set(programs.map((p) => p.program));
  };

  const getAvailablePrograms = (): ('A' | 'B' | 'C' | 'D')[] => {
    const used = getUsedPrograms();
    if (editingIndex !== null) {
      used.delete(programs[editingIndex].program);
    }
    return programLetters.filter((p) => !used.has(p));
  };

  const handleAdd = () => {
    const available = getAvailablePrograms();
    if (available.length === 0) {
      alert('All 4 programs are already configured');
      return;
    }
    const nextProgram = available[0];
    setIsAdding(true);
    setEditingIndex(null);
    setFormData({
      program: nextProgram,
      programName: defaultProgramNames[nextProgram],
      startTime: '06:00',
      duration: 15,
      days: [],
    });
  };

  const handleEdit = (index: number) => {
    const prog = programs[index];
    setEditingIndex(index);
    setIsAdding(false);
    setFormData({
      program: prog.program,
      programName: prog.programName || defaultProgramNames[prog.program],
      startTime: prog.startTime,
      duration: prog.duration,
      days: [...prog.days],
    });
  };

  const handleSave = () => {
    if (formData.days.length === 0) {
      alert('Please select at least one day');
      return;
    }

    const newProgram: WaterProgram = {
      program: formData.program,
      programName: formData.programName.trim() || defaultProgramNames[formData.program],
      startTime: formData.startTime,
      duration: formData.duration,
      days: formData.days,
    };

    if (editingIndex !== null) {
      const updated = [...programs];
      updated[editingIndex] = newProgram;
      onChange({ programs: updated });
      setEditingIndex(null);
    } else {
      onChange({ programs: [...programs, newProgram] });
      setIsAdding(false);
    }

    setFormData({
      program: 'A',
      programName: '',
      startTime: '06:00',
      duration: 15,
      days: [],
    });
  };

  const handleCancel = () => {
    setIsAdding(false);
    setEditingIndex(null);
  };

  const handleDelete = (index: number) => {
    if (!confirm('Are you sure you want to delete this water program?')) return;
    const updated = programs.filter((_, i) => i !== index);
    onChange({ programs: updated });
  };

  const toggleDay = (dayKey: string) => {
    setFormData((prev) => ({
      ...prev,
      days: prev.days.includes(dayKey)
        ? prev.days.filter((d) => d !== dayKey)
        : [...prev.days, dayKey],
    }));
  };

  const selectAllDays = () => {
    setFormData((prev) => ({
      ...prev,
      days: daysOfWeek.map((d) => d.key),
    }));
  };

  const clearAllDays = () => {
    setFormData((prev) => ({
      ...prev,
      days: [],
    }));
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold text-theme-primary">Water Schedule</h3>
          <p className="text-sm text-gray-600">Configure up to 4 programs (A, B, C, D) with custom names and schedules</p>
        </div>
        {!isAdding && editingIndex === null && (
          <button
            type="button"
            onClick={handleAdd}
            disabled={getAvailablePrograms().length === 0}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <Plus size={18} />
            Add Program
          </button>
        )}
      </div>

      {(isAdding || editingIndex !== null) && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-5">
          <h4 className="text-md font-semibold text-gray-800 mb-4">
            {editingIndex !== null ? 'Edit Water Program' : 'Add Water Program'}
          </h4>
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Program *
                </label>
                <select
                  value={formData.program}
                  onChange={(e) => {
                    const prog = e.target.value as 'A' | 'B' | 'C' | 'D';
                    setFormData({
                      ...formData,
                      program: prog,
                      programName: formData.programName || defaultProgramNames[prog],
                    });
                  }}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                >
                  {getAvailablePrograms().map((prog) => (
                    <option key={prog} value={prog}>
                      Program {prog}
                    </option>
                  ))}
                  {editingIndex !== null && (
                    <option value={formData.program}>
                      Program {formData.program}
                    </option>
                  )}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Program Name *
                </label>
                <input
                  type="text"
                  value={formData.programName}
                  onChange={(e) => setFormData({ ...formData, programName: e.target.value })}
                  placeholder={`e.g., ${defaultProgramNames[formData.program]}`}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Days of Week *
              </label>
              <div className="flex items-center gap-2 flex-wrap">
                {daysOfWeek.map((day, idx) => (
                  <button
                    key={`${day.key}-${idx}`}
                    type="button"
                    onClick={() => toggleDay(day.key)}
                    className={`w-10 h-10 rounded-full text-sm font-semibold transition-all duration-150 border-2 ${
                      formData.days.includes(day.key)
                        ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                        : 'bg-white text-gray-600 border-gray-300 hover:border-blue-400 hover:text-blue-600'
                    }`}
                  >
                    {day.label}
                  </button>
                ))}
                <div className="ml-2 flex gap-1">
                  <button
                    type="button"
                    onClick={selectAllDays}
                    className="px-2 py-1 text-xs text-blue-600 hover:bg-blue-50 rounded transition-colors"
                  >
                    All
                  </button>
                  <button
                    type="button"
                    onClick={clearAllDays}
                    className="px-2 py-1 text-xs text-gray-500 hover:bg-gray-100 rounded transition-colors"
                  >
                    None
                  </button>
                </div>
              </div>
              <p className="text-xs text-gray-500 mt-1">
                {formData.days.length > 0
                  ? `Selected: ${formData.days.join(', ')}`
                  : 'No days selected'}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Start Time *
                </label>
                <input
                  type="time"
                  value={formData.startTime}
                  onChange={(e) => setFormData({ ...formData, startTime: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Duration (minutes) *
                </label>
                <input
                  type="number"
                  min="1"
                  value={formData.duration}
                  onChange={(e) => setFormData({ ...formData, duration: parseInt(e.target.value) || 0 })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
            </div>
          </div>

          <div className="flex gap-2 mt-4">
            <button
              type="button"
              onClick={handleSave}
              className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              <Save size={18} />
              Save
            </button>
            <button
              type="button"
              onClick={handleCancel}
              className="flex items-center gap-2 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors"
            >
              <X size={18} />
              Cancel
            </button>
          </div>
        </div>
      )}

      {programs.length === 0 ? (
        <div className="text-center py-8 border border-gray-200 rounded-lg bg-gray-50">
          <p className="text-gray-500">No water programs configured. Click "Add Program" to get started.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {programs.map((prog, index) => (
            <div
              key={`${prog.program}-${index}`}
              className={`border rounded-lg p-4 ${programColors[prog.program].replace('text-', 'border-').split(' ')[2] || 'border-gray-200'} bg-white`}
            >
              <div className="flex items-start justify-between">
                <div className="flex items-start gap-3 flex-1">
                  <span className={`inline-flex items-center justify-center w-10 h-10 rounded-lg font-bold text-sm border ${programColors[prog.program]}`}>
                    {prog.program}
                  </span>
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-1">
                      <h4 className="font-semibold text-gray-800">
                        Program {prog.program}
                      </h4>
                      <span className="text-sm text-gray-500">-</span>
                      <span className="text-sm font-medium text-gray-700">
                        {prog.programName || defaultProgramNames[prog.program]}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-gray-600">
                      <span>
                        Days: {prog.days.length > 0 ? prog.days.join(', ') : 'None'}
                      </span>
                      <span>Start: {prog.startTime}</span>
                      <span>Duration: {prog.duration} min</span>
                    </div>
                    <div className="flex gap-1 mt-2">
                      {daysOfWeek.map((day, idx) => (
                        <span
                          key={`${day.key}-${idx}`}
                          className={`w-7 h-7 rounded-full text-xs flex items-center justify-center font-medium ${
                            prog.days.includes(day.key)
                              ? 'bg-blue-600 text-white'
                              : 'bg-gray-100 text-gray-400'
                          }`}
                        >
                          {day.label}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
                <div className="flex gap-1 ml-2">
                  <button
                    type="button"
                    onClick={() => handleEdit(index)}
                    className="p-2 text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                    title="Edit"
                  >
                    <Edit size={18} />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(index)}
                    className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                    title="Delete"
                  >
                    <Trash2 size={18} />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
