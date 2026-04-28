import { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { MapPin, ChevronRight, Search, X, Navigation, Locate, LocateOff } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { supabase } from '../lib/supabase';

interface JobSiteSelectorProps {
  onSelectJobSite: (jobSiteId: string, jobSiteName: string) => void;
}

interface GPSLocation {
  latitude: number;
  longitude: number;
}

interface JobSite {
  id: string;
  name: string;
  address: string | null;
  gps_location: GPSLocation | null;
}

function haversineDistance(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 3958.8;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function highlightMatch(text: string, query: string) {
  if (!query.trim()) return <span>{text}</span>;

  const lower = text.toLowerCase();
  const qLower = query.toLowerCase();
  const idx = lower.indexOf(qLower);

  if (idx === -1) return <span>{text}</span>;

  const before = text.slice(0, idx);
  const match = text.slice(idx, idx + query.length);
  const after = text.slice(idx + query.length);

  return (
    <span>
      {before}
      <span className="font-semibold text-blue-700 bg-blue-50">{match}</span>
      {after}
    </span>
  );
}

export function JobSiteSelector({ onSelectJobSite }: JobSiteSelectorProps) {
  const { t } = useTranslation('inspection');
  const [jobSites, setJobSites] = useState<JobSite[]>([]);
  const [selectedSite, setSelectedSite] = useState<JobSite | null>(null);
  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [userLocation, setUserLocation] = useState<GPSLocation | null>(null);
  const [geoStatus, setGeoStatus] = useState<'pending' | 'granted' | 'denied' | 'unavailable'>('pending');
  const [nearbySiteIds, setNearbySiteIds] = useState<Set<string>>(new Set());
  const [nearestDistance, setNearestDistance] = useState<number | null>(null);
  const [nearestSiteName, setNearestSiteName] = useState<string | null>(null);
  const [searchRadius, setSearchRadius] = useState(50);
  const [nearbyLimit, setNearbyLimit] = useState(3);

  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [sitesRes, settingsRes] = await Promise.all([
          supabase
            .from('job_sites')
            .select('id, name, address, gps_location')
            .eq('active', true)
            .order('name'),
          supabase
            .from('app_settings')
            .select('key, value')
            .in('key', ['nearby_search_radius_miles', 'nearby_property_count']),
        ]);

        if (sitesRes.error) throw sitesRes.error;
        setJobSites(sitesRes.data || []);

        if (settingsRes.data) {
          for (const row of settingsRes.data) {
            const val = parseInt(row.value, 10);
            if (isNaN(val)) continue;
            if (row.key === 'nearby_search_radius_miles') setSearchRadius(val);
            if (row.key === 'nearby_property_count') setNearbyLimit(val);
          }
        }
      } catch (error) {
        console.error('Error fetching job sites:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, []);

  useEffect(() => {
    if (!navigator.geolocation) {
      setGeoStatus('unavailable');
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setUserLocation({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        });
        setGeoStatus('granted');
      },
      () => {
        setGeoStatus('denied');
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 }
    );
  }, []);

  const findNearbySites = useCallback(() => {
    if (!userLocation || jobSites.length === 0) return;

    const sitesWithDist: { id: string; name: string; distance: number }[] = [];

    for (const site of jobSites) {
      if (!site.gps_location) continue;
      const dist = haversineDistance(
        userLocation.latitude,
        userLocation.longitude,
        site.gps_location.latitude,
        site.gps_location.longitude
      );
      sitesWithDist.push({ id: site.id, name: site.name, distance: dist });
    }

    sitesWithDist.sort((a, b) => a.distance - b.distance);

    if (sitesWithDist.length > 0) {
      setNearestDistance(Math.round(sitesWithDist[0].distance));
      setNearestSiteName(sitesWithDist[0].name);

      const nearby = sitesWithDist
        .filter((s) => s.distance <= searchRadius)
        .slice(0, nearbyLimit);

      setNearbySiteIds(new Set(nearby.map((s) => s.id)));
    }
  }, [userLocation, jobSites, searchRadius, nearbyLimit]);

  useEffect(() => {
    findNearbySites();
  }, [findNearbySites]);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const filtered = useMemo(() => {
    let results = jobSites;
    if (query.trim()) {
      const q = query.toLowerCase();
      results = jobSites.filter(
        (s) => s.name.toLowerCase().includes(q) || (s.address && s.address.toLowerCase().includes(q))
      );
    }

    if (nearbySiteIds.size > 0) {
      const nearby = results.filter((s) => nearbySiteIds.has(s.id));
      const rest = results.filter((s) => !nearbySiteIds.has(s.id));
      results = [...nearby, ...rest];
    }

    return results;
  }, [query, jobSites, nearbySiteIds]);

  useEffect(() => {
    setActiveIndex(-1);
  }, [filtered]);

  useEffect(() => {
    if (activeIndex >= 0 && listRef.current) {
      const item = listRef.current.children[activeIndex] as HTMLElement | undefined;
      item?.scrollIntoView({ block: 'nearest' });
    }
  }, [activeIndex]);

  const selectSite = (site: JobSite) => {
    setSelectedSite(site);
    setQuery(site.name);
    setIsOpen(false);
    setActiveIndex(-1);
  };

  const clearSelection = () => {
    setSelectedSite(null);
    setQuery('');
    setActiveIndex(-1);
    inputRef.current?.focus();
  };

  const handleInputChange = (value: string) => {
    setQuery(value);
    if (selectedSite && value !== selectedSite.name) {
      setSelectedSite(null);
    }
    if (!isOpen) setIsOpen(true);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!isOpen && e.key === 'ArrowDown') {
      setIsOpen(true);
      return;
    }

    if (!isOpen) return;

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setActiveIndex((prev) => (prev < filtered.length - 1 ? prev + 1 : prev));
        break;
      case 'ArrowUp':
        e.preventDefault();
        setActiveIndex((prev) => (prev > 0 ? prev - 1 : 0));
        break;
      case 'Enter':
        e.preventDefault();
        if (activeIndex >= 0 && filtered[activeIndex]) {
          selectSite(filtered[activeIndex]);
        }
        break;
      case 'Escape':
        setIsOpen(false);
        setActiveIndex(-1);
        break;
    }
  };

  const handleStartInspection = () => {
    if (selectedSite) {
      onSelectJobSite(selectedSite.id, selectedSite.name);
    }
  };

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto p-6">
        <p className="text-gray-600">{t('selector.loadingProperties')}</p>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto p-6">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-theme-primary mb-2">{t('selector.title')}</h1>
        <p className="text-gray-600">{t('selector.subtitle')}</p>
      </div>

      {jobSites.length === 0 ? (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-12 text-center">
          <MapPin size={48} className="mx-auto text-gray-300 mb-4" />
          <h3 className="text-lg font-semibold text-theme-secondary mb-2">{t('selector.noProperties')}</h3>
          <p className="text-gray-500">{t('selector.contactAdmin')}</p>
        </div>
      ) : (
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-6">
          <div className="mb-6">
            <label htmlFor="job-site-search" className="block text-sm font-medium text-gray-700 mb-2">
              {t('selector.propertyLabel')}
            </label>

            <div ref={containerRef} className="relative">
              <div className="relative flex items-center">
                <Search className="absolute left-3 text-gray-400 pointer-events-none" size={18} />
                <input
                  ref={inputRef}
                  id="job-site-search"
                  type="text"
                  role="combobox"
                  aria-expanded={isOpen}
                  aria-autocomplete="list"
                  aria-controls="job-site-listbox"
                  aria-activedescendant={activeIndex >= 0 ? `job-site-option-${activeIndex}` : undefined}
                  value={query}
                  onChange={(e) => handleInputChange(e.target.value)}
                  onFocus={() => setIsOpen(true)}
                  onKeyDown={handleKeyDown}
                  placeholder={t('selector.searchPlaceholder')}
                  className="w-full pl-10 pr-10 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent text-gray-800 bg-white transition-shadow"
                  autoComplete="off"
                />
                {query && (
                  <button
                    type="button"
                    onClick={clearSelection}
                    className="absolute right-3 p-0.5 rounded-full text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
                    aria-label={t('selector.clearSearch')}
                  >
                    <X size={18} />
                  </button>
                )}
              </div>

              {isOpen && (
                <ul
                  ref={listRef}
                  id="job-site-listbox"
                  role="listbox"
                  className="absolute z-50 mt-1 w-full max-h-64 overflow-auto rounded-lg border border-gray-200 bg-white shadow-lg"
                >
                  {filtered.length === 0 ? (
                    <li className="px-4 py-3 text-sm text-gray-500 text-center">
                      {t('selector.noResults')}
                    </li>
                  ) : (
                    filtered.map((site, index) => {
                      const isNearby = nearbySiteIds.has(site.id);
                      const isLastNearby = isNearby && (index + 1 >= filtered.length || !nearbySiteIds.has(filtered[index + 1].id));
                      return (
                        <li
                          key={site.id}
                          id={`job-site-option-${index}`}
                          role="option"
                          aria-selected={selectedSite?.id === site.id}
                          onMouseDown={(e) => e.preventDefault()}
                          onClick={() => selectSite(site)}
                          onMouseEnter={() => setActiveIndex(index)}
                          className={`px-4 py-3 cursor-pointer transition-colors ${
                            isLastNearby ? 'border-b-2 border-blue-100' : 'border-b border-gray-50 last:border-b-0'
                          } ${
                            index === activeIndex ? 'bg-blue-50' : ''
                          } ${selectedSite?.id === site.id ? 'bg-blue-50' : 'hover:bg-gray-50'}`}
                        >
                          <div className="flex items-start gap-3">
                            {isNearby ? (
                              <Navigation
                                size={16}
                                className="mt-0.5 flex-shrink-0 text-blue-600"
                              />
                            ) : (
                              <MapPin
                                size={16}
                                className={`mt-0.5 flex-shrink-0 ${
                                  selectedSite?.id === site.id ? 'text-blue-600' : 'text-gray-400'
                                }`}
                              />
                            )}
                            <div className="min-w-0 flex-1">
                              <div className="flex items-center gap-2">
                                <p className="text-sm font-medium text-gray-900 truncate">
                                  {highlightMatch(site.name, query)}
                                </p>
                                {isNearby && (
                                  <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-blue-100 text-blue-700 whitespace-nowrap flex-shrink-0">
                                    {t('selector.nearby')}
                                  </span>
                                )}
                              </div>
                              {site.address && (
                                <p className="text-xs text-gray-500 mt-0.5 truncate">
                                  {highlightMatch(site.address, query)}
                                </p>
                              )}
                            </div>
                          </div>
                        </li>
                      );
                    })
                  )}
                </ul>
              )}
            </div>

            {!isOpen && geoStatus !== 'pending' && !selectedSite && (
              <div className="mt-2 flex items-center gap-1.5 text-xs">
                {geoStatus === 'granted' && nearestDistance !== null ? (
                  nearbySiteIds.size > 0 ? (
                    <>
                      <Locate size={12} className="text-blue-500 flex-shrink-0" />
                      <span className="text-blue-600">
                        {nearbySiteIds.size === 1
                          ? t('selector.nearbyFound', { name: nearestSiteName, distance: nearestDistance })
                          : t('selector.nearbyMultiple', { count: nearbySiteIds.size, distance: nearestDistance })
                        }
                      </span>
                    </>
                  ) : (
                    <>
                      <Locate size={12} className="text-gray-400 flex-shrink-0" />
                      <span className="text-gray-400">
                        {t('selector.nearestTooFar', { name: nearestSiteName, distance: nearestDistance })}
                      </span>
                    </>
                  )
                ) : geoStatus === 'granted' ? (
                  <>
                    <Locate size={12} className="text-gray-400 flex-shrink-0" />
                    <span className="text-gray-400">{t('selector.locationActive')}</span>
                  </>
                ) : (
                  <>
                    <LocateOff size={12} className="text-gray-300 flex-shrink-0" />
                    <span className="text-gray-300">{t('selector.locationUnavailable')}</span>
                  </>
                )}
              </div>
            )}

            {!isOpen && selectedSite && (
              <p className="mt-1.5 text-xs text-gray-500 flex items-center gap-1">
                <MapPin size={12} />
                {selectedSite.name}
                {selectedSite.address && ` — ${selectedSite.address}`}
              </p>
            )}
          </div>

          {selectedSite?.address && (
            <div className="mb-6 p-4 bg-gray-50 rounded-lg border border-gray-200">
              <p className="text-sm text-gray-600 font-medium mb-1">{t('selector.address')}</p>
              <p className="text-gray-800">{selectedSite.address}</p>
            </div>
          )}

          <button
            onClick={handleStartInspection}
            disabled={!selectedSite}
            className="w-full flex items-center justify-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors font-medium disabled:bg-gray-300 disabled:cursor-not-allowed"
          >
            <span>{t('selector.startButton')}</span>
            <ChevronRight size={20} />
          </button>
        </div>
      )}
    </div>
  );
}
