'use client';

import { useState, useEffect } from 'react';
import { createClient } from '@/lib/supabase/client';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import IconButton from '@mui/material/IconButton';
import Chip from '@mui/material/Chip';
import Tabs from '@mui/material/Tabs';
import Tab from '@mui/material/Tab';
import CampaignIcon from '@mui/icons-material/Campaign';
import ReportProblemIcon from '@mui/icons-material/ReportProblem';
import PersonAddIcon from '@mui/icons-material/PersonAdd';
import CommentIcon from '@mui/icons-material/Comment';
import LightbulbIcon from '@mui/icons-material/Lightbulb';
import InfoIcon from '@mui/icons-material/Info';
import DoneAllIcon from '@mui/icons-material/DoneAll';
import DeleteSweepIcon from '@mui/icons-material/DeleteSweep';
import { getSessionUser } from '@/lib/supabase/session';

// Removed mockNotifications

const formatTime = (dateString: string) => {
  const date = new Date(dateString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / (1000 * 60));
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffMins < 1) {
    return 'Just now';
  } else if (diffMins < 60) {
    return `${diffMins}m ago`;
  } else if (diffHours < 24) {
    return `${diffHours}h ago`;
  } else if (diffDays < 7) {
    return `${diffDays}d ago`;
  } else {
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }
};

/** A notification as the admin page renders it. */
interface NotificationView {
  id: number;
  type: string;
  title: string;
  message: string;
  read: boolean;
  priority: string;
  createdAt: string;
  icon: React.ElementType;
  iconColor: string;
  link: string | null;
}


export default function AdminNotificationsPage() {
  const supabase = createClient();
  const [tabValue, setTabValue] = useState(0);
  const [notifications, setNotifications] = useState<NotificationView[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const getNotificationIcon = (type: string) => {
    switch (type) {
      case 'concern': return { icon: ReportProblemIcon, color: '#FF9800' };
      case 'user': return { icon: PersonAddIcon, color: '#2196F3' };
      case 'suggestion': return { icon: LightbulbIcon, color: '#4CAF50' };
      case 'system': return { icon: CampaignIcon, color: '#7B1113' };
      case 'comment': return { icon: CommentIcon, color: '#9C27B0' };
      default: return { icon: InfoIcon, color: 'text.secondary' };
    }
  };

  useEffect(() => {
    async function fetchNotifications() {
      setIsLoading(true);
      const { data } = await supabase
        .from('notifications')
        .select('*')
        .order('created_at', { ascending: false });

      if (data) {
        setNotifications(data.map(n => {
          const { icon, color } = getNotificationIcon(n.type);
          return {
            id: n.id,
            type: n.type,
            title: n.title,
            message: n.message,
            read: n.is_read,
            priority: 'normal',
            createdAt: n.created_at,
            icon,
            iconColor: color,
            link: n.link
          };
        }));
      }
      setIsLoading(false);
    }
    fetchNotifications();
  }, []);

  const handleTabChange = (event: React.SyntheticEvent, newValue: number) => {
    setTabValue(newValue);
  };

  const handleMarkAsRead = async (id: number) => {
    setNotifications(prev =>
      prev.map(n => (n.id === id ? { ...n, read: true } : n))
    );
    await supabase.from('notifications').update({ is_read: true }).eq('id', id);
  };

  const handleMarkAllAsRead = async () => {
    setNotifications(prev => prev.map(n => ({ ...n, read: true })));
    const user = await getSessionUser();
    if (user) {
      await supabase.from('notifications').update({ is_read: true }).eq('user_id', user.id);
    }
  };

  const handleClearAll = async () => {
    setNotifications([]);
    const user = await getSessionUser();
    if (user) {
      await supabase.from('notifications').delete().eq('user_id', user.id);
    }
  };

  // Filter notifications based on tab
  const filteredNotifications = notifications.filter(notification => {
    if (tabValue === 1 && notification.read) return false;
    if (tabValue === 2 && notification.type !== 'concern') return false;
    if (tabValue === 3 && notification.type !== 'user') return false;
    if (tabValue === 4 && notification.type !== 'system' && notification.type !== 'suggestion') return false;
    return true;
  });

  // Counts
  const unreadCount = notifications.filter(n => !n.read).length;
  const concernCount = notifications.filter(n => n.type === 'concern').length;
  const userCount = notifications.filter(n => n.type === 'user').length;
  const otherCount = notifications.filter(n => n.type === 'system' || n.type === 'suggestion' || n.type === 'comment').length;

  return (
    <Box sx={{ minHeight: '100vh' }}>
      {/* Header */}
      <Box
        sx={{
          position: 'sticky',
          top: 0,
          bgcolor: 'rgba(250, 250, 250, 0.9)',
          backdropFilter: 'blur(12px)',
          zIndex: 100,
          borderBottom: 1, borderColor: 'divider',
        }}
      >
        <Box sx={{ px: 2, py: 1.5 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Box>
              <Typography sx={{ fontWeight: 700, fontSize: '1.25rem', color: 'text.primary' }}>
                Notifications
              </Typography>
              <Typography sx={{ fontSize: '0.813rem', color: 'text.secondary' }}>
                {unreadCount} unread
              </Typography>
            </Box>
            <Box sx={{ display: 'flex', gap: 1 }}>
              <IconButton
                onClick={handleMarkAllAsRead}
                disabled={unreadCount === 0}
                sx={{
                  color: 'text.primary',
                  '&:hover': { bgcolor: 'action.hover' },
                  '&:disabled': { color: 'text.secondary' },
                }}
                title="Mark all as read"
              >
                <DoneAllIcon />
              </IconButton>
              <IconButton
                onClick={handleClearAll}
                disabled={notifications.length === 0}
                sx={{
                  color: 'text.primary',
                  '&:hover': { bgcolor: 'action.hover' },
                  '&:disabled': { color: 'text.secondary' },
                }}
                title="Clear all"
              >
                <DeleteSweepIcon />
              </IconButton>
            </Box>
          </Box>
        </Box>

        {/* Tabs */}
        <Tabs
          value={tabValue}
          onChange={handleTabChange}
          variant="scrollable"
          scrollButtons="auto"
          sx={{
            '& .MuiTabs-indicator': {
              bgcolor: '#7B1113',
            },
          }}
        >
          <Tab
            label={`All (${notifications.length})`}
            sx={{
              color: tabValue === 0 ? 'text.primary' : 'text.secondary',
              textTransform: 'none',
              fontWeight: tabValue === 0 ? 700 : 400,
              fontSize: '0.875rem',
              minWidth: 'auto',
              px: 2,
              '&:hover': { bgcolor: 'action.hover' },
            }}
          />
          <Tab
            label={`Unread (${unreadCount})`}
            sx={{
              color: tabValue === 1 ? 'text.primary' : 'text.secondary',
              textTransform: 'none',
              fontWeight: tabValue === 1 ? 700 : 400,
              fontSize: '0.875rem',
              minWidth: 'auto',
              px: 2,
              '&:hover': { bgcolor: 'action.hover' },
            }}
          />
          <Tab
            label={`Concerns (${concernCount})`}
            sx={{
              color: tabValue === 2 ? 'text.primary' : 'text.secondary',
              textTransform: 'none',
              fontWeight: tabValue === 2 ? 700 : 400,
              fontSize: '0.875rem',
              minWidth: 'auto',
              px: 2,
              '&:hover': { bgcolor: 'action.hover' },
            }}
          />
          <Tab
            label={`Users (${userCount})`}
            sx={{
              color: tabValue === 3 ? 'text.primary' : 'text.secondary',
              textTransform: 'none',
              fontWeight: tabValue === 3 ? 700 : 400,
              fontSize: '0.875rem',
              minWidth: 'auto',
              px: 2,
              '&:hover': { bgcolor: 'action.hover' },
            }}
          />
          <Tab
            label={`Other (${otherCount})`}
            sx={{
              color: tabValue === 4 ? 'text.primary' : 'text.secondary',
              textTransform: 'none',
              fontWeight: tabValue === 4 ? 700 : 400,
              fontSize: '0.875rem',
              minWidth: 'auto',
              px: 2,
              '&:hover': { bgcolor: 'action.hover' },
            }}
          />
        </Tabs>
      </Box>

      {/* Notifications List */}
      <Box>
        {filteredNotifications.length === 0 ? (
          <Box sx={{ p: 4, textAlign: 'center' }}>
            {isLoading ? (
              <Typography sx={{ color: 'text.secondary', fontSize: '0.938rem' }}>Loading...</Typography>
            ) : (
              <Typography sx={{ color: 'text.secondary', fontSize: '0.938rem' }}>
                No notifications
              </Typography>
            )}
          </Box>
        ) : (
          filteredNotifications.map((notification) => {
            const IconComponent = notification.icon;
            return (
              <Box
                key={notification.id}
                onClick={() => handleMarkAsRead(notification.id)}
                sx={{
                  display: 'flex',
                  gap: 1.5,
                  p: 2,
                  borderBottom: 1, borderColor: 'divider',
                  cursor: 'pointer',
                  bgcolor: notification.read ? 'transparent' : 'rgba(123, 17, 19, 0.05)',
                  borderLeft: notification.read ? 'none' : '3px solid #7B1113',
                  '&:hover': { bgcolor: 'action.hover' },
                }}
              >
                <Box
                  sx={{
                    width: 40,
                    height: 40,
                    borderRadius: '50%',
                    bgcolor: `${notification.iconColor}20`,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <IconComponent sx={{ color: notification.iconColor, fontSize: 20 }} />
                </Box>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.25 }}>
                    <Typography
                      sx={{
                        fontWeight: notification.read ? 500 : 700,
                        fontSize: '0.875rem',
                        color: 'text.primary',
                      }}
                    >
                      {notification.title}
                    </Typography>
                    {notification.priority === 'urgent' && (
                      <Chip
                        label="Urgent"
                        size="small"
                        sx={{
                          height: 18,
                          fontSize: '0.65rem',
                          bgcolor: 'rgba(244, 67, 54, 0.2)',
                          color: '#F44336',
                        }}
                      />
                    )}
                    {notification.priority === 'high' && (
                      <Chip
                        label="High"
                        size="small"
                        sx={{
                          height: 18,
                          fontSize: '0.65rem',
                          bgcolor: 'rgba(255, 152, 0, 0.2)',
                          color: '#FF9800',
                        }}
                      />
                    )}
                  </Box>
                  <Typography
                    sx={{
                      fontSize: '0.813rem',
                      color: 'text.secondary',
                      mb: 0.5,
                    }}
                  >
                    {notification.message}
                  </Typography>
                  <Typography sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                    {formatTime(notification.createdAt)}
                  </Typography>
                </Box>
                {!notification.read && (
                  <Box
                    sx={{
                      width: 8,
                      height: 8,
                      borderRadius: '50%',
                      bgcolor: '#7B1113',
                      flexShrink: 0,
                      mt: 1,
                    }}
                  />
                )}
              </Box>
            );
          })
        )}
      </Box>
    </Box>
  );
}



