# Azure Migration Plan: Irrigation Inspector

**Migrate from Bolt/Supabase to Azure Web App with Consolidated Node.js Backend and Entra ID Authentication**

This plan consolidates all server-side logic (currently 7 Supabase Edge Functions) into a single Node.js Express backend served alongside the React SPA from one Azure Web App. Authentication is handled by Microsoft Entra ID (formerly Azure AD), replacing Supabase Auth entirely. The database moves from Supabase-managed PostgreSQL to Azure Database for PostgreSQL Flexible Server, and file storage moves from Supabase Storage to Azure Blob Storage.

---

## 1. Azure Infrastructure Provisioning

- Create an Azure Resource Group to contain all application resources
- Provision an Azure App Service Plan (Linux, B2 or P1v2 tier recommended) to host the combined Node.js backend and React SPA
- Provision an Azure Web App (Node.js 20 LTS runtime) configured to serve both the Express API and the static React build output
- Provision an Azure Database for PostgreSQL Flexible Server:
  - Burstable B1ms tier for development/staging, General Purpose D2s for production
  - Enable SSL enforcement
  - Enable pgcrypto and uuid-ossp extensions
  - Create a database named "irrigation_inspector"
  - Configure firewall rules to allow only the Azure Web App and authorized IPs
- Provision an Azure Storage Account (Standard LRS) with 8 Blob containers replacing Supabase Storage buckets
- Register an application in Microsoft Entra ID (App Registration) for authentication:
  - Configure redirect URIs for the Web App
  - Define application roles matching the current 3-tier RBAC (User, Manager, Admin)
  - Enable ID tokens and access tokens
  - Assign users to roles via Entra ID Enterprise Application role assignments
- Provision an Azure Key Vault to store database connection string, Storage Account keys, Aspire API credentials, Azure Communication Services connection string, and any other secrets
- Provision an Azure Application Insights instance connected to the Web App for monitoring, diagnostics, and performance tracking
- Optionally provision Azure Front Door for CDN caching of static assets, custom domain SSL, and WAF protection

---

## 2. Infrastructure-as-Code (Bicep Templates)

- Create a main orchestrator template (`infra/main.bicep`) that deploys all resources
- Create modular Bicep files:
  - `infra/modules/appServicePlan.bicep` -- App Service Plan (Linux, chosen SKU)
  - `infra/modules/webApp.bicep` -- Web App with Node.js 20, app settings referencing Key Vault, managed identity enabled, startup command for the Express server
  - `infra/modules/postgresql.bicep` -- PostgreSQL Flexible Server with firewall rules, database creation, and extension enablement
  - `infra/modules/storageAccount.bicep` -- Storage Account with 8 Blob containers (`inspection-photos`, `controller-photos`, `zone-photos`, `double-check-photos`, `water-meter-photos`, `feedback-screenshots`, `company-logos`, `user-photos`) and CORS configuration
  - `infra/modules/keyVault.bicep` -- Key Vault with access policies for the Web App managed identity
  - `infra/modules/appInsights.bicep` -- Application Insights and Log Analytics workspace
  - `infra/modules/entraApp.bicep` -- (Documentation/script only, since Entra ID app registrations are managed via Microsoft Graph API or Azure CLI, not Bicep) Include a setup script for `az ad app create` with role definitions
- Create environment parameter files:
  - `infra/parameters/dev.json`
  - `infra/parameters/staging.json`
  - `infra/parameters/production.json`
- Create a CI/CD pipeline definition (`azure-pipelines.yml` or `.github/workflows/deploy.yml`):
  - Stage 1: Run Bicep deployment for infrastructure
  - Stage 2: Install dependencies, build React frontend, build Express backend
  - Stage 3: Deploy combined output to Azure Web App
  - Stage 4: Run database migrations against Azure PostgreSQL

---

## 3. Consolidated Node.js Backend Architecture

- Create a `server/` directory at the project root containing the Express.js application
- Structure the server as follows:
  - `server/index.ts` -- Express app entry point, middleware registration, static file serving for the React SPA
  - `server/middleware/auth.ts` -- Entra ID JWT validation middleware using `@azure/identity` or `passport-azure-ad`
  - `server/middleware/authorize.ts` -- Role-based authorization middleware reading roles from Entra ID token claims
  - `server/middleware/auditLog.ts` -- Request-level audit logging middleware
  - `server/db/pool.ts` -- PostgreSQL connection pool (`pg` library) with SSL and Key Vault secret retrieval
  - `server/db/migrations/` -- Migration runner and consolidated migration files
  - `server/storage/blobService.ts` -- Azure Blob Storage helper (upload, delete, generate SAS tokens, get public URLs) using `@azure/storage-blob`
  - `server/routes/` -- Route modules grouped by domain (see Section 5)
  - `server/services/` -- Business logic services extracted from current edge functions
- Configure the Express app to:
  - Serve the React SPA static files from the Vite build output (`dist/`) for all non-API routes
  - Handle all `/api/*` routes through Express router
  - Return `index.html` for any unmatched GET requests (SPA client-side routing fallback)
- Add server dependencies to `package.json`:
  - `express` -- HTTP framework
  - `pg` -- PostgreSQL client
  - `@azure/identity` -- Azure credential management
  - `@azure/keyvault-secrets` -- Key Vault secret access
  - `@azure/storage-blob` -- Blob Storage SDK
  - `@azure/communication-email` -- Email sending (already integrated)
  - `passport` and `passport-azure-ad` -- Entra ID authentication
  - `helmet` -- Security headers
  - `cors` -- CORS management
  - `compression` -- Response compression
  - `morgan` -- HTTP request logging
  - `multer` -- File upload handling (multipart form data)
  - `xlsx` -- Excel export (move from client-side to server-side)
- Update `package.json` scripts:
  - `build:client` -- Vite build for React SPA
  - `build:server` -- TypeScript compilation for Express server
  - `build` -- Run both builds
  - `start` -- Start the Express server (production)
  - `dev` -- Concurrently run Vite dev server and Express dev server with hot reload

---

## 4. Entra ID Authentication Integration

### Entra ID App Registration Setup

- Register a single-page application + web API in Entra ID
- Configure redirect URIs for the production Web App URL and localhost for development
- Define three App Roles in the manifest: `User`, `Manager`, `Admin`
- Expose an API scope (e.g., `api://{client-id}/access`) for the backend to validate
- Assign existing users to the appropriate roles through the Enterprise Application blade in Azure Portal

### Backend (Express) Authentication

- Install and configure `passport-azure-ad` with `BearerStrategy` to validate incoming access tokens
- Extract user identity (object ID, email, display name) and role claims from the validated token
- Create middleware that maps Entra ID roles to the existing `UserRole` type (`User`, `Manager`, `Admin`)
- Apply authorization middleware on each route group to enforce role requirements
- On first authenticated request, auto-provision user record in `user_profiles` table if not already present (just-in-time provisioning)

### Frontend Authentication

- Install `@azure/msal-browser` and `@azure/msal-react` packages
- Create `src/lib/msalConfig.ts` with Entra ID client ID, authority, redirect URI, and required scopes
- Wrap the React app in `MsalProvider` in `main.tsx`
- Replace `src/components/AuthForm.tsx` (email/password form) with MSAL login flow:
  - Use `loginRedirect()` or `loginPopup()` for user authentication
  - Acquire access tokens silently with `acquireTokenSilent()` for API calls
- Update `src/lib/auth.ts`:
  - Replace `getUserProfile()` Supabase query with token claims parsing
  - Extract role from Entra ID token `roles` claim
  - Keep `hasPermission()`, `isAdmin()`, `isManager()`, `isUser()` functions but source role from MSAL account info
- Update `src/App.tsx`:
  - Replace `supabase.auth.getSession()` and `onAuthStateChange()` with MSAL account detection
  - Use `useIsAuthenticated()` and `useMsal()` hooks for session state
  - Redirect unauthenticated users to Entra ID login
- Update `src/lib/auditLog.ts`:
  - Populate audit user info from MSAL account (name, email, object ID) instead of Supabase user
- Create `src/lib/apiClient.ts` to replace `src/lib/supabase.ts`:
  - Attach Entra ID access token as Bearer header on all API requests
  - Handle 401 responses by triggering token refresh or re-login
  - Provide typed methods for GET, POST, PUT, DELETE against the Express API

---

## 5. API Route Design (Express Routes Replacing Supabase PostgREST and Edge Functions)

### Authentication Routes (`server/routes/auth.ts`)

- `GET /api/auth/me` -- Return current user profile from token claims and database, auto-provision if first login

### User Management Routes (`server/routes/users.ts`) -- Admin only

- `GET /api/users` -- List all users from `user_profiles` (replaces `supabase.from('user_profiles').select()`)
- `POST /api/users` -- Invite user via Microsoft Graph API to Entra ID, assign role, create `user_profiles` record (replaces `create-user` edge function)
- `PUT /api/users/:id` -- Update user role in both Entra ID and `user_profiles`
- `DELETE /api/users/:id` -- Remove user from Entra ID and delete from `user_profiles` (replaces `delete-user` edge function)
- `PUT /api/users/:id/password` -- No longer needed (passwords managed by Entra ID); remove or redirect to Entra ID password reset

### Job Sites Routes (`server/routes/jobSites.ts`)

- `GET /api/job-sites` -- List job sites with optional filters
- `POST /api/job-sites` -- Create job site
- `PUT /api/job-sites/:id` -- Update job site
- `DELETE /api/job-sites/:id` -- Delete job site

### Controllers and Zones Routes (`server/routes/controllers.ts`)

- `GET /api/controllers` -- List controllers (with zone children)
- `POST /api/controllers` -- Create controller
- `PUT /api/controllers/:id` -- Update controller
- `DELETE /api/controllers/:id` -- Delete controller
- `GET /api/zones` -- List zones by controller
- `POST /api/zones`, `PUT /api/zones/:id`, `DELETE /api/zones/:id` -- Zone CRUD

### Inspection Reports Routes (`server/routes/reports.ts`)

- `GET /api/reports` -- List reports with filters (status, job site, date range)
- `GET /api/reports/:id` -- Get full report with zone inspections, issues, double checks
- `POST /api/reports` -- Create draft report
- `PUT /api/reports/:id` -- Update draft (auto-save endpoint, replaces direct Supabase upsert)
- `DELETE /api/reports/:id` -- Delete draft report
- `POST /api/reports/:id/submit` -- Submit report for review
- `POST /api/reports/:id/approve` -- Manager approve
- `POST /api/reports/:id/reject` -- Manager reject with reason
- `POST /api/reports/:id/pdf` -- Generate and return PDF (replaces `generate-report-pdf` edge function)
- `POST /api/reports/:id/email` -- Send report via email (replaces `send-report-email` edge function)
- `GET /api/reports/:id/excel` -- Generate and return Excel export

### Zone Inspections and Issues Routes (`server/routes/inspections.ts`)

- `POST /api/zone-inspections` -- Save zone inspection data
- `PUT /api/zone-inspections/:id` -- Update zone inspection
- `POST /api/zone-issues` -- Create zone issue
- `PUT /api/zone-issues/:id`, `DELETE /api/zone-issues/:id` -- Issue CRUD
- `POST /api/double-checks`, `PUT /api/double-checks/:id`, `DELETE /api/double-checks/:id` -- Double check CRUD

### Water Meters Routes (`server/routes/waterMeters.ts`)

- Standard CRUD: `GET`, `POST`, `PUT`, `DELETE` on `/api/water-meters`

### Settings Routes (`server/routes/settings.ts`) -- Admin only

- `GET /api/settings/brand`, `PUT /api/settings/brand` -- Brand settings
- `GET /api/settings/report-statuses`, `POST /api/settings/report-statuses`, `PUT /api/settings/report-statuses/:id`, `DELETE /api/settings/report-statuses/:id` -- Report status configuration
- `GET /api/settings/work-codes`, `POST /api/settings/work-codes`, `PUT /api/settings/work-codes/:id`, `DELETE /api/settings/work-codes/:id` -- System work codes
- `GET /api/settings/zone-types`, CRUD operations -- Zone type configuration
- `GET /api/settings/controller-types`, CRUD operations -- Controller settings
- `GET /api/settings/app`, `PUT /api/settings/app` -- App settings (key-value pairs)

### Theme Routes (`server/routes/themes.ts`)

- `GET /api/themes` -- List all themes
- `POST /api/themes` -- Create custom theme
- `PUT /api/themes/:id` -- Update theme
- `DELETE /api/themes/:id` -- Delete custom theme

### Integrations Routes (`server/routes/integrations.ts`) -- Admin/Manager

- `POST /api/integrations/aspire/test` -- Test Aspire connection (replaces `aspire-proxy` action: test)
- `POST /api/integrations/aspire/sync` -- Sync work codes (replaces `aspire-proxy` action: sync)
- `GET /api/integrations/aspire/properties` -- Search Aspire properties (replaces `aspire-proxy` action: properties)
- `POST /api/integrations/aspire/backfill` -- Backfill property IDs (replaces `aspire-proxy` action: backfill-property-ids)
- `POST /api/integrations/geocode` -- Batch geocode properties (replaces `geocode-properties` edge function)
- `GET /api/integrations/aspire/settings`, `PUT /api/integrations/aspire/settings` -- Aspire credentials management

### File Upload Routes (`server/routes/uploads.ts`)

- `POST /api/uploads/:container` -- Upload file to specified Blob container (accepts multipart form data via multer)
- `DELETE /api/uploads/:container/*` -- Delete file from Blob container
- Returns the public Blob URL upon successful upload

### Audit and Feedback Routes (`server/routes/audit.ts`)

- `GET /api/audit-logs` -- List audit logs with pagination and filters (Admin only)
- `GET /api/feedback` -- List feedback items (Admin only)
- `POST /api/feedback` -- Submit feedback with screenshots
- `PUT /api/feedback/:id` -- Update feedback status (Admin only)

### Integration Logs Routes

- `GET /api/integration-logs` -- List integration logs (Admin only)

---

## 6. Database Migration (Supabase PostgreSQL to Azure PostgreSQL)

- Export the full schema using the 87 existing Supabase migration files as the source of truth
- Consolidate into a clean baseline schema, removing all Supabase-specific constructs:
  - Remove all references to `auth.uid()`, `auth.jwt()`, and the `auth` schema
  - Remove all Row-Level Security policies (authorization moves to Express middleware)
  - Remove all RLS `ENABLE` statements
  - Replace `auth.users` foreign key references with the `user_profiles` table (which becomes the authoritative user table)
- Modify the `user_profiles` table:
  - Add `entra_id` column (VARCHAR, unique) to store the Microsoft Entra ID object ID for each user
  - Add `display_name` column
  - Keep `email`, `role`, `preferred_locale`, `created_at`, `updated_at`
  - Remove dependency on `auth.users` -- `user_profiles.id` becomes a standalone UUID primary key
- Update all foreign key references across tables that currently point to `auth.users(id)` to point to `user_profiles(id)`
- Preserve all existing indexes, triggers (such as `updated_at` auto-update triggers), and database functions that are not Supabase-specific
- Remove Supabase Storage-related database objects (storage bucket policies are managed at the application level with Azure Blob Storage)
- Create a migration runner using `node-pg-migrate` or `knex` migrations, integrated into the Express server startup or CI/CD pipeline
- Set up a `server/db/migrations/` directory with the consolidated baseline and a migration runner script

---

## 7. Storage Migration (Supabase Storage to Azure Blob Storage)

- Create 8 Blob containers in the Azure Storage Account matching current buckets
- Configure CORS on the Storage Account to allow the Web App origin for browser-based uploads
- Set container public access level to "Blob" for read access on photos (matching current Supabase public bucket configuration)
- Write a one-time migration script that:
  - Lists all objects in each Supabase Storage bucket via the Supabase Storage API
  - Downloads each file
  - Uploads to the corresponding Azure Blob container preserving the path structure
  - Generates a URL mapping CSV (Supabase URL to Azure Blob URL)
- Run a database update script to replace all Supabase Storage URLs stored in database columns:
  - `controllers.photo_url`
  - `zones.photo_url`
  - `zone_inspections.photo_urls` (JSONB array)
  - `zone_issues.photo_urls` (JSONB array)
  - `double_checks.photo_url`
  - `water_meters.photo_url`
  - `user_profiles.photo_url`
  - `brand_settings.logo_url`
  - `feedback.screenshot_urls` (JSONB array)
  - Any `controller_inspections.photo_urls` references
- Update frontend `src/lib/photoUpload.ts`:
  - Replace Supabase Storage SDK calls with fetch requests to the new `/api/uploads/:container` endpoint
  - Update `getPublicUrl()` to construct Azure Blob URLs: `https://{storageAccount}.blob.core.windows.net/{container}/{path}`
  - Update `PHOTO_BUCKETS` constant to reflect Azure container names
- Update all components that handle photo display to use the new URL format

---

## 8. Frontend Refactoring

### New API Client (`src/lib/apiClient.ts`)

Create as the central replacement for `src/lib/supabase.ts`:
- Provide typed `get()`, `post()`, `put()`, `del()` methods targeting the Express API (`/api/*`)
- Automatically acquire and attach Entra ID access tokens via MSAL
- Handle token expiry, 401 responses, and re-authentication flows
- Include request/response error handling with typed error objects

### Files Requiring Supabase-to-API Migration

Replace all direct `supabase.from()` calls across the application with `apiClient` calls:

| File | Current Supabase Usage |
|------|----------------------|
| `src/App.tsx` | User profile fetch |
| `src/components/AuthForm.tsx` | Replaced entirely with MSAL login |
| `src/components/UserManagement.tsx` | User CRUD |
| `src/components/JobSitesManagement.tsx` | Job site CRUD |
| `src/components/ControllerSettings.tsx` | Controller/zone type management |
| `src/components/InspectionPage.tsx` | Draft save, zone inspections, issues |
| `src/components/ViewInspections.tsx` | Report listing |
| `src/components/InspectionReportWorkflow.tsx` | Report viewing |
| `src/components/ManagerReportReview.tsx` | Manager review actions |
| `src/components/BrandSettings.tsx` | Brand configuration |
| `src/components/ReportStatusSettings.tsx` | Status management |
| `src/components/JobCodesManagement.tsx` | Work code management |
| `src/components/ThemeManagement.tsx` | Theme CRUD |
| `src/components/IntegrationSettings.tsx` | Aspire settings |
| `src/components/FeedbackModal.tsx` | Feedback submission |
| `src/components/FeedbackManagement.tsx` | Feedback listing |
| `src/components/AuditLogViewer.tsx` | Audit log viewing |
| `src/services/inspectionService.ts` | Draft persistence |
| `src/services/themeService.ts` | Theme operations |
| `src/lib/auditLog.ts` | Audit log insertion |
| `src/lib/integrationLog.ts` | Integration log insertion |
| `src/lib/googleMaps.ts` | API key retrieval from app_settings |

### Edge Function Invocations to Replace

Replace all `supabase.functions.invoke()` calls with direct API calls:
- User creation/deletion/password calls route to `/api/users`
- Aspire proxy calls route to `/api/integrations/aspire/*`
- PDF generation routes to `/api/reports/:id/pdf`
- Email sending routes to `/api/reports/:id/email`
- Geocoding routes to `/api/integrations/geocode`

### Vite Configuration Updates

- Add a dev proxy to forward `/api/*` requests to the local Express server during development
- Replace environment variables: `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` become `VITE_API_BASE_URL` (empty string for same-origin in production), `VITE_ENTRA_CLIENT_ID`, `VITE_ENTRA_AUTHORITY`, `VITE_ENTRA_REDIRECT_URI`

---

## 9. Data Migration Execution

Create a migration script (`scripts/migrate-data.ts`) that executes the following steps in order:

1. Deploy Azure PostgreSQL and run the consolidated baseline schema
2. Export and import reference/configuration data: `report_statuses`, `zone_types`, `work_codes_system`, `work_code_types_system`, `work_code_translations`, `app_settings`, `brand_settings`, `app_themes`, `aspire_integrations`
3. Export Supabase Auth user records (ID, email, metadata) and create corresponding `user_profiles` records with `entra_id` initially null
4. Create corresponding Entra ID accounts for each user (via Microsoft Graph API) and update `user_profiles.entra_id` with the Entra object IDs
5. Assign Entra ID app roles (User, Manager, Admin) matching each user's current role
6. Import operational data: `job_sites`, `controllers`, `zones`, `double_checks`, `water_meters`
7. Import transaction data: `inspection_reports`, `zone_inspections`, `zone_issues`, `controller_inspections`, `doublecheck_inspections`
8. Import log/feedback data: `audit_logs`, `integration_logs`, `feedback`
9. Run the Supabase Storage to Azure Blob migration script
10. Run the database URL replacement script to update all photo/file URLs
11. Validate row counts and referential integrity

---

## 10. CI/CD Pipeline

Create a GitHub Actions workflow (`.github/workflows/deploy.yml`) or Azure DevOps pipeline:

### Build Stage
- Check out code
- Install Node.js 20
- `npm install`
- `npm run build:client` (Vite build to `dist/`)
- `npm run build:server` (TypeScript compile to `server/dist/`)

### Infrastructure Stage
- Run Bicep deployment with environment-specific parameters

### Database Stage
- Run pending migrations against Azure PostgreSQL

### Deploy Stage
- Package `dist/` (React SPA), `server/dist/` (Express), `node_modules/`, and `package.json`
- Deploy to Azure Web App using `azure/webapps-deploy` action
- Set startup command: `node server/dist/index.js`

### Smoke Test Stage
- Hit the health check endpoint (`GET /api/health`)
- Validate the SPA loads correctly

---

## 11. Testing and Validation

- Test Entra ID authentication flow: login, token acquisition, role-based access for all 3 roles
- Test all 13 application pages against the new Express API backend
- Validate the full inspection lifecycle: create draft, auto-save (5-second debounce hitting `/api/reports/:id`), submit, manager review, approve, PDF generation, email delivery
- Verify photo upload and retrieval for all 8 Blob containers
- Test Aspire CRM integration through the new `/api/integrations/aspire/*` routes
- Test Google Maps geocoding via `/api/integrations/geocode`
- Verify Azure Communication Services email delivery continues working (already Azure-native)
- Test i18n with both English and Spanish locales
- Validate audit logging captures all actions with correct Entra ID user info
- Test the theme system (built-in and custom themes)
- Perform load testing to validate PostgreSQL connection pooling and Express concurrency
- Verify Excel export functionality
- Test error handling: ErrorBoundary, auto bug reports, feedback submission

---

## 12. Cutover and Go-Live

- Schedule a maintenance window (recommend off-hours for the existing user base)
- Freeze the Bolt-hosted application (read-only or maintenance mode)
- Perform a final data sync from Supabase to Azure PostgreSQL
- Execute the final storage migration to capture any recent uploads
- Run the URL replacement script one final time
- Verify all Entra ID user accounts are provisioned with correct roles
- Update DNS or distribute the new Azure Web App URL
- Send onboarding communication to all users with:
  - New application URL
  - Instructions to sign in with their Microsoft/Entra ID credentials
  - Note that they no longer use email/password login (Entra ID handles authentication)
- Monitor Azure Application Insights for the first 48 hours
- Keep the Supabase instance available in read-only mode for 30 days as a safety net
- After validation period, decommission the Supabase project and Bolt hosting

---

## Summary

This plan consolidates the entire application into a single Azure Web App running an Express.js backend that serves both the REST API and the React SPA. This eliminates the need for a separate Azure Functions deployment, simplifying operations and reducing cold-start latency. Microsoft Entra ID replaces Supabase Auth, providing enterprise-grade identity management with SSO, MFA, and centralized user/role administration through the Azure Portal. The 7 Supabase Edge Functions become Express route handlers within the same Node.js process, reducing deployment complexity and enabling shared middleware for authentication, authorization, and audit logging. All infrastructure is defined in Bicep templates for repeatable, version-controlled deployments. The primary engineering effort centers on three areas: (1) building the Express API layer to replace Supabase PostgREST, (2) integrating MSAL for Entra ID authentication on the frontend, and (3) refactoring approximately 20 frontend files to use the new API client instead of the Supabase SDK.
