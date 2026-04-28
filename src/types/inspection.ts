export type ZoneType = string;
export type StatusType = 'draft' | 'submitted' | 'work_order' | 'complete' | 'rejected' | 'approved';

export interface ReportStatus {
  id: string;
  status_type: StatusType;
  label: string;
  color: string;
  order_index: number;
  created_at?: string;
  updated_at?: string;
}

export interface ZoneIssue {
  id?: string;
  work_code: string;
  notes: string;
  photo_urls: string[];
}

export interface ZoneInspection {
  id: string;
  controller_id: string;
  zone_number: number;
  type: ZoneType;
  work_codes: string;
  notes: string;
  photo_urls: string[];
  issues?: ZoneIssue[];
}

export interface Controller {
  id: string;
  report_id: string;
  description: string;
  location: string;
  notes: string;
  photo_url: string | null;
  zones: ZoneInspection[];
}

export interface InspectionReport {
  id: string;
  job_site_name: string;
  month: string;
  technicians: string[];
  controllers: Controller[];
  status_id?: string;
  status?: ReportStatus;
  created_at?: string;
  updated_at?: string;
}

export interface InspectionFormData {
  job_site_id: string;
  job_site_name: string;
  month: string;
  technicians: string[];
  controllers: ControllerFormData[];
}

export interface ControllerFormData {
  tempId: string;
  description: string;
  location: string;
  notes: string;
  photo?: File | null;
  photo_url?: string | null;
  zones: ZoneFormData[];
}

export interface ZoneIssueFormData {
  tempId: string;
  work_code: string;
  notes: string;
  photos: File[];
  photo_urls: string[];
}

export interface ZoneFormData {
  tempId: string;
  id?: string;
  zone_number: number;
  type: ZoneType;
  work_codes: string;
  notes: string;
  photos: File[];
  photo_urls: string[];
  issues: ZoneIssueFormData[];
}
