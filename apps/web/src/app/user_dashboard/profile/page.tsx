'use client';

import { useState, useEffect } from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import Avatar from '@mui/material/Avatar';
import Button from '@mui/material/Button';
import Tabs from '@mui/material/Tabs';
import Tab from '@mui/material/Tab';
import Chip from '@mui/material/Chip';
import CalendarMonthIcon from '@mui/icons-material/CalendarMonth';
import LocationOnIcon from '@mui/icons-material/LocationOn';
import EditIcon from '@mui/icons-material/Edit';
import VerifiedIcon from '@mui/icons-material/Verified';
import ReportProblemIcon from '@mui/icons-material/ReportProblem';
import LightbulbIcon from '@mui/icons-material/Lightbulb';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import TextField from '@mui/material/TextField';
import FormControl from '@mui/material/FormControl';
import InputLabel from '@mui/material/InputLabel';
import Select from '@mui/material/Select';
import MenuItem from '@mui/material/MenuItem';
import PostCard, { Post } from '@/components/dashboard/PostCard';
import PostSkeleton from '@/components/dashboard/PostSkeleton';
import { createClient } from '@/lib/supabase/client';
import type { Database } from '@barangay/shared';
import { dbStatusToUI, type ConcernStatusUi } from '@/lib/utils/statusHelpers';
import { errorMessage } from '@/lib/utils/errors';
import { handleFromName, timeAgo } from '@/lib/utils/formatters';
import { getSessionProfile, getSessionUser } from '@/lib/supabase/session';

const getStatusColor = (status: string) => {
  switch (status) {
    case 'open':
      return { bg: 'rgba(255, 152, 0, 0.15)', text: '#FF9800' };
    case 'in_progress':
      return { bg: 'rgba(33, 150, 243, 0.15)', text: '#2196F3' };
    case 'resolved':
      return { bg: 'rgba(76, 175, 80, 0.15)', text: '#4CAF50' };
    default:
      return { bg: 'rgba(158, 158, 158, 0.15)', text: '#9E9E9E' };
  }
};

/** The full profile row, straight off the generated schema. */
type ProfileRow = Database['public']['Tables']['user_profiles']['Row'];
/**
 * The editable subset of a profile.
 *
 * MUI selects use '' for "nothing chosen", while the columns are nullable
 * enums. The empty string is therefore part of the form's vocabulary and is
 * normalised back to null on save -- see handleSaveProfile.
 */
type ProfileUpdate = Database['public']['Tables']['user_profiles']['Update'];
type OrEmpty<T> = T | '';

type ProfileEditForm = Omit<
  Partial<ProfileUpdate>,
  'suffix' | 'living_with' | 'gender' | 'residency_type' | 'address_area'
> & {
  suffix?: OrEmpty<NonNullable<ProfileUpdate['suffix']>> | null;
  living_with?: OrEmpty<NonNullable<ProfileUpdate['living_with']>> | null;
  gender?: OrEmpty<NonNullable<ProfileUpdate['gender']>>;
  residency_type?: OrEmpty<NonNullable<ProfileUpdate['residency_type']>>;
  address_area?: OrEmpty<NonNullable<ProfileUpdate['address_area']>>;
};
/** What the concern list actually renders, after mapping. */
interface ConcernSummary {
  id: number;
  title: string;
  status: ConcernStatusUi;
  priority: string;
  time: string;
  replies: number;
}

/** What the suggestion list actually renders, after mapping. */
interface SuggestionSummary {
  id: number;
  title: string;
  upvotes: number;
  comments: number;
  time: string;
}


/**
 * Turns the form's '' placeholders back into the nulls the columns expect.
 * Keys the user never touched are left out entirely so a partial edit cannot
 * blank unrelated fields.
 */
function toProfileUpdate(form: ProfileEditForm): ProfileUpdate {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(form)) {
    out[key] = value === '' ? null : value;
  }
  return out as ProfileUpdate;
}

export default function ProfilePage() {
  const supabase = createClient();
  const [activeTab, setActiveTab] = useState(0);
  const [posts, setPosts] = useState<Post[]>([]);
  const [fullProfile, setFullProfile] = useState<ProfileRow | null>(null);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editForm, setEditForm] = useState<ProfileEditForm>({});
  const [userData, setUserData] = useState({
    name: 'Loading...',
    handle: '@loading',
    avatar: null,
    coverPhoto: null,
    bio: 'Loading profile...',
    location: '',
    joinedDate: '',
    isVerified: false,
    stats: { posts: 0, concerns: 0, suggestions: 0 },
  });
  
  const [userConcerns, setUserConcerns] = useState<ConcernSummary[]>([]);
  const [userSuggestions, setUserSuggestions] = useState<SuggestionSummary[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  
  const handleUpdateProfile = async () => {
    try {
      setIsLoading(true);
      const user = await getSessionUser();
      if (!user) return;
      
      const payload = toProfileUpdate(editForm);

      const { error } = await supabase
        .from('user_profiles')
        .update(payload)
        .eq('id', user.id);
        
      if (error) throw error;
      
      setEditModalOpen(false);
      window.location.reload();
    } catch (e) {
      alert("Error updating profile: " + (e instanceof Error ? errorMessage(e) : String(e)));
      setIsLoading(false);
    }
  };
  
  useEffect(() => {
    async function loadData() {
      const user = await getSessionUser();
      if (!user) {
         setIsLoading(false);
         return;
      }
      
      // These four do not depend on each other, so they go out together.
      // Awaiting them in turn made the page wait for the sum of four round
      // trips. The profile itself comes from the shared session cache, which
      // the layout has usually already populated.
      const [prof, { data: concerns }, { data: suggs }, { data: postsData }] = await Promise.all([
        getSessionProfile(),
        supabase
          .from('concerns')
          .select('*')
          .eq('submitter_id', user.id)
          .order('created_at', { ascending: false })
          .limit(20),
        supabase
          .from('suggestions')
          .select('*')
          .eq('author_id', user.id)
          .order('created_at', { ascending: false })
          .limit(20),
        supabase
          .from('posts')
          .select('*, post_likes(user_id), post_comments(id)')
          .eq('author_id', user.id)
          .order('created_at', { ascending: false })
          .limit(20),
      ]);
      
      if (prof) {
        setFullProfile(prof);
        setEditForm({
          first_name: prof.first_name || '',
          last_name: prof.last_name || '',
          middle_name: prof.middle_name || '',
          suffix: prof.suffix || '',
          birthdate: prof.birthdate || '',
          gender: prof.gender || '',
          contact_number: prof.contact_number || '',
          occupation: prof.occupation || '',
          occupation_other: prof.occupation_other || '',
          sectoral_group: prof.sectoral_group || '',
          sectoral_group_other: prof.sectoral_group_other || '',
          address_area: prof.address_area || '',
          address_block: prof.address_block || '',
          address_unit: prof.address_unit || '',
          residency_type: prof.residency_type || '',
          living_with: prof.living_with || '',
          household_count: prof.household_count || 1,
        });
        setUserData({
          name: prof.full_name || 'Anonymous',
          handle: '@' + (prof.email ? prof.email.split('@')[0] : 'user'),
          avatar: null,
          coverPhoto: null,
          bio: 'Proud resident of Barangay U.P. Campus',
          location: 'U.P. Campus, Diliman',
          joinedDate: new Date(prof.created_at).toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
          isVerified: true,
          stats: {
             posts: postsData ? postsData.length : 0,
             concerns: concerns ? concerns.length : 0,
             suggestions: suggs ? suggs.length : 0
          }
        });
      }
      
      if (concerns) {
         setUserConcerns(concerns.map(c => ({
           id: c.id,
           title: c.title || c.description?.substring(0, 30) + '...',
           status: dbStatusToUI(c.status),
           priority: c.category || 'general',
           time: new Date(c.created_at).toLocaleDateString(),
           replies: 0
         })));
      }
      
      if (suggs) {
         setUserSuggestions(suggs.map(s => ({
           id: s.id,
           title: s.title || s.description?.substring(0, 30) + '...',
           upvotes: s.upvotes || 0,
           comments: 0,
           time: new Date(s.created_at).toLocaleDateString()
         })));
      }
      if (postsData) {
         setPosts(postsData.map(post => ({
           id: post.id,
           type: 'post',
           // These are the viewer's own posts, so the author is the profile
           // already loaded above -- no lookup needed.
           author: {
             id: post.author_id,
             name: prof?.full_name || 'Unknown',
             handle: `@${handleFromName(prof?.full_name)}`,
             avatar: prof?.avatar_url || null,
             isVerified: prof?.is_verified || false,
             isOfficial: prof?.role === 'ADMIN' || prof?.role === 'MODERATOR',
           },
           time: timeAgo(post.created_at),
           timestamp: post.created_at,
           content: post.content,
           image: post.image_urls?.[0] || null,
           stats: { comments: post.post_comments?.length || 0, reposts: 0, likes: post.post_likes?.length || 0, views: post.views_count || 0 },
           isLiked: post.post_likes?.some((like) => like.user_id === user.id) || false,
           isReposted: false,
           isBookmarked: false,
         })));
      }

      setIsLoading(false);
    }
    loadData();
  }, [supabase]);

  const handleTabChange = (_event: React.SyntheticEvent, newValue: number) => {
    setActiveTab(newValue);
  };

  const handleLike = (postId: string | number) => {
    setPosts((prevPosts) =>
      prevPosts.map((post) =>
        post.id === postId
          ? {
              ...post,
              isLiked: !post.isLiked,
              stats: {
                ...post.stats,
                likes: post.isLiked ? post.stats.likes - 1 : post.stats.likes + 1,
              },
            }
          : post
      )
    );
  };

  return (
    <Box>
      <Box
        sx={{
          position: 'sticky',
          top: 0,
          bgcolor: 'rgba(250, 250, 250, 0.85)',
          backdropFilter: 'blur(12px)',
          zIndex: 10,
          borderBottom: 'none',
        }}
      >
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 2,
            px: 2,
            py: 1.5,
          }}
        >
          <Box>
            <Typography
              variant="h6"
              sx={{
                fontWeight: 700,
                color: 'text.primary',
                fontSize: '1.25rem',
              }}
            >
              Profile
            </Typography>
            <Typography sx={{ color: 'text.secondary', fontSize: '0.8125rem' }}>
              {userData.stats.posts} posts
            </Typography>
          </Box>
        </Box>
      </Box>

      {/* Profile Info */}
      <Box sx={{ px: 2, pb: 2, pt: 3 }}>
        <Box
          sx={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            mb: 3,
          }}
        >
          <Avatar
            sx={{
              width: 134,
              height: 134,
              bgcolor: '#7B1113',
              fontSize: '3rem',
              fontWeight: 600,
              border: '2px solid #1d9bf0',
            }}
          >
            {fullProfile?.full_name?.charAt(0) || userData.name.charAt(0)}
          </Avatar>
          <Button
            variant="outlined"
            startIcon={<EditIcon />}
            onClick={() => setEditModalOpen(true)}
            sx={{
              borderColor: '#536471',
              color: 'text.primary',
              borderRadius: 5,
              textTransform: 'none',
              fontWeight: 700,
              px: 2,
              '&:hover': {
                borderColor: 'text.primary',
                bgcolor: 'rgba(231, 233, 234, 0.1)',
              },
            }}
          >
            Edit profile
          </Button>
        </Box>

        <Box sx={{ mb: 1.5 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
            <Typography
              sx={{
                fontWeight: 700,
                fontSize: '1.25rem',
                color: 'text.primary',
              }}
            >
              {userData.name}
            </Typography>
            {userData.isVerified && (
              <VerifiedIcon sx={{ fontSize: 20, color: '#1d9bf0' }} />
            )}
          </Box>
          <Typography sx={{ color: 'text.secondary', fontSize: '0.9375rem' }}>
            {userData.handle}
          </Typography>
        </Box>

        <Typography
          sx={{
            color: 'text.primary',
            fontSize: '0.9375rem',
            lineHeight: 1.5,
            mb: 1.5,
          }}
        >
          {userData.bio}
        </Typography>

        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 2, mb: 2 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
            <LocationOnIcon sx={{ fontSize: 18, color: 'text.secondary' }} />
            <Typography sx={{ color: 'text.secondary', fontSize: '0.9375rem' }}>
              {userData.location}
            </Typography>
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
            <CalendarMonthIcon sx={{ fontSize: 18, color: 'text.secondary' }} />
            <Typography sx={{ color: 'text.secondary', fontSize: '0.9375rem' }}>
              Joined {userData.joinedDate}
            </Typography>
          </Box>
        </Box>

        <Box sx={{ display: 'flex', gap: 3 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
            <Typography sx={{ fontWeight: 700, color: 'text.primary', fontSize: '0.9375rem' }}>
              {userData.stats.posts}
            </Typography>
            <Typography sx={{ color: 'text.secondary', fontSize: '0.9375rem' }}>
              Posts
            </Typography>
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
            <Typography sx={{ fontWeight: 700, color: 'text.primary', fontSize: '0.9375rem' }}>
              {userData.stats.concerns}
            </Typography>
            <Typography sx={{ color: 'text.secondary', fontSize: '0.9375rem' }}>
              Concerns
            </Typography>
          </Box>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
            <Typography sx={{ fontWeight: 700, color: 'text.primary', fontSize: '0.9375rem' }}>
              {userData.stats.suggestions}
            </Typography>
            <Typography sx={{ color: 'text.secondary', fontSize: '0.9375rem' }}>
              Suggestions
            </Typography>
          </Box>
        </Box>
      </Box>

      <Box sx={{ borderBottom: 1, borderColor: 'divider' }}>
        <Tabs
          value={activeTab}
          onChange={handleTabChange}
          variant="fullWidth"
          sx={{
            '& .MuiTab-root': {
              textTransform: 'none',
              fontWeight: 700,
              fontSize: '0.9375rem',
              color: 'text.secondary',
              '&.Mui-selected': {
                color: 'text.primary',
              },
            },
            '& .MuiTabs-indicator': {
              bgcolor: '#1d9bf0',
              height: 4,
              borderRadius: 4,
            },
          }}
        >
          <Tab label="Posts" />
          <Tab label="Concerns" />
          <Tab label="Suggestions" />
        </Tabs>

        {isLoading ? (
          <PostSkeleton count={3} />
        ) : (
          <>
            {activeTab === 0 && (
              <>
                {posts.length === 0 ? (
                  <Box sx={{ p: 4, textAlign: 'center' }}>
                    <Typography sx={{ color: 'text.secondary', fontSize: '0.9375rem' }}>
                      No posts yet.
                    </Typography>
                  </Box>
                ) : (
                  posts.map((post) => (
                    <PostCard
                      key={`${post.type}-${post.id}`}
                      post={post}
                      currentUser={fullProfile ? { id: fullProfile.id } : null}
                      onLike={handleLike}
                      onCommentToggle={() => alert('Comments view available on main feed')}
                      onDelete={() => alert('Delete available on main feed')}
                      onReport={() => alert('Report available on main feed')}
                    />
                  ))
                )}
              </>
            )}

            {activeTab === 1 && (
              <>
                {userConcerns.length === 0 ? (
                  <Box sx={{ p: 4, textAlign: 'center' }}>
                    <Typography sx={{ color: 'text.secondary', fontSize: '0.9375rem' }}>
                      No concerns submitted.
                    </Typography>
                  </Box>
                ) : (
                  userConcerns.map((concern) => {
                    const statusColor = getStatusColor(concern.status);
                    return (
                      <Box
                        key={concern.id}
                        sx={{
                          p: 2,
                          borderBottom: 'none',
                          cursor: 'pointer',
                          '&:hover': {
                            bgcolor: 'rgba(231, 233, 234, 0.03)',
                          },
                        }}
                      >
                        <Box sx={{ display: 'flex', gap: 1.5 }}>
                          <Box
                            sx={{
                              width: 40,
                              height: 40,
                              borderRadius: '50%',
                              bgcolor: 'rgba(33, 150, 243, 0.15)',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                          >
                            <ReportProblemIcon sx={{ color: '#2196F3', fontSize: 20 }} />
                          </Box>
                          <Box sx={{ flex: 1 }}>
                            <Typography
                              sx={{
                                fontWeight: 700,
                                fontSize: '0.9375rem',
                                color: 'text.primary',
                                mb: 0.5,
                              }}
                            >
                              {concern.title}
                            </Typography>
                            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
                              <Chip
                                label={concern.status === 'in_progress' ? 'In Progress' : concern.status.charAt(0).toUpperCase() + concern.status.slice(1)}
                                size="small"
                                sx={{
                                  bgcolor: statusColor.bg,
                                  color: statusColor.text,
                                  fontWeight: 600,
                                  fontSize: '0.75rem',
                                  height: 24,
                                }}
                              />
                              <Typography sx={{ color: 'text.secondary', fontSize: '0.8125rem' }}>
                                {concern.time} · {concern.replies} replies
                              </Typography>
                            </Box>
                          </Box>
                        </Box>
                      </Box>
                    );
                  })
                )}
              </>
            )}

            {activeTab === 2 && (
              <>
                {userSuggestions.length === 0 ? (
                  <Box sx={{ p: 4, textAlign: 'center' }}>
                    <Typography sx={{ color: 'text.secondary', fontSize: '0.9375rem' }}>
                      No suggestions yet.
                    </Typography>
                  </Box>
                ) : (
                  userSuggestions.map((suggestion) => (
                    <Box
                      key={suggestion.id}
                      sx={{
                        p: 2,
                        borderBottom: 'none',
                        cursor: 'pointer',
                        '&:hover': {
                          bgcolor: 'rgba(231, 233, 234, 0.03)',
                        },
                      }}
                    >
                      <Box sx={{ display: 'flex', gap: 1.5 }}>
                        <Box
                          sx={{
                            width: 40,
                            height: 40,
                            borderRadius: '50%',
                            bgcolor: 'rgba(255, 152, 0, 0.15)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                          }}
                        >
                          <LightbulbIcon sx={{ color: '#FF9800', fontSize: 20 }} />
                        </Box>
                        <Box sx={{ flex: 1 }}>
                          <Typography
                            sx={{
                              fontWeight: 700,
                              fontSize: '0.9375rem',
                              color: 'text.primary',
                              mb: 0.5,
                            }}
                          >
                            {suggestion.title}
                          </Typography>
                          <Typography sx={{ color: 'text.secondary', fontSize: '0.8125rem', mb: 1 }}>
                            {suggestion.time}
                          </Typography>
                          <Box sx={{ display: 'flex', gap: 2 }}>
                            <Typography sx={{ color: 'text.secondary', fontSize: '0.8125rem' }}>
                              {suggestion.upvotes} upvotes
                            </Typography>
                            <Typography sx={{ color: 'text.secondary', fontSize: '0.8125rem' }}>
                              {suggestion.comments} comments
                            </Typography>
                          </Box>
                        </Box>
                      </Box>
                    </Box>
                  ))
                )}
              </>
            )}
          </>
        )}
      </Box>

      {/* Edit Profile Modal */}
      <Dialog
        open={editModalOpen}
        onClose={() => setEditModalOpen(false)}
        maxWidth="md"
        fullWidth
        PaperProps={{ sx: { borderRadius: 3 } }}
      >
        <DialogTitle sx={{ fontWeight: 700, borderBottom: '1px solid', borderColor: 'divider' }}>Edit Profile</DialogTitle>
        <DialogContent sx={{ pt: '24px !important' }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5 }}>
            <Typography sx={{ fontWeight: 700, fontSize: '1rem', color: '#7B1113', mt: 1 }}>Personal Information</Typography>

            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
              <TextField label="First Name" fullWidth value={editForm.first_name || ''} onChange={(e) => setEditForm((prev) => ({ ...prev, first_name: e.target.value }))} size="small" />
              <TextField label="Last Name" fullWidth value={editForm.last_name || ''} onChange={(e) => setEditForm((prev) => ({ ...prev, last_name: e.target.value }))} size="small" />
              <TextField label="Middle Name" fullWidth value={editForm.middle_name || ''} onChange={(e) => setEditForm((prev) => ({ ...prev, middle_name: e.target.value }))} size="small" />
              <FormControl size="small" fullWidth>
                <InputLabel>Suffix</InputLabel>
                <Select label="Suffix" value={editForm.suffix || ''} onChange={(e) => setEditForm((prev) => ({ ...prev, suffix: e.target.value as ProfileEditForm['suffix'] }))}>
                  <MenuItem value="">None</MenuItem>
                  {['Jr.', 'Sr.', 'II', 'III', 'IV', 'V'].map(s => <MenuItem key={s} value={s}>{s}</MenuItem>)}
                </Select>
              </FormControl>
            </Box>

            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
              <TextField label="Birthdate" type="date" fullWidth value={editForm.birthdate || ''} onChange={(e) => setEditForm((prev) => ({ ...prev, birthdate: e.target.value }))} size="small" InputLabelProps={{ shrink: true }} />
              <FormControl size="small" fullWidth>
                <InputLabel>Gender</InputLabel>
                <Select label="Gender" value={editForm.gender || ''} onChange={(e) => setEditForm((prev) => ({ ...prev, gender: e.target.value as ProfileEditForm['gender'] }))}>
                  {['Male', 'Female', 'Other', 'Prefer not to say'].map(g => <MenuItem key={g} value={g}>{g}</MenuItem>)}
                </Select>
              </FormControl>
            </Box>

            <TextField label="Contact Number" fullWidth value={editForm.contact_number || ''} onChange={(e) => setEditForm((prev) => ({ ...prev, contact_number: e.target.value }))} size="small" />

            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
              <FormControl size="small" fullWidth>
                <InputLabel>Occupation</InputLabel>
                <Select label="Occupation" value={editForm.occupation || ''} onChange={(e) => setEditForm((prev) => ({ ...prev, occupation: e.target.value }))}>
                  {['Student', 'Government Employee', 'Private Employee', 'Self-employed/Business Owner', 'Freelancer', 'Healthcare Worker', 'Teacher/Educator', 'OFW (Overseas Filipino Worker)', 'Retired', 'Homemaker', 'Unemployed', 'Others'].map(o => <MenuItem key={o} value={o}>{o}</MenuItem>)}
                </Select>
              </FormControl>
              <FormControl size="small" fullWidth>
                <InputLabel>Sectoral Group</InputLabel>
                <Select label="Sectoral Group" value={editForm.sectoral_group || ''} onChange={(e) => setEditForm((prev) => ({ ...prev, sectoral_group: e.target.value }))}>
                  {['Student', 'Solo Parent', 'Mother', 'Senior Citizen', 'PWD (Person with Disability)', 'Worker/Employee', 'Business Owner', 'Unemployed', 'OFW Dependent', 'Others'].map(s => <MenuItem key={s} value={s}>{s}</MenuItem>)}
                </Select>
              </FormControl>
            </Box>

            {editForm.occupation === 'Others' && (
              <TextField label="Other Occupation (specify)" fullWidth value={editForm.occupation_other || ''} onChange={(e) => setEditForm((prev) => ({ ...prev, occupation_other: e.target.value }))} size="small" />
            )}
            {editForm.sectoral_group === 'Others' && (
              <TextField label="Other Sectoral Group (specify)" fullWidth value={editForm.sectoral_group_other || ''} onChange={(e) => setEditForm((prev) => ({ ...prev, sectoral_group_other: e.target.value }))} size="small" />
            )}

            <FormControl size="small" fullWidth>
              <InputLabel>Who do you live with?</InputLabel>
              <Select label="Who do you live with?" value={editForm.living_with || ''} onChange={(e) => setEditForm((prev) => ({ ...prev, living_with: e.target.value as ProfileEditForm['living_with'] }))}>
                {['family', 'non-family', 'alone'].map(l => <MenuItem key={l} value={l}>{l.charAt(0).toUpperCase() + l.slice(1)}</MenuItem>)}
              </Select>
            </FormControl>

            <Typography sx={{ fontWeight: 700, fontSize: '1rem', color: '#7B1113', mt: 2 }}>Address & Contact</Typography>

            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
              <FormControl size="small" fullWidth>
                <InputLabel>Address Area</InputLabel>
                <Select label="Address Area" value={editForm.address_area || ''} onChange={(e) => setEditForm((prev) => ({ ...prev, address_area: e.target.value as ProfileEditForm['address_area'] }))}>
                  {Array.from({ length: 18 }, (_, i) => 'Area ' + (i + 1)).map(a => <MenuItem key={a} value={a}>{a}</MenuItem>)}
                </Select>
              </FormControl>
              <FormControl size="small" fullWidth>
                <InputLabel>Residency Type</InputLabel>
                <Select label="Residency Type" value={editForm.residency_type || ''} onChange={(e) => setEditForm((prev) => ({ ...prev, residency_type: e.target.value as ProfileEditForm['residency_type'] }))}>
                  {['Owner', 'Renter', 'Boarder', 'Family Member'].map(r => <MenuItem key={r} value={r}>{r}</MenuItem>)}
                </Select>
              </FormControl>
            </Box>

            <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' }, gap: 2 }}>
              <TextField label="Address Block" fullWidth value={editForm.address_block || ''} onChange={(e) => setEditForm((prev) => ({ ...prev, address_block: e.target.value }))} size="small" />
              <TextField label="Address Unit" fullWidth value={editForm.address_unit || ''} onChange={(e) => setEditForm((prev) => ({ ...prev, address_unit: e.target.value }))} size="small" />
            </Box>

            <TextField label="Household Count" type="number" fullWidth value={editForm.household_count || 1} onChange={(e) => setEditForm((prev) => ({ ...prev, household_count: parseInt(e.target.value) || 1 }))} size="small" InputProps={{ inputProps: { min: 1 } }} />

          </Box>
        </DialogContent>
        <DialogActions sx={{ p: 2, borderTop: '1px solid', borderColor: 'divider' }}>
          <Button onClick={() => setEditModalOpen(false)} sx={{ color: 'text.secondary', textTransform: 'none' }}>Cancel</Button>
          <Button
            onClick={handleUpdateProfile}
            variant="contained"
            sx={{ bgcolor: '#7B1113', '&:hover': { bgcolor: '#5a0c0e' }, textTransform: 'none', fontWeight: 700 }}
          >
            Save Changes
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
