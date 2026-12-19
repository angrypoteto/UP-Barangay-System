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
import SearchIcon from '@mui/icons-material/Search';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import VisibilityIcon from '@mui/icons-material/Visibility';
import EditIcon from '@mui/icons-material/Edit';
import PostSkeleton from '@/components/dashboard/PostSkeleton';
import PersonIcon from '@mui/icons-material/Person';
import LocationOnIcon from '@mui/icons-material/LocationOn';
import ChatBubbleOutlineIcon from '@mui/icons-material/ChatBubbleOutline';
import ImageIcon from '@mui/icons-material/Image';
import AssignmentIndIcon from '@mui/icons-material/AssignmentInd';
import { useRouter } from 'next/navigation';
import { dbStatusToUI, getPriorityColor, getStatusColor, getStatusLabel, uiStatusToDB } from '@/lib/utils/statusHelpers';
import { formatDate } from '@/lib/utils/formatters';
import { createClient } from '@/lib/supabase/client';

// Map DB status to UI status
interface ConcernItem {
  id: number;
  ticketNumber: string;
  title: string;
  description: string;
  category: string;
  status: string;
  priority: string;
  author: { name: string; email: string; avatar: string | null; district: string };
  location: string;
  createdAt: string;
  updatedAt: string;
  assignedTo: string | null;
  images: number;
  comments: number;
}

const categories = [
  'All Categories',
  'Infrastructure',
  'Peace & Order',
  'Sanitation',
  'Health',
  'Social Services',
  'Environment',
  'Others',
];

const staffMembers = [
  'Staff Member 1',
  'Staff Member 2',
  'Staff Member 3',
  'Staff Member 4',
];

export default function AdminConcernsPage() {
  const router = useRouter();
  const supabase = createClient();
  const [tabValue, setTabValue] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('All Categories');
  const [menuAnchorEl, setMenuAnchorEl] = useState<null | HTMLElement>(null);
  const [selectedConcern, setSelectedConcern] = useState<ConcernItem | null>(null);
  const [statusDialogOpen, setStatusDialogOpen] = useState(false);
  const [assignDialogOpen, setAssignDialogOpen] = useState(false);
  const [newStatus, setNewStatus] = useState('');
  const [newAssignee, setNewAssignee] = useState('');
  const [concerns, setConcerns] = useState<ConcernItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const fetchConcerns = useCallback(async () => {
    setIsLoading(true);
    const { data } = await supabase
      .from('concerns')
      .select('*, user_profiles(full_name, email, avatar_url, address_area)')
      .order('created_at', { ascending: false });

    const mapped: ConcernItem[] = (data || []).map((c) => ({
      id: c.id,
      ticketNumber: `CON-${new Date(c.created_at).getFullYear()}-${String(c.id).padStart(6, '0')}`,
      title: c.title,
      description: c.description,
      category: c.category,
      status: dbStatusToUI(c.status),
      priority: c.priority?.toLowerCase() || 'medium',
      author: {
        name: c.user_profiles?.full_name || 'Unknown',
        email: c.user_profiles?.email || '',
        avatar: c.user_profiles?.avatar_url || null,
        district: c.user_profiles?.address_area || 'N/A',
      },
      location: c.user_profiles?.address_area || 'N/A',
      createdAt: c.created_at,
      updatedAt: c.updated_at || c.created_at,
      assignedTo: c.admin_notes,
      images: c.image_urls?.length || 0,
      comments: 0,
    }));

    setConcerns(mapped);
    setIsLoading(false);
  }, []);

  useEffect(() => {
    fetchConcerns();
  }, [fetchConcerns]);

  const handleTabChange = (event: React.SyntheticEvent, newValue: number) => {
    setTabValue(newValue);
  };

  const handleMenuOpen = (event: React.MouseEvent<HTMLElement>, concern: ConcernItem) => {
    event.stopPropagation();
    setMenuAnchorEl(event.currentTarget);
    setSelectedConcern(concern);
  };

  const handleMenuClose = () => {
    setMenuAnchorEl(null);
  };

  const handleStatusChange = async () => {
    if (selectedConcern && newStatus) {
      const dbStatus = uiStatusToDB(newStatus);
      const { error } = await supabase
        .from('concerns')
        .update({ status: dbStatus, updated_at: new Date().toISOString() })
        .eq('id', selectedConcern.id);

      if (!error) {
        setConcerns(prev =>
          prev.map(c =>
            c.id === selectedConcern.id
              ? { ...c, status: newStatus, updatedAt: new Date().toISOString() }
              : c
          )
        );
      }
    }
    setStatusDialogOpen(false);
    setNewStatus('');
    handleMenuClose();
  };

  const handleAssign = async () => {
    if (selectedConcern && newAssignee) {
      const { error } = await supabase
        .from('concerns')
        .update({ admin_notes: newAssignee, updated_at: new Date().toISOString() })
        .eq('id', selectedConcern.id);

      if (!error) {
        setConcerns(prev =>
          prev.map(c =>
            c.id === selectedConcern.id
              ? { ...c, assignedTo: newAssignee, updatedAt: new Date().toISOString() }
              : c
          )
        );
      }
    }
    setAssignDialogOpen(false);
    setNewAssignee('');
    handleMenuClose();
  };

  // Filter concerns based on tab, search, and category
  const filteredConcerns = concerns.filter(concern => {
    // Tab filter
    if (tabValue === 1 && concern.status !== 'open') return false;
    if (tabValue === 2 && concern.status !== 'in_progress') return false;
    if (tabValue === 3 && concern.status !== 'resolved') return false;
    if (tabValue === 4 && concern.status !== 'closed') return false;

    // Search filter
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      if (
        !concern.title.toLowerCase().includes(query) &&
        !concern.ticketNumber.toLowerCase().includes(query) &&
        !concern.author.name.toLowerCase().includes(query)
      ) {
        return false;
      }
    }

    // Category filter
    if (categoryFilter !== 'All Categories' && concern.category !== categoryFilter) {
      return false;
    }

    return true;
  });

  // Count concerns by status
  const statusCounts = {
    all: concerns.length,
    open: concerns.filter(c => c.status === 'open').length,
    in_progress: concerns.filter(c => c.status === 'in_progress').length,
    resolved: concerns.filter(c => c.status === 'resolved').length,
    closed: concerns.filter(c => c.status === 'closed').length,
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
                Concerns
              </Typography>
              <Typography sx={{ fontSize: '0.813rem', color: 'text.secondary' }}>
                {statusCounts.all} total · {statusCounts.open} open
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
              placeholder="Search by title, ticket number, or author..."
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

        {/* Tabs and Filter */}
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: 1, borderColor: 'divider', pr: 2 }}>
          <Tabs
            value={tabValue}
            onChange={handleTabChange}
            variant="scrollable"
            scrollButtons="auto"
            sx={{
              flex: 1,
              '& .MuiTabs-indicator': {
                bgcolor: '#7B1113',
              },
            }}
          >
            <Tab
              label={`All (${statusCounts.all})`}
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
              label={`Open (${statusCounts.open})`}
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
              label={`In Progress (${statusCounts.in_progress})`}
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
              label={`Resolved (${statusCounts.resolved})`}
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
              label={`Closed (${statusCounts.closed})`}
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
          
          <Box sx={{ ml: 2, display: { xs: 'none', sm: 'block' } }}>
            <FormControl size="small" sx={{ minWidth: 160 }}>
              <Select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                displayEmpty
                variant="outlined"
                sx={{
                  fontSize: '0.875rem',
                  bgcolor: 'background.paper',
                  borderRadius: 2,
                  '& .MuiSelect-select': { py: 0.75, px: 2 },
                  '& fieldset': { borderColor: 'divider' },
                  '&:hover fieldset': { borderColor: 'text.secondary' },
                  '&.Mui-focused fieldset': { borderColor: '#7B1113' },
                }}
              >
                {categories.map((cat) => (
                  <MenuItem key={cat} value={cat} sx={{ fontSize: '0.875rem' }}>
                    {cat}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Box>
        </Box>

        {/* Mobile Filter (only shows on xs screens to prevent overflow) */}
        <Box sx={{ px: 2, py: 1.5, display: { xs: 'block', sm: 'none' }, borderBottom: 1, borderColor: 'divider' }}>
          <FormControl size="small" fullWidth>
            <Select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              displayEmpty
              variant="outlined"
              sx={{
                fontSize: '0.875rem',
                bgcolor: 'background.paper',
                borderRadius: 2,
                '& fieldset': { borderColor: 'divider' },
              }}
            >
              {categories.map((cat) => (
                <MenuItem key={cat} value={cat} sx={{ fontSize: '0.875rem' }}>
                  {cat}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </Box>
      </Box>

      {/* Concerns List */}
      <Box>
        {isLoading ? (
          <PostSkeleton count={3} />
        ) : filteredConcerns.length === 0 ? (
          <Box sx={{ p: 4, textAlign: 'center' }}>
            <Typography sx={{ color: 'text.secondary', fontSize: '0.938rem' }}>
              No concerns found
            </Typography>
          </Box>
        ) : (
          filteredConcerns.map((concern) => (
            <Box
              key={concern.id}
              sx={{
                p: 2,
                borderBottom: 1, borderColor: 'divider',
                cursor: 'pointer',
                '&:hover': { bgcolor: 'action.hover' },
              }}
              onClick={() => router.push(`/admin_dashboard/concerns/${concern.id}`)}
            >
              <Box sx={{ display: 'flex', gap: 1.5 }}>
                <Avatar
                  sx={{
                    width: 40,
                    height: 40,
                    bgcolor: 'divider',
                    fontSize: '0.938rem',
                    fontWeight: 600,
                  }}
                >
                  {concern.author.name.charAt(0)}
                </Avatar>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  {/* Header */}
                  <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', mb: 0.5 }}>
                    <Box sx={{ flex: 1 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                        <Typography sx={{ fontWeight: 600, fontSize: '0.875rem', color: 'text.primary' }}>
                          {concern.author.name}
                        </Typography>
                        <Typography sx={{ fontSize: '0.813rem', color: 'text.secondary' }}>
                          · {formatDate(concern.createdAt)}
                        </Typography>
                      </Box>
                      <Typography sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                        {concern.ticketNumber}
                      </Typography>
                    </Box>
                    <IconButton
                      size="small"
                      onClick={(e) => handleMenuOpen(e, concern)}
                      sx={{ color: 'text.secondary' }}
                    >
                      <MoreVertIcon fontSize="small" />
                    </IconButton>
                  </Box>

                  {/* Title */}
                  <Typography
                    sx={{
                      fontWeight: 700,
                      fontSize: '0.938rem',
                      color: 'text.primary',
                      mb: 0.5,
                    }}
                  >
                    {concern.title}
                  </Typography>

                  {/* Description Preview */}
                  <Typography
                    sx={{
                      fontSize: '0.875rem',
                      color: 'text.primary',
                      mb: 1.5,
                      display: '-webkit-box',
                      WebkitLineClamp: 2,
                      WebkitBoxOrient: 'vertical',
                      overflow: 'hidden',
                    }}
                  >
                    {concern.description}
                  </Typography>

                  {/* Tags */}
                  <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap', mb: 1.5 }}>
                    <Chip
                      label={getStatusLabel(concern.status)}
                      size="small"
                      sx={{
                        height: 24,
                        fontSize: '0.75rem',
                        bgcolor: getStatusColor(concern.status).bg,
                        color: getStatusColor(concern.status).text,
                        fontWeight: 600,
                      }}
                    />
                    <Chip
                      label={concern.priority.charAt(0).toUpperCase() + concern.priority.slice(1)}
                      size="small"
                      sx={{
                        height: 24,
                        fontSize: '0.75rem',
                        bgcolor: getPriorityColor(concern.priority).bg,
                        color: getPriorityColor(concern.priority).text,
                        fontWeight: 600,
                      }}
                    />
                    <Chip
                      label={concern.category}
                      size="small"
                      sx={{
                        height: 24,
                        fontSize: '0.75rem',
                        bgcolor: 'rgba(113, 118, 123, 0.2)',
                        color: 'text.secondary',
                      }}
                    />
                  </Box>

                  {/* Meta Info */}
                  <Box sx={{ display: 'flex', gap: 2, alignItems: 'center', flexWrap: 'wrap' }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                      <LocationOnIcon sx={{ fontSize: 14, color: 'text.secondary' }} />
                      <Typography sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                        {concern.author.district}
                      </Typography>
                    </Box>
                    {concern.assignedTo && (
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                        <PersonIcon sx={{ fontSize: 14, color: 'text.secondary' }} />
                        <Typography sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                          {concern.assignedTo}
                        </Typography>
                      </Box>
                    )}
                    {concern.images > 0 && (
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                        <ImageIcon sx={{ fontSize: 14, color: 'text.secondary' }} />
                        <Typography sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                          {concern.images}
                        </Typography>
                      </Box>
                    )}
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                      <ChatBubbleOutlineIcon sx={{ fontSize: 14, color: 'text.secondary' }} />
                      <Typography sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                        {concern.comments}
                      </Typography>
                    </Box>
                  </Box>
                </Box>
              </Box>
            </Box>
          ))
        )}
      </Box>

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
            if (selectedConcern) {
              router.push(`/admin_dashboard/concerns/${selectedConcern.id}`);
            }
          }}
          sx={{ color: 'text.primary', '&:hover': { bgcolor: 'action.hover' } }}
        >
          <VisibilityIcon sx={{ mr: 1.5, fontSize: 20 }} />
          View Details
        </MenuItem>
        <MenuItem
          onClick={() => {
            setNewStatus(selectedConcern?.status || '');
            setStatusDialogOpen(true);
          }}
          sx={{ color: 'text.primary', '&:hover': { bgcolor: 'action.hover' } }}
        >
          <EditIcon sx={{ mr: 1.5, fontSize: 20 }} />
          Update Status
        </MenuItem>
        <MenuItem
          onClick={() => {
            setNewAssignee(selectedConcern?.assignedTo || '');
            setAssignDialogOpen(true);
          }}
          sx={{ color: 'text.primary', '&:hover': { bgcolor: 'action.hover' } }}
        >
          <AssignmentIndIcon sx={{ mr: 1.5, fontSize: 20 }} />
          Assign Staff
        </MenuItem>
      </Menu>

      {/* Update Status Dialog */}
      <Dialog
        open={statusDialogOpen}
        onClose={() => setStatusDialogOpen(false)}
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
          Update Status
        </DialogTitle>
        <DialogContent>
          <FormControl fullWidth sx={{ mt: 1 }}>
            <InputLabel sx={{ color: 'text.secondary' }}>Status</InputLabel>
            <Select
              value={newStatus}
              label="Status"
              onChange={(e) => setNewStatus(e.target.value)}
              sx={{
                color: 'text.primary',
                '.MuiOutlinedInput-notchedOutline': { borderColor: 'divider' },
                '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: 'text.secondary' },
                '.MuiSvgIcon-root': { color: 'text.secondary' },
              }}
            >
              <MenuItem value="open">Open</MenuItem>
              <MenuItem value="in_progress">In Progress</MenuItem>
              <MenuItem value="resolved">Resolved</MenuItem>
            </Select>
          </FormControl>
        </DialogContent>
        <DialogActions sx={{ p: 2, pt: 0 }}>
          <Button
            onClick={() => setStatusDialogOpen(false)}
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
            onClick={handleStatusChange}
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

      {/* Assign Staff Dialog */}
      <Dialog
        open={assignDialogOpen}
        onClose={() => setAssignDialogOpen(false)}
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
          Assign Staff
        </DialogTitle>
        <DialogContent>
          <FormControl fullWidth sx={{ mt: 1 }}>
            <InputLabel sx={{ color: 'text.secondary' }}>Staff Member</InputLabel>
            <Select
              value={newAssignee}
              label="Staff Member"
              onChange={(e) => setNewAssignee(e.target.value)}
              sx={{
                color: 'text.primary',
                '.MuiOutlinedInput-notchedOutline': { borderColor: 'divider' },
                '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: 'text.secondary' },
                '.MuiSvgIcon-root': { color: 'text.secondary' },
              }}
            >
              {staffMembers.map((staff) => (
                <MenuItem key={staff} value={staff}>
                  {staff}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </DialogContent>
        <DialogActions sx={{ p: 2, pt: 0 }}>
          <Button
            onClick={() => setAssignDialogOpen(false)}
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
            onClick={handleAssign}
            variant="contained"
            sx={{
              bgcolor: '#7B1113',
              color: '#fff',
              textTransform: 'none',
              borderRadius: 5,
              '&:hover': { bgcolor: '#9B1315' },
            }}
          >
            Assign
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}



