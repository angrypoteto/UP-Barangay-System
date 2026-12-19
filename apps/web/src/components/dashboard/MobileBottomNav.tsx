'use client';

import { usePathname } from 'next/navigation';
import Link from 'next/link';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import type { NavigationItem } from './DashboardSidebar';

interface MobileBottomNavProps {
  basePath: string;
  navigationItems: NavigationItem[];
  /** Max items to show (default 5) */
  maxItems?: number;
}

export default function MobileBottomNav({
  basePath,
  navigationItems,
  maxItems = 5,
}: MobileBottomNavProps) {
  const pathname = usePathname();

  const isActive = (path: string) => {
    if (path === basePath) {
      return pathname === basePath;
    }
    return pathname.startsWith(path);
  };

  // Show only the first N items in the bottom nav
  const visibleItems = navigationItems.slice(0, maxItems);

  return (
    <Box
      sx={{
        display: { xs: 'flex', md: 'none' },
        position: 'fixed',
        bottom: 0,
        left: 0,
        right: 0,
        zIndex: 1000,
        bgcolor: 'rgba(0, 0, 0, 0.95)',
        backdropFilter: 'blur(12px)',
        borderTop: '1px solid #2f3336',
        justifyContent: 'space-around',
        alignItems: 'center',
        py: 0.5,
        // Safe area for iPhones with home bar
        pb: 'max(8px, env(safe-area-inset-bottom))',
      }}
    >
      {visibleItems.map((item) => {
        const active = isActive(item.path);
        const IconComponent = active ? item.activeIcon : item.icon;

        return (
          <Box
            key={item.path}
            component={Link}
            href={item.path}
            aria-label={item.label}
            aria-current={active ? 'page' : undefined}
            sx={{
              textDecoration: 'none',
              '&:focus-visible': {
                outline: '2px solid #1d9bf0',
                outlineOffset: '-2px',
                borderRadius: '4px',
              },
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              flex: 1,
              py: 1,
              cursor: 'pointer',
              color: active ? '#e7e9ea' : '#71767b',
              transition: 'color 0.2s',
              '&:active': {
                transform: 'scale(0.9)',
              },
            }}
          >
            <IconComponent sx={{ fontSize: 24 }} />
            <Typography
              sx={{
                fontSize: '0.625rem',
                fontWeight: active ? 700 : 400,
                mt: 0.25,
              }}
            >
              {item.label}
            </Typography>
          </Box>
        );
      })}
    </Box>
  );
}
