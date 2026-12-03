import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/context/AuthContext';
import { AppLayout } from '@/components/layout/AppLayout';
import { LoginPage } from '@/pages/LoginPage';
import { SignupPage } from '@/pages/SignupPage';
import { DiscoverProjectsPage } from '@/pages/DiscoverProjectsPage';
import { ApplicationsPage } from '@/pages/ApplicationsPage';
import { WorkspacePage } from '@/pages/WorkspacePage';
import { AdminPage } from '@/pages/AdminPage';
import { NotFoundPage } from '@/pages/NotFoundPage';

// '/ecell-private' (from vite `base: '/ecell-private/'`), or '' when base is '/'
const BASE = import.meta.env.BASE_URL.replace(/\/$/, '');

// Browser pathname -> app route ('/ecell-private/discover' -> '/discover')
const stripBase = (pathname: string): string => {
  let p = pathname;
  if (BASE && (p === BASE || p.startsWith(BASE + '/'))) {
    p = p.slice(BASE.length);
  }
  if (!p.startsWith('/')) p = '/' + p;
  if (p.length > 1 && p.endsWith('/')) p = p.slice(0, -1);
  return p;
};

// App route -> browser URL ('/discover' -> '/ecell-private/discover')
const withBase = (path: string): string => BASE + path;

export const AppRoutes: React.FC = () => {
  const { user, isAuthenticated } = useAuth();

  // Internal path state supporting browser history
  const [currentPath, setCurrentPath] = useState<string>(() => {
    const p = stripBase(window.location.pathname);
    if (p && p !== '/') return p;
    // Default route based on authentication
    return user ? (user.role === 'admin' ? '/admin' : '/discover') : '/login';
  });

  const navigate = useCallback((path: string) => {
    if (path === currentPath) return;
    setCurrentPath(path);
    window.history.pushState(null, '', withBase(path));
    window.scrollTo(0, 0);
  }, [currentPath]);

  useEffect(() => {
    const handlePopState = () => {
      setCurrentPath(stripBase(window.location.pathname));
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  // Update default route when user logs in/out or switches persona
  useEffect(() => {
    if (!isAuthenticated) {
      if (currentPath !== '/login' && currentPath !== '/signup') {
        navigate('/login');
      }
    } else {
      if (currentPath === '/login' || currentPath === '/') {
        navigate(user?.role === 'admin' ? '/admin' : '/discover');
      }
    }
  }, [currentPath, isAuthenticated, user?.role, navigate]);

  // Auth Guard
  if (!isAuthenticated) {
    if (currentPath === '/signup') {
      return (
        <SignupPage
          onSuccess={() => navigate('/discover')}
          onGoToLogin={() => navigate('/login')}
        />
      );
    }
    return (
      <LoginPage
        onSuccess={(role) => {
          navigate(role === 'admin' ? '/admin' : '/discover');
        }}
        onGoToSignup={() => navigate('/signup')}
      />
    );
  }

  const isAdmin = user?.role === 'admin';

  // Role Guard: Student cannot access Admin URLs, Admin routes to Admin suite
  if (currentPath.startsWith('/admin') && !isAdmin) {
    return (
      <AppLayout currentPath="/discover" onNavigate={navigate}>
        <DiscoverProjectsPage onOpenWorkspace={(id) => navigate(`/workspace/${id}`)} />
      </AppLayout>
    );
  }

  if ((currentPath === '/applications' || currentPath.startsWith('/workspace')) && isAdmin) {
    return (
      <AppLayout currentPath="/admin" onNavigate={navigate}>
        <AdminPage
          currentTab="projects"
          onTabChange={(tab) => navigate(`/admin/${tab}`)}
        />
      </AppLayout>
    );
  }

  // Routing View Resolution
  const renderContent = () => {
    if (currentPath === '/discover') {
      return <DiscoverProjectsPage onOpenWorkspace={(id) => navigate(`/workspace/${id}`)} />;
    }

    if (currentPath === '/applications') {
      return (
        <ApplicationsPage
          onNavigateToDiscover={() => navigate('/discover')}
          onOpenWorkspace={(id) => navigate(`/workspace/${id}`)}
        />
      );
    }

    if (currentPath.startsWith('/workspace')) {
      const parts = currentPath.split('/');
      const projectId = parts[2];
      return (
        <WorkspacePage
          initialProjectId={projectId}
          onNavigateToDiscover={() => navigate('/discover')}
        />
      );
    }

    if (currentPath === '/admin' || currentPath.startsWith('/admin/')) {
      let tab: 'projects' | 'applications' | 'roles' | 'analytics' = 'projects';
      if (currentPath.includes('/applications')) tab = 'applications';
      else if (currentPath.includes('/roles')) tab = 'roles';
      else if (currentPath.includes('/analytics')) tab = 'analytics';

      return (
        <AdminPage
          currentTab={tab}
          onTabChange={(newTab) => navigate(`/admin/${newTab}`)}
        />
      );
    }

    return <NotFoundPage onNavigate={navigate} />;
  };

  return (
    <AppLayout currentPath={currentPath} onNavigate={navigate}>
      {renderContent()}
    </AppLayout>
  );
};