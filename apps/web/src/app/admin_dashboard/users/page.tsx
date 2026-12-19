'use client';

import { useEffect, useState } from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import Alert from '@mui/material/Alert';
import CircularProgress from '@mui/material/CircularProgress';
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
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import SearchIcon from '@mui/icons-material/Search';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import VerifiedIcon from '@mui/icons-material/Verified';
import PersonIcon from '@mui/icons-material/Person';
import AdminPanelSettingsIcon from '@mui/icons-material/AdminPanelSettings';
import SupervisorAccountIcon from '@mui/icons-material/SupervisorAccount';
import BlockIcon from '@mui/icons-material/Block';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import PendingIcon from '@mui/icons-material/Pending';
import EmailIcon from '@mui/icons-material/Email';
import LocationOnIcon from '@mui/icons-material/LocationOn';
import CalendarTodayIcon from '@mui/icons-material/CalendarToday';
import { useRouter } from 'next/navigation';

import { createClient } from '@/lib/supabase/client';

// Shape the page renders. Filled from public.user_profiles (see loadUsers).
type AdminUser = {
  id: string;
  name: string;
  email: string;
  phone: string;
  district: string;
  address: string;
  role: 'resident' | 'moderator' | 'administrator';
  status: 'verified' | 'pending';
  isActive: boolean;
  joinedAt: string;
  lastActive: string;
  concernsCount: number;
  suggestionsCount: number;
};

// Database role enum (USER / MODERATOR / ADMIN) <-> labels used on this page.
const ROLE_FROM_DB: Record<string, AdminUser['role']> = {
  USER: 'resident',
  MODERATOR: 'moderator',
  ADMIN: 'administrator',
};
const ROLE_TO_DB: Record<string, string> = {
  resident: 'USER',
  moderator: 'MODERATOR',
  administrator: 'ADMIN',
};

type ProfileRow = {
  id: string;
  email: string;
  full_name: string | null;
  first_name: string | null;
  last_name: string | null;
  contact_number: string | null;
  address_area: string | null;
  address_block: string | null;
  address_unit: string | null;
  role: string;
  is_verified: boolean;
  created_at: string;
  updated_at: string;
};

async function loadUsers(): Promise<AdminUser[]> {
  // The table's columns differ from the generated types in @barangay/shared,
  // so this query is deliberately untyped.
  const supabase = createClient() as any;

  const [profilesRes, concernsRes, suggestionsRes] = await Promise.all([
    supabase
      .from('user_profiles')
      .select('id, email, full_name, first_name, last_name, contact_number, address_area, address_block, address_unit, role, is_verified, created_at, updated_at')
      .order('created_at', { ascending: false }),
    supabase.from('concerns').select('submitter_id'),
    supabase.from('suggestions').select('author_id'),
  ]);

  if (profilesRes.error) throw profilesRes.error;

  const tally = (rows: Record<string, string>[] | null, key: string) => {
    const counts = new Map<string, number>();
    (rows ?? []).forEach((row) => counts.set(row[key], (counts.get(row[key]) ?? 0) + 1));
    return counts;
  };
  const concernCounts = tally(concernsRes.data, 'submitter_id');
  const suggestionCounts = tally(suggestionsRes.data, 'author_id');

  return (profilesRes.data as ProfileRow[]).map((p) => ({
    id: p.id,
    name: p.full_name || [p.first_name, p.last_name].filter(Boolean).join(' ') || p.email,
    email: p.email,
    phone: p.contact_number ?? '',
    district: p.address_area ?? '',
    address: [p.address_block, p.address_unit].filter(Boolean).join(', '),
    role: ROLE_FROM_DB[p.role] ?? 'resident',
    status: p.is_verified ? 'verified' : 'pending',
    isActive: true,
    joinedAt: p.created_at,
    lastActive: p.updated_at,
    concernsCount: concernCounts.get(p.id) ?? 0,
    suggestionsCount: suggestionCounts.get(p.id) ?? 0,
  }));
}

const getRoleColor = (role: string) => {
  switch (role) {
    case 'administrator':
      return '#7B1113';
    case 'moderator':
      return '#2196F3';
    case 'resident':
      return '#4CAF50';
    default:
      return '#71767b';
  }
};

const getRoleIcon = (role: string) => {
  switch (role) {
    case 'administrator':
      return AdminPanelSettingsIcon;
    case 'moderator':
      return SupervisorAccountIcon;
    default:
      return PersonIcon;
  }
};

const getStatusColor = (status: string) => {
  switch (status) {
    case 'verified':
      return '#4CAF50';
    case 'pending':
      return '#FF9800';
    case 'rejected':
      return '#F44336';
    default:
      return '#71767b';
  }
};

const formatDate = (dateString: string) => {
  const date = new Date(dateString);
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
};

const formatLastActive = (dateString: string) => {
  const date = new Date(dateString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffHours < 1) {
    return 'Just now';
  } else if (diffHours < 24) {
    return `${diffHours}h ago`;
  } else if (diffDays < 7) {
    return `${diffDays}d ago`;
  } else {
    return formatDate(dateString);
  }
};

export default function AdminUsersPage() {
  const router = useRouter();
  const [tabValue, setTabValue] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [menuAnchorEl, setMenuAnchorEl] = useState<null | HTMLElement>(null);
  const [selectedUser, setSelectedUser] = useState<AdminUser | null>(null);
  const [roleDialogOpen, setRoleDialogOpen] = useState(false);
  const [verifyDialogOpen, setVerifyDialogOpen] = useState(false);
  const [newRole, setNewRole] = useState('');
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');

  useEffect(() => {
    let cancelled = false;
    loadUsers()
      .then((rows) => {
        if (!cancelled) setUsers(rows);
      })
      .catch((err) => {
        if (!cancelled) setLoadError(err?.message || 'Could not load users.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const handleTabChange = (event: React.SyntheticEvent, newValue: number) => {
    setTabValue(newValue);
  };

  const handleMenuOpen = (event: React.MouseEvent<HTMLElement>, user: AdminUser) => {
    event.stopPropagation();
    setMenuAnchorEl(event.currentTarget);
    setSelectedUser(user);
  };

  const handleMenuClose = () => {
    setMenuAnchorEl(null);
  };

  // Saves a change to the user's profile row, then updates the list on success.
  const updateProfile = async (userId: string, changes: Record<string, unknown>, apply: (u: AdminUser) => AdminUser) => {
    setActionError('');
    const supabase = createClient() as any;
    const { error } = await supabase.from('user_profiles').update(changes).eq('id', userId);
    if (error) {
      setActionError(error.message || 'Could not save the change.');
      return;
    }
    setUsers(prev => prev.map(u => (u.id === userId ? apply(u) : u)));
  };

  const handleRoleChange = async () => {
    if (selectedUser && newRole && ROLE_TO_DB[newRole]) {
      await updateProfile(selectedUser.id, { role: ROLE_TO_DB[newRole] }, u => ({
        ...u,
        role: newRole as AdminUser['role'],
      }));
    }
    setRoleDialogOpen(false);
    setNewRole('');
    handleMenuClose();
  };

  const handleVerify = async () => {
    if (selectedUser) {
      await updateProfile(selectedUser.id, { is_verified: true }, u => ({ ...u, status: 'verified' }));
    }
    setVerifyDialogOpen(false);
    handleMenuClose();
  };

  const handleToggleActive = () => {
    if (selectedUser) {
      setUsers(prev =>
        prev.map(u =>
          u.id === selectedUser.id ? { ...u, isActive: !u.isActive } : u
        )
      );
    }
    handleMenuClose();
  };

  // Filter users based on tab and search
  const filteredUsers = users.filter(user => {
    // Tab filter
    if (tabValue === 1 && user.role !== 'resident') return false;
    if (tabValue === 2 && user.role !== 'moderator') return false;
    if (tabValue === 3 && user.role !== 'administrator') return false;
    if (tabValue === 4 && user.status !== 'pending') return false;

    // Search filter
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      if (
        !user.name.toLowerCase().includes(query) &&
        !user.email.toLowerCase().includes(query) &&
        !user.district.toLowerCase().includes(query)
      ) {
        return false;
      }
    }

    return true;
  });

  // Count users by role/status
  const counts = {
    all: users.length,
    residents: users.filter(u => u.role === 'resident').length,
    moderators: users.filter(u => u.role === 'moderator').length,
    admins: users.filter(u => u.role === 'administrator').length,
    pending: users.filter(u => u.status === 'pending').length,
  };

  return (
    <Box sx={{ minHeight: '100vh' }}>
      {/* Header */}
      <Box
        sx={{
          position: 'sticky',
          top: 0,
          bgcolor: 'rgba(0, 0, 0, 0.8)',
          backdropFilter: 'blur(12px)',
          zIndex: 100,
          borderBottom: '1px solid #2f3336',
        }}
      >
        <Box sx={{ px: 2, py: 1.5 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Box>
              <Typography sx={{ fontWeight: 700, fontSize: '1.25rem', color: '#e7e9ea' }}>
                Users
              </Typography>
              <Typography sx={{ fontSize: '0.813rem', color: '#71767b' }}>
                {counts.all} total · {counts.pending} pending verification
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
              bgcolor: '#202327',
              borderRadius: '9999px',
              px: 2,
              py: 1,
              gap: 1,
            }}
          >
            <SearchIcon sx={{ color: '#71767b', fontSize: 20 }} />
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
                color: '#e7e9ea',
                fontSize: '0.938rem',
                '&::placeholder': {
                  color: '#71767b',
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
            label={`All (${counts.all})`}
            sx={{
              color: tabValue === 0 ? '#e7e9ea' : '#71767b',
              textTransform: 'none',
              fontWeight: tabValue === 0 ? 700 : 400,
              fontSize: '0.875rem',
              minWidth: 'auto',
              px: 2,
              '&:hover': { bgcolor: 'rgba(231, 233, 234, 0.1)' },
            }}
          />
          <Tab
            label={`Residents (${counts.residents})`}
            sx={{
              color: tabValue === 1 ? '#e7e9ea' : '#71767b',
              textTransform: 'none',
              fontWeight: tabValue === 1 ? 700 : 400,
              fontSize: '0.875rem',
              minWidth: 'auto',
              px: 2,
              '&:hover': { bgcolor: 'rgba(231, 233, 234, 0.1)' },
            }}
          />
          <Tab
            label={`Moderators (${counts.moderators})`}
            sx={{
              color: tabValue === 2 ? '#e7e9ea' : '#71767b',
              textTransform: 'none',
              fontWeight: tabValue === 2 ? 700 : 400,
              fontSize: '0.875rem',
              minWidth: 'auto',
              px: 2,
              '&:hover': { bgcolor: 'rgba(231, 233, 234, 0.1)' },
            }}
          />
          <Tab
            label={`Admins (${counts.admins})`}
            sx={{
              color: tabValue === 3 ? '#e7e9ea' : '#71767b',
              textTransform: 'none',
              fontWeight: tabValue === 3 ? 700 : 400,
              fontSize: '0.875rem',
              minWidth: 'auto',
              px: 2,
              '&:hover': { bgcolor: 'rgba(231, 233, 234, 0.1)' },
            }}
          />
          <Tab
            label={`Pending (${counts.pending})`}
            sx={{
              color: tabValue === 4 ? '#e7e9ea' : '#71767b',
              textTransform: 'none',
              fontWeight: tabValue === 4 ? 700 : 400,
              fontSize: '0.875rem',
              minWidth: 'auto',
              px: 2,
              '&:hover': { bgcolor: 'rgba(231, 233, 234, 0.1)' },
            }}
          />
        </Tabs>
      </Box>

      {/* Users List */}
      <Box>
        {actionError && (
          <Box sx={{ p: 2 }}>
            <Alert severity="error" onClose={() => setActionError('')}>
              {actionError}
            </Alert>
          </Box>
        )}
        {loading ? (
          <Box sx={{ p: 4, display: 'flex', justifyContent: 'center' }}>
            <CircularProgress size={28} />
          </Box>
        ) : loadError ? (
          <Box sx={{ p: 2 }}>
            <Alert severity="error">Could not load users: {loadError}</Alert>
          </Box>
        ) : filteredUsers.length === 0 ? (
          <Box sx={{ p: 4, textAlign: 'center' }}>
            <Typography sx={{ color: '#71767b', fontSize: '0.938rem' }}>
              No users found
            </Typography>
          </Box>
        ) : (
          filteredUsers.map((user) => {
            const RoleIcon = getRoleIcon(user.role);
            return (
              <Box
                key={user.id}
                sx={{
                  p: 2,
                  borderBottom: '1px solid #2f3336',
                  cursor: 'pointer',
                  '&:hover': { bgcolor: 'rgba(231, 233, 234, 0.03)' },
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
                          <Typography sx={{ fontWeight: 700, fontSize: '0.938rem', color: '#e7e9ea' }}>
                            {user.name}
                          </Typography>
                          {user.status === 'verified' && (
                            <VerifiedIcon sx={{ fontSize: 16, color: '#4CAF50' }} />
                          )}
                          {!user.isActive && (
                            <Chip
                              label="Inactive"
                              size="small"
                              sx={{
                                height: 18,
                                fontSize: '0.65rem',
                                bgcolor: 'rgba(244, 67, 54, 0.2)',
                                color: '#F44336',
                              }}
                            />
                          )}
                        </Box>
                        <Typography sx={{ fontSize: '0.813rem', color: '#71767b' }}>
                          {user.email}
                        </Typography>
                      </Box>
                      <IconButton
                        size="small"
                        onClick={(e) => handleMenuOpen(e, user)}
                        sx={{ color: '#71767b' }}
                      >
                        <MoreVertIcon fontSize="small" />
                      </IconButton>
                    </Box>

                    {/* Tags */}
                    <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap', mb: 1.5 }}>
                      <Chip
                        icon={<RoleIcon sx={{ fontSize: '14px !important' }} />}
                        label={user.role.charAt(0).toUpperCase() + user.role.slice(1)}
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
                        label={user.status.charAt(0).toUpperCase() + user.status.slice(1)}
                        size="small"
                        icon={user.status === 'verified' ? <CheckCircleIcon sx={{ fontSize: '14px !important' }} /> : <PendingIcon sx={{ fontSize: '14px !important' }} />}
                        sx={{
                          height: 24,
                          fontSize: '0.75rem',
                          bgcolor: `${getStatusColor(user.status)}20`,
                          color: getStatusColor(user.status),
                          '& .MuiChip-icon': {
                            color: getStatusColor(user.status),
                          },
                        }}
                      />
                    </Box>

                    {/* Meta Info */}
                    <Box sx={{ display: 'flex', gap: 2, alignItems: 'center', flexWrap: 'wrap' }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                        <LocationOnIcon sx={{ fontSize: 14, color: '#71767b' }} />
                        <Typography sx={{ fontSize: '0.75rem', color: '#71767b' }}>
                          {user.district}
                        </Typography>
                      </Box>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                        <CalendarTodayIcon sx={{ fontSize: 14, color: '#71767b' }} />
                        <Typography sx={{ fontSize: '0.75rem', color: '#71767b' }}>
                          Joined {formatDate(user.joinedAt)}
                        </Typography>
                      </Box>
                      <Typography sx={{ fontSize: '0.75rem', color: '#71767b' }}>
                        Last active: {formatLastActive(user.lastActive)}
                      </Typography>
                    </Box>

                    {/* Activity Stats */}
                    <Box sx={{ display: 'flex', gap: 2, mt: 1 }}>
                      <Typography sx={{ fontSize: '0.75rem', color: '#71767b' }}>
                        <Box component="span" sx={{ color: '#e7e9ea', fontWeight: 600 }}>{user.concernsCount}</Box> concerns
                      </Typography>
                      <Typography sx={{ fontSize: '0.75rem', color: '#71767b' }}>
                        <Box component="span" sx={{ color: '#e7e9ea', fontWeight: 600 }}>{user.suggestionsCount}</Box> suggestions
                      </Typography>
                    </Box>
                  </Box>
                </Box>
              </Box>
            );
          })
        )}
      </Box>

      {/* Action Menu */}
      <Menu
        anchorEl={menuAnchorEl}
        open={Boolean(menuAnchorEl)}
        onClose={handleMenuClose}
        PaperProps={{
          sx: {
            bgcolor: '#000',
            border: '1px solid #2f3336',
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
          sx={{ color: '#e7e9ea', '&:hover': { bgcolor: 'rgba(231, 233, 234, 0.1)' } }}
        >
          <PersonIcon sx={{ mr: 1.5, fontSize: 20 }} />
          View Profile
        </MenuItem>
        {selectedUser?.status === 'pending' && (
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
          sx={{ color: '#e7e9ea', '&:hover': { bgcolor: 'rgba(231, 233, 234, 0.1)' } }}
        >
          <SupervisorAccountIcon sx={{ mr: 1.5, fontSize: 20 }} />
          Change Role
        </MenuItem>
        <MenuItem
          onClick={handleToggleActive}
          sx={{
            color: selectedUser?.isActive ? '#F44336' : '#4CAF50',
            '&:hover': {
              bgcolor: selectedUser?.isActive ? 'rgba(244, 67, 54, 0.1)' : 'rgba(76, 175, 80, 0.1)',
            },
          }}
        >
          <BlockIcon sx={{ mr: 1.5, fontSize: 20 }} />
          {selectedUser?.isActive ? 'Deactivate' : 'Activate'}
        </MenuItem>
      </Menu>

      {/* Change Role Dialog */}
      <Dialog
        open={roleDialogOpen}
        onClose={() => setRoleDialogOpen(false)}
        PaperProps={{
          sx: {
            bgcolor: '#000',
            border: '1px solid #2f3336',
            borderRadius: 3,
            minWidth: 350,
          },
        }}
      >
        <DialogTitle sx={{ color: '#e7e9ea', fontWeight: 700 }}>
          Change Role
        </DialogTitle>
        <DialogContent>
          <Typography sx={{ color: '#71767b', fontSize: '0.875rem', mb: 2 }}>
            Change role for {selectedUser?.name}
          </Typography>
          <FormControl fullWidth>
            <InputLabel sx={{ color: '#71767b' }}>Role</InputLabel>
            <Select
              value={newRole}
              label="Role"
              onChange={(e) => setNewRole(e.target.value)}
              sx={{
                color: '#e7e9ea',
                '.MuiOutlinedInput-notchedOutline': { borderColor: '#2f3336' },
                '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: '#71767b' },
                '.MuiSvgIcon-root': { color: '#71767b' },
              }}
            >
              <MenuItem value="resident">Resident</MenuItem>
              <MenuItem value="moderator">Moderator</MenuItem>
              <MenuItem value="administrator">Administrator</MenuItem>
            </Select>
          </FormControl>
        </DialogContent>
        <DialogActions sx={{ p: 2, pt: 0 }}>
          <Button
            onClick={() => setRoleDialogOpen(false)}
            sx={{
              color: '#e7e9ea',
              textTransform: 'none',
              borderRadius: 5,
              '&:hover': { bgcolor: 'rgba(231, 233, 234, 0.1)' },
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
            bgcolor: '#000',
            border: '1px solid #2f3336',
            borderRadius: 3,
            maxWidth: 400,
          },
        }}
      >
        <DialogTitle sx={{ color: '#e7e9ea', fontWeight: 700 }}>
          Verify User?
        </DialogTitle>
        <DialogContent>
          <Typography sx={{ color: '#71767b', fontSize: '0.938rem' }}>
            Are you sure you want to verify {selectedUser?.name}? This will grant them full access to the platform.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ p: 2, pt: 0 }}>
          <Button
            onClick={() => setVerifyDialogOpen(false)}
            sx={{
              color: '#e7e9ea',
              textTransform: 'none',
              borderRadius: 5,
              '&:hover': { bgcolor: 'rgba(231, 233, 234, 0.1)' },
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
    </Box>
  );
}
