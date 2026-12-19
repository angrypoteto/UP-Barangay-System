'use client';

import { useState, useEffect } from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import Avatar from '@mui/material/Avatar';
import IconButton from '@mui/material/IconButton';
import MoreHorizIcon from '@mui/icons-material/MoreHoriz';
import VerifiedIcon from '@mui/icons-material/Verified';
import PushPinIcon from '@mui/icons-material/PushPin';
import CircularProgress from '@mui/material/CircularProgress';
import { formatNumber } from '@/lib/utils/formatters';
import { createClient } from '@/lib/supabase/client';
import type { Database } from '@barangay/shared';
import { authorFrom, fetchPublicProfiles } from '@/lib/supabase/publicProfiles';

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

type AnnouncementWithAuthor = Database['public']['Tables']['announcements']['Row'] & {
  author: { id: string; full_name: string | null; avatar_url: string | null; is_verified: boolean; role: string } | null;
};

export default function AnnouncementsPage() {
  const [announcements, setAnnouncements] = useState<AnnouncementWithAuthor[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchAnnouncements = async () => {
      const supabase = createClient();
      const { data } = await supabase
        .from('announcements')
        .select('*')
        .eq('is_published', true)
        .order('is_pinned', { ascending: false })
        .order('created_at', { ascending: false });
      
      // Author details via get_public_profiles: residents cannot read one
      // another's profile rows any more.
      const authors = await fetchPublicProfiles(
        supabase,
        (data || []).map((a) => a.author_id)
      );
      setAnnouncements(
        (data || []).map((a) => ({ ...a, author: authorFrom(authors, a.author_id, 'Barangay') }))
      );
      setLoading(false);
    };
    fetchAnnouncements();
  }, []);

  return (
    <Box>
      {/* Header */}
      <Box
        sx={{
          position: 'sticky',
          top: 0,
          bgcolor: 'rgba(250, 250, 250, 0.85)',
          backdropFilter: 'blur(12px)',
          zIndex: 10,
          borderBottom: 'none',
          display: 'flex',
          alignItems: 'center',
          gap: 2,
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
          Announcements
        </Typography>
      </Box>

      {/* Announcements List */}
      {loading ? (
        <Box sx={{ display: 'flex', justifyContent: 'center', p: 4 }}>
          <CircularProgress sx={{ color: '#7B1113' }} />
        </Box>
      ) : announcements.length === 0 ? (
        <Box sx={{ p: 4, textAlign: 'center' }}>
          <Typography sx={{ color: 'text.secondary', fontSize: '0.9375rem' }}>
            No announcements available.
          </Typography>
        </Box>
      ) : (
        announcements.map((announcement) => (
          <Box
            key={announcement.id}
            sx={{
              p: 2,
              borderBottom: 'none',
              cursor: 'pointer',
              transition: 'background-color 0.2s',
              '&:hover': {
                bgcolor: 'rgba(0, 0, 0, 0.04)',
              },
            }}
          >
            {/* Pinned indicator */}
            {announcement.is_pinned && (
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1, ml: 6.5 }}>
                <PushPinIcon sx={{ fontSize: 14, color: 'text.secondary' }} />
                <Typography sx={{ fontSize: '0.8125rem', color: 'text.secondary', fontWeight: 500 }}>
                  Pinned
                </Typography>
              </Box>
            )}

            <Box sx={{ display: 'flex', gap: 1.5 }}>
              {/* Avatar */}
              <Avatar
                src={announcement.author?.avatar_url || ''}
                sx={{
                  width: 40,
                  height: 40,
                  bgcolor: '#7B1113',
                  fontSize: '0.875rem',
                  fontWeight: 600,
                  flexShrink: 0,
                }}
              >
                {announcement.author?.full_name ? announcement.author.full_name.charAt(0) : 'B'}
              </Avatar>

              {/* Content */}
              <Box sx={{ flex: 1, minWidth: 0 }}>
                {/* Header */}
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mb: 0.25 }}>
                  <Typography
                    sx={{
                      fontWeight: 700,
                      fontSize: '0.9375rem',
                      color: 'text.primary',
                      '&:hover': {
                        textDecoration: 'underline',
                      },
                    }}
                  >
                    {announcement.author?.full_name || 'Barangay Official'}
                  </Typography>
                  {announcement.author?.is_verified && (
                    <VerifiedIcon sx={{ fontSize: 18, color: '#7B1113' }} />
                  )}
                  <Typography sx={{ color: 'text.secondary', fontSize: '0.9375rem' }}>
                    @barangayupc
                  </Typography>
                  <Typography sx={{ color: 'text.secondary', fontSize: '0.9375rem' }}>·</Typography>
                  <Typography sx={{ color: 'text.secondary', fontSize: '0.9375rem' }}>
                    {timeAgo(announcement.created_at)}
                  </Typography>
                  <Box sx={{ flex: 1 }} />
                  <IconButton
                    size="small"
                    sx={{
                      color: 'text.secondary',
                      '&:hover': {
                        color: '#7B1113',
                        bgcolor: 'rgba(123, 17, 19, 0.1)',
                      },
                    }}
                  >
                    <MoreHorizIcon fontSize="small" />
                  </IconButton>
                </Box>

                {/* Title */}
                <Typography
                  sx={{
                    fontWeight: 700,
                    fontSize: '1rem',
                    color: 'text.primary',
                    mb: 0.5,
                  }}
                >
                  {announcement.title}
                </Typography>

                {/* Content */}
                <Typography
                  sx={{
                    fontSize: '0.9375rem',
                    color: 'text.primary',
                    whiteSpace: 'pre-line',
                    lineHeight: 1.5,
                    mb: 1,
                  }}
                >
                  {announcement.content}
                </Typography>
                

                {/* Views */}
                <Typography sx={{ fontSize: '0.8125rem', color: 'text.secondary' }}>
                  {formatNumber(announcement.view_count)} views
                </Typography>
              </Box>
            </Box>
          </Box>
        ))
      )}
    </Box>
  );
}
