import type { Controller, ControllerInspectionData, DoubleCheckInspection, ReportStyleSettings } from './types';

interface ReportPhotoIndexProps {
  controllers: Controller[];
  controllerInspectionsData: ControllerInspectionData[];
  doubleCheckInspections: DoubleCheckInspection[];
  styleSettings: ReportStyleSettings;
}

interface PhotoEntry {
  id: string;
  url: string;
  label: string;
  subLabel?: string;
}

function collectAllPhotos(
  controllers: Controller[],
  controllerInspectionsData: ControllerInspectionData[],
  doubleCheckInspections: DoubleCheckInspection[],
): PhotoEntry[] {
  const photos: PhotoEntry[] = [];

  controllers.forEach((controller) => {
    controller.zone_inspections.forEach((zone) => {
      const uniqueUrls = new Set<string>();
      const workCodesLabel = zone.issues && zone.issues.length > 0
        ? zone.issues.map(issue => issue.work_code).join(', ')
        : zone.work_codes || 'Inspection';

      if (zone.issues && zone.issues.length > 0) {
        zone.issues.forEach(issue => {
          issue.photo_urls.forEach(url => uniqueUrls.add(url));
        });
      } else if (zone.photo_urls) {
        zone.photo_urls.forEach(url => uniqueUrls.add(url));
      }

      Array.from(uniqueUrls).forEach((url, idx) => {
        photos.push({
          id: `zone-${zone.id}-${idx}`,
          url,
          label: `Controller ${controller.controller_number}, Zone ${zone.zone_number}`,
          subLabel: workCodesLabel,
        });
      });
    });

    const ci = controllerInspectionsData.find(c => c.controller_id === controller.id);
    if (ci && ci.photo_urls.length > 0) {
      ci.photo_urls.forEach((url, idx) => {
        photos.push({
          id: `ctrl-${controller.id}-${idx}`,
          url,
          label: `Controller ${controller.controller_number} - Issue`,
          subLabel: ci.failure_codes.length > 0 ? ci.failure_codes.join(', ') : undefined,
        });
      });
    }
  });

  doubleCheckInspections.forEach((dc) => {
    dc.photo_urls.forEach((url, idx) => {
      photos.push({
        id: `dc-${dc.id}-${idx}`,
        url,
        label: `${dc.description} (${dc.size}")`,
        subLabel: dc.failure_codes.length > 0 ? dc.failure_codes.join(', ') : 'No Issues',
      });
    });
  });

  return photos;
}

export function ReportPhotoIndex({
  controllers,
  controllerInspectionsData,
  doubleCheckInspections,
  styleSettings,
}: ReportPhotoIndexProps) {
  const photos = collectAllPhotos(controllers, controllerInspectionsData, doubleCheckInspections);

  if (photos.length === 0) return null;

  return (
    <div className="report-photo-index">
      <h2 className="report-section-title" style={{ color: styleSettings.section_heading_color }}>
        Photo Index
      </h2>
      <div className="report-photo-grid">
        {photos.map((photo) => (
          <div key={photo.id} className="report-photo-card">
            <div className="report-photo-card-label">
              <span className="report-photo-card-title">{photo.label}</span>
              {photo.subLabel && (
                <span className="report-photo-card-sub">{photo.subLabel}</span>
              )}
            </div>
            <img
              src={photo.url}
              alt={photo.label}
              className="report-photo-card-img"
              onClick={() => window.open(photo.url, '_blank')}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
