'use client';

import { DashboardLayout } from '@/components/dashboard';
import type { NavigationItem, MoreMenuItem } from '@/components/dashboard';
import UserRightSidebar from '@/components/dashboard/UserRightSidebar';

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

const navigationItems: NavigationItem[] = [
  { label: 'Home', path: '/user_dashboard', icon: HomeOutlinedIcon, activeIcon: HomeIcon },
  { label: 'Announcements', path: '/user_dashboard/announcements', icon: CampaignOutlinedIcon, activeIcon: CampaignIcon },
  { label: 'Concerns', path: '/user_dashboard/concerns', icon: ReportProblemOutlinedIcon, activeIcon: ReportProblemIcon },
  { label: 'Suggestions', path: '/user_dashboard/suggestions', icon: LightbulbOutlinedIcon, activeIcon: LightbulbIcon },
  { label: 'Notifications', path: '/user_dashboard/notifications', icon: NotificationsOutlinedIcon, activeIcon: NotificationsIcon, badge: 3 },
  { label: 'Profile', path: '/user_dashboard/profile', icon: PersonOutlineIcon, activeIcon: PersonIcon },
];

const moreMenuItems: MoreMenuItem[] = [
  { label: 'Bug Reports', icon: BugReportOutlinedIcon },
  { label: 'Feedback', icon: FeedbackOutlinedIcon },
  { label: 'Feature Request', icon: AutoAwesomeOutlinedIcon },
  { label: 'How To', icon: HelpOutlineIcon },
  { label: 'Settings', icon: SettingsIcon },
];

export default function UserDashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <DashboardLayout
      basePath="/user_dashboard"
      navigationItems={navigationItems}
      userName="Resident User"
      userHandle="resident"
      avatarLetter="R"
      avatarColor="#7B1113"
      moreMenuItems={moreMenuItems}
      maxWidth={1920}
      rightSidebar={<UserRightSidebar />}
    >
      {children}
    </DashboardLayout>
  );
}
