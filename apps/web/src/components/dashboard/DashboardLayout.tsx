'use client';

import { usePathname } from 'next/navigation';
import Box from '@mui/material/Box';
import { ThemeProvider } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';
import dashboardTheme from '@/theme/dashboardTheme';
import DashboardSidebar from './DashboardSidebar';
import MobileBottomNav from './MobileBottomNav';
import type { DashboardSidebarProps } from './DashboardSidebar';
import { useDocumentTitle } from '@/hooks/useDocumentTitle';

interface DashboardLayoutProps extends DashboardSidebarProps {
  children: React.ReactNode;
  /** Optional right sidebar content (used by user dashboard) */
  rightSidebar?: React.ReactNode;
  /** Max container width (default 3840) */
  maxWidth?: number;
}

export default function DashboardLayout({
  children,
  rightSidebar,
  maxWidth = 3840,
  ...sidebarProps
}: DashboardLayoutProps) {
  const pathname = usePathname();

  // Every dashboard page renders through here, so one lookup names them all.
  const active = [...sidebarProps.navigationItems, ...(sidebarProps.moreMenuItems ?? [])]
    .filter(
      (item): item is typeof item & { path: string } =>
        typeof item.path === 'string' &&
        (pathname === item.path || pathname.startsWith(item.path + '/'))
    )
    // Longest match wins, so /admin_dashboard/users beats /admin_dashboard.
    .sort((a, b) => b.path.length - a.path.length)[0];

  useDocumentTitle(active?.label ?? null);

  return (
    <ThemeProvider theme={dashboardTheme}>
      <CssBaseline />
      <Box
        sx={{
          minHeight: '100vh',
          width: '100%',
          bgcolor: 'background.default',
          color: 'text.primary',
        }}
      >
        {/* Centered Container */}
        <Box
          sx={{
            width: '100%',
            maxWidth,
            mx: 'auto',
            display: 'flex',
          }}
        >
          {/* Left Sidebar */}
          <DashboardSidebar {...sidebarProps} />

          {/* Main Content */}
          <Box
            component="main"
            sx={{
              flex: 1,
              minHeight: '100vh',
              minWidth: 0,
              pt: 0,
              // Add margin for right sidebar when present
              ...(rightSidebar
                ? {
                    ml: 4,
                  }
                : {}),
              // On mobile, add bottom padding for bottom nav
              pb: { xs: 8, md: 0 },
            }}
          >
            {children}
          </Box>

          {/* Optional Right Sidebar */}
          {rightSidebar && (
            <Box
              sx={{
                width: 350,
                flexShrink: 0,
                display: { xs: 'none', lg: 'block' },
                position: 'sticky',
                top: 0,
                height: '100vh',
                overflowY: 'auto',
                px: 2,
                pb: 2,
                pt: 0,
                '&::-webkit-scrollbar': {
                  width: '4px',
                },
                '&::-webkit-scrollbar-thumb': {
                  bgcolor: 'divider',
                  borderRadius: '4px',
                },
              }}
            >
              {rightSidebar}
            </Box>
          )}
        </Box>

        {/* Mobile Bottom Navigation */}
        <MobileBottomNav
          basePath={sidebarProps.basePath}
          navigationItems={sidebarProps.navigationItems}
        />
      </Box>
    </ThemeProvider>
  );
}
