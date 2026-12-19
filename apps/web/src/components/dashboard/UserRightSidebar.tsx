'use client';

import { usePathname, useRouter } from 'next/navigation';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import CircularProgress from '@mui/material/CircularProgress';
import { useState, useEffect } from 'react';
import { createClient } from '@/lib/supabase/client';
import type { Database } from '@barangay/shared';
import { dbStatusToUI } from '@/lib/utils/statusHelpers';
import { authorFrom, fetchPublicProfiles } from '@/lib/supabase/publicProfiles';
import { getSessionUser } from '@/lib/supabase/session';

/**
 * Right sidebar for the user dashboard.
 * Shows different content depending on the current pathname.
 */

const timeAgo = (dateStr: string) => {
  const date = new Date(dateStr);
  const now = new Date();
  const seconds = Math.floor((now.getTime() - date.getTime()) / 1000);
  
  let interval = seconds / 31536000;
  if (interval > 1) return Math.floor(interval) + ' years ago';
  interval = seconds / 2592000;
  if (interval > 1) return Math.floor(interval) + ' months ago';
  interval = seconds / 86400;
  if (interval > 1) return Math.floor(interval) + ' days ago';
  interval = seconds / 3600;
  if (interval > 1) return Math.floor(interval) + ' hours ago';
  interval = seconds / 60;
  if (interval > 1) return Math.floor(interval) + ' minutes ago';
  return Math.floor(seconds) + ' seconds ago';
};

type AnnouncementRow = Database['public']['Tables']['announcements']['Row'];
type ConcernRow = Database['public']['Tables']['concerns']['Row'] & {
  author: { full_name: string | null } | null;
};

export default function UserRightSidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const [announcements, setAnnouncements] = useState<AnnouncementRow[]>([]);
  const [concerns, setConcerns] = useState<ConcernRow[]>([]);
  const [categories, setCategories] = useState<{name: string, count: number}[]>([]);
  const [suggestionCategories, setSuggestionCategories] = useState<{name: string, count: number}[]>([]);
  const [concernStats, setConcernStats] = useState({
    total: 0,
    open: 0,
    inProgress: 0,
    resolved: 0,
    categories: [] as {name: string, count: number}[]
  });
  
  const [thisWeekStats, setThisWeekStats] = useState({
    announcements: 0,
    concerns: 0,
    likes: 0,
    comments: 0
  });

  const [notifPrefs, setNotifPrefs] = useState({
    announcements: true,
    concernUpdates: true,
    comments: true,
    votes: false
  });

  useEffect(() => {
    const saved = localStorage.getItem('notifPrefs');
    if (saved) {
      try {
        setNotifPrefs(JSON.parse(saved));
      } catch {}
    }
  }, []);

  const togglePref = (key: keyof typeof notifPrefs) => {
    const newPrefs = { ...notifPrefs, [key]: !notifPrefs[key] };
    setNotifPrefs(newPrefs);
    localStorage.setItem('notifPrefs', JSON.stringify(newPrefs));
  };

  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchData() {
      const supabase = createClient();
      
      const { data: annData } = await supabase
        .from('announcements')
        .select('*')
        .eq('is_published', true)
        .order('created_at', { ascending: false })
        .limit(3);
        
      const { data: concernsData } = await supabase
        .from('concerns')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(3);

      if (annData) setAnnouncements(annData);
      if (concernsData) {
        const submitters = await fetchPublicProfiles(
          supabase,
          concernsData.map((c) => c.submitter_id)
        );
        setConcerns(
          concernsData.map((c) => ({
            ...c,
            author: { full_name: authorFrom(submitters, c.submitter_id).full_name },
          }))
        );
      }

      if (pathname === '/user_dashboard/announcements') {
        const { data: allAnns } = await supabase
          .from('announcements')
          .select('category')
          .eq('is_published', true);
          
        if (allAnns) {
          const catMap: Record<string, number> = {};
          allAnns.forEach(ann => {
            const cat = ann.category || 'General';
            catMap[cat] = (catMap[cat] || 0) + 1;
          });
          const cats = Object.entries(catMap)
            .map(([name, count]) => ({ name, count }))
            .sort((a, b) => b.count - a.count);
          cats.unshift({ name: 'All Announcements', count: allAnns.length });
          setCategories(cats);
        }
      }

      // Fetch concern stats for concerns page
      if (pathname === '/user_dashboard/concerns') {
        const { data: allConcerns } = await supabase
          .from('concerns')
          .select('status, category');
          
        if (allConcerns) {
          let open = 0, inProgress = 0, resolved = 0;
          const catMap: Record<string, number> = {};
          
          allConcerns.forEach(c => {
            if (c.status === 'Submitted') open++;
            else if (c.status === 'Under Review') inProgress++;
            else if (c.status === 'Resolved') resolved++;
            
            const cat = c.category || 'Others';
            catMap[cat] = (catMap[cat] || 0) + 1;
          });
          
          const cats = Object.entries(catMap)
            .map(([name, count]) => ({ name, count }))
            .sort((a, b) => b.count - a.count);
            
          setConcernStats({
            total: allConcerns.length,
            open,
            inProgress,
            resolved,
            categories: cats
          });
        }
      }

      // Fetch stats for the notifications page
      if (pathname === '/user_dashboard/notifications') {
        const user = await getSessionUser();
        if (user) {
          const oneWeekAgo = new Date();
          oneWeekAgo.setDate(oneWeekAgo.getDate() - 7);
          
          const { data: notifs } = await supabase
            .from('notifications')
            .select('type')
            .eq('user_id', user.id)
            .gte('created_at', oneWeekAgo.toISOString());
            
          if (notifs) {
            let a = 0, c = 0, l = 0, cm = 0;
            notifs.forEach(n => {
              if (n.type === 'announcement') a++;
              else if (n.type === 'concern_update') c++;
              else if (n.type === 'like') l++;
              else if (n.type === 'comment') cm++;
            });
            setThisWeekStats({
              announcements: a,
              concerns: c,
              likes: l,
              comments: cm
            });
          }
        }
      }

      // Fetch suggestion categories for the suggestions page
      if (pathname === '/user_dashboard/suggestions') {
        const { data: allSuggs } = await supabase
          .from('suggestions')
          .select('category');
          
        if (allSuggs) {
          const catMap: Record<string, number> = {};
          allSuggs.forEach(s => {
            const cat = s.category || 'General';
            catMap[cat] = (catMap[cat] || 0) + 1;
          });
          const cats = Object.entries(catMap)
            .map(([name, count]) => ({ name, count }))
            .sort((a, b) => b.count - a.count);
          setSuggestionCategories(cats);
        }
      }

      setLoading(false);
    }
    
    fetchData();

    // Listen for custom event to refresh data without full reload
    const handleRefresh = () => fetchData();
    window.addEventListener('refreshSidebar', handleRefresh);
    return () => {
      window.removeEventListener('refreshSidebar', handleRefresh);
    };
  }, [pathname]);


  return (
    <>
      {/* Search Header */}
      <Box
        sx={{
          position: 'sticky',
          top: 0,
          zIndex: 10,
          height: 64,
          display: 'flex',
          alignItems: 'center',
          bgcolor: 'rgba(250, 250, 250, 0.85)',
          backdropFilter: 'blur(12px)',
          mb: 2,
          mx: -2,
          px: 2,
        }}
      >
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            bgcolor: 'action.hover',
            borderRadius: 5,
            px: 2,
            py: 1,
            width: '100%',
          }}
        >
        <Box
          component="svg"
          viewBox="0 0 24 24"
          sx={{ width: 20, height: 20, fill: 'text.secondary', mr: 1 }}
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
            color: 'text.primary',
            fontSize: '0.938rem',
            '&::placeholder': {
              color: 'text.secondary',
            },
          }}
        />
        </Box>
      </Box>

      {/* HOME PAGE sidebar */}
      {pathname === '/user_dashboard' && (
        <>
          {/* Latest Announcement Card */}
          <SidebarCard title="Latest Announcement">
            {loading ? (
              <Box sx={{ display: 'flex', justifyContent: 'center', p: 2 }}>
                <CircularProgress size={20} />
              </Box>
            ) : announcements.length === 0 ? (
              <SidebarListItem>
                <Typography sx={{ fontSize: '0.8125rem', color: 'text.secondary' }}>
                  No announcements yet
                </Typography>
              </SidebarListItem>
            ) : (
              announcements.map((news) => (
                <SidebarListItem key={news.id}>
                  <Typography sx={{ fontSize: '0.8125rem', color: 'text.secondary' }}>
                    {news.priority?.toLowerCase() === 'urgent' ? 'Urgent' : 'General'} · {timeAgo(news.created_at)}
                  </Typography>
                  <Typography sx={{ fontWeight: 700, fontSize: '0.9375rem', color: 'text.primary' }}>
                    {news.title}
                  </Typography>
                </SidebarListItem>
              ))
            )}
          </SidebarCard>


{/* Latest Concerns Card */}
          <SidebarCard title="Latest Concerns" noPadding>
            {loading ? (
              <Box sx={{ display: 'flex', justifyContent: 'center', p: 2 }}>
                <CircularProgress size={20} />
              </Box>
            ) : concerns.length === 0 ? (
              <Box sx={{ p: 2 }}>
                <Typography sx={{ fontSize: '0.8125rem', color: 'text.secondary' }}>
                  No concerns reported yet
                </Typography>
              </Box>
            ) : (
              concerns.map((concern) => (
                <Box
                  key={concern.id}
                  onClick={() => router.push('/user_dashboard/concerns')}
                  sx={{
                    px: 2,
                    py: 1.5,
                    cursor: 'pointer',
                    borderTop: '1px solid rgba(0, 0, 0, 0.12)',
                    '&:hover': {
                      bgcolor: 'rgba(0, 0, 0, 0.04)',
                    },
                  }}
                >
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
                    <Typography sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                      {concern.category || 'General'}
                    </Typography>
                    <Box
                      sx={{
                        px: 1,
                        py: 0.25,
                        borderRadius: 1,
                        bgcolor: dbStatusToUI(concern.status) === 'open' ? 'rgba(255, 193, 7, 0.2)' : dbStatusToUI(concern.status) === 'in_progress' ? 'rgba(33, 150, 243, 0.2)' : 'rgba(76, 175, 80, 0.2)',
                        color: dbStatusToUI(concern.status) === 'open' ? '#ffc107' : dbStatusToUI(concern.status) === 'in_progress' ? '#2196f3' : '#4caf50',
                        fontSize: '0.6875rem',
                        fontWeight: 600,
                        textTransform: 'uppercase',
                      }}
                    >
                      {concern.status?.replace('_', ' ')}
                    </Box>
                  </Box>
                  <Typography
                    sx={{
                      fontWeight: 600,
                      fontSize: '0.875rem',
                      color: 'text.primary',
                      mb: 0.5,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {concern.title}
                  </Typography>
                  <Typography sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                    by {concern.author?.full_name || 'Anonymous'} · {timeAgo(concern.created_at)}
                  </Typography>
                </Box>
              ))
            )}
            <Box
              onClick={() => router.push('/user_dashboard/concerns')}
              sx={{
                p: 2,
                cursor: 'pointer',
                borderTop: '1px solid rgba(0, 0, 0, 0.12)',
                '&:hover': {
                  bgcolor: 'rgba(0, 0, 0, 0.04)',
                },
              }}
            >
              <Typography sx={{ color: '#7B1113', fontSize: '0.9375rem' }}>
                Show more
              </Typography>
            </Box>
          </SidebarCard>
        </>
      )}

      {/* ANNOUNCEMENTS PAGE sidebar */}
      {pathname === '/user_dashboard/announcements' && (
        <SidebarCard title="Categories">
          {categories.map((category, index) => (
            <SidebarListItem key={index} row>
              <Typography sx={{ fontSize: '0.9375rem', color: 'text.primary' }}>
                {category.name}
              </Typography>
              <Typography sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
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
            {loading ? (
              <Box sx={{ display: 'flex', justifyContent: 'center', p: 2 }}>
                <CircularProgress size={20} />
              </Box>
            ) : (
              <Box sx={{ px: 2, pb: 2 }}>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1.5 }}>
                  <Typography sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Total Concerns</Typography>
                  <Typography sx={{ fontSize: '0.875rem', color: 'text.primary', fontWeight: 600 }}>{concernStats.total}</Typography>
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1.5 }}>
                  <Typography sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Open</Typography>
                  <Typography sx={{ fontSize: '0.875rem', color: '#ffc107', fontWeight: 600 }}>{concernStats.open}</Typography>
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between', mb: 1.5 }}>
                  <Typography sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>In Progress</Typography>
                  <Typography sx={{ fontSize: '0.875rem', color: '#2196f3', fontWeight: 600 }}>{concernStats.inProgress}</Typography>
                </Box>
                <Box sx={{ display: 'flex', justifyContent: 'space-between' }}>
                  <Typography sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>Resolved</Typography>
                  <Typography sx={{ fontSize: '0.875rem', color: '#4caf50', fontWeight: 600 }}>{concernStats.resolved}</Typography>
                </Box>
              </Box>
            )}
          </SidebarCard>

          {/* Categories Card */}
          <SidebarCard title="Categories" noPadding>
            {loading ? (
              <Box sx={{ display: 'flex', justifyContent: 'center', p: 2 }}>
                <CircularProgress size={20} />
              </Box>
            ) : concernStats.categories.length === 0 ? (
              <Box sx={{ p: 2 }}>
                <Typography sx={{ fontSize: '0.8125rem', color: 'text.secondary' }}>
                  No categories yet
                </Typography>
              </Box>
            ) : (
              concernStats.categories.map((category, index) => (
                <SidebarListItem key={index} row>
                  <Typography sx={{ fontSize: '0.9375rem', color: 'text.primary' }}>
                    {category.name}
                  </Typography>
                  <Typography sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                    {category.count}
                  </Typography>
                </SidebarListItem>
              ))
            )}
          </SidebarCard>
        </>
      )}

      {/* SUGGESTIONS PAGE sidebar */}
      {pathname === '/user_dashboard/suggestions' && (
        <>
          <SidebarCard title="Top Categories">
            {loading ? (
              <Box sx={{ display: 'flex', justifyContent: 'center', p: 2 }}>
                <CircularProgress size={20} />
              </Box>
            ) : suggestionCategories.length === 0 ? (
              <Box sx={{ p: 2 }}>
                <Typography sx={{ fontSize: '0.8125rem', color: 'text.secondary' }}>
                  No suggestions yet
                </Typography>
              </Box>
            ) : (
              suggestionCategories.map((category, index) => (
                <SidebarListItem key={index} row>
                  <Typography sx={{ fontSize: '0.9375rem', color: 'text.primary' }}>
                    {category.name}
                  </Typography>
                  <Typography sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                    {category.count} {category.count === 1 ? 'idea' : 'ideas'}
                  </Typography>
                </SidebarListItem>
              ))
            )}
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
                  <Typography sx={{ fontSize: '0.875rem', color: 'text.secondary', lineHeight: 1.4 }}>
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
              <Typography sx={{ fontSize: '0.875rem', color: 'text.secondary', mb: 2, lineHeight: 1.5 }}>
                Customize what notifications you receive.
              </Typography>
              {[
                { label: 'Announcements', key: 'announcements' as const },
                { label: 'Concern Updates', key: 'concernUpdates' as const },
                { label: 'Comments & Replies', key: 'comments' as const },
                { label: 'Suggestion Votes', key: 'votes' as const },
              ].map((pref, index) => {
                const enabled = notifPrefs[pref.key];
                return (
                  <Box
                    key={index}
                    sx={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      py: 1,
                      borderBottom: index < 3 ? '1px solid rgba(0, 0, 0, 0.12)' : 'none',
                    }}
                  >
                    <Typography sx={{ fontSize: '0.875rem', color: 'text.primary' }}>
                      {pref.label}
                    </Typography>
                    <Box
                      onClick={() => togglePref(pref.key)}
                      sx={{
                        width: 36,
                        height: 20,
                        borderRadius: 10,
                        bgcolor: enabled ? '#7B1113' : '#333',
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
                          left: enabled ? 18 : 2,
                          transition: 'left 0.2s',
                        }}
                      />
                    </Box>
                  </Box>
                );
              })}
            </Box>
          </SidebarCard>

          <SidebarCard title="This Week">
            <Box sx={{ px: 2, pb: 2 }}>
              {[
                { label: 'New Announcements', count: thisWeekStats.announcements },
                { label: 'Concern Updates', count: thisWeekStats.concerns },
                { label: 'New Likes', count: thisWeekStats.likes },
                { label: 'New Comments', count: thisWeekStats.comments },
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
                  <Typography sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                    {stat.label}
                  </Typography>
                  <Typography sx={{ fontSize: '0.875rem', color: 'text.primary', fontWeight: 600 }}>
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
                    borderBottom: index < 2 ? '1px solid rgba(0, 0, 0, 0.12)' : 'none',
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
                    <Typography sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
                      {stat.label}
                    </Typography>
                  </Box>
                  <Typography sx={{ fontWeight: 700, fontSize: '1rem', color: 'text.primary' }}>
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
                    borderBottom: index < 2 ? '1px solid rgba(0, 0, 0, 0.12)' : 'none',
                  }}
                >
                  <Typography sx={{ fontSize: '0.8125rem', color: 'text.secondary', mb: 0.25 }}>
                    {info.label}
                  </Typography>
                  <Typography sx={{ fontSize: '0.9375rem', color: 'text.primary' }}>
                    {info.value}
                  </Typography>
                </Box>
              ))}
            </Box>
          </SidebarCard>
        </>
      )}

      {/* BUG REPORTS PAGE sidebar */}
      {pathname === '/user_dashboard/bug-reports' && (
        <>
          <SidebarCard title="Reporting Tips">
            <Box sx={{ px: 2, pb: 2 }}>
              {[
                'Include a clear, descriptive title',
                'Describe exact steps to reproduce the bug',
                'Note what you expected vs what happened',
                'Include the page URL where the bug occurs',
                'Set the correct severity level',
              ].map((tip, index) => (
                <Box key={index} sx={{ display: 'flex', alignItems: 'flex-start', gap: 1, mb: 1 }}>
                  <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: '#f44336', mt: 0.75, flexShrink: 0 }} />
                  <Typography sx={{ fontSize: '0.875rem', color: 'text.secondary', lineHeight: 1.4 }}>
                    {tip}
                  </Typography>
                </Box>
              ))}
            </Box>
          </SidebarCard>

          <SidebarCard title="Severity Guide">
            <Box sx={{ px: 2, pb: 2 }}>
              {[
                { level: 'Critical', desc: 'System is unusable or data loss', color: '#9c27b0' },
                { level: 'High', desc: 'Major feature is broken', color: '#f44336' },
                { level: 'Medium', desc: 'Feature works but has issues', color: '#ff9800' },
                { level: 'Low', desc: 'Minor visual or cosmetic issue', color: '#4caf50' },
              ].map((sev, index) => (
                <Box key={index} sx={{ display: 'flex', alignItems: 'center', gap: 1.5, py: 1, borderBottom: index < 3 ? '1px solid rgba(0,0,0,0.08)' : 'none' }}>
                  <Box sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: sev.color, flexShrink: 0 }} />
                  <Box>
                    <Typography sx={{ fontSize: '0.875rem', fontWeight: 600, color: 'text.primary' }}>{sev.level}</Typography>
                    <Typography sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>{sev.desc}</Typography>
                  </Box>
                </Box>
              ))}
            </Box>
          </SidebarCard>
        </>
      )}

      {/* FEEDBACK PAGE sidebar */}
      {pathname === '/user_dashboard/feedback' && (
        <>
          <SidebarCard title="We Value Your Input">
            <Box sx={{ px: 2, pb: 2 }}>
              <Typography sx={{ fontSize: '0.875rem', color: 'text.secondary', lineHeight: 1.6, mb: 1.5 }}>
                Your feedback helps us improve the Barangay U.P. Campus platform for everyone in the community.
              </Typography>
              <Typography sx={{ fontSize: '0.875rem', color: 'text.secondary', lineHeight: 1.6 }}>
                All feedback is reviewed by the development team and used to prioritize improvements.
              </Typography>
            </Box>
          </SidebarCard>

          <SidebarCard title="Feedback Categories">
            <Box sx={{ px: 2, pb: 2 }}>
              {[
                { name: 'General', desc: 'Overall platform experience' },
                { name: 'User Interface', desc: 'Layout, design, navigation' },
                { name: 'Performance', desc: 'Speed, loading times' },
                { name: 'Features', desc: 'Functionality improvements' },
                { name: 'Accessibility', desc: 'Ease of use for everyone' },
              ].map((cat, index) => (
                <Box key={index} sx={{ py: 1, borderBottom: index < 4 ? '1px solid rgba(0,0,0,0.08)' : 'none' }}>
                  <Typography sx={{ fontSize: '0.875rem', fontWeight: 600, color: 'text.primary' }}>{cat.name}</Typography>
                  <Typography sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>{cat.desc}</Typography>
                </Box>
              ))}
            </Box>
          </SidebarCard>
        </>
      )}

      {/* FEATURE REQUEST PAGE sidebar */}
      {pathname === '/user_dashboard/feature-request' && (
        <>
          <SidebarCard title="How It Works">
            <Box sx={{ px: 2, pb: 2 }}>
              {[
                { step: '1', text: 'Submit your feature idea with a clear description' },
                { step: '2', text: 'Community members can upvote ideas they support' },
                { step: '3', text: 'Most-voted features get reviewed by the barangay team' },
                { step: '4', text: 'Approved features move to "Planned" status' },
              ].map((item, index) => (
                <Box key={index} sx={{ display: 'flex', alignItems: 'flex-start', gap: 1.5, mb: 1.5 }}>
                  <Box sx={{ width: 24, height: 24, borderRadius: '50%', bgcolor: '#7B111320', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <Typography sx={{ fontSize: '0.75rem', fontWeight: 700, color: '#7B1113' }}>{item.step}</Typography>
                  </Box>
                  <Typography sx={{ fontSize: '0.875rem', color: 'text.secondary', lineHeight: 1.4 }}>{item.text}</Typography>
                </Box>
              ))}
            </Box>
          </SidebarCard>

          <SidebarCard title="Request Status Guide">
            <Box sx={{ px: 2, pb: 2 }}>
              {[
                { status: 'Pending', desc: 'Awaiting review', color: '#ff9800' },
                { status: 'Under Review', desc: 'Being evaluated', color: '#2196f3' },
                { status: 'Planned', desc: 'Approved for development', color: '#9c27b0' },
                { status: 'Implemented', desc: 'Feature is live!', color: '#4caf50' },
              ].map((s, index) => (
                <Box key={index} sx={{ display: 'flex', alignItems: 'center', gap: 1.5, py: 1, borderBottom: index < 3 ? '1px solid rgba(0,0,0,0.08)' : 'none' }}>
                  <Box sx={{ width: 10, height: 10, borderRadius: '50%', bgcolor: s.color, flexShrink: 0 }} />
                  <Box>
                    <Typography sx={{ fontSize: '0.875rem', fontWeight: 600, color: 'text.primary' }}>{s.status}</Typography>
                    <Typography sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>{s.desc}</Typography>
                  </Box>
                </Box>
              ))}
            </Box>
          </SidebarCard>
        </>
      )}

      {/* HOW TO PAGE sidebar */}
      {pathname === '/user_dashboard/how-to' && (
        <>
          <SidebarCard title="Quick Links">
            <Box sx={{ pb: 1 }}>
              {[
                { label: 'Home Feed', path: '/user_dashboard' },
                { label: 'Announcements', path: '/user_dashboard/announcements' },
                { label: 'Report a Concern', path: '/user_dashboard/concerns' },
                { label: 'Make a Suggestion', path: '/user_dashboard/suggestions' },
                { label: 'Your Profile', path: '/user_dashboard/profile' },
                { label: 'Settings', path: '/user_dashboard/settings' },
              ].map((link, index) => (
                <SidebarListItem key={index}>
                  <Typography
                    onClick={() => router.push(link.path)}
                    sx={{ fontSize: '0.9375rem', color: '#7B1113', cursor: 'pointer', '&:hover': { textDecoration: 'underline' } }}
                  >
                    {link.label}
                  </Typography>
                </SidebarListItem>
              ))}
            </Box>
          </SidebarCard>

          <SidebarCard title="Need More Help?">
            <Box sx={{ px: 2, pb: 2 }}>
              <Typography sx={{ fontSize: '0.875rem', color: 'text.secondary', lineHeight: 1.6, mb: 1 }}>
                Can&apos;t find what you&apos;re looking for? You can:
              </Typography>
              {[
                "Submit a bug report if something is broken",
                "Send feedback to help us improve",
                "Request a new feature you'd like to see",
              ].map((tip, index) => (
                <Box key={index} sx={{ display: 'flex', alignItems: 'flex-start', gap: 1, mb: 0.75 }}>
                  <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: '#7B1113', mt: 0.75, flexShrink: 0 }} />
                  <Typography sx={{ fontSize: '0.875rem', color: 'text.secondary', lineHeight: 1.4 }}>{tip}</Typography>
                </Box>
              ))}
            </Box>
          </SidebarCard>
        </>
      )}

      {/* SETTINGS PAGE sidebar */}
      {pathname === '/user_dashboard/settings' && (
        <>
          <SidebarCard title="Account Security">
            <Box sx={{ px: 2, pb: 2 }}>
              <Typography sx={{ fontSize: '0.875rem', color: 'text.secondary', lineHeight: 1.6, mb: 1.5 }}>
                Keep your account secure by using a strong password and enabling email notifications for important updates.
              </Typography>
              {[
                "Use at least 8 characters",
                "Mix uppercase, lowercase, and numbers",
                "Don't share your password with anyone",
                "Change your password regularly",
              ].map((tip, index) => (
                <Box key={index} sx={{ display: 'flex', alignItems: 'flex-start', gap: 1, mb: 0.75 }}>
                  <Box sx={{ width: 6, height: 6, borderRadius: '50%', bgcolor: '#4caf50', mt: 0.75, flexShrink: 0 }} />
                  <Typography sx={{ fontSize: '0.875rem', color: 'text.secondary', lineHeight: 1.4 }}>{tip}</Typography>
                </Box>
              ))}
            </Box>
          </SidebarCard>

          <SidebarCard title="About This Platform">
            <Box sx={{ px: 2, pb: 2 }}>
              {[
                { label: 'Platform', value: 'Barangay U.P. Campus' },
                { label: 'Version', value: '1.0.0' },
                { label: 'Maintained by', value: 'Barangay IT Team' },
              ].map((info, index) => (
                <Box key={index} sx={{ py: 1, borderBottom: index < 2 ? '1px solid rgba(0,0,0,0.08)' : 'none' }}>
                  <Typography sx={{ fontSize: '0.8125rem', color: 'text.secondary', mb: 0.25 }}>{info.label}</Typography>
                  <Typography sx={{ fontSize: '0.9375rem', color: 'text.primary' }}>{info.value}</Typography>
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
        bgcolor: 'background.paper',
        borderRadius: 3,
        mb: 2,
        overflow: 'hidden',
        border: 1, borderColor: 'divider',
      }}
    >
      <Box sx={{ p: 2, pb: 1 }}>
        <Typography sx={{ fontWeight: 700, fontSize: '1.25rem', color: 'text.primary' }}>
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
          bgcolor: 'rgba(0, 0, 0, 0.04)',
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
