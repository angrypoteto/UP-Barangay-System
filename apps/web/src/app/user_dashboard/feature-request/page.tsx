'use client';

import { useState, useEffect } from 'react';
import { createClient } from '@/lib/supabase/client';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import Chip from '@mui/material/Chip';
import CircularProgress from '@mui/material/CircularProgress';
import Snackbar from '@mui/material/Snackbar';
import Alert from '@mui/material/Alert';
import IconButton from '@mui/material/IconButton';
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome';
import AddIcon from '@mui/icons-material/Add';
import ThumbUpOutlinedIcon from '@mui/icons-material/ThumbUpOutlined';
import { authorFrom, fetchPublicProfiles } from '@/lib/supabase/publicProfiles';
import { getSessionUser } from '@/lib/supabase/session';

interface FeatureRequest {
  id: number;
  title: string;
  description: string;
  category: string;
  status: string;
  votes: number;
  created_at: string;
  user_voted?: boolean;
  author?: { full_name: string };
}

const featureCategories = ['UI/UX', 'New Feature', 'Improvement', 'Integration', 'Mobile', 'Other'];

export default function FeatureRequestPage() {
  const [requests, setRequests] = useState<FeatureRequest[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [snackbar, setSnackbar] = useState<{ open: boolean; msg: string; severity: 'success' | 'error' }>({ open: false, msg: '', severity: 'success' });
  const [form, setForm] = useState({ title: '', description: '', category: 'New Feature' });

  useEffect(() => { loadRequests(); }, []);

  async function loadRequests() {
    const supabase = createClient();

    const { data } = await supabase
      .from('feature_requests')
      .select('*')
      .order('votes', { ascending: false });

    const requesters = await fetchPublicProfiles(
      supabase,
      (data ?? []).map((r) => r.requester_id)
    );

    setRequests(
      (data ?? []).map((r) => ({
        ...r,
        author: { full_name: authorFrom(requesters, r.requester_id).full_name },
      }))
    );
    setIsLoading(false);
  }

  async function handleSubmit() {
    if (!form.title || !form.description) return;
    setIsSubmitting(true);
    const supabase = createClient();
    const user = await getSessionUser();
    if (user) {
      const { error } = await supabase.from('feature_requests').insert({ title: form.title, description: form.description, category: form.category, requester_id: user.id, status: 'Pending', votes: 0 });
      if (error) {
        setSnackbar({ open: true, msg: 'Error: ' + error.message, severity: 'error' });
      } else {
        setSnackbar({ open: true, msg: 'Feature request submitted!', severity: 'success' });
        setDialogOpen(false);
        setForm({ title: '', description: '', category: 'New Feature' });
        loadRequests();
      }
    }
    setIsSubmitting(false);
  }

  async function handleVote(id: number) {
    const supabase = createClient();

    // Atomic server-side increment, so two simultaneous voters cannot
    // overwrite one another.
    const { error } = await supabase.rpc('increment_feature_votes', { request_id: id });

    if (error) {
      setSnackbar({ open: true, msg: 'Could not record your vote.', severity: 'error' });
      return;
    }

    loadRequests();
  }

  const getStatusColor = (s: string) => {
    switch (s) {
      case 'Pending': return { bg: 'rgba(255,152,0,0.15)', text: '#ff9800' };
      case 'Under Review': return { bg: 'rgba(33,150,243,0.15)', text: '#2196f3' };
      case 'Planned': return { bg: 'rgba(156,39,176,0.15)', text: '#9c27b0' };
      case 'Implemented': return { bg: 'rgba(76,175,80,0.15)', text: '#4caf50' };
      case 'Declined': return { bg: 'rgba(244,67,54,0.15)', text: '#f44336' };
      default: return { bg: 'rgba(158,158,158,0.15)', text: '#9e9e9e' };
    }
  };

  if (isLoading) return <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}><CircularProgress sx={{ color: '#7B1113' }} /></Box>;

  return (
    <Box sx={{ minHeight: '100vh' }}>
      <Box sx={{ position: 'sticky', top: 0, bgcolor: 'rgba(250,250,250,0.85)', backdropFilter: 'blur(12px)', zIndex: 10, px: 2, py: 1.5, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Typography variant="h6" sx={{ fontWeight: 700, fontSize: '1.25rem' }}>Feature Requests</Typography>
        <Button startIcon={<AddIcon />} variant="contained" size="small" onClick={() => setDialogOpen(true)} sx={{ bgcolor: '#7B1113', '&:hover': { bgcolor: '#5a0c0e' }, textTransform: 'none', fontWeight: 700, borderRadius: 5 }}>New Request</Button>
      </Box>

      {requests.length === 0 ? (
        <Box sx={{ textAlign: 'center', py: 8 }}>
          <AutoAwesomeIcon sx={{ fontSize: 64, color: 'text.secondary', mb: 2 }} />
          <Typography sx={{ fontWeight: 700, fontSize: '1.25rem', mb: 1 }}>No feature requests yet</Typography>
          <Typography sx={{ color: 'text.secondary' }}>Have an idea? Submit a feature request!</Typography>
        </Box>
      ) : (
        requests.map(req => (
          <Box key={req.id} sx={{ p: 2, borderBottom: '1px solid', borderColor: 'divider', display: 'flex', gap: 2, '&:hover': { bgcolor: 'rgba(0,0,0,0.02)' } }}>
            <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', minWidth: 50 }}>
              <IconButton size="small" onClick={() => handleVote(req.id)} sx={{ color: '#7B1113' }}>
                <ThumbUpOutlinedIcon sx={{ fontSize: 20 }} />
              </IconButton>
              <Typography sx={{ fontWeight: 700, fontSize: '0.875rem' }}>{req.votes}</Typography>
            </Box>
            <Box sx={{ flex: 1 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 0.5 }}>
                <Typography sx={{ fontWeight: 700, fontSize: '0.9375rem' }}>{req.title}</Typography>
                <Chip label={req.status} size="small" sx={{ bgcolor: getStatusColor(req.status).bg, color: getStatusColor(req.status).text, fontWeight: 600, fontSize: '0.7rem' }} />
              </Box>
              <Typography sx={{ color: 'text.secondary', fontSize: '0.875rem', mb: 0.5, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{req.description}</Typography>
              <Box sx={{ display: 'flex', gap: 1, alignItems: 'center' }}>
                <Chip label={req.category} size="small" variant="outlined" sx={{ fontSize: '0.7rem' }} />
                <Typography sx={{ color: 'text.secondary', fontSize: '0.75rem' }}>by {req.author?.full_name || 'Anonymous'} · {new Date(req.created_at).toLocaleDateString()}</Typography>
              </Box>
            </Box>
          </Box>
        ))
      )}

      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="sm" fullWidth PaperProps={{ sx: { borderRadius: 3 } }}>
        <DialogTitle sx={{ fontWeight: 700 }}>Submit Feature Request</DialogTitle>
        <DialogContent sx={{ pt: '16px !important' }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <TextField label="Title *" fullWidth value={form.title} onChange={e => setForm(p => ({ ...p, title: e.target.value }))} size="small" />
            <TextField label="Description *" fullWidth multiline rows={4} value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))} size="small" placeholder="Describe the feature you'd like to see..." />
            <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
              {featureCategories.map(c => (
                <Chip key={c} label={c} onClick={() => setForm(p => ({ ...p, category: c }))} variant={form.category === c ? 'filled' : 'outlined'} sx={{ fontWeight: 600, ...(form.category === c ? { bgcolor: '#7B1113', color: '#fff' } : {}) }} />
              ))}
            </Box>
          </Box>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setDialogOpen(false)} sx={{ textTransform: 'none' }}>Cancel</Button>
          <Button onClick={handleSubmit} disabled={isSubmitting || !form.title || !form.description} variant="contained" sx={{ bgcolor: '#7B1113', '&:hover': { bgcolor: '#5a0c0e' }, textTransform: 'none', fontWeight: 700 }}>
            {isSubmitting ? <CircularProgress size={20} sx={{ color: 'white' }} /> : 'Submit'}
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar open={snackbar.open} autoHideDuration={4000} onClose={() => setSnackbar(p => ({ ...p, open: false }))} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
        <Alert onClose={() => setSnackbar(p => ({ ...p, open: false }))} severity={snackbar.severity} sx={{ width: '100%', borderRadius: 2 }}>{snackbar.msg}</Alert>
      </Snackbar>
    </Box>
  );
}
