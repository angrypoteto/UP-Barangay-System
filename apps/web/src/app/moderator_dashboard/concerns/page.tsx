'use client';

import { useState, useEffect, useCallback } from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import Avatar from '@mui/material/Avatar';
import Chip from '@mui/material/Chip';
import Tabs from '@mui/material/Tabs';
import Tab from '@mui/material/Tab';
import IconButton from '@mui/material/IconButton';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import ListItemIcon from '@mui/material/ListItemIcon';
import TextField from '@mui/material/TextField';
import InputAdornment from '@mui/material/InputAdornment';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import FormControl from '@mui/material/FormControl';
import InputLabel from '@mui/material/InputLabel';
import Select from '@mui/material/Select';
import Alert from '@mui/material/Alert';
import CircularProgress from '@mui/material/CircularProgress';
import SearchIcon from '@mui/icons-material/Search';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import LocationOnIcon from '@mui/icons-material/LocationOn';
import AccessTimeIcon from '@mui/icons-material/AccessTime';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import PendingIcon from '@mui/icons-material/Pending';
import AutorenewIcon from '@mui/icons-material/Autorenew';
import VisibilityIcon from '@mui/icons-material/Visibility';
import EditIcon from '@mui/icons-material/Edit';
import FlagIcon from '@mui/icons-material/Flag';
import { createClient } from '@/lib/supabase/client';
import { dbStatusToUI, uiStatusToDB } from '@/lib/utils/statusHelpers';

const supabase = createClient();

interface Concern {
  id: string;
  title: string;
  description: string;
  category: string;
  status: 'open' | 'in_progress' | 'resolved' | 'closed';
  priority: 'low' | 'normal' | 'high' | 'urgent';
  location: string;
  author: {
    name: string;
    avatar: string | null;
  };
  createdAt: string;
  updatedAt: string;
  responses: number;
}

// The concerns table stores display-facing status labels; the UI works in
// slugs. Same mapping the admin concerns page uses.
const getStatusColor = (status: string) => {
  switch (status) {
    case 'open': return '#2196F3';
    case 'in_progress': return '#FF9800';
    case 'resolved': return '#4CAF50';
    case 'closed': return 'text.secondary';
    default: return 'text.secondary';
  }
};

const getStatusIcon = (status: string) => {
  switch (status) {
    case 'open': return <PendingIcon sx={{ fontSize: 16 }} />;
    case 'in_progress': return <AutorenewIcon sx={{ fontSize: 16 }} />;
    case 'resolved': return <CheckCircleIcon sx={{ fontSize: 16 }} />;
    default: return <PendingIcon sx={{ fontSize: 16 }} />;
  }
};

const getPriorityColor = (priority: string) => {
  switch (priority) {
    case 'urgent': return '#F44336';
    case 'high': return '#FF9800';
    case 'normal': return '#2196F3';
    case 'low': return 'text.secondary';
    default: return 'text.secondary';
  }
};

const formatDate = (dateString: string) => {
  const date = new Date(dateString);
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
};

export default function ModeratorConcernsPage() {
  const [tabValue, setTabValue] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [concerns, setConcerns] = useState<Concern[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [menuAnchorEl, setMenuAnchorEl] = useState<null | HTMLElement>(null);
  const [selectedConcern, setSelectedConcern] = useState<Concern | null>(null);
  const [statusDialogOpen, setStatusDialogOpen] = useState(false);
  const [newStatus, setNewStatus] = useState<string>('');

  const fetchConcerns = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);

    const { data, error } = await supabase
      .from('concerns')
      .select('*, user_profiles(full_name, avatar_url, address_area)')
      .order('created_at', { ascending: false });

    if (error) {
      setLoadError('Could not load concerns. Please try again.');
      setIsLoading(false);
      return;
    }

    setConcerns(
      (data || []).map((c) => ({
        id: String(c.id),
        title: c.title,
        description: c.description,
        category: c.category || 'Uncategorised',
        status: dbStatusToUI(c.status),
        priority: (c.priority?.toLowerCase() as Concern['priority']) || 'normal',
        location: c.user_profiles?.address_area || 'N/A',
        author: {
          name: c.user_profiles?.full_name || 'Unknown',
          avatar: c.user_profiles?.avatar_url || null,
        },
        createdAt: c.created_at,
        updatedAt: c.updated_at || c.created_at,
        responses: 0,
      }))
    );
    setIsLoading(false);
  }, []);

  useEffect(() => {
    fetchConcerns();
  }, [fetchConcerns]);

  const handleMenuOpen = (event: React.MouseEvent<HTMLElement>, concern: Concern) => {
    setMenuAnchorEl(event.currentTarget);
    setSelectedConcern(concern);
  };

  const handleMenuClose = () => {
    setMenuAnchorEl(null);
  };

  const handleStatusChange = async () => {
    if (selectedConcern && newStatus) {
      const { error } = await supabase
        .from('concerns')
        .update({ status: uiStatusToDB(newStatus), updated_at: new Date().toISOString() })
        .eq('id', Number(selectedConcern.id));

      if (error) {
        setLoadError('Could not update the status. Please try again.');
      } else {
        setConcerns(prev =>
          prev.map(c =>
            c.id === selectedConcern.id
              ? { ...c, status: newStatus as Concern['status'], updatedAt: new Date().toISOString() }
              : c
          )
        );
      }
    }
    setStatusDialogOpen(false);
    setNewStatus('');
    handleMenuClose();
  };

  const filteredConcerns = concerns.filter(concern => {
    const matchesSearch = concern.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      concern.description.toLowerCase().includes(searchQuery.toLowerCase());
    
    if (tabValue === 0) return matchesSearch;
    if (tabValue === 1) return matchesSearch && concern.status === 'open';
    if (tabValue === 2) return matchesSearch && concern.status === 'in_progress';
    if (tabValue === 3) return matchesSearch && concern.status === 'resolved';
    return matchesSearch;
  });

  return (
    <Box sx={{ minHeight: '100vh' }}>
      {/* Header */}
      <Box
        sx={{
          position: 'sticky',
          top: 0,
          bgcolor: 'rgba(0, 0, 0, 0.85)',
          backdropFilter: 'blur(12px)',
          borderBottom: 1, borderColor: 'divider',
          zIndex: 100,
          px: 2,
          py: 1.5,
        }}
      >
        <Typography sx={{ fontSize: '1.25rem', fontWeight: 700, color: 'text.primary' }}>
          Concerns
        </Typography>
        <Typography sx={{ fontSize: '0.8125rem', color: 'text.secondary' }}>
          Review and moderate resident concerns
        </Typography>
      </Box>

      {/* Search */}
      <Box sx={{ p: 2, borderBottom: 1, borderColor: 'divider' }}>
        <TextField
          fullWidth
          placeholder="Search concerns..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon sx={{ color: 'text.secondary' }} />
              </InputAdornment>
            ),
          }}
          sx={{
            '& .MuiOutlinedInput-root': {
              bgcolor: 'background.default',
              borderRadius: 7.5,
              color: 'text.primary',
              '& fieldset': { borderColor: 'transparent' },
              '&:hover fieldset': { borderColor: 'divider' },
              '&.Mui-focused fieldset': { borderColor: '#1d9bf0' },
            },
          }}
        />
      </Box>

      {/* Tabs */}
      <Tabs
        value={tabValue}
        onChange={(_, v) => setTabValue(v)}
        variant="scrollable"
        scrollButtons="auto"
        sx={{
          borderBottom: 1, borderColor: 'divider',
          '& .MuiTab-root': {
            color: 'text.secondary',
            textTransform: 'none',
            fontSize: '0.875rem',
            fontWeight: 500,
            minWidth: 'auto',
            px: 2,
            '&.Mui-selected': { color: 'text.primary' },
          },
          '& .MuiTabs-indicator': { bgcolor: '#1d9bf0' },
        }}
      >
        <Tab label={`All (${concerns.length})`} />
        <Tab label={`Open (${concerns.filter(c => c.status === 'open').length})`} />
        <Tab label={`In Progress (${concerns.filter(c => c.status === 'in_progress').length})`} />
        <Tab label={`Resolved (${concerns.filter(c => c.status === 'resolved').length})`} />
      </Tabs>

      {/* Concerns List */}
      {loadError && (
        <Box sx={{ p: 3 }}>
          <Alert
            severity="error"
            action={
              <Button color="inherit" size="small" onClick={fetchConcerns}>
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

      {!isLoading && !loadError && filteredConcerns.length === 0 && (
        <Box sx={{ p: 6, textAlign: 'center' }}>
          <Typography sx={{ color: 'text.secondary' }}>
            {searchQuery ? 'No concerns match your search.' : 'No concerns have been submitted yet.'}
          </Typography>
        </Box>
      )}

      {!isLoading && filteredConcerns.map((concern) => (
        <Box
          key={concern.id}
          sx={{
            p: 2,
            borderBottom: 1, borderColor: 'divider',
            '&:hover': { bgcolor: 'rgba(255, 255, 255, 0.03)' },
          }}
        >
          <Box sx={{ display: 'flex', gap: 1.5 }}>
            <Avatar
              sx={{
                width: 40,
                height: 40,
                bgcolor: 'divider',
                fontSize: '1rem',
              }}
            >
              {concern.author.name.charAt(0)}
            </Avatar>

            <Box sx={{ flex: 1, minWidth: 0 }}>
              {/* Header */}
              <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', mb: 0.5 }}>
                <Box>
                  <Typography sx={{ fontWeight: 700, fontSize: '0.938rem', color: 'text.primary' }}>
                    {concern.title}
                  </Typography>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 0.5 }}>
                    <Typography sx={{ color: 'text.secondary', fontSize: '0.813rem' }}>
                      by {concern.author.name}
                    </Typography>
                    <Typography sx={{ color: 'text.secondary', fontSize: '0.813rem' }}>·</Typography>
                    <Typography sx={{ color: 'text.secondary', fontSize: '0.813rem' }}>
                      {formatDate(concern.createdAt)}
                    </Typography>
                  </Box>
                </Box>
                <IconButton
                  size="small"
                  onClick={(e) => handleMenuOpen(e, concern)}
                  sx={{ color: 'text.secondary' }}
                >
                  <MoreVertIcon />
                </IconButton>
              </Box>

              {/* Badges */}
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, mb: 1 }}>
                <Chip
                  icon={getStatusIcon(concern.status)}
                  label={concern.status.replace('_', ' ')}
                  size="small"
                  sx={{
                    height: 22,
                    bgcolor: `${getStatusColor(concern.status)}20`,
                    color: getStatusColor(concern.status),
                    '& .MuiChip-icon': { color: 'inherit' },
                    textTransform: 'capitalize',
                  }}
                />
                <Chip
                  label={concern.priority}
                  size="small"
                  sx={{
                    height: 22,
                    bgcolor: `${getPriorityColor(concern.priority)}20`,
                    color: getPriorityColor(concern.priority),
                    textTransform: 'capitalize',
                  }}
                />
                <Chip
                  label={concern.category}
                  size="small"
                  sx={{
                    height: 22,
                    bgcolor: 'rgba(113, 118, 123, 0.2)',
                    color: 'text.secondary',
                  }}
                />
              </Box>

              {/* Description */}
              <Typography
                sx={{
                  fontSize: '0.875rem',
                  color: 'text.primary',
                  mb: 1,
                  display: '-webkit-box',
                  WebkitLineClamp: 2,
                  WebkitBoxOrient: 'vertical',
                  overflow: 'hidden',
                }}
              >
                {concern.description}
              </Typography>

              {/* Footer */}
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, color: 'text.secondary' }}>
                  <LocationOnIcon sx={{ fontSize: 14 }} />
                  <Typography sx={{ fontSize: '0.75rem' }}>{concern.location}</Typography>
                </Box>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, color: 'text.secondary' }}>
                  <AccessTimeIcon sx={{ fontSize: 14 }} />
                  <Typography sx={{ fontSize: '0.75rem' }}>
                    Updated {formatDate(concern.updatedAt)}
                  </Typography>
                </Box>
                <Typography sx={{ fontSize: '0.75rem', color: '#1d9bf0' }}>
                  {concern.responses} responses
                </Typography>
              </Box>
            </Box>
          </Box>
        </Box>
      ))}

      {/* Action Menu */}
      <Menu
        anchorEl={menuAnchorEl}
        open={Boolean(menuAnchorEl)}
        onClose={handleMenuClose}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        PaperProps={{
          sx: {
            bgcolor: '#000',
            border: 1, borderColor: 'divider',
            borderRadius: 2,
            minWidth: 180,
          },
        }}
      >
        <MenuItem
          onClick={() => {
            handleMenuClose();
            // View details logic
          }}
          sx={{ color: 'text.primary', '&:hover': { bgcolor: 'action.hover' } }}
        >
          <ListItemIcon>
            <VisibilityIcon sx={{ color: 'text.primary', fontSize: 20 }} />
          </ListItemIcon>
          View Details
        </MenuItem>
        <MenuItem
          onClick={() => {
            setNewStatus(selectedConcern?.status || '');
            setStatusDialogOpen(true);
            handleMenuClose();
          }}
          sx={{ color: 'text.primary', '&:hover': { bgcolor: 'action.hover' } }}
        >
          <ListItemIcon>
            <EditIcon sx={{ color: 'text.primary', fontSize: 20 }} />
          </ListItemIcon>
          Update Status
        </MenuItem>
        <MenuItem
          onClick={handleMenuClose}
          sx={{ color: '#FF9800', '&:hover': { bgcolor: 'action.hover' } }}
        >
          <ListItemIcon>
            <FlagIcon sx={{ color: '#FF9800', fontSize: 20 }} />
          </ListItemIcon>
          Flag for Admin
        </MenuItem>
      </Menu>

      {/* Status Update Dialog */}
      <Dialog
        open={statusDialogOpen}
        onClose={() => setStatusDialogOpen(false)}
        PaperProps={{
          sx: {
            bgcolor: '#000',
            border: 1, borderColor: 'divider',
            borderRadius: 3,
            minWidth: 350,
          },
        }}
      >
        <DialogTitle sx={{ color: 'text.primary', borderBottom: 1, borderColor: 'divider' }}>
          Update Concern Status
        </DialogTitle>
        <DialogContent sx={{ mt: 2 }}>
          <FormControl fullWidth sx={{ mt: 1 }}>
            <InputLabel sx={{ color: 'text.secondary' }}>Status</InputLabel>
            <Select
              value={newStatus}
              onChange={(e) => setNewStatus(e.target.value)}
              label="Status"
              sx={{
                color: 'text.primary',
                '& .MuiOutlinedInput-notchedOutline': { borderColor: 'divider' },
                '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: '#1d9bf0' },
                '&.Mui-focused .MuiOutlinedInput-notchedOutline': { borderColor: '#1d9bf0' },
              }}
            >
              <MenuItem value="open">Open</MenuItem>
              <MenuItem value="in_progress">In Progress</MenuItem>
              <MenuItem value="resolved">Resolved</MenuItem>
            </Select>
          </FormControl>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setStatusDialogOpen(false)} sx={{ color: 'text.secondary' }}>
            Cancel
          </Button>
          <Button
            onClick={handleStatusChange}
            variant="contained"
            sx={{ bgcolor: '#1d9bf0', '&:hover': { bgcolor: '#1a8cd8' } }}
          >
            Update
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}



