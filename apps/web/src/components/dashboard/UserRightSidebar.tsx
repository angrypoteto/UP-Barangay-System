'use client';

import { usePathname, useRouter } from 'next/navigation';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import Divider from '@mui/material/Divider';

/**
 * Right sidebar for the user dashboard.
 * Shows different content depending on the current pathname.
 */
export default function UserRightSidebar() {
  const pathname = usePathname();
  const router = useRouter();

  return (
    <>
      {/* Search */}
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          bgcolor: '#202327',
          borderRadius: 5,
          px: 2,
          py: 1,
          mb: 2,
        }}
      >
        <Box
          component="svg"
          viewBox="0 0 24 24"
          sx={{ width: 20, height: 20, fill: '#71767b', mr: 1 }}
        >
          <path d="M10.25 3.75c-3.59 0-6.5 2.91-6.5 6.5s2.91 6.5 6.5 6.5c1.795 0 3.419-.726 4.596-1.904 1.178-1.177 1.904-2.801 1.904-4.596 0-3.59-2.91-6.5-6.5-6.5zm-8.5 6.5c0-4.694 3.806-8.5 8.5-8.5s8.5 3.806 8.5 8.5c0 1.986-.682 3.815-1.824 5.262l4.781 4.781-1.414 1.414-4.781-4.781c-1.447 1.142-3.276 1.824-5.262 1.824-4.694 0-8.5-3.806-8.5-8.5z" />
        </Box>
        <Box
          component="input"
          placeholder="Search"
          sx={{
            flex: 1,
            bgcolor: 'transparent',
            border: 'none',
            outline: 'none',
            color: '#e7e9ea',
            fontSize: '0.938rem',
            '&::placeholder': {
              color: '#71767b',
            },
          }}
        />
      </Box>

      {/* HOME PAGE sidebar */}
      {pathname === '/user_dashboard' && (
        <>
          {/* Latest Announcement Card */}
          <SidebarCard title="Latest Announcement">
            {[
              { title: 'Community Christmas Party Announcement', time: '18 hours ago', category: 'Community' },
              { title: 'Road Repair Schedule Released', time: '1 hour ago', category: 'Infrastructure' },
              { title: 'Water Service Update for Area 3', time: '5 hours ago', category: 'Utilities' },
            ].map((news, index) => (
              <SidebarListItem key={index}>
                <Typography sx={{ fontSize: '0.8125rem', color: '#71767b' }}>
                  {news.category} · {news.time}
                </Typography>
                <Typography sx={{ fontWeight: 700, fontSize: '0.9375rem', color: '#e7e9ea' }}>
                  {news.title}
                </Typography>
              </SidebarListItem>
            ))}
          </SidebarCard>

          {/* What's Happening Card */}
          <SidebarCard title="What&apos;s happening">
            {[
              { category: 'Trending in U.P. Campus', topic: 'Christmas Party', posts: '2,779 posts' },
              { category: 'Trending in U.P. Campus', topic: 'Road Closure', posts: '1,234 posts' },
              { category: 'Trending in U.P. Campus', topic: 'Area 3 Water', posts: '856 posts' },
              { category: 'Community', topic: 'Barangay Clearance', posts: '445 posts' },
            ].map((item, index) => (
              <SidebarListItem key={index}>
                <Typography sx={{ fontSize: '0.8125rem', color: '#71767b' }}>
                  {item.category}
                </Typography>
                <Typography sx={{ fontWeight: 700, fontSize: '0.9375rem', color: '#e7e9ea' }}>
                  {item.topic}
                </Typography>
                <Typography sx={{ fontSize: '0.8125rem', color: '#71767b' }}>
                  {item.posts}
                </Typography>
              </SidebarListItem>
            ))}
            <SidebarListItem>
              <Typography sx={{ color: '#7B1113', fontSize: '0.9375rem' }}>
                Show more
              </Typography>
            </SidebarListItem>
          </SidebarCard>

          {/* Latest Concerns Card */}
          <SidebarCard title="Latest Concerns" noPadding>
            {[
              { id: 1, title: 'Streetlight not working on Area 5', author: 'Maria Santos', status: 'open', time: '2 hours ago', category: 'Infrastructure' },
              { id: 2, title: 'Noise complaint from construction site', author: 'Juan Dela Cruz', status: 'in_progress', time: '5 hours ago', category: 'Environment' },
              { id: 3, title: 'Request for speed bump installation', author: 'Pedro Reyes', status: 'open', time: '1 day ago', category: 'Safety' },
            ].map((concern) => (
              <Box
                key={concern.id}
                sx={{
                  px: 2,
                  py: 1.5,
                  cursor: 'pointer',
                  borderTop: '1px solid #2f3336',
                  '&:hover': {
                    bgcolor: 'rgba(231, 233, 234, 0.03)',
                  },
                }}
              >
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
                  <Typography sx={{ fontSize: '0.75rem', color: '#71767b' }}>
                    {concern.category}
                  </Typography>
                  <Box
                    sx={{
                      px: 1,
                      py: 0.25,
                      borderRadius: 1,
                      bgcolor: concern.status === 'open' ? 'rgba(255, 193, 7, 0.2)' : 'rgba(33, 150, 243, 0.2)',
                      color: concern.status === 'open' ? '#ffc107' : '#2196f3',
                      fontSize: '0.6875rem',
                      fontWeight: 600,
                      textTransform: 'uppercase',
                    }}
                  >
                    {concern.status === 'open' ? 'Open' : 'In Progress'}
                  </Box>
                </Box>
                <Typography
                  sx={{
                    fontWeight: 600,
                    fontSize: '0.875rem',
                    color: '#e7e9ea',
                    mb: 0.5,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {concern.title}
                </Typography>
                <Typography sx={{ fontSize: '0.75rem', color: '#71767b' }}>
                  by {concern.author} · {concern.time}
                </Typography>
              </Box>
            ))}
            <Box
              onClick={() => router.push('/user_dashboard/concerns')}
              sx={{
                px: 2,
                py: 1.5,
                cursor: 'pointer',
                borderTop: '1px solid #2f3336',
                '&:hover': {
                  bgcolor: 'rgba(231, 233, 234, 0.03)',
                },
              }}
            >
              <Typography sx={{ color: '#7B1113', fontSize: '0.9375rem' }}>
                View all concerns
              </Typography>
            </Box>
          </SidebarCard>
        </>
      )}

      {/* ANNOUNCEMENTS PAGE sidebar */}
      {pathname === '/user_dashboard/announcements' && (
        <SidebarCard title="Categories">
          {[
            { name: 'All Announcements', count: 24 },
            { name: 'Community Events', count: 8 },
            { name: 'Infrastructure', count: 5 },
            { name: 'Health & Safety', count: 4 },
            { name: 'Government Services', count: 4 },
            { name: 'Utilities', count: 3 },
          ].map((category, index) => (
            <SidebarListItem key={index} row>
              <Typography sx={{ fontSize: '0.9375rem', color: '#e7e9ea' }}>
                {category.name}
              </Typography>
              <Typography sx={{ fontSize: '0.875rem', color: '#71767b' }}>
                {category.count}
              </Typography>
            </SidebarListItem>
          ))}
        </SidebarCard>
      )}

      {/* CONCERNS PAGE sidebar */}
      {pathname === '/user_dashboard/concerns' && (
        <>
          {/* Statistics Card */}
          <SidebarCard title="Statistics">
            <Box sx={{ px: 2, pb: 2 }}>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1.5 }}>
                <Typography sx={{ fontSize: '0.875rem', color: '#71767b' }}>Total Concerns</Typography>
                <Typography sx={{ fontSize: '0.875rem', color: '#e7e9ea', fontWeight: 600 }}>156</Typography>
              </Box>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1.5 }}>
                <Typography sx={{ fontSize: '0.875rem', color: '#71767b' }}>Open</Typography>
                <Typography sx={{ fontSize: '0.875rem', color: '#ffc107', fontWeight: 600 }}>42</Typography>
              </Box>
              <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1.5 }}>
                <Typography sx={{ fontSize: '0.875rem', color: '#71767b' }}>In Progress</Typography>
                <Typography sx={{ fontSize: '0.875rem', color: '#2196f3', fontWeight: 600 }}>38</Typography>
              </Box>
              <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                <Typography sx={{ fontSize: '0.875rem', color: '#71767b' }}>Resolved</Typography>
                <Typography sx={{ fontSize: '0.875rem', color: '#4caf50', fontWeight: 600 }}>76</Typography>
              </Box>
            </Box>
          </SidebarCard>

          {/* Categories Card */}
          <SidebarCard title="Categories" noPadding>
            {[
              { name: 'Infrastructure', count: 45 },
              { name: 'Safety & Security', count: 32 },
              { name: 'Environment', count: 28 },
              { name: 'Utilities', count: 24 },
              { name: 'Noise', count: 18 },
              { name: 'Others', count: 9 },
            ].map((category, index) => (
              <SidebarListItem key={index} row>
                <Typography sx={{ fontSize: '0.9375rem', color: '#e7e9ea' }}>
                  {category.name}
                </Typography>
                <Typography sx={{ fontSize: '0.875rem', color: '#71767b' }}>
                  {category.count}
                </Typography>
              </SidebarListItem>
            ))}
          </SidebarCard>
        </>
      )}

      {/* SUGGESTIONS PAGE sidebar */}
      {pathname === '/user_dashboard/suggestions' && (
        <>
          <SidebarCard title="Top Categories">
            {[
              { name: 'Infrastructure', count: 89 },
              { name: 'Community Programs', count: 67 },
              { name: 'Environment', count: 45 },
              { name: 'Safety', count: 34 },
              { name: 'Technology', count: 23 },
            ].map((category, index) => (
              <SidebarListItem key={index} row>
                <Typography sx={{ fontSize: '0.9375rem', color: '#e7e9ea' }}>
                  {category.name}
                </Typography>
                <Typography sx={{ fontSize: '0.875rem', color: '#71767b' }}>
                  {category.count} ideas
                </Typography>
              </SidebarListItem>
            ))}
          </SidebarCard>

          <SidebarCard title="Suggestion Guidelines">
            <Box sx={{ px: 2, pb: 2 }}>
              {[
                'Be specific and constructive',
                'Check for duplicates first',
                'Explain the benefit to the community',
                'Keep it respectful and civil',
              ].map((guideline, index) => (
                <Box key={index} sx={{ display: 'flex', alignItems: 'flex-start', gap: 1, mb: 1 }}>
                  <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: '#7B1113', mt: 0.75, flexShrink: 0 }} />
                  <Typography sx={{ fontSize: '0.875rem', color: '#71767b', lineHeight: 1.4 }}>
                    {guideline}
                  </Typography>
                </Box>
              ))}
            </Box>
          </SidebarCard>
        </>
      )}

      {/* NOTIFICATIONS PAGE sidebar */}
      {pathname === '/user_dashboard/notifications' && (
        <>
          <SidebarCard title="Notification Preferences">
            <Box sx={{ px: 2, pb: 2 }}>
              <Typography sx={{ fontSize: '0.875rem', color: '#71767b', mb: 2, lineHeight: 1.5 }}>
                Customize what notifications you receive.
              </Typography>
              {[
                { label: 'Announcements', enabled: true },
                { label: 'Concern Updates', enabled: true },
                { label: 'Comments & Replies', enabled: true },
                { label: 'Suggestion Votes', enabled: false },
              ].map((pref, index) => (
                <Box
                  key={index}
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    py: 1,
                    borderBottom: index < 3 ? '1px solid #2f3336' : 'none',
                  }}
                >
                  <Typography sx={{ fontSize: '0.875rem', color: '#e7e9ea' }}>
                    {pref.label}
                  </Typography>
                  <Box
                    sx={{
                      width: 36,
                      height: 20,
                      borderRadius: 10,
                      bgcolor: pref.enabled ? '#7B1113' : '#333',
                      position: 'relative',
                      cursor: 'pointer',
                    }}
                  >
                    <Box
                      sx={{
                        width: 16,
                        height: 16,
                        borderRadius: '50%',
                        bgcolor: '#fff',
                        position: 'absolute',
                        top: 2,
                        left: pref.enabled ? 18 : 2,
                        transition: 'left 0.2s',
                      }}
                    />
                  </Box>
                </Box>
              ))}
            </Box>
          </SidebarCard>

          <SidebarCard title="This Week">
            <Box sx={{ px: 2, pb: 2 }}>
              {[
                { label: 'New Announcements', count: 3 },
                { label: 'Concern Updates', count: 2 },
                { label: 'New Likes', count: 12 },
                { label: 'New Comments', count: 5 },
              ].map((stat, index) => (
                <Box
                  key={index}
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    py: 1,
                  }}
                >
                  <Typography sx={{ fontSize: '0.875rem', color: '#71767b' }}>
                    {stat.label}
                  </Typography>
                  <Typography sx={{ fontSize: '0.875rem', color: '#e7e9ea', fontWeight: 600 }}>
                    {stat.count}
                  </Typography>
                </Box>
              ))}
            </Box>
          </SidebarCard>
        </>
      )}

      {/* PROFILE PAGE sidebar */}
      {pathname === '/user_dashboard/profile' && (
        <>
          <SidebarCard title="Activity Summary">
            <Box sx={{ px: 2, pb: 2 }}>
              {[
                { label: 'Posts created', value: 24, color: '#7B1113' },
                { label: 'Concerns reported', value: 5, color: '#2196F3' },
                { label: 'Suggestions made', value: 8, color: '#FF9800' },
              ].map((stat, index) => (
                <Box
                  key={index}
                  sx={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 1.5,
                    py: 1.5,
                    borderBottom: index < 2 ? '1px solid #2f3336' : 'none',
                  }}
                >
                  <Box
                    sx={{
                      width: 36,
                      height: 36,
                      borderRadius: '50%',
                      bgcolor: `${stat.color}20`,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <Box sx={{ width: 8, height: 8, borderRadius: '50%', bgcolor: stat.color }} />
                  </Box>
                  <Box sx={{ flex: 1 }}>
                    <Typography sx={{ fontSize: '0.875rem', color: '#71767b' }}>
                      {stat.label}
                    </Typography>
                  </Box>
                  <Typography sx={{ fontWeight: 700, fontSize: '1rem', color: '#e7e9ea' }}>
                    {stat.value}
                  </Typography>
                </Box>
              ))}
            </Box>
          </SidebarCard>

          <SidebarCard title="Account Information">
            <Box sx={{ px: 2, pb: 2 }}>
              {[
                { label: 'Member since', value: 'January 2023' },
                { label: 'District', value: 'Area 2' },
                { label: 'Account status', value: 'Verified Resident' },
              ].map((info, index) => (
                <Box
                  key={index}
                  sx={{
                    py: 1,
                    borderBottom: index < 2 ? '1px solid #2f3336' : 'none',
                  }}
                >
                  <Typography sx={{ fontSize: '0.8125rem', color: '#71767b', mb: 0.25 }}>
                    {info.label}
                  </Typography>
                  <Typography sx={{ fontSize: '0.9375rem', color: '#e7e9ea' }}>
                    {info.value}
                  </Typography>
                </Box>
              ))}
            </Box>
          </SidebarCard>
        </>
      )}
    </>
  );
}

// ============================================================
// Helper sub-components
// ============================================================

function SidebarCard({
  title,
  children,
  noPadding = false,
}: {
  title: string;
  children: React.ReactNode;
  noPadding?: boolean;
}) {
  return (
    <Box
      sx={{
        bgcolor: '#16181c',
        borderRadius: 3,
        mb: 2,
        overflow: 'hidden',
        border: '1px solid #2f3336',
      }}
    >
      <Box sx={{ p: 2, pb: 1 }}>
        <Typography sx={{ fontWeight: 700, fontSize: '1.25rem', color: '#e7e9ea' }}>
          {title}
        </Typography>
      </Box>
      {children}
    </Box>
  );
}

function SidebarListItem({
  children,
  row = false,
}: {
  children: React.ReactNode;
  row?: boolean;
}) {
  return (
    <Box
      sx={{
        px: 2,
        py: 1.5,
        cursor: 'pointer',
        '&:hover': {
          bgcolor: 'rgba(231, 233, 234, 0.03)',
        },
        ...(row
          ? {
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }
          : {}),
      }}
    >
      {children}
    </Box>
  );
}
