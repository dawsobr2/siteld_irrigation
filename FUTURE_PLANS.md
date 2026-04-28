# Future Enhancement Plans

## Event Logging System

**Problem Statement:** Supabase RLS policy violations and other database-level rejections do not always produce explicit errors -- they can silently return zero affected rows. The app currently has an Audit Log (tracks intentional user actions) and an Integration Log (tracks third-party API calls), but neither captures application-level failures like silent RLS rejections, connectivity issues, or unexpected empty responses. An Event Log system is needed to fill this gap.

---

### 1. Database -- Create the `event_logs` Table

- Create a new `event_logs` table with columns:
  - `id` (uuid, primary key)
  - `severity` (text: `error`, `warning`, `info`, `debug`)
  - `category` (text: `rls_rejection`, `api_error`, `network_error`, `auth_error`, `validation_error`, `edge_function_error`, `unexpected_state`)
  - `message` (text)
  - `metadata` (jsonb -- stores user ID, email, role, page context, request details, stack trace)
  - `user_id` (uuid, nullable)
  - `user_email` (text)
  - `created_at` (timestamptz)
- Add a check constraint on `severity` and `category` to enforce valid values
- Apply RLS policies: Admin users can SELECT; all authenticated users can INSERT (so logging never fails due to permission issues)
- Add indexes on `created_at` and `category` for efficient filtering
- Add a retention policy or note for future cleanup of old event log entries

### 2. Client-Side Utility -- Create `src/lib/eventLog.ts`

- Create a new `logEvent()` function following the same fire-and-forget pattern as the existing `logAudit()` and `logIntegration()` utilities
- Accept parameters: `severity`, `category`, `message`, `metadata` (optional object for context like report ID, table name, expected vs actual values)
- Automatically capture current user info (ID, email, role) using the same cached-user pattern from `auditLog.ts`
- Include a fallback: if the database insert itself fails, write to `console.error` so it at least appears in browser dev tools
- Export category and severity constants (like `EVENT_CATEGORIES` and `EVENT_SEVERITIES`) for consistent usage across the app

### 3. Create a Verified Mutation Wrapper Utility

- Create a `src/lib/verifiedMutation.ts` utility that wraps Supabase `.update()` calls with post-write verification
- The wrapper would:
  1. Perform the update
  2. Check for explicit errors
  3. Re-read the row to confirm the change actually took effect
  4. If the verification fails, log an event with category `rls_rejection` and throw an error
- This pattern is critical because Supabase `.update()` with RLS can return `{ error: null }` even when zero rows were affected
- The utility should accept the table name, update payload, match conditions, and verification field(s) to check
- This can be adopted incrementally -- start with the most critical flows first

### 4. Retrofit Critical Mutation Flows with Verification

Priority order for adding verification:

1. **ManagerReportReview.tsx** -- `handleApprove` and `handleReject`: After the update call, verify the row's `status_id` actually changed; log an `rls_rejection` event if it did not
2. **ManagerReportReview.tsx** -- `handleSubmitNotes`: Verify `manager_notes` was persisted
3. **InspectionReportWorkflow.tsx** -- Report submission: Verify `status_id` changed to `submitted` and `is_draft` is `false`
4. **ViewInspections.tsx** -- Report deletion: Verify the row was actually removed
5. **InspectionPage.tsx** -- Draft save and submit operations: Verify the saved data round-trips correctly
6. Additional high-value targets across the 31 files with mutations can be addressed incrementally, prioritizing any operation that changes report status, user roles, or configuration settings

### 5. Add Network and Auth Error Detection

- Create a global Supabase error interceptor or wrapper that detects common failure patterns: network timeouts, `PGRST` error codes (PostgREST errors), `401`/`403` responses, and connection refused scenarios
- Log these as `network_error` or `auth_error` events automatically
- For auth errors specifically, detect expired sessions and log them before redirecting to login
- Consider wrapping the Supabase client's `.from()` method or creating a thin helper that adds error logging to all queries

### 6. Event Log Viewer Page -- Create `src/components/EventLogViewer.tsx`

- Build an admin-only page following the same design patterns as the existing `AuditLogViewer.tsx`
- Include summary cards at the top: Errors Today, Warnings Today, Total This Week
- Add filter controls:
  - Severity level (error, warning, info, debug)
  - Category dropdown
  - Date range presets (1 hour, 24 hours, 3 days, 7 days)
  - User filter
  - Free-text search
- Use the existing `DataTable` component with server-side pagination and sortable columns
- Include expandable row details showing the full `metadata` JSON (request details, stack traces, expected vs actual values)
- Add a CSV export button matching the audit log export pattern
- Color-code severity levels: red for errors, amber for warnings, blue for info, gray for debug
- Use the existing `IntegrationLogViewer` visual pattern for status icons and expandable detail panels

### 7. Navigation and Routing Integration

- Add `'event-log'` to the `Page` type union in `App.tsx`
- Add the `EventLogViewer` component to the page router switch statement with Admin role protection
- Add a new navigation menu item in `Layout.tsx` under the Settings/Admin section, labeled "Event Log" (distinct from the existing "Activity Log" which is the audit log)
- Position it near the existing "Activity Log" menu item for logical grouping

### 8. Internationalization -- Add Translation Keys

- Add English translations in `src/i18n/locales/en/common.json` for: nav label ("Event Log"), page title, severity labels, category labels, filter labels, empty state messages, export button text, summary card labels
- Add corresponding Spanish translations in `src/i18n/locales/es/common.json`
- Follow the same key structure patterns used by the existing audit log and integration log translations

### 9. Update Version and Changelog

- Update the version in `src/lib/changelog.ts` (determine minor or sub-minor version based on scope)
- Add changelog entries describing: the new `event_logs` database table, the `logEvent` utility, the verified mutation wrapper, the Event Log admin viewer page, and the detection categories supported (RLS rejection, API error, network error, auth error, edge function error)

---

## Open Questions to Resolve Before Implementation

1. **Standalone page vs. modal?** Should the Event Log viewer be a standalone admin page (like the Activity Log) or a modal accessible from multiple places (like the Integration Log viewer)? A standalone page seems more appropriate given the cross-cutting nature of events, but this should be confirmed.

2. **Real-time alerting?** Should there be real-time alerting for critical errors (for example, a badge count on the Event Log nav item showing unread errors), or is a simple log viewer sufficient for the initial implementation?

3. **Retrofit scope?** Should verification logic be added to all 31 files with mutations immediately, or start with the highest-priority flows (report approval/rejection/submission, user role changes) and expand coverage over time?
