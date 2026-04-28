# Full Feature Roadmap - Reporting, Photos, Autosave, Search, Email & Archive

## 1. PDF Report Improvements

- Add company logo to the report header by reading from `brand_settings.logo_url` and rendering it in `InspectionReportViewer.tsx`
- Fix page break formatting on the first page by auditing and correcting the `@media print` CSS rules in `InspectionReportViewer.tsx` (likely a missing or misplaced `page-break-before`/`page-break-after` rule)
- Fix photo layout in the PDF so photos display side-by-side using a flex/grid row layout instead of the current vertical stack, scoped to print media styles

## 2. Multiple Photos Per Section

- Update the `zone_inspections`, `zone_issues`, `controller_inspections`, and `doublecheck_inspections` tables so `photo_urls` is an array capable of storing multiple URLs (it may already be an array - confirm and adjust accordingly)
- Refactor `PhotoCapture.tsx` to support an array of photos instead of a single photo, with add/remove controls for each entry
- Update the `uploadPhotoFile` / `uploadDataUrlToStorage` logic in `photoUpload.ts` to use timestamped paths (already supported via `buildTimestampedPhotoPath`) so multiple files per section don't overwrite each other
- Update `InspectionForm.tsx` and related section components to pass and display the full array of photo URLs
- Update `InspectionReportViewer.tsx` to render all photos per section in the PDF view

## 3. Allow Gallery Uploads (Not Just Camera)

- Modify `CameraCapture.tsx` to remove or make optional the `capture="environment"` attribute on the file input, which currently forces the device camera to open instead of allowing gallery/file selection
- Add a UI toggle or two separate buttons: "Take Photo" (camera) and "Upload from Gallery" (file picker) so both workflows are supported
- Ensure the file input `accept` attribute includes common image formats

## 4. Fix Autosave Reliability

- Audit the current autosave in `InspectionPage.tsx` - the 3-second debounce only fires when `controllers.length > 0` but may miss saves when the app is backgrounded or the screen locks
- Add a `visibilitychange` event listener to trigger an immediate save when the app is hidden (screen lock or tab switch)
- Add a `beforeunload` event listener for browser/PWA close scenarios to flush any pending save
- Ensure the `saveDraftReport()` service function in `inspectionService.ts` is idempotent and handles concurrent calls without data loss
- Review and fix any race conditions where rapid state changes could cause the wrong snapshot to be saved

## 5. Property Search with Typeahead

- Refactor `JobSiteSelector.tsx` to replace the basic dropdown with a searchable typeahead input
- Implement client-side filtering against the already-fetched job sites list (filtering by name as the user types), or switch to server-side search using Supabase `ilike` queries for large lists
- Display results in a scrollable dropdown list as the user types, highlighting matched characters
- Add a "clear" button to reset the search input

## 6. Geo-Location Based Property Suggestion (Optional)

- Use the browser's `navigator.geolocation` API to detect the user's current coordinates
- Query `job_sites` that have `gps_location` set and calculate distance from the user's position
- Surface the closest property as a suggestion at the top of the property selection screen with a "Nearby" indicator
- Make this non-blocking - if location permission is denied, the normal list still shows

## 7. Automated Email Delivery on Approval

- Create a new Supabase Edge Function `send-report-email` that:
  - Accepts a report ID
  - Fetches the report and associated job site / account manager data
  - Determines the recipient email (from job site contact fields or a new account manager mapping)
  - Sends an email with the PDF report attached or a deep link to the report viewer
- Integrate an email provider (Resend is the recommended modern choice for Supabase Edge Functions) via a new secret/env variable
- Create an email template that includes the report summary and a link to view the full report
- Add a database trigger or call the Edge Function from the approval action in `ManagerReportReview.tsx` when status changes to "approved"
- Add an account manager field to `job_sites` (or a separate mapping table) to determine the recipient dynamically

## 8. Archive / History View for Completed Reports

- Update `ViewInspections.tsx` to separate reports into two views:
  - "Active / Working" - shows only draft, submitted, and rejected reports
  - "Completed / Archive" - shows only approved reports
- Add a tab switcher or navigation toggle between the two views
- Add filtering to the archive view by:
  - Property name
  - Date range (month picker or date range input)
  - Account manager (once that field exists on job sites)
- Ensure the "Active" view no longer shows approved reports by default, reducing clutter for technicians and managers

## 9. Changelog & Version Update

- Update `src/lib/changelog.ts` with a new version entry documenting all implemented changes
- Follow minor/sub-minor versioning based on the scope of changes (these are significant feature additions, so a minor version bump is appropriate)

## 10. Consolidate All Mapping to Google Maps & Auto-Geocode Properties (COMPLETED - v1.4.0)

- Created a general-purpose `app_settings` key/value table in Supabase for storing configuration values
- Moved the Google Maps API key from `.env` into the `app_settings` table, managed through a new Google Maps card on the Integrations admin page
- Created a shared `src/lib/googleMaps.ts` utility module centralizing script loading, API key retrieval (from database), and geocoding
- Replaced all OpenStreetMap iframes with Google Maps (interactive maps for full views, static images via `MiniMapPreview` for compact previews)
- Property GPS coordinates are now automatically resolved from the address field using the Google Geocoding API (on blur and on save)
- Removed the manual GPS button from the property edit screen (was capturing admin's location instead of the property's)
- GPS buttons on controllers, zones, double checks, and water meters remain unchanged (captured by technicians in the field)
- Consolidated the duplicate `GPSLocation` interface into a single shared export from `src/lib/googleMaps.ts`

---

## Summary

This plan addresses every item in the task list in a logical build order: foundational fixes first (autosave, photo uploads), then UI improvements (PDF layout, search), then new infrastructure (email delivery via Edge Function), then UX organization (archive view). The most impactful changes - autosave reliability, multiple photos, and the archive view - can be shipped as a cohesive minor release. The email delivery feature requires setting up an email provider secret and a new Edge Function, which is the most involved new piece of work. The geo-location suggestion is scoped as optional and non-blocking so it can be added without risk.
