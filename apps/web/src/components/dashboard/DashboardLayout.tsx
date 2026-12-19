'use client';

import Box from '@mui/material/Box';
import { ThemeProvider } from '@mui/material/styles';
import CssBaseline from '@mui/material/CssBaseline';
import dashboardTheme from '@/theme/dashboardTheme';
import DashboardSidebar from './DashboardSidebar';
import MobileBottomNav from './MobileBottomNav';
import type { DashboardSidebarProps } from './DashboardSidebar';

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
  return (
    <ThemeProvider theme={dashboardTheme}>
      <CssBaseline />
      <Box
        sx={{
          minHeight: '100vh',
          width: '100%',
          bgcolor: '#000',
          color: '#e7e9ea',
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
              pt: 3,
              // Add padding for right sidebar border when present
              ...(rightSidebar
                ? {
                    borderRight: '1px solid #2f3336',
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
                p: 2,
                pt: 3,
                '&::-webkit-scrollbar': {
                  width: '4px',
                },
                '&::-webkit-scrollbar-thumb': {
                  bgcolor: '#2f3336',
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
