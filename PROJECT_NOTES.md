# Project Notes

Irrigation inspection management system built with React + TypeScript + Vite + Tailwind CSS + Supabase.

## Reusable Building Block Components

| Component | File | Purpose | Key Props |
|-----------|------|---------|-----------|
| **DataTable** | `src/components/DataTable.tsx` | Generic sortable, paginated table with expandable rows | `data`, `columns`, `keyField`, `loading`, `sortKey`, `sortDir`, `onSort`, `page`, `onPageChange`, `pageSize`, `onPageSizeChange`, `expandedRow`, `expandedId`, `rowClassName`, `rowTitle` |
| **ConfirmModal** | `src/components/ConfirmModal.tsx` | Confirmation dialog with variant support (danger/warning/info/success) | `isOpen`, `title`, `message`, `confirmText`, `cancelText`, `onConfirm`, `onCancel`, `variant`, `isLoading`, `loadingText`, `errorContext`, `children` |
| **FeedbackModal** | `src/components/FeedbackModal.tsx` | Bug report / feature request modal with up to 5 screenshots | `isOpen`, `onClose`, `currentPage`, `prefill` (type, title, description, errorDetails) |
| **PhotoInput** | `src/components/PhotoInput.tsx` | Photo capture (camera + gallery) with preview and delete | `preview`, `onFileChange`, `onDelete`, `placeholderIcon`, `label` |
| **ConnectionStatus** | `src/components/ConnectionStatus.tsx` | Network status indicator with diagnostics tooltip (server reachability, latency, network type, bandwidth) | `colors` (theme color object) |
| **ErrorBoundary** | `src/components/ErrorBoundary.tsx` | React error boundary with recovery UI and bug report button | `children`, `currentPage` |
| **MiniMapPreview** | `src/components/MiniMapPreview.tsx` | Static Google Maps thumbnail | location props |
| **PropertyMap** | `src/components/PropertyMap.tsx` | Interactive Google Maps for property display | location/property props |
| **ThemeSwitcher** | `src/components/ThemeSwitcher.tsx` | Theme selection dropdown (Admin only) | `userRole`, `onThemeChange` |
| **ErrorSimulator** | `src/components/ErrorSimulator.tsx` | Admin test tool: 4 error scenarios for testing error handling | modal-based |
| **EventLogViewer** | `src/components/EventLogViewer.tsx` | Standalone admin page for viewing event logs (errors, RLS rejections, network issues) with filtering, search, export, and summary stats | standalone page |
| **InspectionProgressBar** | `src/components/InspectionProgressBar.tsx` | Multi-step progress indicator | step/total props |

## Report Sub-Components

| Component | File | Purpose |
|-----------|------|---------|
| **ReportHeader** | `src/components/report/ReportHeader.tsx` | Report header banner with logo, company, date, status |
| **ReportSummaryBar** | `src/components/report/ReportSummaryBar.tsx` | Horizontal statistics bar |
| **ReportControllerSection** | `src/components/report/ReportControllerSection.tsx` | Controller details with zone table and issue highlighting |
| **ReportDoubleChecks** | `src/components/report/ReportDoubleChecks.tsx` | Double-check items table |
| **ReportPhotoIndex** | `src/components/report/ReportPhotoIndex.tsx` | 3-column photo grid with cross-references |
| **types.ts** | `src/components/report/types.ts` | Shared types for all report components |

## Libraries and Utilities

| Utility | File | Key Exports |
|---------|------|-------------|
| **Auth** | `src/lib/auth.ts` | `UserRole` type, `getUserProfile()`, `hasPermission()`, `isAdmin()`, `isManager()`, `isUser()` |
| **Audit Logging** | `src/lib/auditLog.ts` | `AUDIT_ACTIONS`, `AUDIT_ENTITIES`, `logAudit()`, `computeChanges()`, `setAuditUser()` -- fire-and-forget, auto-redacts sensitive fields |
| **Event Logging** | `src/lib/eventLog.ts` | `EVENT_SEVERITIES`, `EVENT_CATEGORIES`, `logEvent()`, `setEventUser()`, `createLogger(componentName)` -- fire-and-forget event/error logging for diagnostics; `createLogger` returns a scoped `{ debug, info, warn, error }` object that auto-prefixes messages with the component name |
| **Verified Mutations** | `src/lib/verifiedMutation.ts` | `verifiedUpdate()`, `verifiedDelete()`, `RLSRejectionError` -- post-mutation read-back verification to detect silent RLS rejections |
| **Auto Bug Report** | `src/lib/autoBugReport.ts` | `submitAutoBugReport(params)` -- fire-and-forget bug filing to feedback table on error |
| **Photo Upload** | `src/lib/photoUpload.ts` | `PHOTO_BUCKETS`, `uploadPhotoFile()`, `deleteExistingPhotos()`, `buildSinglePhotoPath()`, `buildTimestampedPhotoPath()`, `dataUrlToBlob()`, `uploadDataUrlToStorage()` |
| **Excel Export** | `src/lib/excelExport.ts` | `exportReportToExcel()` -- multi-sheet XLSX (Summary, Zone Inspections, Double Checks, Photo Index) |
| **Formatters** | `src/lib/formatters.ts` | `formatDate()`, `formatDateTime()`, `formatMonth()`, `formatNumber()` -- locale-aware |
| **Google Maps** | `src/lib/googleMaps.ts` | `GPSLocation` interface, `getGoogleMapsApiKey()`, `loadGoogleMaps()`, `geocodeAddress()` |
| **Integration Logging** | `src/lib/integrationLog.ts` | `logIntegration()` -- logs Aspire, Google Maps, Azure Email operations with request/response/duration |
| **Supabase Client** | `src/lib/supabase.ts` | `supabase` singleton client |
| **Changelog** | `src/lib/changelog.ts` | `changelog` array of all version entries |

## Services

| Service | File | Purpose |
|---------|------|---------|
| **Inspection Service** | `src/services/inspectionService.ts` | Draft save/resume (mutex-locked), photo upload, submission, deletion |
| **Theme Service** | `src/services/themeService.ts` | Fetch/activate/create/update/delete themes, apply CSS vars to DOM, sync to legacy tables |

## Type Definitions

| File | Key Types |
|------|-----------|
| `src/types/theme.ts` | `AppColors` (18 fields), `ReportColors` (16 fields), `AppTheme`, `DEFAULT_APP_COLORS`, `APP_COLOR_FIELDS`, `REPORT_COLOR_FIELDS` |
| `src/types/inspection.ts` | `ZoneIssue`, `ZoneInspection`, `Controller`, `InspectionReport`, `StatusType`, `ReportStatus`, form data variants |
| `src/types/waterSchedule.ts` | `WaterProgram`, `WaterSchedule` |

## Edge Functions

| Function | File | Purpose | Auth |
|----------|------|---------|------|
| **create-user** | `supabase/functions/create-user/index.ts` | Create user via Admin API | Service role |
| **delete-user** | `supabase/functions/delete-user/index.ts` | Delete user account | Service role |
| **update-user-password** | `supabase/functions/update-user-password/index.ts` | Admin password reset | Service role |
| **aspire-proxy** | `supabase/functions/aspire-proxy/index.ts` | Proxy Aspire API (test, search, contacts) | JWT + role check |
| **generate-report-pdf** | `supabase/functions/generate-report-pdf/index.ts` | Server-side PDF generation with images | JWT |
| **send-report-email** | `supabase/functions/send-report-email/index.ts` | Email PDF via Azure Communication Services | JWT |
| **geocode-properties** | `supabase/functions/geocode-properties/index.ts` | Batch geocode missing GPS coordinates | JWT + Admin role |

## Internationalization

- **Languages:** English (en), Spanish (es)
- **Framework:** i18next + react-i18next + browser language detector
- **Namespaces:** `common` (shared UI strings), `inspection` (inspection-specific)
- **Locale files:** `src/i18n/locales/{en,es}/{common,inspection}.json`
- **Detection:** localStorage (`preferred_locale`) > browser language > fallback English

## Key Architectural Patterns

- **Auth:** Supabase Auth with JWT; roles: User, Manager, Admin; `hasPermission()` hierarchy
- **Audit logging:** Fire-and-forget via `logAudit()` on every write; auto-redacts sensitive fields; immutable table
- **Event logging:** Fire-and-forget via `logEvent()` for errors, warnings, RLS rejections, network issues; displayed in admin Event Log page. Use `createLogger('ComponentName')` for scoped debug/info/warn/error logging with auto-prefixed messages. Categories include DATA_LOAD, USER_ACTION, WORKFLOW, NAVIGATION, SAVE_OPERATION, PHOTO_UPLOAD, plus error categories
- **Verified mutations:** `verifiedUpdate()` and `verifiedDelete()` perform a post-mutation read-back to detect silent RLS rejections; auto-logs to event_logs on failure
- **Auto bug reports:** `submitAutoBugReport()` auto-files bugs on critical errors (e.g., save failures)
- **Theming:** 3 built-in themes + custom; 34 color properties (18 app + 16 report); CSS variables on DOM; synced to legacy tables
- **Inspection workflow:** Draft auto-save every 5 seconds (mutex-locked) > submission > manager review > PDF + email on approval
- **Photo management:** Timestamped storage paths; multiple photos per section; 6 storage buckets
- **Integration logging:** All external API calls logged with request/response/duration to integration_logs table
- **Database:** Supabase with RLS on all tables; migrations in `supabase/migrations/`
- **Error handling:** ErrorBoundary catches crashes; ConfirmModal captures error context; auto bug reports on save failures; visible error banners on forms

## Storage Buckets

- `inspection-photos` -- zone and general inspection photos (all authenticated users)
- `controller-photos` -- controller photos
- `zone-photos` -- zone-specific photos
- `double-check-photos` -- double-check item photos (all authenticated users - was admin/manager only before v1.3.2)
- `water-meter-photos` -- water meter photos (all authenticated users)
- `feedback-screenshots` -- bug report screenshots
- `company-logos` -- company logo uploads

## Known Bug History

- **v1.3.2:** Double check photos used wrong storage bucket constant (`PHOTO_BUCKETS.INSPECTION` instead of `PHOTO_BUCKETS.DOUBLE_CHECK` in `DoubleCheckInspectionForm.tsx`). Also, storage RLS for `double-check-photos` only allowed admin/manager uploads, blocking User role technicians from uploading during inspections.
