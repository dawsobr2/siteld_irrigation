import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { supabase } from './lib/supabase';
import { AuthForm } from './components/AuthForm';
import { Layout } from './components/Layout';
import { JobSiteSelector } from './components/JobSiteSelector';
import { InspectionReportWorkflow } from './components/InspectionReportWorkflow';
import { ViewInspections } from './components/ViewInspections';
import { InspectionReportViewer } from './components/InspectionReportViewer';
import { ManagerReportReview } from './components/ManagerReportReview';
import { JobSitesManagement } from './components/JobSitesManagement';
import { UserManagement } from './components/UserManagement';
import { ReportStatusSettings } from './components/ReportStatusSettings';
import { JobCodesManagement } from './components/JobCodesManagement';
import { ControllerSettings } from './components/ControllerSettings';
import { IntegrationSettings } from './components/IntegrationSettings';
import { FeedbackManagement } from './components/FeedbackManagement';
import { FeedbackModal } from './components/FeedbackModal';
import { ErrorBoundary } from './components/ErrorBoundary';
import { UnauthorizedAccess } from './components/UnauthorizedAccess';
import { AuditLogViewer } from './components/AuditLogViewer';
import { EventLogViewer } from './components/EventLogViewer';
import { ThemeManagement } from './components/ThemeManagement';
import { getUserProfile, UserRole, hasPermission } from './lib/auth';
import { setAuditUser } from './lib/auditLog';
import { setEventUser, logEvent, EVENT_SEVERITIES, EVENT_CATEGORIES } from './lib/eventLog';
import { User } from '@supabase/supabase-js';

interface JobSiteSelection {
  jobSiteId: string;
  jobSiteName: string;
  reportId?: string;
}

type Page = 'start-inspection' | 'view-inspections' | 'inspection-form' | 'view-report' | 'review-report' | 'job-sites' | 'user-management' | 'report-status' | 'job-codes' | 'controller-settings' | 'integrations' | 'feedback-management' | 'audit-log' | 'event-log' | 'theme-management';

function App() {
  const { t, i18n } = useTranslation('common');
  const [user, setUser] = useState<User | null>(null);
  const [userRole, setUserRole] = useState<UserRole | null>(null);
  const [loading, setLoading] = useState(true);
  const [currentPage, setCurrentPage] = useState<Page>('start-inspection');
  const [selectedJobSite, setSelectedJobSite] = useState<JobSiteSelection | null>(null);
  const [selectedReportId, setSelectedReportId] = useState<string | null>(null);
  const [isFeedbackOpen, setIsFeedbackOpen] = useState(false);

  useEffect(() => {
    const initAuth = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      setUser(session?.user ?? null);

      if (session?.user) {
        const profile = await getUserProfile();
        console.log('User profile loaded:', profile);
        setUserRole(profile?.role || null);
        const userCtx = profile ? { id: profile.id, email: profile.email, role: profile.role } : null;
        setAuditUser(userCtx);
        setEventUser(userCtx);

        if (profile && (profile as any).preferred_locale) {
          await i18n.changeLanguage((profile as any).preferred_locale);
        }
      }

      setLoading(false);
    };

    initAuth();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      (async () => {
        setUser(session?.user ?? null);

        if (session?.user) {
          const profile = await getUserProfile();
          setUserRole(profile?.role || null);
          const userCtx = profile ? { id: profile.id, email: profile.email, role: profile.role } : null;
          setAuditUser(userCtx);
          setEventUser(userCtx);
        } else {
          setUserRole(null);
          setAuditUser(null);
          setEventUser(null);
        }
      })();
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    const handleOffline = () => {
      logEvent({
        severity: EVENT_SEVERITIES.WARNING,
        category: EVENT_CATEGORIES.NETWORK_ERROR,
        message: 'Browser went offline',
      });
    };
    const handleOnline = () => {
      logEvent({
        severity: EVENT_SEVERITIES.INFO,
        category: EVENT_CATEGORIES.NETWORK_ERROR,
        message: 'Browser came back online',
      });
    };
    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, []);

  const handleNavigate = (page: Page) => {
    setCurrentPage(page);
    if (page === 'start-inspection') {
      setSelectedJobSite(null);
    }
  };

  const handleStartInspection = (jobSiteId: string, jobSiteName: string) => {
    setSelectedJobSite({ jobSiteId, jobSiteName });
    setCurrentPage('inspection-form');
  };

  const handleBackToSetup = () => {
    const wasEditing = selectedJobSite?.reportId;
    setSelectedJobSite(null);
    setCurrentPage(wasEditing ? 'view-inspections' : 'start-inspection');
  };

  const handleViewReport = (reportId: string) => {
    setSelectedReportId(reportId);
    setCurrentPage('view-report');
  };

  const handleBackToReportsList = () => {
    setSelectedReportId(null);
    setCurrentPage('view-inspections');
  };

  const handleReviewReport = (reportId: string) => {
    setSelectedReportId(reportId);
    setCurrentPage('review-report');
  };

  const handleEditReport = async (reportId: string) => {
    try {
      const { data: report, error } = await supabase
        .from('inspection_reports')
        .select('job_site_id, job_site_name')
        .eq('id', reportId)
        .maybeSingle();

      if (error) throw error;
      if (!report) throw new Error('Report not found');

      setSelectedJobSite({
        jobSiteId: report.job_site_id,
        jobSiteName: report.job_site_name,
        reportId: reportId
      });
      setCurrentPage('inspection-form');
    } catch (error) {
      console.error('Error loading report for editing:', error);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center">
        <p className="text-gray-600">{t('status.loading')}</p>
      </div>
    );
  }

  if (!user) {
    return <AuthForm onAuthSuccess={() => {}} />;
  }

  const renderPage = () => {
    switch (currentPage) {
      case 'start-inspection':
        if (!hasPermission(userRole, 'User')) {
          return <UnauthorizedAccess requiredRole="User" />;
        }
        return <JobSiteSelector onSelectJobSite={handleStartInspection} />;

      case 'view-inspections':
        if (!hasPermission(userRole, 'User')) {
          return <UnauthorizedAccess requiredRole="User" />;
        }
        return <ViewInspections onViewReport={handleViewReport} onEditReport={handleEditReport} onReviewReport={handleReviewReport} />;

      case 'inspection-form':
        if (!hasPermission(userRole, 'User')) {
          return <UnauthorizedAccess requiredRole="User" />;
        }
        return selectedJobSite ? (
          <InspectionReportWorkflow
            jobSiteId={selectedJobSite.jobSiteId}
            jobSiteName={selectedJobSite.jobSiteName}
            reportId={selectedJobSite.reportId}
            onBack={handleBackToSetup}
          />
        ) : null;

      case 'view-report':
        if (!hasPermission(userRole, 'User')) {
          return <UnauthorizedAccess requiredRole="User" />;
        }
        return selectedReportId ? (
          <InspectionReportViewer
            reportId={selectedReportId}
            onBack={handleBackToReportsList}
          />
        ) : null;

      case 'review-report':
        if (!hasPermission(userRole, 'Manager')) {
          return <UnauthorizedAccess requiredRole="Manager" />;
        }
        return selectedReportId ? (
          <ManagerReportReview
            reportId={selectedReportId}
            onBack={handleBackToReportsList}
          />
        ) : null;

      case 'job-sites':
        if (!hasPermission(userRole, 'Admin')) {
          return <UnauthorizedAccess requiredRole="Admin" />;
        }
        return <JobSitesManagement />;

      case 'user-management':
        if (!hasPermission(userRole, 'Admin')) {
          return <UnauthorizedAccess requiredRole="Admin" />;
        }
        return <UserManagement />;

      case 'report-status':
        if (!hasPermission(userRole, 'Admin')) {
          return <UnauthorizedAccess requiredRole="Admin" />;
        }
        return <ReportStatusSettings />;

      case 'job-codes':
        if (!hasPermission(userRole, 'Admin')) {
          return <UnauthorizedAccess requiredRole="Admin" />;
        }
        return <JobCodesManagement />;

      case 'controller-settings':
        if (!hasPermission(userRole, 'Admin')) {
          return <UnauthorizedAccess requiredRole="Admin" />;
        }
        return <ControllerSettings />;

      case 'integrations':
        if (!hasPermission(userRole, 'Admin')) {
          return <UnauthorizedAccess requiredRole="Admin" />;
        }
        return <IntegrationSettings />;

      case 'feedback-management':
        if (!hasPermission(userRole, 'Admin')) {
          return <UnauthorizedAccess requiredRole="Admin" />;
        }
        return <FeedbackManagement />;

      case 'audit-log':
        if (!hasPermission(userRole, 'Admin')) {
          return <UnauthorizedAccess requiredRole="Admin" />;
        }
        return <AuditLogViewer />;

      case 'event-log':
        if (!hasPermission(userRole, 'Admin')) {
          return <UnauthorizedAccess requiredRole="Admin" />;
        }
        return <EventLogViewer />;

      case 'theme-management':
        if (!hasPermission(userRole, 'Admin')) {
          return <UnauthorizedAccess requiredRole="Admin" />;
        }
        return <ThemeManagement />;

      default:
        return <JobSiteSelector onSelectJobSite={handleStartInspection} />;
    }
  };

  return (
    <ErrorBoundary currentPage={currentPage}>
      <Layout
        userEmail={user?.email}
        userRole={userRole}
        currentPage={currentPage}
        onNavigate={handleNavigate}
        onOpenFeedback={() => setIsFeedbackOpen(true)}
      >
        {renderPage()}
      </Layout>
      <FeedbackModal
        isOpen={isFeedbackOpen}
        onClose={() => setIsFeedbackOpen(false)}
        currentPage={currentPage}
      />
    </ErrorBoundary>
  );
}

export default App;
