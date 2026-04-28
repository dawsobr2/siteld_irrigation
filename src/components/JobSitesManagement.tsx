import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  MapPin,
  CreditCard as Edit2,
  Trash2,
  Plus,
  Monitor,
  Search,
  X,
  Link2,
  Filter,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import { logAudit, AUDIT_ACTIONS, AUDIT_ENTITIES, computeChanges } from '../lib/auditLog';
import { JobSiteDevices } from './JobSiteDevices';
import { ConfirmModal, type ErrorContext } from './ConfirmModal';
import { JobSiteFormModal } from './JobSiteFormModal';
import { DataTable, type ColumnDef } from './DataTable';
import type { GPSLocation } from '../lib/googleMaps';

interface JobSite {
  id: string;
  name: string;
  address: string | null;
  contact_name: string | null;
  contact_phone: string | null;
  contact_email: string | null;
  gps_location: GPSLocation | null;
  notes: string | null;
  aspire_property_id: number | null;
  active: boolean;
  created_at: string;
}

type ViewMode = 'list' | 'controllers';
type SortField = 'name' | 'address' | 'created_at';

export function JobSitesManagement() {
  const [jobSites, setJobSites] = useState<JobSite[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [selectedJobSite, setSelectedJobSite] = useState<JobSite | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<{ id: string; name: string } | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [errorCtx, setErrorCtx] = useState<ErrorContext | undefined>(undefined);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingJobSite, setEditingJobSite] = useState<JobSite | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [aspireFilter, setAspireFilter] = useState<'all' | 'linked' | 'unlinked'>('all');
  const [sortField, setSortField] = useState<SortField>('name');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(25);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery);
      setPage(0);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const fetchJobSites = useCallback(async () => {
    try {
      setLoading(true);
      const from = page * pageSize;
      const to = from + pageSize - 1;

      let query = supabase
        .from('job_sites')
        .select('*', { count: 'exact' });

      if (debouncedSearch.trim()) {
        const term = `%${debouncedSearch.trim()}%`;
        query = query.or(`name.ilike.${term},address.ilike.${term}`);
      }

      if (aspireFilter === 'linked') {
        query = query.not('aspire_property_id', 'is', null);
      } else if (aspireFilter === 'unlinked') {
        query = query.is('aspire_property_id', null);
      }

      query = query.order(sortField, { ascending: sortDir === 'asc' });

      if (sortField !== 'name') {
        query = query.order('name', { ascending: true });
      }

      query = query.range(from, to);

      const { data, error, count } = await query;

      if (error) {
        console.error('Error fetching job sites:', error);
        return;
      }

      setJobSites(data || []);
      setTotalCount(count ?? 0);
    } catch (error) {
      console.error('Error fetching job sites:', error);
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, debouncedSearch, aspireFilter, sortField, sortDir]);

  useEffect(() => {
    fetchJobSites();
  }, [fetchJobSites]);

  const handleSort = (key: string) => {
    const field = key as SortField;
    if (sortField === field) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDir('asc');
    }
    setPage(0);
  };

  const handleSave = async (formData: {
    name: string;
    address: string;
    contact_name: string;
    contact_phone: string;
    contact_email: string;
    gps_location: GPSLocation | null;
    notes: string;
    aspire_property_id: number | null;
  }): Promise<string | void> => {
    const payload: Record<string, any> = {
      name: formData.name.trim(),
      address: formData.address.trim() || null,
      contact_name: formData.contact_name.trim() || null,
      contact_phone: formData.contact_phone.trim() || null,
      contact_email: formData.contact_email.trim() || null,
      gps_location: formData.gps_location,
      notes: formData.notes.trim() || null,
    };

    if (formData.aspire_property_id !== null) {
      payload.aspire_property_id = formData.aspire_property_id;
    }

    try {
      if (editingJobSite) {
        const { error } = await supabase
          .from('job_sites')
          .update(payload)
          .eq('id', editingJobSite.id);

        if (error) throw error;
        logAudit({
          action: AUDIT_ACTIONS.UPDATE,
          entityType: AUDIT_ENTITIES.PROPERTY,
          entityId: editingJobSite.id,
          entityLabel: formData.name.trim(),
          details: computeChanges(
            { name: editingJobSite.name, address: editingJobSite.address, contact_name: editingJobSite.contact_name, contact_phone: editingJobSite.contact_phone, contact_email: editingJobSite.contact_email, notes: editingJobSite.notes, aspire_property_id: editingJobSite.aspire_property_id },
            { name: payload.name, address: payload.address, contact_name: payload.contact_name, contact_phone: payload.contact_phone, contact_email: payload.contact_email, notes: payload.notes, aspire_property_id: payload.aspire_property_id }
          ),
          pageContext: 'properties',
        });
        setIsModalOpen(false);
        setEditingJobSite(null);
        fetchJobSites();
        return editingJobSite.id;
      } else {
        const { data, error } = await supabase
          .from('job_sites')
          .insert(payload)
          .select('id')
          .single();

        if (error) throw error;
        logAudit({
          action: AUDIT_ACTIONS.CREATE,
          entityType: AUDIT_ENTITIES.PROPERTY,
          entityId: data.id,
          entityLabel: formData.name.trim(),
          details: { name: payload.name, address: payload.address, contact_name: payload.contact_name, contact_email: payload.contact_email },
          pageContext: 'properties',
        });
        setIsModalOpen(false);
        setEditingJobSite(null);
        fetchJobSites();
        return data.id;
      }
    } catch (error) {
      console.error('Error saving job site:', error);
      setErrorMessage('Failed to save property. Please try again.');
      setErrorCtx({ error, componentName: 'JobSitesManagement', action: 'saveJobSite', pageContext: 'properties' });
      throw error;
    }
  };

  const handleDelete = async () => {
    if (!deleteConfirm) return;

    try {
      const { error } = await supabase
        .from('job_sites')
        .delete()
        .eq('id', deleteConfirm.id);

      if (error) {
        console.error('Error deleting job site:', error);
        setDeleteConfirm(null);
        setErrorMessage('Failed to delete property. It may be in use by existing reports.');
        setErrorCtx({ error, componentName: 'JobSitesManagement', action: 'deleteJobSite', pageContext: 'properties' });
        return;
      }

      logAudit({
        action: AUDIT_ACTIONS.DELETE,
        entityType: AUDIT_ENTITIES.PROPERTY,
        entityId: deleteConfirm.id,
        entityLabel: deleteConfirm.name,
        pageContext: 'properties',
      });
      setDeleteConfirm(null);
      fetchJobSites();
    } catch (error) {
      console.error('Error deleting job site:', error);
      setDeleteConfirm(null);
      setErrorMessage('Failed to delete property. Please try again.');
      setErrorCtx({ error, componentName: 'JobSitesManagement', action: 'deleteJobSite', pageContext: 'properties' });
    }
  };

  const handleOpenAddModal = () => {
    setEditingJobSite(null);
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (site: JobSite) => {
    setEditingJobSite(site);
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setEditingJobSite(null);
  };

  const handleViewControllers = (site: JobSite) => {
    setSelectedJobSite(site);
    setViewMode('controllers');
  };

  const handleBackToList = () => {
    setViewMode('list');
    setSelectedJobSite(null);
  };

  const columns: ColumnDef<JobSite>[] = useMemo(() => [
    {
      key: 'name',
      label: 'Property Name',
      sortable: true,
      render: (site) => (
        <div className="flex items-center gap-2.5">
          <MapPin size={16} className="text-gray-400 shrink-0" />
          <div className="min-w-0">
            <div className="text-sm font-medium text-gray-900 truncate flex items-center gap-1.5">
              {site.name}
              {site.aspire_property_id && (
                <span title={`Linked to Aspire (ID: ${site.aspire_property_id})`}>
                  <Link2 size={13} className="text-emerald-500 shrink-0" />
                </span>
              )}
            </div>
            <div className="md:hidden text-xs text-gray-500 truncate mt-0.5">
              {site.address || '--'}
            </div>
          </div>
        </div>
      ),
    },
    {
      key: 'address',
      label: 'Address',
      sortable: true,
      headerClassName: 'hidden md:table-cell',
      cellClassName: 'hidden md:table-cell',
      render: (site) => (
        <span className="text-sm text-gray-600 truncate block max-w-xs">
          {site.address || '--'}
        </span>
      ),
    },
    {
      key: 'contact',
      label: 'Contact',
      headerClassName: 'hidden lg:table-cell',
      cellClassName: 'hidden lg:table-cell',
      render: (site) => (
        <span className="text-sm text-gray-600 truncate block max-w-[180px]">
          {site.contact_name || '--'}
        </span>
      ),
    },
    {
      key: 'created_at',
      label: 'Created',
      sortable: true,
      headerClassName: 'hidden lg:table-cell',
      cellClassName: 'hidden lg:table-cell',
      render: (site) => (
        <span className="text-sm text-gray-500">
          {new Date(site.created_at).toLocaleDateString()}
        </span>
      ),
    },
    {
      key: 'actions',
      label: 'Actions',
      headerClassName: 'text-right',
      render: (site) => (
        <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          <button
            onClick={() => handleViewControllers(site)}
            className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium bg-blue-50 text-blue-600 hover:bg-blue-100 rounded-md transition-colors"
            title="Manage Devices"
          >
            <Monitor size={14} />
            <span className="hidden sm:inline">Devices</span>
          </button>
          <button
            onClick={() => handleOpenEditModal(site)}
            className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-md transition-colors"
            title="Edit"
          >
            <Edit2 size={16} />
          </button>
          <button
            onClick={() => setDeleteConfirm({ id: site.id, name: site.name })}
            className="p-1.5 text-red-600 hover:bg-red-50 rounded-md transition-colors"
            title="Delete"
          >
            <Trash2 size={16} />
          </button>
        </div>
      ),
    },
  ], []);

  if (viewMode === 'controllers' && selectedJobSite) {
    return (
      <div className="max-w-7xl mx-auto">
        <div className="mb-6">
          <button
            onClick={handleBackToList}
            className="text-blue-600 hover:text-blue-800 mb-4"
          >
            &larr; Back to Properties
          </button>
          <JobSiteDevices jobSiteId={selectedJobSite.id} jobSiteName={selectedJobSite.name} />
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto h-full flex flex-col overflow-hidden">
      <div className="flex items-start justify-between mb-4 flex-shrink-0">
        <div>
          <h1 className="text-2xl font-bold text-theme-primary">Properties Management</h1>
          <p className="text-sm text-gray-600 mt-1">Manage properties, controllers, and zones for inspection reports</p>
        </div>
        <button
          onClick={handleOpenAddModal}
          className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors shadow-sm"
        >
          <Plus size={18} />
          Add Property
        </button>
      </div>

      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-3 mb-3 flex-shrink-0">
        <div className="flex flex-col sm:flex-row gap-2 items-start sm:items-center justify-between">
          <div className="relative flex-1 max-w-md w-full">
            <Search size={16} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search by name or address..."
              className="w-full pl-8 pr-9 py-1.5 text-sm border border-gray-300 rounded-md focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
              >
                <X size={16} />
              </button>
            )}
          </div>
          <div className="flex items-center gap-3 text-sm text-gray-600">
            <div className="flex items-center gap-1.5">
              <Filter size={14} className="text-gray-400" />
              <select
                value={aspireFilter}
                onChange={(e) => {
                  setAspireFilter(e.target.value as 'all' | 'linked' | 'unlinked');
                  setPage(0);
                }}
                className="border border-gray-300 rounded-md px-2 py-1.5 text-sm bg-white focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              >
                <option value="all">All Properties</option>
                <option value="linked">Linked to Aspire</option>
                <option value="unlinked">Not Linked</option>
              </select>
            </div>
            <span className="whitespace-nowrap text-xs text-gray-500">
              {totalCount} {totalCount === 1 ? 'property' : 'properties'}
            </span>
          </div>
        </div>
      </div>

      <DataTable
        data={jobSites}
        columns={columns}
        keyField="id"
        loading={loading}
        emptyIcon={<MapPin size={40} className="text-gray-300" />}
        emptyTitle={debouncedSearch ? 'No results found' : 'No properties yet'}
        emptyDescription={debouncedSearch ? `No properties match "${debouncedSearch}"` : 'Add your first property to get started'}
        sortKey={sortField}
        sortDir={sortDir}
        onSort={handleSort}
        serverPagination
        totalCount={totalCount}
        page={page}
        onPageChange={setPage}
        pageSize={pageSize}
        onPageSizeChange={(size) => { setPageSize(size); setPage(0); }}
        onRowClick={handleOpenEditModal}
      />

      <JobSiteFormModal
        isOpen={isModalOpen}
        jobSite={editingJobSite || undefined}
        onClose={handleCloseModal}
        onSave={handleSave}
      />

      <ConfirmModal
        isOpen={deleteConfirm !== null}
        title="Delete Property"
        message={`Are you sure you want to delete "${deleteConfirm?.name}"? This action cannot be undone.`}
        confirmText="Delete"
        cancelText="Cancel"
        variant="danger"
        onConfirm={handleDelete}
        onCancel={() => setDeleteConfirm(null)}
      />

      <ConfirmModal
        isOpen={errorMessage !== null}
        title="Error"
        message={errorMessage || ''}
        confirmText="OK"
        variant="danger"
        onConfirm={() => { setErrorMessage(null); setErrorCtx(undefined); }}
        onCancel={() => { setErrorMessage(null); setErrorCtx(undefined); }}
        errorContext={errorCtx}
      />
    </div>
  );
}
