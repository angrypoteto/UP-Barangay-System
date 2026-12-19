'use client';

import { useState, useEffect } from 'react';
import { createClient } from '@/lib/supabase/client';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import Tabs from '@mui/material/Tabs';
import Tab from '@mui/material/Tab';
import PostSkeleton from '@/components/dashboard/PostSkeleton';

import CampaignIcon from '@mui/icons-material/Campaign';
import ReportProblemIcon from '@mui/icons-material/ReportProblem';
import LightbulbIcon from '@mui/icons-material/Lightbulb';
import FavoriteIcon from '@mui/icons-material/Favorite';
import ChatBubbleIcon from '@mui/icons-material/ChatBubble';
import InfoIcon from '@mui/icons-material/Info';
import VerifiedIcon from '@mui/icons-material/Verified';

interface Notification {
  id: number;
  type: string;
  title: string;
  message: string;
  time: string;
  isRead: boolean;
  actor?: {
    name: string;
    avatar?: string;
    isOfficial?: boolean;
  };
  link?: string | null;
}

const getNotificationIcon = (type: string) => {
  switch (type) {
    case 'announcement':
      return { icon: CampaignIcon, color: '#7B1113', bg: 'rgba(123, 17, 19, 0.15)' };
    case 'concern_update':
      return { icon: ReportProblemIcon, color: '#2196F3', bg: 'rgba(33, 150, 243, 0.15)' };
    case 'suggestion_vote':
      return { icon: LightbulbIcon, color: '#FF9800', bg: 'rgba(255, 152, 0, 0.15)' };
    case 'comment':
      return { icon: ChatBubbleIcon, color: '#1d9bf0', bg: 'rgba(29, 155, 240, 0.15)' };
    case 'like':
      return { icon: FavoriteIcon, color: '#f91880', bg: 'rgba(249, 24, 128, 0.15)' };
    case 'system':
      return { icon: InfoIcon, color: 'text.secondary', bg: 'rgba(113, 118, 123, 0.15)' };
    default:
      return { icon: InfoIcon, color: 'text.secondary', bg: 'rgba(113, 118, 123, 0.15)' };
  }
};

export default function NotificationsPage() {
  const supabase = createClient();
  const [activeTab, setActiveTab] = useState(0);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchNotifications() {
      setLoading(true);
      const user = await getSessionUser();
      if (!user) {
        setLoading(false);
        return;
      }
      
      const { data } = await supabase
        .from('notifications')
        .select('*')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false });

      if (data) {
        setNotifications(data.map(n => ({
          id: n.id,
          type: n.type,
          title: n.title,
          message: n.message,
          time: timeAgo(n.created_at),
          isRead: n.is_read,
          link: n.link,
          actor: {
            name: n.type === 'announcement' || n.type === 'concern_update' ? 'Barangay U.P. Campus' : 'System',
            isOfficial: n.type === 'announcement' || n.type === 'concern_update'
          }
        })));
      }
      setLoading(false);
    }
    fetchNotifications();

    const channel = supabase.channel('user_notifications')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications' }, () => {
        fetchNotifications();
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'notifications' }, () => {
        fetchNotifications();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [supabase]);

  const handleTabChange = (_event: React.SyntheticEvent, newValue: number) => {
    setActiveTab(newValue);
  };

  const markAsRead = async (notificationId: number) => {
    setNotifications((prev) =>
      prev.map((notification) =>
        notification.id === notificationId
          ? { ...notification, isRead: true }
          : notification
      )
    );
    await supabase.from('notifications').update({ is_read: true }).eq('id', notificationId);
  };

  const markAllAsRead = async () => {
    setNotifications((prev) =>
      prev.map((notification) => ({ ...notification, isRead: true }))
    );
    const user = await getSessionUser();
    if (user) {
      await supabase.from('notifications').update({ is_read: true }).eq('user_id', user.id);
    }
  };

  const filteredNotifications = notifications.filter((notification) => {
    if (activeTab === 0) return true;
    if (activeTab === 1) return !notification.isRead;
    if (activeTab === 2) return notification.type === 'announcement';
    if (activeTab === 3) return notification.type === 'concern_update';
    return true;
  });

  return (
    <Box sx={{ pb: 8 }}>
      {/* Header */}
      <Box
        sx={{
          position: 'sticky',
          top: 0,
          bgcolor: 'rgba(250, 250, 250, 0.85)',
          backdropFilter: 'blur(12px)',
          zIndex: 10,
          borderBottom: '1px solid',
          borderColor: 'divider',
        }}
      >
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            px: 2,
            height: 64,
          }}
        >
          <Typography
            variant="h6"
            sx={{
              fontWeight: 700,
              color: 'text.primary',
              fontSize: '1.25rem',
            }}
          >
            Notifications
          </Typography>

        </Box>

        <Tabs
          value={activeTab}
          onChange={handleTabChange}
          variant="fullWidth"
          sx={{
            '& .MuiTab-root': {
              color: 'text.secondary',
              textTransform: 'none',
              fontWeight: 500,
              fontSize: '0.875rem',
              py: 1.5,
              minHeight: 48,
              '&.Mui-selected': {
                color: 'text.primary',
                fontWeight: 700,
              },
              '&:hover': {
                bgcolor: 'rgba(0, 0, 0, 0.04)',
              },
            },
            '& .MuiTabs-indicator': {
              bgcolor: '#7B1113',
              height: 4,
              borderTopLeftRadius: 4,
              borderTopRightRadius: 4,
            },
          }}
        >
          <Tab label="All" />
          <Tab label={`Unread (${notifications.filter(n => !n.isRead).length})`} />
          <Tab label="Announcements" />
          <Tab label="Concerns" />
        </Tabs>
      </Box>

      {/* Notifications List */}
      <Box>
        {loading ? (
           <PostSkeleton count={3} />
        ) : filteredNotifications.length > 0 && (
          <Box
            sx={{
              px: 2,
              py: 1.5,
              display: 'flex',
              justifyContent: 'flex-end',
            }}
          >
            <ButtonBase
              onClick={markAllAsRead}
              sx={{
                color: '#7B1113',
                fontSize: '0.875rem',
                fontWeight: 500,
                '&:hover': {
                  textDecoration: 'underline',
                },
              }}
            >
              Mark all as read
            </ButtonBase>
          </Box>
        )}

        {!loading && filteredNotifications.map((notification) => {
          const { icon: IconComponent, color, bg } = getNotificationIcon(notification.type);

          return (
            <Box
              key={notification.id}
              onClick={() => markAsRead(notification.id)}
              sx={{
                display: 'flex',
                gap: 1.5,
                p: 2,
                cursor: 'pointer',
                borderBottom: '1px solid',
                borderColor: 'divider',
                bgcolor: notification.isRead ? 'transparent' : 'rgba(29, 155, 240, 0.03)',
                transition: 'background-color 0.2s',
                '&:hover': {
                  bgcolor: 'rgba(0, 0, 0, 0.04)',
                },
              }}
            >
              {/* Icon */}
              <Box
                sx={{
                  width: 40,
                  height: 40,
                  borderRadius: '50%',
                  bgcolor: bg,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <IconComponent sx={{ color, fontSize: 20 }} />
              </Box>

              {/* Content */}
              <Box sx={{ flex: 1 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', mb: 0.5 }}>
                  {notification.actor && (
                    <>
                      <Typography
                        sx={{
                          fontWeight: 700,
                          fontSize: '0.9375rem',
                          color: 'text.primary',
                        }}
                      >
                        {notification.actor.name}
                      </Typography>
                      {notification.actor.isOfficial && (
                        <VerifiedIcon
                          sx={{ color: '#7B1113', fontSize: 16, ml: 0.5, mr: 1 }}
                        />
                      )}
                    </>
                  )}
                  <Typography sx={{ color: 'text.secondary', fontSize: '0.875rem', ml: !notification.actor?.isOfficial ? 1 : 0 }}>
                    · {notification.time}
                  </Typography>
                </Box>
                <Typography
                  sx={{
                    fontSize: '0.9375rem',
                    color: 'text.primary',
                    lineHeight: 1.4,
                  }}
                >
                  {notification.message}
                </Typography>
              </Box>

              {/* Unread Indicator */}
              {!notification.isRead && (
                <Box
                  sx={{
                    width: 8,
                    height: 8,
                    borderRadius: '50%',
                    bgcolor: '#7B1113',
                    mt: 1.5,
                  }}
                />
              )}
            </Box>
          );
        })}

        {/* Empty State */}
        {!loading && filteredNotifications.length === 0 && (
          <Box sx={{ textAlign: 'center', py: 8 }}>
            <Typography sx={{ color: 'text.primary', fontSize: '1.25rem', fontWeight: 700, mb: 1 }}>
              No notifications
            </Typography>
            <Typography sx={{ color: 'text.secondary', fontSize: '0.9375rem' }}>
              {activeTab === 1
                ? "You're all caught up! No unread notifications."
                : 'You have no notifications in this category.'}
            </Typography>
          </Box>
        )}
      </Box>
    </Box>
  );
}

import { ButtonBase } from '@mui/material';
import { timeAgo } from '@/lib/utils/formatters';
import { getSessionUser } from '@/lib/supabase/session';
