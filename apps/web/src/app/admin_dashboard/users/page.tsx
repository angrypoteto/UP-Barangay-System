'use client';

import { useState, useEffect, useCallback } from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import Avatar from '@mui/material/Avatar';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Chip from '@mui/material/Chip';
import Tabs from '@mui/material/Tabs';
import Tab from '@mui/material/Tab';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import FormControl from '@mui/material/FormControl';
import InputLabel from '@mui/material/InputLabel';
import Select from '@mui/material/Select';
import Snackbar from '@mui/material/Snackbar';
import Alert from '@mui/material/Alert';
import TablePagination from '@mui/material/TablePagination';
import SearchIcon from '@mui/icons-material/Search';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import VerifiedIcon from '@mui/icons-material/Verified';
import PersonIcon from '@mui/icons-material/Person';
import SupervisorAccountIcon from '@mui/icons-material/SupervisorAccount';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import PendingIcon from '@mui/icons-material/Pending';
import LocationOnIcon from '@mui/icons-material/LocationOn';
import CalendarTodayIcon from '@mui/icons-material/CalendarToday';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import CircularProgress from '@mui/material/CircularProgress';
import { formatDate } from '@/lib/utils/formatters';
import { getRoleColor, getRoleIcon, getUserStatusColor } from '@/lib/utils/userHelpers';
import { errorMessage } from '@/lib/utils/errors';
import type { Database } from '@barangay/shared';

// Types for the real data
interface UserItem {
  id: string;
  name: string;
  email: string;
  phone: string;
  district: string;
  address: string;
  role: 'USER' | 'MODERATOR' | 'ADMIN';
  is_verified: boolean;
  joinedAt: string;
  lastActive: string;
  concernsCount: number;
  suggestionsCount: number;
  /** Path of the uploaded valid ID inside the private `user-documents` bucket. */
  validIdPath: string | null;
}

/**
 * user_profiles.valid_id_url holds the file's path in the private
 * `user-documents` bucket (e.g. "valid-ids/<user id>.jpg"). Older rows may
 * hold a full public URL instead; take the path from the end of it.
 */
function toValidIdPath(value: string | null | undefined): string | null {
  if (!value) return null;
  const marker = '/user-documents/';
  const at = value.indexOf(marker);
  return at >= 0 ? value.slice(at + marker.length) : value;
}


export default function AdminUsersPage() {
  const router = useRouter();
  const supabase = createClient();
  const [tabValue, setTabValue] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [menuAnchorEl, setMenuAnchorEl] = useState<null | HTMLElement>(null);
  const [selectedUser, setSelectedUser] = useState<UserItem | null>(null);
  const [roleDialogOpen, setRoleDialogOpen] = useState(false);
  const [verifyDialogOpen, setVerifyDialogOpen] = useState(false);
  const [newRole, setNewRole] = useState('');
  const [users, setUsers] = useState<UserItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [totalUsers, setTotalUsers] = useState(0);

  // Fetch users from DB with server-side pagination and filtering
  const fetchUsers = useCallback(async () => {
    setIsLoading(true);
    let query = supabase
      .from('user_profiles')
      // suggestion_votes is a junction table between user_profiles and
      // suggestions, so an unqualified `suggestions(count)` is ambiguous and
      // PostgREST answers 300 PGRST201. The whole page rendered "0 total
      // users". Name the foreign keys explicitly.
      .select(
        '*, concerns!concerns_submitter_id_fkey(count), suggestions!suggestions_author_id_fkey(count)',
        { count: 'exact' }
      );

    if (tabValue === 1) query = query.eq('role', 'USER');
    if (tabValue === 2) query = query.eq('role', 'MODERATOR');
    if (tabValue === 3) query = query.eq('role', 'ADMIN');
    if (tabValue === 4) query = query.eq('is_verified', false);

    if (searchQuery) {
      query = query.or(`full_name.ilike.%${searchQuery}%,email.ilike.%${searchQuery}%,address_area.ilike.%${searchQuery}%`);
    }

    query = query.order('created_at', { ascending: false })
                 .range(page * rowsPerPage, (page + 1) * rowsPerPage - 1);

    const { data, count, error } = await query;

    if (data && !error) {
      const mapped: UserItem[] = data.map((u) => ({
        id: u.id,
        name: u.full_name ?? '',
        email: u.email,
        phone: u.contact_number,
        district: u.address_area,
        address: `${u.address_block || ''} ${u.address_unit || ''}`.trim() || 'N/A',
        role: u.role,
        is_verified: u.is_verified,
        joinedAt: u.created_at,
        lastActive: u.updated_at,
        concernsCount: u.concerns?.[0]?.count || 0,
        suggestionsCount: u.suggestions?.[0]?.count || 0,
        validIdPath: toValidIdPath(u.valid_id_url),
      }));
      setUsers(mapped);
      if (count !== null) setTotalUsers(count);
    }
    setIsLoading(false);
  }, [page, rowsPerPage, tabValue, searchQuery, supabase]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  const handleTabChange = (event: React.SyntheticEvent, newValue: number) => {
    setTabValue(newValue);
    setPage(0); // Reset page on tab change
  };

  const handleMenuOpen = (event: React.MouseEvent<HTMLElement>, user: UserItem) => {
    event.stopPropagation();
    setMenuAnchorEl(event.currentTarget);
    setSelectedUser(user);
  };

  const handleMenuClose = () => {
    setMenuAnchorEl(null);
  };

  const [snackbar, setSnackbar] = useState<{ open: boolean; message: string; severity: 'success' | 'error' }>({
    open: false,
    message: '',
    severity: 'success'
  });

  const handleRoleChange = async () => {
    if (selectedUser && newRole) {
      setIsLoading(true);
      try {
        const res = await fetch('/api/admin/update-user', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ targetUserId: selectedUser.id, updates: { role: newRole } })
        });
        const data = await res.json();
        
        if (!res.ok) throw new Error(data.error || 'Failed to update role');
        
        setUsers(prev =>
          prev.map(u =>
            u.id === selectedUser.id ? { ...u, role: newRole as Database['public']['Enums']['user_role'] } : u
          )
        );
        setSnackbar({ open: true, message: 'Role updated successfully', severity: 'success' });
      } catch (err) {
        setSnackbar({ open: true, message: errorMessage(err), severity: 'error' });
      } finally {
        setIsLoading(false);
      }
    }
    setRoleDialogOpen(false);
    setNewRole('');
    handleMenuClose();
  };

  const handleVerify = async () => {
    if (selectedUser) {
      setIsLoading(true);
      try {
        const res = await fetch('/api/admin/update-user', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ targetUserId: selectedUser.id, updates: { is_verified: true } })
        });
        const data = await res.json();
        
        if (!res.ok) throw new Error(data.error || 'Failed to verify user');
        
        setUsers(prev =>
          prev.map(u =>
            u.id === selectedUser.id ? { ...u, is_verified: true } : u
          )
        );
        setSnackbar({ open: true, message: 'User verified successfully', severity: 'success' });
      } catch (err) {
        setSnackbar({ open: true, message: errorMessage(err), severity: 'error' });
      } finally {
        setIsLoading(false);
      }
    }
    setVerifyDialogOpen(false);
    handleMenuClose();
  };

  const handleChangePage = (event: unknown, newPage: number) => {
    setPage(newPage);
  };

  const handleChangeRowsPerPage = (event: React.ChangeEvent<HTMLInputElement>) => {
    setRowsPerPage(parseInt(event.target.value, 10));
    setPage(0);
  };

  return (
    <Box sx={{ minHeight: '100vh' }}>
      {/* Header */}
      <Box
        sx={{
          position: 'sticky',
          top: 0,
          bgcolor: 'rgba(250, 250, 250, 0.9)',
          backdropFilter: 'blur(12px)',
          zIndex: 100,
          borderBottom: 1, borderColor: 'divider',
        }}
      >
        <Box sx={{ px: 2, py: 1.5 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Box>
              <Typography sx={{ fontWeight: 700, fontSize: '1.25rem', color: 'text.primary' }}>
                Users
              </Typography>
              <Typography sx={{ fontSize: '0.813rem', color: 'text.secondary' }}>
                {totalUsers} total users
              </Typography>
            </Box>
          </Box>
        </Box>

        {/* Search Bar */}
        <Box sx={{ px: 2, pb: 1.5 }}>
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              bgcolor: 'action.hover',
              borderRadius: '9999px',
              px: 2,
              py: 1,
              gap: 1,
            }}
          >
            <SearchIcon sx={{ color: 'text.secondary', fontSize: 20 }} />
            <Box
              component="input"
              placeholder="Search by name, email, or district..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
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

        {/* Tabs */}
        <Tabs
          value={tabValue}
          onChange={handleTabChange}
          variant="scrollable"
          scrollButtons="auto"
          sx={{
            '& .MuiTabs-indicator': {
              bgcolor: '#7B1113',
            },
          }}
        >
          <Tab
            label="All"
            sx={{
              color: tabValue === 0 ? 'text.primary' : 'text.secondary',
              textTransform: 'none',
              fontWeight: tabValue === 0 ? 700 : 400,
              fontSize: '0.875rem',
              minWidth: 'auto',
              px: 2,
              '&:hover': { bgcolor: 'action.hover' },
            }}
          />
          <Tab
            label="Residents"
            sx={{
              color: tabValue === 1 ? 'text.primary' : 'text.secondary',
              textTransform: 'none',
              fontWeight: tabValue === 1 ? 700 : 400,
              fontSize: '0.875rem',
              minWidth: 'auto',
              px: 2,
              '&:hover': { bgcolor: 'action.hover' },
            }}
          />
          <Tab
            label="Moderators"
            sx={{
              color: tabValue === 2 ? 'text.primary' : 'text.secondary',
              textTransform: 'none',
              fontWeight: tabValue === 2 ? 700 : 400,
              fontSize: '0.875rem',
              minWidth: 'auto',
              px: 2,
              '&:hover': { bgcolor: 'action.hover' },
            }}
          />
          <Tab
            label="Admins"
            sx={{
              color: tabValue === 3 ? 'text.primary' : 'text.secondary',
              textTransform: 'none',
              fontWeight: tabValue === 3 ? 700 : 400,
              fontSize: '0.875rem',
              minWidth: 'auto',
              px: 2,
              '&:hover': { bgcolor: 'action.hover' },
            }}
          />
          <Tab
            label="Unverified"
            sx={{
              color: tabValue === 4 ? 'text.primary' : 'text.secondary',
              textTransform: 'none',
              fontWeight: tabValue === 4 ? 700 : 400,
              fontSize: '0.875rem',
              minWidth: 'auto',
              px: 2,
              '&:hover': { bgcolor: 'action.hover' },
            }}
          />
        </Tabs>
      </Box>

      {/* Users List */}
      <Box>
        {isLoading ? (
          <Box sx={{ p: 4, display: 'flex', justifyContent: 'center' }}>
            <CircularProgress sx={{ color: '#7B1113' }} />
          </Box>
        ) : users.length === 0 ? (
          <Box sx={{ p: 4, textAlign: 'center' }}>
            <Typography sx={{ color: 'text.secondary', fontSize: '0.938rem' }}>
              No users found
            </Typography>
          </Box>
        ) : (
          users.map((user) => {
            const RoleIcon = getRoleIcon(user.role);
            return (
              <Box
                key={user.id}
                sx={{
                  p: 2,
                  borderBottom: 1, borderColor: 'divider',
                  cursor: 'pointer',
                  '&:hover': { bgcolor: 'action.hover' },
                }}
              >
                <Box sx={{ display: 'flex', gap: 1.5 }}>
                  <Avatar
                    sx={{
                      width: 48,
                      height: 48,
                      bgcolor: getRoleColor(user.role),
                      fontSize: '1.125rem',
                      fontWeight: 600,
                    }}
                  >
                    {user.name.charAt(0)}
                  </Avatar>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    {/* Header */}
                    <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', mb: 0.5 }}>
                      <Box>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <Typography sx={{ fontWeight: 700, fontSize: '0.938rem', color: 'text.primary' }}>
                            {user.name}
                          </Typography>
                          {user.is_verified && (
                            <VerifiedIcon sx={{ fontSize: 16, color: '#4CAF50' }} />
                          )}
                        </Box>
                        <Typography sx={{ fontSize: '0.813rem', color: 'text.secondary' }}>
                          {user.email}
                        </Typography>
                      </Box>
                      <IconButton
                        size="small"
                        onClick={(e) => handleMenuOpen(e, user)}
                        sx={{ color: 'text.secondary' }}
                      >
                        <MoreVertIcon fontSize="small" />
                      </IconButton>
                    </Box>

                    {/* Tags */}
                    <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap', mb: 1.5 }}>
                      <Chip
                        icon={<RoleIcon sx={{ fontSize: '14px !important' }} />}
                        label={user.role}
                        size="small"
                        sx={{
                          height: 24,
                          fontSize: '0.75rem',
                          bgcolor: `${getRoleColor(user.role)}20`,
                          color: getRoleColor(user.role),
                          '& .MuiChip-icon': {
                            color: getRoleColor(user.role),
                          },
                        }}
                      />
                      <Chip
                        label={user.is_verified ? 'Verified' : 'Pending'}
                        size="small"
                        icon={user.is_verified ? <CheckCircleIcon sx={{ fontSize: '14px !important' }} /> : <PendingIcon sx={{ fontSize: '14px !important' }} />}
                        sx={{
                          height: 24,
                          fontSize: '0.75rem',
                          bgcolor: `${getUserStatusColor(user.is_verified ? 'verified' : 'pending')}20`,
                          color: getUserStatusColor(user.is_verified ? 'verified' : 'pending'),
                          '& .MuiChip-icon': {
                            color: getUserStatusColor(user.is_verified ? 'verified' : 'pending'),
                          },
                        }}
                      />
                    </Box>

                    {/* Meta Info */}
                    <Box sx={{ display: 'flex', gap: 2, alignItems: 'center', flexWrap: 'wrap' }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                        <LocationOnIcon sx={{ fontSize: 14, color: 'text.secondary' }} />
                        <Typography sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                          {user.district}
                        </Typography>
                      </Box>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                        <CalendarTodayIcon sx={{ fontSize: 14, color: 'text.secondary' }} />
                        <Typography sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                          Joined {formatDate(user.joinedAt)}
                        </Typography>
                      </Box>
                      <Typography sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                        Last active: {formatDate(user.lastActive)}
                      </Typography>
                    </Box>

                    {/* Activity Stats */}
                    <Box sx={{ display: 'flex', gap: 2, mt: 1 }}>
                      <Typography sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                        <Box component="span" sx={{ color: 'text.primary', fontWeight: 600 }}>{user.concernsCount}</Box> concerns
                      </Typography>
                      <Typography sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                        <Box component="span" sx={{ color: 'text.primary', fontWeight: 600 }}>{user.suggestionsCount}</Box> suggestions
                      </Typography>
                    </Box>
                  </Box>
                </Box>
              </Box>
            );
          })
        )}
      </Box>

      {/* Pagination Controls */}
      <TablePagination
        component="div"
        count={totalUsers}
        page={page}
        onPageChange={handleChangePage}
        rowsPerPage={rowsPerPage}
        onRowsPerPageChange={handleChangeRowsPerPage}
        sx={{
          color: 'text.secondary',
          borderBottom: 'none',
        }}
      />

      {/* Action Menu */}
      <Menu
        anchorEl={menuAnchorEl}
        open={Boolean(menuAnchorEl)}
        onClose={handleMenuClose}
        PaperProps={{
          sx: {
            bgcolor: 'background.default',
            border: 1, borderColor: 'divider',
            borderRadius: 2,
            minWidth: 180,
          },
        }}
      >
        <MenuItem
          onClick={() => {
            handleMenuClose();
            if (selectedUser) {
              router.push(`/admin_dashboard/users/${selectedUser.id}`);
            }
          }}
          sx={{ color: 'text.primary', '&:hover': { bgcolor: 'action.hover' } }}
        >
          <PersonIcon sx={{ mr: 1.5, fontSize: 20 }} />
          View Profile
        </MenuItem>
        {selectedUser?.validIdPath && (
          <MenuItem
            onClick={async () => {
              const path = selectedUser.validIdPath!;
              handleMenuClose();
              // Open the tab now (inside the click) so pop-up blockers allow it,
              // then point it at a short-lived signed link to the private file.
              const tab = window.open('', '_blank');
              const { data, error } = await supabase.storage
                .from('user-documents')
                .createSignedUrl(path, 60 * 5);
              if (error || !data?.signedUrl) {
                tab?.close();
                setSnackbar({ open: true, message: 'Could not open the valid ID.', severity: 'error' });
                return;
              }
              if (tab) tab.location.href = data.signedUrl;
              else window.location.href = data.signedUrl;
            }}
            sx={{ color: 'text.primary', '&:hover': { bgcolor: 'action.hover' } }}
          >
            <VerifiedIcon sx={{ mr: 1.5, fontSize: 20 }} />
            View Valid ID
          </MenuItem>
        )}
        {!selectedUser?.is_verified && (
          <MenuItem
            onClick={() => setVerifyDialogOpen(true)}
            sx={{ color: '#4CAF50', '&:hover': { bgcolor: 'rgba(76, 175, 80, 0.1)' } }}
          >
            <CheckCircleIcon sx={{ mr: 1.5, fontSize: 20 }} />
            Verify User
          </MenuItem>
        )}
        <MenuItem
          onClick={() => {
            setNewRole(selectedUser?.role || '');
            setRoleDialogOpen(true);
          }}
          sx={{ color: 'text.primary', '&:hover': { bgcolor: 'action.hover' } }}
        >
          <SupervisorAccountIcon sx={{ mr: 1.5, fontSize: 20 }} />
          Change Role
        </MenuItem>
      </Menu>

      {/* Change Role Dialog */}
      <Dialog
        open={roleDialogOpen}
        onClose={() => setRoleDialogOpen(false)}
        PaperProps={{
          sx: {
            bgcolor: 'background.default',
            border: 1, borderColor: 'divider',
            borderRadius: 3,
            minWidth: 350,
          },
        }}
      >
        <DialogTitle sx={{ color: 'text.primary', fontWeight: 700 }}>
          Change Role
        </DialogTitle>
        <DialogContent>
          <Typography sx={{ color: 'text.secondary', fontSize: '0.875rem', mb: 2 }}>
            Change role for {selectedUser?.name}
          </Typography>
          <FormControl fullWidth>
            <InputLabel sx={{ color: 'text.secondary' }}>Role</InputLabel>
            <Select
              value={newRole}
              label="Role"
              onChange={(e) => setNewRole(e.target.value)}
              sx={{
                color: 'text.primary',
                '.MuiOutlinedInput-notchedOutline': { borderColor: 'divider' },
                '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: 'text.secondary' },
                '.MuiSvgIcon-root': { color: 'text.secondary' },
              }}
            >
              <MenuItem value="USER">Resident</MenuItem>
              <MenuItem value="MODERATOR">Moderator</MenuItem>
              <MenuItem value="ADMIN">Administrator</MenuItem>
            </Select>
          </FormControl>
        </DialogContent>
        <DialogActions sx={{ p: 2, pt: 0 }}>
          <Button
            onClick={() => setRoleDialogOpen(false)}
            sx={{
              color: 'text.primary',
              textTransform: 'none',
              borderRadius: 5,
              '&:hover': { bgcolor: 'action.hover' },
            }}
          >
            Cancel
          </Button>
          <Button
            onClick={handleRoleChange}
            variant="contained"
            sx={{
              bgcolor: '#7B1113',
              color: '#fff',
              textTransform: 'none',
              borderRadius: 5,
              '&:hover': { bgcolor: '#9B1315' },
            }}
          >
            Update
          </Button>
        </DialogActions>
      </Dialog>

      {/* Verify User Dialog */}
      <Dialog
        open={verifyDialogOpen}
        onClose={() => setVerifyDialogOpen(false)}
        PaperProps={{
          sx: {
            bgcolor: 'background.default',
            border: 1, borderColor: 'divider',
            borderRadius: 3,
            maxWidth: 400,
          },
        }}
      >
        <DialogTitle sx={{ color: 'text.primary', fontWeight: 700 }}>
          Verify User?
        </DialogTitle>
        <DialogContent>
          <Typography sx={{ color: 'text.secondary', fontSize: '0.938rem' }}>
            Are you sure you want to verify {selectedUser?.name}? This will grant them full access to the platform.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ p: 2, pt: 0 }}>
          <Button
            onClick={() => setVerifyDialogOpen(false)}
            sx={{
              color: 'text.primary',
              textTransform: 'none',
              borderRadius: 5,
              '&:hover': { bgcolor: 'action.hover' },
            }}
          >
            Cancel
          </Button>
          <Button
            onClick={handleVerify}
            variant="contained"
            sx={{
              bgcolor: '#4CAF50',
              color: '#fff',
              textTransform: 'none',
              borderRadius: 5,
              '&:hover': { bgcolor: '#388E3C' },
            }}
          >
            Verify
          </Button>
        </DialogActions>
      </Dialog>

      {/* Snackbar for Notifications */}
      <Snackbar
        open={snackbar.open}
        autoHideDuration={6000}
        onClose={() => setSnackbar({ ...snackbar, open: false })}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert onClose={() => setSnackbar({ ...snackbar, open: false })} severity={snackbar.severity} sx={{ width: '100%' }}>
          {snackbar.message}
        </Alert>
      </Snackbar>
    </Box>
  );
}



