'use client';

import { DashboardLayout } from '@/components/dashboard';
import type { NavigationItem, MoreMenuItem } from '@/components/dashboard';
import UserRightSidebar from '@/components/dashboard/UserRightSidebar';
import { createClient } from '@/lib/supabase/client';
import { useState, useEffect } from 'react';

// Icons
import HomeIcon from '@mui/icons-material/Home';
import HomeOutlinedIcon from '@mui/icons-material/HomeOutlined';
import CampaignIcon from '@mui/icons-material/Campaign';
import CampaignOutlinedIcon from '@mui/icons-material/CampaignOutlined';
import ReportProblemIcon from '@mui/icons-material/ReportProblem';
import ReportProblemOutlinedIcon from '@mui/icons-material/ReportProblemOutlined';
import LightbulbIcon from '@mui/icons-material/Lightbulb';
import LightbulbOutlinedIcon from '@mui/icons-material/LightbulbOutlined';
import NotificationsIcon from '@mui/icons-material/Notifications';
import NotificationsOutlinedIcon from '@mui/icons-material/NotificationsOutlined';
import PersonIcon from '@mui/icons-material/Person';
import PersonOutlineIcon from '@mui/icons-material/PersonOutline';
import BugReportOutlinedIcon from '@mui/icons-material/BugReportOutlined';
import FeedbackOutlinedIcon from '@mui/icons-material/FeedbackOutlined';
import AutoAwesomeOutlinedIcon from '@mui/icons-material/AutoAwesomeOutlined';
import HelpOutlineIcon from '@mui/icons-material/HelpOutline';
import SettingsIcon from '@mui/icons-material/Settings';
import { useSupabaseUser } from '@/hooks/useSupabaseUser';
import { getSessionUser } from '@/lib/supabase/session';

const baseNavigationItems: NavigationItem[] = [
  { label: 'Home', path: '/user_dashboard', icon: HomeOutlinedIcon, activeIcon: HomeIcon },
  { label: 'Announcements', path: '/user_dashboard/announcements', icon: CampaignOutlinedIcon, activeIcon: CampaignIcon },
  { label: 'Concerns', path: '/user_dashboard/concerns', icon: ReportProblemOutlinedIcon, activeIcon: ReportProblemIcon },
  { label: 'Suggestions', path: '/user_dashboard/suggestions', icon: LightbulbOutlinedIcon, activeIcon: LightbulbIcon },
  { label: 'Notifications', path: '/user_dashboard/notifications', icon: NotificationsOutlinedIcon, activeIcon: NotificationsIcon },
  { label: 'Profile', path: '/user_dashboard/profile', icon: PersonOutlineIcon, activeIcon: PersonIcon },
];

const moreMenuItems: MoreMenuItem[] = [
  { label: 'Bug Reports', icon: BugReportOutlinedIcon, path: '/user_dashboard/bug-reports' },
  { label: 'Feedback', icon: FeedbackOutlinedIcon, path: '/user_dashboard/feedback' },
  { label: 'Feature Request', icon: AutoAwesomeOutlinedIcon, path: '/user_dashboard/feature-request' },
  { label: 'How To', icon: HelpOutlineIcon, path: '/user_dashboard/how-to' },
  { label: 'Settings', icon: SettingsIcon, path: '/user_dashboard/settings' },
];

export default function UserDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    async function fetchUnreadCount() {
      const supabase = createClient();
      const user = await getSessionUser();
      if (user) {
        const { count } = await supabase
          .from('notifications')
          .select('id', { count: 'exact' })
          .eq('user_id', user.id)
          .eq('is_read', false);
        
        if (count !== null) {
          setUnreadCount(count);
        }
      }
    }
    
    fetchUnreadCount();
  }, []);

  const { profile } = useSupabaseUser();

  // These were hardcoded, so every signed-in person saw the same placeholder
  // name and handle in their own sidebar.
  const displayName = profile?.full_name?.trim()
    || [profile?.first_name, profile?.last_name].filter(Boolean).join(' ').trim()
    || 'Resident User';
  const handle = profile?.email?.split('@')[0] || 'resident';
  const avatarLetter = displayName.charAt(0).toUpperCase() || 'R';

  const navigationItems = baseNavigationItems.map(item => {
    if (item.label === 'Notifications' && unreadCount > 0) {
      return { ...item, badge: unreadCount };
    }
    return item;
  });

  return (
    <DashboardLayout
      basePath="/user_dashboard"
      navigationItems={navigationItems}
      userName={displayName}
      userHandle={handle}
      avatarLetter={avatarLetter}
      avatarColor="#7B1113"
      moreMenuItems={moreMenuItems}
      maxWidth={1920}
      rightSidebar={<UserRightSidebar />}
    >
      {children}
    </DashboardLayout>
  );
}
