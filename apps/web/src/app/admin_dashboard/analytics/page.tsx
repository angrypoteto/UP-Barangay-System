'use client';

import { useState, useEffect } from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import Card from '@mui/material/Card';
import Avatar from '@mui/material/Avatar';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import Select from '@mui/material/Select';
import MenuItem from '@mui/material/MenuItem';
import FormControl from '@mui/material/FormControl';
import LinearProgress from '@mui/material/LinearProgress';
import PeopleIcon from '@mui/icons-material/People';
import ReportProblemIcon from '@mui/icons-material/ReportProblem';
import CampaignIcon from '@mui/icons-material/Campaign';
import LightbulbIcon from '@mui/icons-material/Lightbulb';
import LocationOnIcon from '@mui/icons-material/LocationOn';
import CircularProgress from '@mui/material/CircularProgress';
import ArrowForwardIcon from '@mui/icons-material/ArrowForward';
import { createClient } from '@/lib/supabase/client';
import { useRouter } from 'next/navigation';

const getStatusColor = (status: string) => {
  switch (status) {
    case 'Pending': return '#2196F3';
    case 'Under Review': return '#FF9800';
    case 'Resolved': return '#4CAF50';
    default: return '#71767b';
  }
};

const getPriorityColor = (priority: string) => {
  switch (priority?.toLowerCase()) {
    case 'urgent': return '#F44336';
    case 'high': return '#FF9800';
    case 'medium': return '#FFC107';
    case 'low': return '#4CAF50';
    default: return '#71767b';
  }
};

// Mock data for charts
const concernsByCategory = [
  { category: 'Infrastructure', count: 425, percentage: 28.5, color: '#2196F3' },
  { category: 'Public Safety', count: 312, percentage: 20.9, color: '#F44336' },
  { category: 'Sanitation', count: 287, percentage: 19.3, color: '#4CAF50' },
  { category: 'Utilities', count: 198, percentage: 13.3, color: '#FF9800' },
  { category: 'Noise', count: 156, percentage: 10.5, color: '#9C27B0' },
  { category: 'Traffic', count: 72, percentage: 4.8, color: '#00BCD4' },
  { category: 'Other', count: 40, percentage: 2.7, color: 'text.secondary' },
];

const concernsByDistrict = [
  { district: 'Area 5', count: 187, percentage: 12.6 },
  { district: 'Area 3', count: 156, percentage: 10.5 },
  { district: 'Area 12', count: 143, percentage: 9.6 },
  { district: 'Area 7', count: 128, percentage: 8.6 },
  { district: 'Area 1', count: 115, percentage: 7.7 },
  { district: 'Area 8', count: 98, percentage: 6.6 },
];

const monthlyTrends = [
  { month: 'Jul', concerns: 198, resolved: 156, users: 2102 },
  { month: 'Aug', concerns: 234, resolved: 198, users: 2245 },
  { month: 'Sep', concerns: 267, resolved: 234, users: 2398 },
  { month: 'Oct', concerns: 289, resolved: 256, users: 2567 },
  { month: 'Nov', concerns: 312, resolved: 287, users: 2712 },
  { month: 'Dec', concerns: 190, resolved: 114, users: 2847 },
];

/** The two "recent" lists on the analytics page. */
interface RecentConcern {
  id: number;
  title: string;
  author: string;
  avatar: string | undefined;
  status: string;
  priority: string;
  time: string;
  category: string;
}

interface RecentUser {
  id: string;
  name: string;
  email: string;
  district: string;
  status: string;
  joinedAt: string;
}


export default function AdminAnalyticsPage() {
  const supabase = createClient();
  const router = useRouter();
  const [timeRange, setTimeRange] = useState('30d');
  const [liveStats, setLiveStats] = useState({ users: 0, concerns: 0, announcements: 0, suggestions: 0 });
  const [resolutionStats, setResolutionStats] = useState({ resolved: 0, inProgress: 0, open: 0, total: 1 });
  const [recentConcerns, setRecentConcerns] = useState<RecentConcern[]>([]);
  const [recentUsers, setRecentUsers] = useState<RecentUser[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function fetchStats() {
      setIsLoading(true);
      // Top stats
      const [
        { count: users },
        { count: concerns },
        { count: announcements },
        { count: suggestions }
      ] = await Promise.all([
        supabase.from('user_profiles').select('*', { count: 'exact', head: true }),
        supabase.from('concerns').select('*', { count: 'exact', head: true }),
        supabase.from('announcements').select('*', { count: 'exact', head: true }),
        supabase.from('suggestions').select('*', { count: 'exact', head: true })
      ]);

      setLiveStats({
        users: users || 0,
        concerns: concerns || 0,
        announcements: announcements || 0,
        suggestions: suggestions || 0
      });

      // Resolution metrics
      const [
        { count: resolvedCount },
        { count: inProgressCount },
        { count: pendingCount }
      ] = await Promise.all([
        supabase.from('concerns').select('*', { count: 'exact', head: true }).eq('status', 'Resolved'),
        supabase.from('concerns').select('*', { count: 'exact', head: true }).eq('status', 'Under Review'),
        supabase.from('concerns').select('*', { count: 'exact', head: true }).eq('status', 'Submitted')
      ]);

      const total = (resolvedCount || 0) + (inProgressCount || 0) + (pendingCount || 0);
      setResolutionStats({
        resolved: resolvedCount || 0,
        inProgress: inProgressCount || 0,
        open: pendingCount || 0,
        total: total > 0 ? total : 1
      });

      // Recent concerns
      const { data: concernsData } = await supabase
        .from('concerns')
        .select('*, author:user_profiles(id, full_name, avatar_url)')
        .order('created_at', { ascending: false })
        .limit(4);
        
      if (concernsData) {
        setRecentConcerns(concernsData.map(c => ({
          id: c.id,
          title: c.title,
          author: c.author?.full_name || 'Resident',
          avatar: c.author?.avatar_url ?? undefined,
          status: c.status,
          priority: c.priority,
          time: new Date(c.created_at).toLocaleDateString(),
          category: c.category
        })));
      }

      // Recent users
      const { data: usersData } = await supabase
        .from('user_profiles')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(3);
          
      if (usersData) {
        setRecentUsers(usersData.map(u => ({
          id: u.id,
          name: u.full_name || `${u.first_name} ${u.last_name}`,
          email: u.email,
          district: u.address_area,
          status: u.is_verified ? 'verified' : 'pending',
          joinedAt: new Date(u.created_at).toLocaleDateString()
        })));
      }

      setIsLoading(false);
    }
    fetchStats();
  }, []);

  const dynamicOverviewStats = [
    { label: 'Total Users', value: liveStats.users.toLocaleString(), change: '+Active', trend: 'up', icon: PeopleIcon, color: '#2196F3', description: 'Total registered' },
    { label: 'Total Concerns', value: liveStats.concerns.toLocaleString(), change: '+Active', trend: 'up', icon: ReportProblemIcon, color: '#FF9800', description: 'All time reported' },
    { label: 'Announcements', value: liveStats.announcements.toLocaleString(), change: '+Active', trend: 'up', icon: CampaignIcon, color: '#7B1113', description: 'Total posted' },
    { label: 'Suggestions', value: liveStats.suggestions.toLocaleString(), change: '+Active', trend: 'up', icon: LightbulbIcon, color: '#4CAF50', description: 'All time submitted' },
  ];

  const maxConcernCount = Math.max(...concernsByCategory.map(c => c.count));
  const maxDistrictCount = Math.max(...concernsByDistrict.map(d => d.count));

  return (
    <Box sx={{ minHeight: '100vh' }}>
      <Box sx={{ position: 'sticky', top: 0, bgcolor: 'rgba(250, 250, 250, 0.9)', backdropFilter: 'blur(12px)', zIndex: 100, borderBottom: 1, borderColor: 'divider' }}>
        <Box sx={{ px: 2, py: 1.5 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Box>
              <Typography sx={{ fontWeight: 700, fontSize: '1.25rem', color: 'text.primary' }}>
                Overview & Analytics
              </Typography>
              <Typography sx={{ fontSize: '0.813rem', color: 'text.secondary' }}>
                System statistics, trends, and recent activity
              </Typography>
            </Box>
            <FormControl size="small">
              <Select
                value={timeRange}
                onChange={(e) => setTimeRange(e.target.value)}
                sx={{
                  color: 'text.primary', fontSize: '0.875rem',
                  '.MuiOutlinedInput-notchedOutline': { borderColor: 'divider' },
                  '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: '#71767b' },
                  '.MuiSvgIcon-root': { color: 'text.secondary' },
                }}
              >
                <MenuItem value="7d">Last 7 days</MenuItem>
                <MenuItem value="30d">Last 30 days</MenuItem>
                <MenuItem value="90d">Last 90 days</MenuItem>
                <MenuItem value="1y">Last year</MenuItem>
              </Select>
            </FormControl>
          </Box>
        </Box>
      </Box>

      <Box sx={{ p: 2 }}>
        {/* Top Cards */}
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 2, mb: 3 }}>
          {isLoading ? (
            <Box sx={{ gridColumn: 'span 4', display: 'flex', justifyContent: 'center', p: 4 }}>
              <CircularProgress sx={{ color: '#7B1113' }} />
            </Box>
          ) : dynamicOverviewStats.map((stat, index) => (
            <Card key={index} sx={{ bgcolor: 'background.paper', borderRadius: 3, p: 2, border: 1, borderColor: 'divider' }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1 }}>
                <Box sx={{ width: 40, height: 40, borderRadius: 2, bgcolor: `${stat.color}20`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <stat.icon sx={{ color: stat.color, fontSize: 22 }} />
                </Box>
              </Box>
              <Typography sx={{ color: 'text.secondary', fontSize: '0.813rem', mb: 0.5 }}>{stat.label}</Typography>
              <Typography sx={{ color: 'text.primary', fontSize: '1.5rem', fontWeight: 700 }}>{stat.value}</Typography>
              <Typography sx={{ color: 'text.secondary', fontSize: '0.7rem' }}>{stat.description}</Typography>
            </Card>
          ))}
        </Box>

        {/* Middle Section: Resolution Progress & Monthly Trend */}
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2, mb: 3 }}>
          <Card sx={{ bgcolor: 'background.paper', borderRadius: 3, p: 2, border: 1, borderColor: 'divider' }}>
            <Typography sx={{ fontWeight: 700, fontSize: '1rem', color: 'text.primary', mb: 2 }}>
              Concern Resolution Progress
            </Typography>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 3, mb: 3 }}>
              <Box sx={{ position: 'relative', display: 'inline-flex' }}>
                <CircularProgress variant="determinate" value={100} size={80} thickness={4} sx={{ color: 'divider' }} />
                <CircularProgress variant="determinate" value={(resolutionStats.resolved / resolutionStats.total) * 100} size={80} thickness={4} sx={{ color: '#4CAF50', position: 'absolute', left: 0 }} />
                <Box sx={{ position: 'absolute', top: 0, left: 0, bottom: 0, right: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Typography sx={{ fontSize: '1.125rem', fontWeight: 700, color: 'text.primary' }}>
                    {Math.round((resolutionStats.resolved / resolutionStats.total) * 100)}%
                  </Typography>
                </Box>
              </Box>
              <Box sx={{ flex: 1 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: '#4CAF50' }} />
                    <Typography sx={{ fontSize: '0.813rem', color: 'text.secondary' }}>Resolved</Typography>
                  </Box>
                  <Typography sx={{ fontSize: '0.813rem', color: 'text.primary', fontWeight: 600 }}>{resolutionStats.resolved}</Typography>
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: '#FF9800' }} />
                    <Typography sx={{ fontSize: '0.813rem', color: 'text.secondary' }}>Under Review</Typography>
                  </Box>
                  <Typography sx={{ fontSize: '0.813rem', color: 'text.primary', fontWeight: 600 }}>{resolutionStats.inProgress}</Typography>
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: '#2196F3' }} />
                    <Typography sx={{ fontSize: '0.813rem', color: 'text.secondary' }}>Pending</Typography>
                  </Box>
                  <Typography sx={{ fontSize: '0.813rem', color: 'text.primary', fontWeight: 600 }}>{resolutionStats.open}</Typography>
                </Box>
              </Box>
            </Box>
          </Card>

          <Card sx={{ bgcolor: 'background.paper', borderRadius: 3, p: 2, border: 1, borderColor: 'divider' }}>
            <Typography sx={{ fontWeight: 700, fontSize: '1rem', color: 'text.primary', mb: 2 }}>
              Monthly Trends
            </Typography>
            <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              {monthlyTrends.map((month, index) => (
                <Box key={index} sx={{ display: 'flex', alignItems: 'center', gap: 2, p: 1, bgcolor: 'action.hover', borderRadius: 2 }}>
                  <Typography sx={{ width: 40, fontSize: '0.875rem', color: 'text.secondary', fontWeight: 600 }}>{month.month}</Typography>
                  <Box sx={{ flex: 1, display: 'flex', gap: 3 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                      <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: '#FF9800' }} />
                      <Typography sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>{month.concerns} concerns</Typography>
                    </Box>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                      <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: '#4CAF50' }} />
                      <Typography sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>{month.resolved} resolved</Typography>
                    </Box>
                  </Box>
                </Box>
              ))}
            </Box>
          </Card>
        </Box>

        {/* Charts & Lists Section */}
        <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 2 }}>
          {/* Recent Concerns */}
          <Card sx={{ bgcolor: 'background.paper', borderRadius: 3, border: 1, borderColor: 'divider' }}>
            <Box sx={{ p: 2, borderBottom: 1, borderColor: 'divider', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Typography sx={{ fontWeight: 700, fontSize: '1rem', color: 'text.primary' }}>Recent Concerns</Typography>
              <Button size="small" endIcon={<ArrowForwardIcon />} onClick={() => router.push('/admin_dashboard/concerns')} sx={{ color: '#7B1113', textTransform: 'none' }}>View All</Button>
            </Box>
            <Box>
              {recentConcerns.map((concern, i) => (
                <Box key={i} sx={{ p: 2, borderBottom: 1, borderColor: 'divider', '&:last-child': { borderBottom: 'none' } }}>
                  <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', mb: 1 }}>
                    <Typography sx={{ color: 'text.primary', fontSize: '0.938rem', fontWeight: 500, flex: 1 }}>{concern.title}</Typography>
                    <Chip label={concern.status} size="small" sx={{ bgcolor: `${getStatusColor(concern.status)}20`, color: getStatusColor(concern.status), fontSize: '0.7rem', fontWeight: 600, height: 20 }} />
                  </Box>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                    <Avatar src={concern.avatar} sx={{ width: 20, height: 20 }} />
                    <Typography sx={{ color: 'text.secondary', fontSize: '0.813rem' }}>{concern.author}</Typography>
                    <Typography sx={{ color: 'text.secondary', fontSize: '0.813rem' }}>• {concern.time}</Typography>
                  </Box>
                </Box>
              ))}
            </Box>
          </Card>

          {/* Recent Users */}
          <Card sx={{ bgcolor: 'background.paper', borderRadius: 3, border: 1, borderColor: 'divider' }}>
            <Box sx={{ p: 2, borderBottom: 1, borderColor: 'divider', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <Typography sx={{ fontWeight: 700, fontSize: '1rem', color: 'text.primary' }}>Recent Registrations</Typography>
              <Button size="small" endIcon={<ArrowForwardIcon />} onClick={() => router.push('/admin_dashboard/users')} sx={{ color: '#7B1113', textTransform: 'none' }}>View All</Button>
            </Box>
            <Box>
              {recentUsers.map((user, i) => (
                <Box key={i} sx={{ p: 2, borderBottom: 1, borderColor: 'divider', '&:last-child': { borderBottom: 'none' }, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                    <Avatar sx={{ bgcolor: '#7B1113', width: 36, height: 36 }}>{user.name.charAt(0)}</Avatar>
                    <Box>
                      <Typography sx={{ color: 'text.primary', fontSize: '0.938rem', fontWeight: 500 }}>{user.name}</Typography>
                      <Typography sx={{ color: 'text.secondary', fontSize: '0.813rem' }}>{user.email}</Typography>
                    </Box>
                  </Box>
                  <Box sx={{ textAlign: 'right' }}>
                    <Typography sx={{ color: 'text.secondary', fontSize: '0.813rem', mb: 0.5 }}>{user.joinedAt}</Typography>
                    <Chip label={user.status} size="small" sx={{ bgcolor: user.status === 'verified' ? 'rgba(76, 175, 80, 0.2)' : 'rgba(255, 152, 0, 0.2)', color: user.status === 'verified' ? '#4CAF50' : '#FF9800', fontSize: '0.7rem', height: 20 }} />
                  </Box>
                </Box>
              ))}
            </Box>
          </Card>

          {/* Concerns by Category */}
          <Card sx={{ bgcolor: 'background.paper', borderRadius: 3, p: 2, border: 1, borderColor: 'divider' }}>
            <Typography sx={{ fontWeight: 700, fontSize: '1rem', color: 'text.primary', mb: 2 }}>Concerns by Category</Typography>
            {concernsByCategory.map((item, index) => (
              <Box key={index} sx={{ mb: 2 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                  <Typography sx={{ fontSize: '0.875rem', color: 'text.primary' }}>{item.category}</Typography>
                  <Typography sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{item.count} ({item.percentage}%)</Typography>
                </Box>
                <LinearProgress variant="determinate" value={(item.count / maxConcernCount) * 100} sx={{ height: 8, borderRadius: 4, bgcolor: 'divider', '& .MuiLinearProgress-bar': { bgcolor: item.color, borderRadius: 4 } }} />
              </Box>
            ))}
          </Card>

          {/* Top Districts */}
          <Card sx={{ bgcolor: 'background.paper', borderRadius: 3, p: 2, border: 1, borderColor: 'divider' }}>
            <Typography sx={{ fontWeight: 700, fontSize: '1rem', color: 'text.primary', mb: 2 }}>Top Districts by Concerns</Typography>
            {concernsByDistrict.map((item, index) => (
              <Box key={index} sx={{ mb: 2 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 0.5 }}>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                    <LocationOnIcon sx={{ fontSize: 16, color: '#7B1113' }} />
                    <Typography sx={{ fontSize: '0.875rem', color: 'text.primary' }}>{item.district}</Typography>
                  </Box>
                  <Typography sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>{item.count} ({item.percentage}%)</Typography>
                </Box>
                <LinearProgress variant="determinate" value={(item.count / maxDistrictCount) * 100} sx={{ height: 8, borderRadius: 4, bgcolor: 'divider', '& .MuiLinearProgress-bar': { bgcolor: '#7B1113', borderRadius: 4 } }} />
              </Box>
            ))}
          </Card>
        </Box>
      </Box>
    </Box>
  );
}
