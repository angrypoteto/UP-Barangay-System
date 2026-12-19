'use client';

import { createTheme } from '@mui/material/styles';

/**
 * Dark theme for all dashboard layouts (admin, moderator, user).
 * Uses the exact same hex values that were previously hardcoded,
 * now centralized as MUI palette tokens for consistency.
 */
const dashboardTheme = createTheme({
  palette: {
    mode: 'light',
    primary: {
      main: '#7B1113',     // UP Maroon — buttons, active indicators, role badge
      light: '#9B1315',    // Hover state
      dark: '#570C0D',
      contrastText: '#FFFFFF',
    },
    secondary: {
      main: '#228B22',     // Forest Green accent
      light: '#4CAF50',
      dark: '#1B5E20',
      contrastText: '#FFFFFF',
    },
    background: {
      default: '#FAFAFA',  // Light page background
      paper: '#FFFFFF',    // Card/elevated surfaces
    },
    text: {
      primary: '#1A1A1A',  // Main text
      secondary: '#666666', // Muted text, timestamps, handles
    },
    divider: '#E0E0E0',    // Borders, separators
    error: {
      main: '#F4212E',
    },
    success: {
      main: '#4CAF50',
    },
    warning: {
      main: '#FF9800',
    },
    info: {
      main: '#2196F3',
    },
    action: {
      hover: 'rgba(0, 0, 0, 0.04)',        // List item hover
      selected: 'rgba(0, 0, 0, 0.08)',     // Active state bg
    },
  },
  typography: {
    fontFamily: [
      'Inter',
      '-apple-system',
      'BlinkMacSystemFont',
      '"Segoe UI"',
      'Roboto',
      '"Helvetica Neue"',
      'Arial',
      'sans-serif',
    ].join(','),
    button: {
      textTransform: 'none',
      fontWeight: 600,
    },
  },
  shape: {
    borderRadius: 8,
  },
  components: {
    MuiMenu: {
      styleOverrides: {
        paper: {
          backgroundColor: '#FFFFFF',
          border: '1px solid #E0E0E0',
          borderRadius: 12,
          minWidth: 250,
          boxShadow: '0 4px 20px rgba(0,0,0,0.1)',
        },
      },
    },
    MuiMenuItem: {
      styleOverrides: {
        root: {
          paddingTop: 12,
          paddingBottom: 12,
          '&:hover': {
            backgroundColor: 'rgba(0, 0, 0, 0.04)',
          },
        },
      },
    },
    MuiListItemButton: {
      styleOverrides: {
        root: {
          borderRadius: 30,
          paddingTop: 12,
          paddingBottom: 12,
          paddingLeft: 12,
          paddingRight: 12,
          '&:hover': {
            backgroundColor: 'rgba(231, 233, 234, 0.1)',
          },
        },
      },
    },
  },
});

export default dashboardTheme;

// Shared dashboard style constants
export const SIDEBAR_WIDTH = 275;

export const dashboardColors = {
  // Status colors
  status: {
    open: { bg: 'rgba(33, 150, 243, 0.15)', text: '#2196F3' },
    in_progress: { bg: 'rgba(255, 152, 0, 0.15)', text: '#FF9800' },
    resolved: { bg: 'rgba(76, 175, 80, 0.15)', text: '#4CAF50' },
    closed: { bg: 'rgba(113, 118, 123, 0.15)', text: '#71767b' },
  },
  // Priority colors
  priority: {
    urgent: { bg: 'rgba(244, 67, 54, 0.15)', text: '#F44336' },
    high: { bg: 'rgba(255, 87, 34, 0.15)', text: '#FF5722' },
    medium: { bg: 'rgba(255, 193, 7, 0.15)', text: '#FFC107' },
    low: { bg: 'rgba(76, 175, 80, 0.15)', text: '#4CAF50' },
  },
  // Role badge colors
  roles: {
    admin: { bg: 'rgba(123, 17, 19, 0.2)', text: '#7B1113' },
    moderator: { bg: 'rgba(29, 155, 240, 0.15)', text: '#1d9bf0' },
    user: { bg: 'rgba(34, 139, 34, 0.2)', text: '#228B22' },
  },
} as const;
