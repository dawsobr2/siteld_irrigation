import type { ReportStyleSettings } from './types';

interface ReportSummaryBarProps {
  totalControllers: number;
  totalZones: number;
  zonesWithIssues: number;
  zonesWithPhotos: number;
  totalDoubleChecks: number;
  doubleChecksWithIssues: number;
  styleSettings: ReportStyleSettings;
}

export function ReportSummaryBar({
  totalControllers,
  totalZones,
  zonesWithIssues,
  zonesWithPhotos,
  totalDoubleChecks,
  doubleChecksWithIssues,
  styleSettings,
}: ReportSummaryBarProps) {
  const stats = [
    { label: 'Controllers', value: totalControllers },
    { label: 'Total Zones', value: totalZones },
    { label: 'Zone Issues', value: zonesWithIssues, highlight: zonesWithIssues > 0 },
    { label: 'Photos', value: zonesWithPhotos },
    { label: 'Double Checks', value: totalDoubleChecks },
    { label: 'DC Issues', value: doubleChecksWithIssues, highlight: doubleChecksWithIssues > 0 },
  ];

  return (
    <div
      className="report-summary-bar"
      style={{
        backgroundColor: styleSettings.summary_bg_color,
        borderBottom: `1px solid ${styleSettings.border_color}`,
      }}
    >
      {stats.map((stat, idx) => (
        <div key={stat.label} className="report-summary-stat">
          <span className="report-summary-label" style={{ color: styleSettings.info_label_color }}>
            {stat.label}
          </span>
          <span
            className="report-summary-value"
            style={{
              color: stat.highlight ? styleSettings.summary_highlight_color : styleSettings.summary_text_color,
            }}
          >
            {stat.value}
          </span>
          {idx < stats.length - 1 && (
            <span className="report-summary-divider" style={{ backgroundColor: styleSettings.border_color }} />
          )}
        </div>
      ))}
    </div>
  );
}
