'use client';

import { useState, useEffect } from 'react';
import { createClient } from '@/lib/supabase/client';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import Tabs from '@mui/material/Tabs';
import Tab from '@mui/material/Tab';
import IconButton from '@mui/material/IconButton';
import Button from '@mui/material/Button';
import FlagIcon from '@mui/icons-material/Flag';
import ReportProblemIcon from '@mui/icons-material/ReportProblem';
import LightbulbIcon from '@mui/icons-material/Lightbulb';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import CommentIcon from '@mui/icons-material/Comment';
import MoreHorizIcon from '@mui/icons-material/MoreHoriz';
import DoneAllIcon from '@mui/icons-material/DoneAll';
import { getSessionUser } from '@/lib/supabase/session';

interface Notification {
  id: number;
  type: 'flag' | 'concern' | 'suggestion' | 'resolved' | 'comment';
  title: string;
  message: string;
  time: string;
  isRead: boolean;
  actionUrl?: string;
}

// Removed mockNotifications

const getNotificationIcon = (type: string) => {
  switch (type) {
    case 'flag':
      return <FlagIcon sx={{ color: '#F44336' }} />;
    case 'concern':
      return <ReportProblemIcon sx={{ color: '#FF9800' }} />;
    case 'suggestion':
      return <LightbulbIcon sx={{ color: '#2196F3' }} />;
    case 'resolved':
      return <CheckCircleIcon sx={{ color: '#4CAF50' }} />;
    case 'comment':
      return <CommentIcon sx={{ color: 'text.secondary' }} />;
    default:
      return <FlagIcon sx={{ color: 'text.secondary' }} />;
  }
};

/** A notification as the moderator page renders it. */
interface NotificationView {
  id: number;
  type: string;
  title: string;
  message: string;
  time: string;
  isRead: boolean;
  actionUrl: string | null;
}


export default function ModeratorNotificationsPage() {
  const supabase = createClient();
  const [tabValue, setTabValue] = useState(0);
  const [notifications, setNotifications] = useState<NotificationView[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function fetchNotifications() {
      setIsLoading(true);
      const { data } = await supabase
        .from('notifications')
        .select('*')
        .order('created_at', { ascending: false });

      if (data) {
        setNotifications(data.map(n => ({
          id: n.id,
          type: n.type,
          title: n.title,
          message: n.message,
          time: new Date(n.created_at).toLocaleDateString(),
          isRead: n.is_read,
          actionUrl: n.link
        })));
      }
      setIsLoading(false);
    }
    fetchNotifications();
  }, []);

  const handleMarkAllRead = async () => {
    setNotifications(prev => prev.map(n => ({ ...n, isRead: true })));
    const user = await getSessionUser();
    if (user) {
      await supabase.from('notifications').update({ is_read: true }).eq('user_id', user.id);
    }
  };

  const handleMarkRead = async (id: number) => {
    setNotifications(prev =>
      prev.map(n => (n.id === id ? { ...n, isRead: true } : n))
    );
    await supabase.from('notifications').update({ is_read: true }).eq('id', id);
  };

  const unreadCount = notifications.filter(n => !n.isRead).length;

  const filteredNotifications = notifications.filter(n => {
    if (tabValue === 0) return true;
    if (tabValue === 1) return !n.isRead;
    if (tabValue === 2) return n.type === 'flag';
    return true;
  });

  return (
    <Box sx={{ minHeight: '100vh' }}>
      {/* Header */}
      <Box
        sx={{
          position: 'sticky',
          top: 0,
          bgcolor: 'rgba(0, 0, 0, 0.85)',
          backdropFilter: 'blur(12px)',
          borderBottom: 1, borderColor: 'divider',
          zIndex: 100,
          px: 2,
          py: 1.5,
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Box>
            <Typography sx={{ fontSize: '1.25rem', fontWeight: 700, color: 'text.primary' }}>
              Notifications
            </Typography>
            <Typography sx={{ fontSize: '0.8125rem', color: 'text.secondary' }}>
              {unreadCount > 0 ? `${unreadCount} unread` : 'All caught up!'}
            </Typography>
          </Box>
          {unreadCount > 0 && (
            <Button
              startIcon={<DoneAllIcon />}
              onClick={handleMarkAllRead}
              sx={{
                color: '#1d9bf0',
                textTransform: 'none',
                '&:hover': { bgcolor: 'rgba(29, 155, 240, 0.1)' },
              }}
            >
              Mark all read
            </Button>
          )}
        </Box>
      </Box>

      {/* Tabs */}
      <Tabs
        value={tabValue}
        onChange={(_, v) => setTabValue(v)}
        sx={{
          borderBottom: 1, borderColor: 'divider',
          '& .MuiTab-root': {
            color: 'text.secondary',
            textTransform: 'none',
            fontSize: '0.875rem',
            fontWeight: 500,
            '&.Mui-selected': { color: 'text.primary' },
          },
          '& .MuiTabs-indicator': { bgcolor: '#1d9bf0' },
        }}
      >
        <Tab label="All" />
        <Tab label={`Unread (${unreadCount})`} />
        <Tab label="Flags" />
      </Tabs>

      {/* Notifications List */}
      {filteredNotifications.map((notification) => (
        <Box
          key={notification.id}
          onClick={() => handleMarkRead(notification.id)}
          sx={{
            display: 'flex',
            gap: 1.5,
            p: 2,
            borderBottom: 1, borderColor: 'divider',
            bgcolor: notification.isRead ? 'transparent' : 'rgba(29, 155, 240, 0.05)',
            cursor: 'pointer',
            '&:hover': { bgcolor: 'rgba(255, 255, 255, 0.03)' },
          }}
        >
          {/* Icon */}
          <Box
            sx={{
              width: 40,
              height: 40,
              borderRadius: '50%',
              bgcolor: 'background.default',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {getNotificationIcon(notification.type)}
          </Box>

          {/* Content */}
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.25 }}>
              <Typography
                sx={{
                  fontWeight: notification.isRead ? 400 : 700,
                  fontSize: '0.938rem',
                  color: 'text.primary',
                }}
              >
                {notification.title}
              </Typography>
              {!notification.isRead && (
                <Box
                  sx={{
                    width: 8,
                    height: 8,
                    borderRadius: '50%',
                    bgcolor: '#1d9bf0',
                  }}
                />
              )}
            </Box>
            <Typography
              sx={{
                fontSize: '0.875rem',
                color: 'text.secondary',
                mb: 0.5,
              }}
            >
              {notification.message}
            </Typography>
            <Typography sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
              {notification.time}
            </Typography>
          </Box>

          {/* More */}
          <IconButton size="small" sx={{ color: 'text.secondary', alignSelf: 'flex-start' }}>
            <MoreHorizIcon />
          </IconButton>
        </Box>
      ))}

      {filteredNotifications.length === 0 && (
        <Box sx={{ p: 4, textAlign: 'center' }}>
          {isLoading ? (
            <Typography sx={{ color: 'text.secondary', fontSize: '0.938rem' }}>Loading...</Typography>
          ) : (
            <>
              <CheckCircleIcon sx={{ fontSize: 48, color: '#4CAF50', mb: 2 }} />
              <Typography sx={{ color: 'text.primary', fontWeight: 600 }}>
                No notifications
              </Typography>
              <Typography sx={{ color: 'text.secondary', fontSize: '0.875rem' }}>
                You&apos;re all caught up!
              </Typography>
            </>
          )}
        </Box>
      )}
    </Box>
  );
}



