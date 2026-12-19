'use client';

import { useCallback, useEffect, useState } from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import CircularProgress from '@mui/material/CircularProgress';
import Tabs from '@mui/material/Tabs';
import Tab from '@mui/material/Tab';
import FlagIcon from '@mui/icons-material/Flag';
import CampaignIcon from '@mui/icons-material/Campaign';
import HistoryIcon from '@mui/icons-material/History';
import { createClient } from '@/lib/supabase/client';
import { timeAgo } from '@/lib/utils/formatters';

const supabase = createClient();

type ActivityKind = 'flag' | 'announcement';

interface ActivityEntry {
  id: string;
  kind: ActivityKind;
  title: string;
  detail: string;
  status: string;
  createdAt: string;
}

const KIND_META: Record<ActivityKind, { color: string; icon: typeof FlagIcon }> = {
  flag: { color: '#f44336', icon: FlagIcon },
  announcement: { color: '#2196f3', icon: CampaignIcon },
};

export default function ModeratorActivityPage() {
  const [entries, setEntries] = useState<ActivityEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [tab, setTab] = useState(0);

  const loadActivity = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setLoadError('You are not signed in.');
      setIsLoading(false);
      return;
    }

    // Two sources, because audit_logs has no writer yet: content this moderator
    // flagged, and announcements they published.
    const [flags, announcements] = await Promise.all([
      supabase
        .from('flagged_content')
        .select('id, item_type, reason, status, created_at')
        .eq('reported_by', user.id)
        .order('created_at', { ascending: false })
        .limit(50),
      supabase
        .from('announcements')
        .select('id, title, category, is_published, created_at')
        .eq('author_id', user.id)
        .order('created_at', { ascending: false })
        .limit(50),
    ]);

    if (flags.error || announcements.error) {
      setLoadError('Could not load your activity. Please try again.');
      setIsLoading(false);
      return;
    }

    const combined: ActivityEntry[] = [
      ...(flags.data ?? []).map((f) => ({
        id: `flag-${f.id}`,
        kind: 'flag' as const,
        title: `Flagged a ${f.item_type}`,
        detail: f.reason,
        status: f.status,
        createdAt: f.created_at,
      })),
      ...(announcements.data ?? []).map((a) => ({
        id: `announcement-${a.id}`,
        kind: 'announcement' as const,
        title: a.title,
        detail: a.category,
        status: a.is_published ? 'Published' : 'Draft',
        createdAt: a.created_at,
      })),
    ].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    setEntries(combined);
    setIsLoading(false);
  }, []);

  useEffect(() => {
    loadActivity();
  }, [loadActivity]);

  const flagCount = entries.filter((e) => e.kind === 'flag').length;
  const announcementCount = entries.filter((e) => e.kind === 'announcement').length;

  const visible = entries.filter((e) => {
    if (tab === 1) return e.kind === 'flag';
    if (tab === 2) return e.kind === 'announcement';
    return true;
  });

  return (
    <Box sx={{ minHeight: '100vh' }}>
      <Box
        sx={{
          position: 'sticky',
          top: 0,
          bgcolor: 'rgba(250,250,250,0.85)',
          backdropFilter: 'blur(12px)',
          zIndex: 10,
          px: 2,
          py: 1.5,
          borderBottom: 1,
          borderColor: 'divider',
        }}
      >
        <Typography variant="h6" sx={{ fontWeight: 700, fontSize: '1.25rem' }}>
          My Activity
        </Typography>
        <Typography sx={{ color: 'text.secondary', fontSize: '0.8125rem' }}>
          What you have flagged and published
        </Typography>
      </Box>

      <Tabs
        value={tab}
        onChange={(_, v) => setTab(v)}
        sx={{ borderBottom: 1, borderColor: 'divider', px: 1 }}
      >
        <Tab label={`All (${entries.length})`} sx={{ textTransform: 'none', fontWeight: 600 }} />
        <Tab label={`Flags (${flagCount})`} sx={{ textTransform: 'none', fontWeight: 600 }} />
        <Tab
          label={`Announcements (${announcementCount})`}
          sx={{ textTransform: 'none', fontWeight: 600 }}
        />
      </Tabs>

      {loadError && (
        <Box sx={{ p: 3 }}>
          <Alert
            severity="error"
            action={
              <Button color="inherit" size="small" onClick={loadActivity}>
                Retry
              </Button>
            }
          >
            {loadError}
          </Alert>
        </Box>
      )}

      {isLoading && !loadError && (
        <Box sx={{ display: 'flex', justifyContent: 'center', p: 6 }}>
          <CircularProgress size={28} />
        </Box>
      )}

      {!isLoading && !loadError && visible.length === 0 && (
        <Box sx={{ p: 6, textAlign: 'center' }}>
          <HistoryIcon sx={{ fontSize: 48, color: 'text.disabled', mb: 1 }} />
          <Typography sx={{ color: 'text.secondary' }}>
            Nothing here yet. Flags you raise and announcements you publish will show up on
            this page.
          </Typography>
        </Box>
      )}

      {!isLoading &&
        !loadError &&
        visible.map((entry) => {
          const meta = KIND_META[entry.kind];
          return (
            <Box
              key={entry.id}
              sx={{
                display: 'flex',
                gap: 1.5,
                p: 2,
                borderBottom: 1,
                borderColor: 'divider',
                '&:hover': { bgcolor: 'rgba(0,0,0,0.02)' },
              }}
            >
              <Box
                sx={{
                  width: 36,
                  height: 36,
                  flexShrink: 0,
                  borderRadius: '50%',
                  bgcolor: meta.color + '20',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <meta.icon sx={{ color: meta.color, fontSize: 20 }} />
              </Box>

              <Box sx={{ minWidth: 0, flex: 1 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                  <Typography sx={{ fontWeight: 600, fontSize: '0.9375rem' }}>
                    {entry.title}
                  </Typography>
                  <Chip
                    label={entry.status}
                    size="small"
                    sx={{
                      height: 20,
                      fontSize: '0.6875rem',
                      fontWeight: 600,
                      bgcolor: meta.color + '18',
                      color: meta.color,
                    }}
                  />
                </Box>
                <Typography
                  sx={{
                    color: 'text.secondary',
                    fontSize: '0.875rem',
                    mt: 0.25,
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    display: '-webkit-box',
                    WebkitLineClamp: 2,
                    WebkitBoxOrient: 'vertical',
                  }}
                >
                  {entry.detail}
                </Typography>
                <Typography sx={{ color: 'text.disabled', fontSize: '0.75rem', mt: 0.5 }}>
                  {timeAgo(entry.createdAt)}
                </Typography>
              </Box>
            </Box>
          );
        })}
    </Box>
  );
}
