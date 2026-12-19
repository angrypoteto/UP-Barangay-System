'use client';

import { useState, useEffect } from 'react';
import { DashboardLayout } from '@/components/dashboard';
import type { NavigationItem, MoreMenuItem, RoleBadge } from '@/components/dashboard';
import { createClient } from '@/lib/supabase/client';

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
import SettingsIcon from '@mui/icons-material/Settings';
import SettingsOutlinedIcon from '@mui/icons-material/SettingsOutlined';
import FlagIcon from '@mui/icons-material/Flag';
import FlagOutlinedIcon from '@mui/icons-material/FlagOutlined';
import ShieldIcon from '@mui/icons-material/Shield';
import HistoryIcon from '@mui/icons-material/History';
import HelpOutlineIcon from '@mui/icons-material/HelpOutline';
import { useSupabaseUser } from '@/hooks/useSupabaseUser';

const baseNavigationItems: NavigationItem[] = [
  { label: 'Home', path: '/moderator_dashboard', icon: HomeOutlinedIcon, activeIcon: HomeIcon },
  { label: 'Announcements', path: '/moderator_dashboard/announcements', icon: CampaignOutlinedIcon, activeIcon: CampaignIcon },
  { label: 'Concerns', path: '/moderator_dashboard/concerns', icon: ReportProblemOutlinedIcon, activeIcon: ReportProblemIcon },
  { label: 'Suggestions', path: '/moderator_dashboard/suggestions', icon: LightbulbOutlinedIcon, activeIcon: LightbulbIcon },
  { label: 'Flagged Content', path: '/moderator_dashboard/flagged', icon: FlagOutlinedIcon, activeIcon: FlagIcon },
  { label: 'Notifications', path: '/moderator_dashboard/notifications', icon: NotificationsOutlinedIcon, activeIcon: NotificationsIcon },
  { label: 'Settings', path: '/moderator_dashboard/settings', icon: SettingsOutlinedIcon, activeIcon: SettingsIcon },
];


const roleBadge: RoleBadge = {
  label: 'Moderator Panel',
  color: '#228B22',
  bgColor: 'rgba(34, 139, 34, 0.15)',
  icon: ShieldIcon,
};

const moreMenuItems: MoreMenuItem[] = [
  { label: 'My Activity', icon: HistoryIcon, path: '/moderator_dashboard/activity' },
  { label: 'Moderation Guidelines', icon: HelpOutlineIcon, path: '/moderator_dashboard/guidelines' },
];

export default function ModeratorDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = createClient();
  const [navItems, setNavItems] = useState<NavigationItem[]>(baseNavigationItems);

  useEffect(() => {
    async function fetchBadges() {
      const { count: pendingConcerns } = await supabase
        .from('concerns')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'Submitted');
        
      const { count: pendingSuggestions } = await supabase
        .from('suggestions')
        .select('*', { count: 'exact', head: true })
        .eq('status', 'Pending');

      setNavItems(prev => prev.map(item => {
        if (item.label === 'Concerns') return { ...item, badge: pendingConcerns || undefined };
        if (item.label === 'Suggestions') return { ...item, badge: pendingSuggestions || undefined };
        return item;
      }));
    }
    fetchBadges();
  }, [supabase]);

  const { profile } = useSupabaseUser();

  // These were hardcoded, so every signed-in person saw the same placeholder
  // name and handle in their own sidebar.
  const displayName = profile?.full_name?.trim()
    || [profile?.first_name, profile?.last_name].filter(Boolean).join(' ').trim()
    || 'Moderator User';
  const handle = profile?.email?.split('@')[0] || 'moderator';
  const avatarLetter = displayName.charAt(0).toUpperCase() || 'M';

  return (
    <DashboardLayout
      basePath="/moderator_dashboard"
      navigationItems={navItems}
      roleBadge={roleBadge}
      userName={displayName}
      userHandle={handle}
      avatarLetter={avatarLetter}
      avatarColor="#228B22"
      moreMenuItems={moreMenuItems}
      badgeColor="#228B22"
    >
      {children}
    </DashboardLayout>
  );
}
