'use client';

import { useState, useEffect } from 'react';
import { createClient } from '@/lib/supabase/client';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import Button from '@mui/material/Button';
import TextField from '@mui/material/TextField';
import Rating from '@mui/material/Rating';
import CircularProgress from '@mui/material/CircularProgress';
import Snackbar from '@mui/material/Snackbar';
import Alert from '@mui/material/Alert';
import Chip from '@mui/material/Chip';
import FeedbackIcon from '@mui/icons-material/Feedback';
import StarIcon from '@mui/icons-material/Star';
import { getSessionUser } from '@/lib/supabase/session';

interface FeedbackEntry {
  id: number;
  rating: number;
  category: string;
  message: string;
  created_at: string;
}

const categories = ['General', 'User Interface', 'Performance', 'Features', 'Accessibility', 'Other'];

export default function FeedbackPage() {
  const [feedbacks, setFeedbacks] = useState<FeedbackEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [snackbar, setSnackbar] = useState<{ open: boolean; msg: string; severity: 'success' | 'error' }>({ open: false, msg: '', severity: 'success' });
  const [form, setForm] = useState({ rating: 4, category: 'General', message: '' });

  useEffect(() => { loadFeedbacks(); }, []);

  async function loadFeedbacks() {
    const supabase = createClient();
    const user = await getSessionUser();
    if (!user) { setIsLoading(false); return; }
    const { data } = await supabase.from('feedback').select('*').eq('user_id', user.id).order('created_at', { ascending: false });
    setFeedbacks(data || []);
    setIsLoading(false);
  }

  async function handleSubmit() {
    if (!form.message) return;
    setIsSubmitting(true);
    const supabase = createClient();
    const user = await getSessionUser();
    if (user) {
      const { error } = await supabase.from('feedback').insert({ rating: form.rating, category: form.category, message: form.message, user_id: user.id });
      if (error) {
        setSnackbar({ open: true, msg: 'Error: ' + error.message, severity: 'error' });
      } else {
        setSnackbar({ open: true, msg: 'Thank you for your feedback!', severity: 'success' });
        setForm({ rating: 4, category: 'General', message: '' });
        loadFeedbacks();
      }
    }
    setIsSubmitting(false);
  }

  if (isLoading) return <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}><CircularProgress sx={{ color: '#7B1113' }} /></Box>;

  return (
    <Box sx={{ minHeight: '100vh' }}>
      <Box sx={{ position: 'sticky', top: 0, bgcolor: 'rgba(250,250,250,0.85)', backdropFilter: 'blur(12px)', zIndex: 10, px: 2, py: 1.5 }}>
        <Typography variant="h6" sx={{ fontWeight: 700, fontSize: '1.25rem' }}>Feedback</Typography>
      </Box>

      {/* Submit Feedback Form */}
      <Box sx={{ p: 3, borderBottom: '1px solid', borderColor: 'divider' }}>
        <Typography sx={{ fontWeight: 700, mb: 2 }}>Share Your Experience</Typography>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 2 }}>
          <Typography sx={{ color: 'text.secondary', fontSize: '0.875rem' }}>Rating:</Typography>
          <Rating value={form.rating} onChange={(_, v) => setForm(p => ({ ...p, rating: v || 1 }))} icon={<StarIcon sx={{ color: '#7B1113' }} />} emptyIcon={<StarIcon sx={{ color: 'rgba(0,0,0,0.15)' }} />} />
        </Box>
        <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap', mb: 2 }}>
          {categories.map(c => (
            <Chip key={c} label={c} onClick={() => setForm(p => ({ ...p, category: c }))} variant={form.category === c ? 'filled' : 'outlined'} sx={{ fontWeight: 600, fontSize: '0.8rem', ...(form.category === c ? { bgcolor: '#7B1113', color: '#fff' } : { borderColor: 'divider' }) }} />
          ))}
        </Box>
        <TextField fullWidth multiline rows={3} placeholder="Tell us what you think about the platform..." value={form.message} onChange={e => setForm(p => ({ ...p, message: e.target.value }))} size="small" sx={{ mb: 2 }} />
        <Button onClick={handleSubmit} disabled={isSubmitting || !form.message} variant="contained" sx={{ bgcolor: '#7B1113', '&:hover': { bgcolor: '#5a0c0e' }, textTransform: 'none', fontWeight: 700, borderRadius: 5 }}>
          {isSubmitting ? <CircularProgress size={20} sx={{ color: 'white' }} /> : 'Submit Feedback'}
        </Button>
      </Box>

      {/* Previous Feedback */}
      <Box sx={{ p: 2 }}>
        <Typography sx={{ fontWeight: 700, mb: 2, fontSize: '0.9375rem' }}>Your Previous Feedback</Typography>
        {feedbacks.length === 0 ? (
          <Box sx={{ textAlign: 'center', py: 4 }}>
            <FeedbackIcon sx={{ fontSize: 48, color: 'text.secondary', mb: 1 }} />
            <Typography sx={{ color: 'text.secondary' }}>No feedback submitted yet.</Typography>
          </Box>
        ) : (
          feedbacks.map(fb => (
            <Box key={fb.id} sx={{ p: 2, mb: 1.5, bgcolor: 'rgba(0,0,0,0.02)', borderRadius: 2, border: '1px solid', borderColor: 'divider' }}>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Rating value={fb.rating} readOnly size="small" icon={<StarIcon sx={{ color: '#7B1113', fontSize: 18 }} />} emptyIcon={<StarIcon sx={{ fontSize: 18 }} />} />
                  <Chip label={fb.category} size="small" sx={{ fontWeight: 600, fontSize: '0.7rem' }} />
                </Box>
                <Typography sx={{ color: 'text.secondary', fontSize: '0.75rem' }}>{new Date(fb.created_at).toLocaleDateString()}</Typography>
              </Box>
              <Typography sx={{ fontSize: '0.875rem' }}>{fb.message}</Typography>
            </Box>
          ))
        )}
      </Box>

      <Snackbar open={snackbar.open} autoHideDuration={4000} onClose={() => setSnackbar(p => ({ ...p, open: false }))} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
        <Alert onClose={() => setSnackbar(p => ({ ...p, open: false }))} severity={snackbar.severity} sx={{ width: '100%', borderRadius: 2 }}>{snackbar.msg}</Alert>
      </Snackbar>
    </Box>
  );
}
