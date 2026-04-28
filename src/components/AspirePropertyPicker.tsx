import { useState } from 'react';
import { Search, ExternalLink, Loader, X, MapPin, AlertCircle } from 'lucide-react';
import { supabase } from '../lib/supabase';

export interface AspireProperty {
  PropertyID: number;
  PropertyName: string;
  PropertyAddress: string;
  ContactName: string;
  ContactCompany: string;
  ContactEmail: string;
  ContactPhone: string;
  Latitude: number | null;
  Longitude: number | null;
  Notes: string;
}

interface AspirePropertyPickerProps {
  isOpen: boolean;
  onClose: () => void;
  onSelect: (property: AspireProperty) => void;
}

export function AspirePropertyPicker({ isOpen, onClose, onSelect }: AspirePropertyPickerProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [properties, setProperties] = useState<AspireProperty[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);

  const handleSearch = async () => {
    setLoading(true);
    setError(null);
    setHasSearched(true);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error('Not authenticated');

      const params = new URLSearchParams({ action: 'properties' });
      if (searchTerm.trim()) {
        params.set('search', searchTerm.trim());
      }

      const res = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/aspire-proxy?${params}`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${session.access_token}`,
            'Content-Type': 'application/json',
          },
        }
      );

      const data = await res.json();
      if (!res.ok || data.error) {
        throw new Error(data.error || 'Failed to fetch properties');
      }

      setProperties(data.properties || []);
    } catch (err: any) {
      setError(err.message || 'Failed to fetch properties from Aspire');
    } finally {
      setLoading(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSearch();
    }
  };

  const handleSelect = (property: AspireProperty) => {
    onSelect(property);
    setSearchTerm('');
    setProperties([]);
    setHasSearched(false);
    setError(null);
    onClose();
  };

  const handleClose = () => {
    setSearchTerm('');
    setProperties([]);
    setHasSearched(false);
    setError(null);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[60] p-4">
      <div className="bg-white rounded-xl shadow-xl max-w-2xl w-full max-h-[80vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-200">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-teal-600 flex items-center justify-center">
              <ExternalLink size={16} className="text-white" />
            </div>
            <h3 className="text-lg font-semibold text-theme-primary">Import from Aspire</h3>
          </div>
          <button
            onClick={handleClose}
            className="p-2 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <X size={20} />
          </button>
        </div>

        <div className="px-6 py-4 border-b border-gray-100">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Search properties by name..."
                className="w-full pl-9 pr-3 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent text-sm"
                autoFocus
              />
            </div>
            <button
              onClick={handleSearch}
              disabled={loading}
              className="flex items-center gap-2 px-4 py-2.5 bg-teal-600 text-white rounded-lg hover:bg-teal-700 transition-colors text-sm font-medium disabled:opacity-50"
            >
              {loading ? <Loader size={16} className="animate-spin" /> : <Search size={16} />}
              Search
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          {error && (
            <div className="mx-6 mt-4 flex items-start gap-3 p-4 rounded-lg bg-red-50 border border-red-200">
              <AlertCircle size={18} className="text-red-600 shrink-0 mt-0.5" />
              <p className="text-sm text-red-700">{error}</p>
            </div>
          )}

          {loading && (
            <div className="flex items-center justify-center py-12">
              <div className="flex items-center gap-3 text-gray-500">
                <Loader size={20} className="animate-spin" />
                <span className="text-sm">Searching Aspire properties...</span>
              </div>
            </div>
          )}

          {!loading && hasSearched && properties.length === 0 && !error && (
            <div className="flex flex-col items-center justify-center py-12 text-gray-400">
              <MapPin size={32} className="mb-2" />
              <p className="text-sm">No properties found</p>
              <p className="text-xs mt-1">Try a different search term</p>
            </div>
          )}

          {!loading && !hasSearched && !error && (
            <div className="flex flex-col items-center justify-center py-12 text-gray-400">
              <Search size={32} className="mb-2" />
              <p className="text-sm">Search for a property in Aspire</p>
              <p className="text-xs mt-1">Enter a name or leave blank to browse all</p>
            </div>
          )}

          {!loading && properties.length > 0 && (
            <div className="divide-y divide-gray-100">
              {properties.map((property) => (
                <button
                  key={property.PropertyID}
                  onClick={() => handleSelect(property)}
                  className="w-full px-6 py-3.5 text-left hover:bg-teal-50 transition-colors group"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-gray-800 group-hover:text-teal-700 truncate">
                        {property.PropertyName}
                      </p>
                      {property.PropertyAddress && (
                        <p className="text-xs text-gray-500 mt-0.5 truncate">
                          {property.PropertyAddress}
                        </p>
                      )}
                      {(property.ContactName || property.ContactCompany) && (
                        <p className="text-xs text-gray-400 mt-0.5">
                          {property.ContactName}
                          {property.ContactCompany ? ` (${property.ContactCompany})` : ''}
                        </p>
                      )}
                      {(property.ContactEmail || property.ContactPhone) && (
                        <p className="text-xs text-gray-400 mt-0.5">
                          {[property.ContactPhone, property.ContactEmail].filter(Boolean).join(' | ')}
                        </p>
                      )}
                    </div>
                    <span className="text-xs text-teal-600 opacity-0 group-hover:opacity-100 transition-opacity shrink-0 mt-0.5">
                      Select
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="px-6 py-3 border-t border-gray-200 bg-gray-50 rounded-b-xl">
          <p className="text-xs text-gray-500">
            Select a property to fill the form with its details from Aspire.
          </p>
        </div>
      </div>
    </div>
  );
}
