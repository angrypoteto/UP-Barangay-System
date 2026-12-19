'use client';

import { DashboardLayout } from '@/components/dashboard';
import type { NavigationItem, MoreMenuItem, RoleBadge } from '@/components/dashboard';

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

const navigationItems: NavigationItem[] = [
  { label: 'Home', path: '/moderator_dashboard', icon: HomeOutlinedIcon, activeIcon: HomeIcon },
  { label: 'Announcements', path: '/moderator_dashboard/announcements', icon: CampaignOutlinedIcon, activeIcon: CampaignIcon },
  { label: 'Concerns', path: '/moderator_dashboard/concerns', icon: ReportProblemOutlinedIcon, activeIcon: ReportProblemIcon, badge: 8 },
  { label: 'Suggestions', path: '/moderator_dashboard/suggestions', icon: LightbulbOutlinedIcon, activeIcon: LightbulbIcon, badge: 3 },
  { label: 'Flagged Content', path: '/moderator_dashboard/flagged', icon: FlagOutlinedIcon, activeIcon: FlagIcon, badge: 5 },
  { label: 'Notifications', path: '/moderator_dashboard/notifications', icon: NotificationsOutlinedIcon, activeIcon: NotificationsIcon, badge: 4 },
  { label: 'Settings', path: '/moderator_dashboard/settings', icon: SettingsOutlinedIcon, activeIcon: SettingsIcon },
];

const roleBadge: RoleBadge = {
  label: 'Moderator Panel',
  color: '#1d9bf0',
  bgColor: 'rgba(29, 155, 240, 0.15)',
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
  return (
    <DashboardLayout
      basePath="/moderator_dashboard"
      navigationItems={navigationItems}
      roleBadge={roleBadge}
      userName="Moderator User"
      userHandle="moderator"
      avatarLetter="M"
      avatarColor="#228B22"
      moreMenuItems={moreMenuItems}
      badgeColor="#1d9bf0"
    >
      {children}
    </DashboardLayout>
  );
}
