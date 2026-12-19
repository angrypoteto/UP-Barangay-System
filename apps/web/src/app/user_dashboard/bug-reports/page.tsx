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
import FormControl from '@mui/material/FormControl';
import InputLabel from '@mui/material/InputLabel';
import Select from '@mui/material/Select';
import MenuItem from '@mui/material/MenuItem';
import BugReportIcon from '@mui/icons-material/BugReport';
import AddIcon from '@mui/icons-material/Add';
import { getSessionUser } from '@/lib/supabase/session';

interface BugReport {
  id: number;
  title: string;
  description: string;
  severity: string;
  status: string;
  page_url: string | null;
  created_at: string;
}

export default function BugReportsPage() {
  const [reports, setReports] = useState<BugReport[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [snackbar, setSnackbar] = useState<{ open: boolean; msg: string; severity: 'success' | 'error' }>({ open: false, msg: '', severity: 'success' });
  const [form, setForm] = useState({ title: '', description: '', severity: 'Medium', page_url: '' });

  useEffect(() => {
    loadReports();
  }, []);

  async function loadReports() {
    const supabase = createClient();
    const user = await getSessionUser();
    if (!user) { setIsLoading(false); return; }
    const { data } = await supabase.from('bug_reports').select('*').eq('reporter_id', user.id).order('created_at', { ascending: false });
    setReports(data || []);
    setIsLoading(false);
  }

  async function handleSubmit() {
    if (!form.title || !form.description) return;
    setIsSubmitting(true);
    const supabase = createClient();
    const user = await getSessionUser();
    if (user) {
      const { error } = await supabase.from('bug_reports').insert({
        title: form.title,
        description: form.description,
        severity: form.severity,
        page_url: form.page_url,
        reporter_id: user.id,
        status: 'Open',
      });
      if (error) {
        setSnackbar({ open: true, msg: 'Error submitting bug report: ' + error.message, severity: 'error' });
      } else {
        setSnackbar({ open: true, msg: 'Bug report submitted successfully!', severity: 'success' });
        setDialogOpen(false);
        setForm({ title: '', description: '', severity: 'Medium', page_url: '' });
        loadReports();
      }
    }
    setIsSubmitting(false);
  }

  const getSeverityColor = (sev: string) => {
    switch (sev) {
      case 'Low': return { bg: 'rgba(76,175,80,0.15)', text: '#4caf50' };
      case 'Medium': return { bg: 'rgba(255,152,0,0.15)', text: '#ff9800' };
      case 'High': return { bg: 'rgba(244,67,54,0.15)', text: '#f44336' };
      case 'Critical': return { bg: 'rgba(156,39,176,0.15)', text: '#9c27b0' };
      default: return { bg: 'rgba(158,158,158,0.15)', text: '#9e9e9e' };
    }
  };

  const getStatusColor = (s: string) => {
    switch (s) {
      case 'Open': return { bg: 'rgba(33,150,243,0.15)', text: '#2196f3' };
      case 'In Progress': return { bg: 'rgba(255,152,0,0.15)', text: '#ff9800' };
      case 'Fixed': return { bg: 'rgba(76,175,80,0.15)', text: '#4caf50' };
      case 'Closed': return { bg: 'rgba(158,158,158,0.15)', text: '#9e9e9e' };
      default: return { bg: 'rgba(158,158,158,0.15)', text: '#9e9e9e' };
    }
  };

  if (isLoading) return <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}><CircularProgress sx={{ color: '#7B1113' }} /></Box>;

  return (
    <Box sx={{ minHeight: '100vh' }}>
      <Box sx={{ position: 'sticky', top: 0, bgcolor: 'rgba(250,250,250,0.85)', backdropFilter: 'blur(12px)', zIndex: 10, px: 2, py: 1.5, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <Typography variant="h6" sx={{ fontWeight: 700, fontSize: '1.25rem' }}>Bug Reports</Typography>
        <Button startIcon={<AddIcon />} variant="contained" size="small" onClick={() => setDialogOpen(true)} sx={{ bgcolor: '#7B1113', '&:hover': { bgcolor: '#5a0c0e' }, textTransform: 'none', fontWeight: 700, borderRadius: 5 }}>Report Bug</Button>
      </Box>

      {reports.length === 0 ? (
        <Box sx={{ textAlign: 'center', py: 8 }}>
          <BugReportIcon sx={{ fontSize: 64, color: 'text.secondary', mb: 2 }} />
          <Typography sx={{ fontWeight: 700, fontSize: '1.25rem', mb: 1 }}>No bug reports yet</Typography>
          <Typography sx={{ color: 'text.secondary' }}>Found a bug? Click &quot;Report Bug&quot; to let us know.</Typography>
        </Box>
      ) : (
        reports.map(report => (
          <Box key={report.id} sx={{ p: 2, borderBottom: '1px solid', borderColor: 'divider', '&:hover': { bgcolor: 'rgba(0,0,0,0.02)' } }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
              <BugReportIcon sx={{ color: '#7B1113', fontSize: 20 }} />
              <Typography sx={{ fontWeight: 700, fontSize: '0.9375rem', flex: 1 }}>{report.title}</Typography>
              <Chip label={report.severity} size="small" sx={{ bgcolor: getSeverityColor(report.severity).bg, color: getSeverityColor(report.severity).text, fontWeight: 600, fontSize: '0.75rem' }} />
              <Chip label={report.status} size="small" sx={{ bgcolor: getStatusColor(report.status).bg, color: getStatusColor(report.status).text, fontWeight: 600, fontSize: '0.75rem' }} />
            </Box>
            <Typography sx={{ color: 'text.secondary', fontSize: '0.875rem', mb: 0.5 }}>{report.description}</Typography>
            {report.page_url && <Typography sx={{ color: 'text.secondary', fontSize: '0.75rem' }}>Page: {report.page_url}</Typography>}
            <Typography sx={{ color: 'text.secondary', fontSize: '0.75rem', mt: 0.5 }}>{new Date(report.created_at).toLocaleDateString()}</Typography>
          </Box>
        ))
      )}

      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} maxWidth="sm" fullWidth PaperProps={{ sx: { borderRadius: 3 } }}>
        <DialogTitle sx={{ fontWeight: 700 }}>Report a Bug</DialogTitle>
        <DialogContent sx={{ pt: '16px !important' }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <TextField label="Title *" fullWidth value={form.title} onChange={e => setForm(p => ({ ...p, title: e.target.value }))} size="small" />
            <TextField label="Description *" fullWidth multiline rows={4} value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))} size="small" placeholder="Describe the bug, steps to reproduce, and expected behavior..." />
            <FormControl size="small" fullWidth>
              <InputLabel>Severity</InputLabel>
              <Select label="Severity" value={form.severity} onChange={e => setForm(p => ({ ...p, severity: e.target.value }))}>
                {['Low', 'Medium', 'High', 'Critical'].map(s => <MenuItem key={s} value={s}>{s}</MenuItem>)}
              </Select>
            </FormControl>
            <TextField label="Page URL (optional)" fullWidth value={form.page_url} onChange={e => setForm(p => ({ ...p, page_url: e.target.value }))} size="small" placeholder="e.g. /user_dashboard/concerns" />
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
