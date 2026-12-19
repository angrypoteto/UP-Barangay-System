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
import PeopleIcon from '@mui/icons-material/People';
import PeopleOutlinedIcon from '@mui/icons-material/PeopleOutlined';
import BarChartIcon from '@mui/icons-material/BarChart';
import SettingsIcon from '@mui/icons-material/Settings';
import SettingsOutlinedIcon from '@mui/icons-material/SettingsOutlined';
import NotificationsIcon from '@mui/icons-material/Notifications';
import NotificationsOutlinedIcon from '@mui/icons-material/NotificationsOutlined';
import AdminPanelSettingsIcon from '@mui/icons-material/AdminPanelSettings';
import CategoryOutlinedIcon from '@mui/icons-material/CategoryOutlined';
import HistoryIcon from '@mui/icons-material/History';
import LockResetIcon from '@mui/icons-material/LockReset';
import { useSupabaseUser } from '@/hooks/useSupabaseUser';

const baseNavigationItems: NavigationItem[] = [
  { label: 'Home', path: '/admin_dashboard', icon: HomeOutlinedIcon, activeIcon: HomeIcon },
  { label: 'Announcements', path: '/admin_dashboard/announcements', icon: CampaignOutlinedIcon, activeIcon: CampaignIcon },
  { label: 'Concerns', path: '/admin_dashboard/concerns', icon: ReportProblemOutlinedIcon, activeIcon: ReportProblemIcon },
  { label: 'Suggestions', path: '/admin_dashboard/suggestions', icon: LightbulbOutlinedIcon, activeIcon: LightbulbIcon },
  { label: 'Users', path: '/admin_dashboard/users', icon: PeopleOutlinedIcon, activeIcon: PeopleIcon },
  { label: 'Password Resets', path: '/admin_dashboard/password-resets', icon: LockResetIcon, activeIcon: LockResetIcon },
  { label: 'Analytics', path: '/admin_dashboard/analytics', icon: BarChartIcon, activeIcon: BarChartIcon },
  { label: 'Activity Logs', path: '/admin_dashboard/audit-logs', icon: HistoryIcon, activeIcon: HistoryIcon },
  { label: 'Notifications', path: '/admin_dashboard/notifications', icon: NotificationsOutlinedIcon, activeIcon: NotificationsIcon },
  { label: 'Settings', path: '/admin_dashboard/settings', icon: SettingsOutlinedIcon, activeIcon: SettingsIcon },
];

const roleBadge: RoleBadge = {
  label: 'Admin Panel',
  color: '#7B1113',
  bgColor: 'rgba(123, 17, 19, 0.2)',
  icon: AdminPanelSettingsIcon,
};

const moreMenuItems: MoreMenuItem[] = [
  { label: 'Categories', icon: CategoryOutlinedIcon, path: '/admin_dashboard/categories' },
  { label: 'Audit Logs', icon: HistoryIcon, path: '/admin_dashboard/audit-logs' },
];


export default function AdminDashboardLayout({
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
    || 'Admin User';
  const handle = profile?.email?.split('@')[0] || 'admin';
  const avatarLetter = displayName.charAt(0).toUpperCase() || 'A';

  return (
    <DashboardLayout
      basePath="/admin_dashboard"
      navigationItems={navItems}
      roleBadge={roleBadge}
      userName={displayName}
      userHandle={handle}
      avatarLetter={avatarLetter}
      avatarColor="#7B1113"
      moreMenuItems={moreMenuItems}
      badgeColor="#7B1113"
    >
      {children}
    </DashboardLayout>
  );
}
