'use client';

import { useState, useEffect } from 'react';
import { createClient } from '@/lib/supabase/client';
import { useRouter } from 'next/navigation';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import Button from '@mui/material/Button';
import Switch from '@mui/material/Switch';
import Divider from '@mui/material/Divider';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import TextField from '@mui/material/TextField';
import CircularProgress from '@mui/material/CircularProgress';
import Snackbar from '@mui/material/Snackbar';
import Alert from '@mui/material/Alert';
import NotificationsIcon from '@mui/icons-material/Notifications';
import LockIcon from '@mui/icons-material/Lock';
import LogoutIcon from '@mui/icons-material/Logout';
import { errorMessage } from '@/lib/utils/errors';
import { getSessionUser } from '@/lib/supabase/session';

export default function SettingsPage() {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(true);
  const [emailNotifications, setEmailNotifications] = useState(true);
  const [passwordDialog, setPasswordDialog] = useState(false);
  const [deleteDialog, setDeleteDialog] = useState(false);
  const [passwords, setPasswords] = useState({ newPassword: '', confirmPassword: '' });
  const [snackbar, setSnackbar] = useState<{ open: boolean; msg: string; severity: 'success' | 'error' }>({ open: false, msg: '', severity: 'success' });
  const [isSaving, setIsSaving] = useState(false);
  const [userEmail, setUserEmail] = useState('');

  useEffect(() => {
    async function loadSettings() {
      try {
        const supabase = createClient();
        const user = await getSessionUser();
        if (user) {
          setUserEmail(user.email || '');
          const { data: profile } = await supabase.from('user_profiles').select('email_notifications').eq('id', user.id).single();
          if (profile) setEmailNotifications(profile.email_notifications ?? true);
        }
      } catch (error) {
        console.error("Failed to load settings", error);
      } finally {
        setIsLoading(false);
      }
    }
    loadSettings();
  }, []);

  async function handleToggleNotifications() {
    const newVal = !emailNotifications;
    setEmailNotifications(newVal);
    const supabase = createClient();
    const user = await getSessionUser();
    if (user) {
      await supabase.from('user_profiles').update({ email_notifications: newVal }).eq('id', user.id);
      setSnackbar({ open: true, msg: newVal ? 'Email notifications enabled' : 'Email notifications disabled', severity: 'success' });
    }
  }

  async function handleChangePassword() {
    if (passwords.newPassword !== passwords.confirmPassword) {
      setSnackbar({ open: true, msg: 'Passwords do not match', severity: 'error' });
      return;
    }
    if (passwords.newPassword.length < 6) {
      setSnackbar({ open: true, msg: 'Password must be at least 6 characters', severity: 'error' });
      return;
    }
    setIsSaving(true);
    const supabase = createClient();
    const { error } = await supabase.auth.updateUser({ password: passwords.newPassword });
    if (error) {
      setSnackbar({ open: true, msg: 'Error: ' + errorMessage(error), severity: 'error' });
    } else {
      setSnackbar({ open: true, msg: 'Password updated successfully!', severity: 'success' });
      setPasswordDialog(false);
      setPasswords({ newPassword: '', confirmPassword: '' });
    }
    setIsSaving(false);
  }

  async function handleLogout() {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push('/login');
  }

  if (isLoading) return <Box sx={{ display: 'flex', justifyContent: 'center', py: 8 }}><CircularProgress sx={{ color: '#7B1113' }} /></Box>;

  return (
    <Box sx={{ minHeight: '100vh' }}>
      <Box sx={{ position: 'sticky', top: 0, bgcolor: 'rgba(250,250,250,0.85)', backdropFilter: 'blur(12px)', zIndex: 10, px: 2, py: 1.5 }}>
        <Typography variant="h6" sx={{ fontWeight: 700, fontSize: '1.25rem' }}>Settings</Typography>
      </Box>

      <Box sx={{ p: 2 }}>
        {/* Account Section */}
        <Typography sx={{ fontWeight: 700, fontSize: '0.875rem', color: 'text.secondary', textTransform: 'uppercase', mb: 1, px: 1 }}>Account</Typography>
        <Box sx={{ bgcolor: 'rgba(0,0,0,0.02)', borderRadius: 2, border: '1px solid', borderColor: 'divider', mb: 3 }}>
          <Box sx={{ p: 2, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Box>
              <Typography sx={{ fontWeight: 600, fontSize: '0.9375rem' }}>Email</Typography>
              <Typography sx={{ color: 'text.secondary', fontSize: '0.8125rem' }}>{userEmail}</Typography>
            </Box>
          </Box>
          <Divider />
          <Box sx={{ p: 2, display: 'flex', alignItems: 'center', justifyContent: 'space-between', cursor: 'pointer', '&:hover': { bgcolor: 'rgba(0,0,0,0.03)' } }} onClick={() => setPasswordDialog(true)}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
              <LockIcon sx={{ color: 'text.secondary', fontSize: 20 }} />
              <Box>
                <Typography sx={{ fontWeight: 600, fontSize: '0.9375rem' }}>Change Password</Typography>
                <Typography sx={{ color: 'text.secondary', fontSize: '0.8125rem' }}>Update your account password</Typography>
              </Box>
            </Box>
          </Box>
        </Box>

        {/* Notifications Section */}
        <Typography sx={{ fontWeight: 700, fontSize: '0.875rem', color: 'text.secondary', textTransform: 'uppercase', mb: 1, px: 1 }}>Notifications</Typography>
        <Box sx={{ bgcolor: 'rgba(0,0,0,0.02)', borderRadius: 2, border: '1px solid', borderColor: 'divider', mb: 3 }}>
          <Box sx={{ p: 2, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
              <NotificationsIcon sx={{ color: 'text.secondary', fontSize: 20 }} />
              <Box>
                <Typography sx={{ fontWeight: 600, fontSize: '0.9375rem' }}>Email Notifications</Typography>
                <Typography sx={{ color: 'text.secondary', fontSize: '0.8125rem' }}>Receive email alerts for important updates</Typography>
              </Box>
            </Box>
            <Switch checked={emailNotifications} onChange={handleToggleNotifications} sx={{ '& .MuiSwitch-switchBase.Mui-checked': { color: '#7B1113' }, '& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track': { bgcolor: '#7B1113' } }} />
          </Box>
        </Box>

        {/* Actions Section */}
        <Typography sx={{ fontWeight: 700, fontSize: '0.875rem', color: 'text.secondary', textTransform: 'uppercase', mb: 1, px: 1 }}>Actions</Typography>
        <Box sx={{ bgcolor: 'rgba(0,0,0,0.02)', borderRadius: 2, border: '1px solid', borderColor: 'divider' }}>
          <Box sx={{ p: 2, display: 'flex', alignItems: 'center', gap: 1.5, cursor: 'pointer', '&:hover': { bgcolor: 'rgba(0,0,0,0.03)' } }} onClick={handleLogout}>
            <LogoutIcon sx={{ color: '#7B1113', fontSize: 20 }} />
            <Typography sx={{ fontWeight: 600, fontSize: '0.9375rem', color: '#7B1113' }}>Log Out</Typography>
          </Box>
        </Box>
      </Box>

      {/* Change Password Dialog */}
      <Dialog open={passwordDialog} onClose={() => setPasswordDialog(false)} maxWidth="xs" fullWidth PaperProps={{ sx: { borderRadius: 3 } }}>
        <DialogTitle sx={{ fontWeight: 700 }}>Change Password</DialogTitle>
        <DialogContent sx={{ pt: '16px !important' }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            <TextField label="New Password" type="password" fullWidth value={passwords.newPassword} onChange={e => setPasswords(p => ({ ...p, newPassword: e.target.value }))} size="small" />
            <TextField label="Confirm Password" type="password" fullWidth value={passwords.confirmPassword} onChange={e => setPasswords(p => ({ ...p, confirmPassword: e.target.value }))} size="small" />
          </Box>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setPasswordDialog(false)} sx={{ textTransform: 'none' }}>Cancel</Button>
          <Button onClick={handleChangePassword} disabled={isSaving} variant="contained" sx={{ bgcolor: '#7B1113', '&:hover': { bgcolor: '#5a0c0e' }, textTransform: 'none', fontWeight: 700 }}>
            {isSaving ? <CircularProgress size={20} sx={{ color: 'white' }} /> : 'Update Password'}
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar open={snackbar.open} autoHideDuration={4000} onClose={() => setSnackbar(p => ({ ...p, open: false }))} anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
        <Alert onClose={() => setSnackbar(p => ({ ...p, open: false }))} severity={snackbar.severity} sx={{ width: '100%', borderRadius: 2 }}>{snackbar.msg}</Alert>
      </Snackbar>
    </Box>
  );
}
