'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter, usePathname } from 'next/navigation';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import Avatar from '@mui/material/Avatar';
import List from '@mui/material/List';
import ListItem from '@mui/material/ListItem';
import ListItemButton from '@mui/material/ListItemButton';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import Badge from '@mui/material/Badge';
import LogoutIcon from '@mui/icons-material/Logout';
import MoreHorizIcon from '@mui/icons-material/MoreHoriz';
import { SIDEBAR_WIDTH } from '@/theme/dashboardTheme';
import { createClient } from '@/lib/supabase/client';

// ============================================================
// Types
// ============================================================

export interface NavigationItem {
  label: string;
  path: string;
  icon: React.ElementType;
  activeIcon: React.ElementType;
  badge?: number;
}

export interface MoreMenuItem {
  label: string;
  icon: React.ElementType;
  path?: string;
  onClick?: () => void;
}

export interface RoleBadge {
  label: string;
  color: string;
  bgColor: string;
  icon: React.ElementType;
}

export interface DashboardSidebarProps {
  basePath: string;
  navigationItems: NavigationItem[];
  roleBadge?: RoleBadge;
  userName: string;
  userHandle: string;
  avatarLetter: string;
  avatarColor: string;
  moreMenuItems?: MoreMenuItem[];
  badgeColor?: string;
}

// ============================================================
// Component
// ============================================================

export default function DashboardSidebar({
  basePath,
  navigationItems,
  roleBadge,
  userName,
  userHandle,
  avatarLetter,
  avatarColor,
  moreMenuItems = [],
  badgeColor = '#7B1113',
}: DashboardSidebarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);
  const [moreAnchorEl, setMoreAnchorEl] = useState<null | HTMLElement>(null);

  const handleMenuOpen = (event: React.MouseEvent<HTMLElement>) => {
    setAnchorEl(event.currentTarget);
  };

  const handleMenuClose = () => {
    setAnchorEl(null);
  };

  const handleMoreMenuOpen = (event: React.MouseEvent<HTMLElement>) => {
    setMoreAnchorEl(event.currentTarget);
  };

  const handleMoreMenuClose = () => {
    setMoreAnchorEl(null);
  };

  const handleLogout = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push('/login');
  };

  const isActive = (path: string) => {
    if (path === basePath) {
      return pathname === basePath;
    }
    return pathname.startsWith(path);
  };

  return (
    <>
      <Box
        sx={{
          width: SIDEBAR_WIDTH,
          flexShrink: 0,
          position: 'sticky',
          top: 0,
          height: '100vh',
          display: { xs: 'none', md: 'flex' },
          flexDirection: 'column',
          borderRight: '1px solid rgba(0, 0, 0, 0.12)',
          px: 1,
        }}
      >
        {/* Logo */}
        <Box
          onClick={() => router.push(basePath)}
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 1.5,
            pl: 1,
            pr: 1.5,
            height: 64,
            cursor: 'pointer',
            borderRadius: 7.5,
            '&:hover': {
              bgcolor: 'rgba(123, 17, 19, 0.1)',
            },
          }}
        >
          <Box
            component="img"
            src="/images/logo.jpg"
            alt="Barangay U.P. Campus"
            sx={{
              width: 40,
              height: 40,
              borderRadius: '50%',
              objectFit: 'cover',
            }}
          />
          <Typography
            sx={{
              fontWeight: 700,
              fontSize: '1rem',
              color: 'text.primary',
              whiteSpace: 'nowrap',
            }}
          >
            Barangay U.P. Campus
          </Typography>
        </Box>

        {/* Role Badge */}
        {roleBadge && (
          <Box sx={{ px: 1.5, mb: 2 }}>
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: 1,
                bgcolor: roleBadge.bgColor,
                borderRadius: 2,
                px: 1.5,
                py: 0.75,
              }}
            >
              <roleBadge.icon sx={{ color: roleBadge.color, fontSize: 20 }} />
              <Typography
                sx={{
                  color: roleBadge.color,
                  fontWeight: 600,
                  fontSize: '0.875rem',
                }}
              >
                {roleBadge.label}
              </Typography>
            </Box>
          </Box>
        )}

        {/* Navigation */}
        <List sx={{ flex: 1, py: 0, overflowY: 'auto', '&::-webkit-scrollbar': { display: 'none' }, msOverflowStyle: 'none', scrollbarWidth: 'none' }}>
          {navigationItems.map((item) => {
            const active = isActive(item.path);
            const IconComponent = active ? item.activeIcon : item.icon;

            return (
              <ListItem key={item.path} disablePadding sx={{ mb: 0.5 }}>
                <ListItemButton
                  component={Link}
                  href={item.path}
                  prefetch
                  sx={{
                    borderRadius: 7.5,
                    py: 1.5,
                    px: 1.5,
                    '&:hover': {
                      bgcolor: 'rgba(231, 233, 234, 0.1)',
                    },
                  }}
                >
                  <ListItemIcon sx={{ minWidth: 40 }}>
                    {item.badge ? (
                      <Badge
                        badgeContent={item.badge}
                        color="error"
                        sx={{
                          '& .MuiBadge-badge': {
                            bgcolor: badgeColor,
                            color: '#fff',
                            fontSize: '0.7rem',
                            minWidth: 18,
                            height: 18,
                          },
                        }}
                      >
                        <IconComponent
                          sx={{
                            fontSize: 26,
                            color: 'text.primary',
                          }}
                        />
                      </Badge>
                    ) : (
                      <IconComponent
                        sx={{
                          fontSize: 26,
                          color: 'text.primary',
                        }}
                      />
                    )}
                  </ListItemIcon>
                  <ListItemText
                    primary={item.label}
                    primaryTypographyProps={{
                      sx: {
                        fontSize: '1.188rem',
                        fontWeight: active ? 700 : 400,
                        color: 'text.primary',
                      },
                    }}
                  />
                </ListItemButton>
              </ListItem>
            );
          })}

          {/* More Menu Button */}
          {moreMenuItems.length > 0 && (
            <ListItem disablePadding sx={{ mb: 0.5 }}>
              <ListItemButton
                onClick={handleMoreMenuOpen}
                sx={{
                  borderRadius: 7.5,
                  py: 1.5,
                  px: 1.5,
                  '&:hover': {
                    bgcolor: 'rgba(231, 233, 234, 0.1)',
                  },
                }}
              >
                <ListItemIcon sx={{ minWidth: 40 }}>
                  <MoreHorizIcon sx={{ fontSize: 26, color: 'text.primary' }} />
                </ListItemIcon>
                <ListItemText
                  primary="More"
                  primaryTypographyProps={{
                    sx: {
                      fontSize: '1.188rem',
                      fontWeight: 400,
                      color: 'text.primary',
                    },
                  }}
                />
              </ListItemButton>
            </ListItem>
          )}
        </List>

        {/* User Profile */}
        <Box
          onClick={handleMenuOpen}
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 1.5,
            p: 1.5,
            mb: 1.5,
            borderRadius: 7.5,
            cursor: 'pointer',
            '&:hover': {
              bgcolor: 'rgba(231, 233, 234, 0.1)',
            },
          }}
        >
          <Avatar
            sx={{
              width: 40,
              height: 40,
              bgcolor: avatarColor,
              fontSize: '1rem',
              fontWeight: 600,
            }}
          >
            {avatarLetter}
          </Avatar>
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography
              sx={{
                fontWeight: 700,
                fontSize: '0.9375rem',
                color: 'text.primary',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {userName}
            </Typography>
            <Typography
              sx={{
                fontSize: '0.9375rem',
                color: 'text.secondary',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              @{userHandle}
            </Typography>
          </Box>
          <MoreHorizIcon sx={{ color: 'text.primary' }} />
        </Box>

        {/* Account Menu */}
        <Menu
          anchorEl={anchorEl}
          open={Boolean(anchorEl)}
          onClose={handleMenuClose}
          anchorOrigin={{
            vertical: 'top',
            horizontal: 'center',
          }}
          transformOrigin={{
            vertical: 'bottom',
            horizontal: 'center',
          }}
          PaperProps={{
            sx: {
              bgcolor: 'background.default',
              border: 1, borderColor: 'divider',
              borderRadius: 3,
              minWidth: 250,
              boxShadow: '0 0 15px rgba(255,255,255,0.2)',
            },
          }}
        >
          <MenuItem
            onClick={() => {
              handleMenuClose();
              handleLogout();
            }}
            sx={{
              py: 1.5,
              '&:hover': { bgcolor: 'rgba(231, 233, 234, 0.1)' },
            }}
          >
            <ListItemIcon>
              <LogoutIcon sx={{ color: '#F4212E' }} />
            </ListItemIcon>
            <Typography sx={{ color: '#F4212E' }}>
              Log out @{userHandle}
            </Typography>
          </MenuItem>
        </Menu>
      </Box>

      {/* More Menu - Outside sidebar for proper positioning */}
      {moreMenuItems.length > 0 && (
        <Menu
          anchorEl={moreAnchorEl}
          open={Boolean(moreAnchorEl)}
          onClose={handleMoreMenuClose}
          anchorOrigin={{
            vertical: 'top',
            horizontal: 'left',
          }}
          transformOrigin={{
            vertical: 'bottom',
            horizontal: 'left',
          }}
          PaperProps={{
            sx: {
              bgcolor: 'background.default',
              border: 1, borderColor: 'divider',
              borderRadius: 3,
              minWidth: 250,
              boxShadow: '0 0 15px rgba(255,255,255,0.2)',
            },
          }}
        >
          {moreMenuItems.map((item) => (
            <MenuItem
              key={item.label}
              onClick={() => {
                handleMoreMenuClose();
                if (item.path) {
                  router.push(item.path);
                }
                if (item.onClick) {
                  item.onClick();
                }
              }}
              sx={{
                py: 1.5,
                '&:hover': { bgcolor: 'rgba(231, 233, 234, 0.1)' },
              }}
            >
              <ListItemIcon>
                <item.icon sx={{ color: 'text.primary' }} />
              </ListItemIcon>
              <Typography sx={{ color: 'text.primary' }}>{item.label}</Typography>
            </MenuItem>
          ))}
        </Menu>
      )}
    </>
  );
}
