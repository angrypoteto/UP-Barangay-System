'use client';

import { useState } from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import Avatar from '@mui/material/Avatar';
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
import Button from '@mui/material/Button';
import FormControl from '@mui/material/FormControl';
import InputLabel from '@mui/material/InputLabel';
import Select from '@mui/material/Select';
import SearchIcon from '@mui/icons-material/Search';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import ThumbUpIcon from '@mui/icons-material/ThumbUp';
import ThumbDownIcon from '@mui/icons-material/ThumbDown';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import PostSkeleton from '@/components/dashboard/PostSkeleton';
import PendingIcon from '@mui/icons-material/Pending';
import CancelIcon from '@mui/icons-material/Cancel';
import VisibilityIcon from '@mui/icons-material/Visibility';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { useEffect, useCallback } from 'react';
const getStatusColor = (status: string) => {
  switch (status) {
    case 'Pending':
      return 'text.secondary';
    case 'Under Review':
      return '#2196F3';
    case 'Approved':
      return '#4CAF50';
    case 'Implemented':
      return '#7B1113';
    case 'Rejected':
      return '#F44336';
    default:
      return 'text.secondary';
  }
};

const getStatusLabel = (status: string) => status;

const getStatusIcon = (status: string) => {
  switch (status) {
    case 'Approved':
    case 'Implemented':
      return CheckCircleIcon;
    case 'Rejected':
      return CancelIcon;
    default:
      return PendingIcon;
  }
};

const formatDate = (dateString: string) => {
  const date = new Date(dateString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffDays < 1) {
    return 'Today';
  } else if (diffDays < 7) {
    return `${diffDays}d ago`;
  } else {
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }
};

/** A suggestion as the admin page renders it. */
interface SuggestionView {
  id: number;
  title: string;
  description: string;
  author: { name: string; district: string };
  status: string;
  category: string;
  upvotes: number;
  downvotes: number;
  comments: number;
  createdAt: string;
}


export default function AdminSuggestionsPage() {
  const router = useRouter();
  const supabase = createClient();
  const [tabValue, setTabValue] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [menuAnchorEl, setMenuAnchorEl] = useState<null | HTMLElement>(null);
  const [selectedSuggestion, setSelectedSuggestion] = useState<SuggestionView | null>(null);
  const [statusDialogOpen, setStatusDialogOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [newStatus, setNewStatus] = useState('');
  const [suggestions, setSuggestions] = useState<SuggestionView[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const fetchSuggestions = useCallback(async () => {
    setIsLoading(true);
    const { data } = await supabase
      .from('suggestions')
      .select('*, author:user_profiles(id, full_name, address_area)')
      .order('created_at', { ascending: false });

    if (data) {
      const mapped = data.map((s) => ({
        id: s.id,
        title: s.title,
        description: s.description,
        author: {
          name: s.author?.full_name || 'Unknown User',
          district: s.author?.address_area || 'Unknown Area'
        },
        status: s.status || 'Pending',
        category: s.category || 'General',
        upvotes: s.upvotes || 0,
        downvotes: s.downvotes || 0,
        comments: 0,
        createdAt: s.created_at
      }));
      setSuggestions(mapped);
    }
    setIsLoading(false);
  }, []);

  useEffect(() => {
    fetchSuggestions();
  }, [fetchSuggestions]);

  const handleTabChange = (event: React.SyntheticEvent, newValue: number) => {
    setTabValue(newValue);
  };

  const handleMenuOpen = (event: React.MouseEvent<HTMLElement>, suggestion: SuggestionView) => {
    event.stopPropagation();
    setMenuAnchorEl(event.currentTarget);
    setSelectedSuggestion(suggestion);
  };

  const handleMenuClose = () => {
    setMenuAnchorEl(null);
  };

  const handleStatusChange = async () => {
    if (selectedSuggestion && newStatus) {
      await supabase.from('suggestions').update({ status: newStatus }).eq('id', selectedSuggestion.id);
      setSuggestions(prev =>
        prev.map(s =>
          s.id === selectedSuggestion.id ? { ...s, status: newStatus } : s
        )
      );
    }
    setStatusDialogOpen(false);
    setNewStatus('');
    handleMenuClose();
  };

  const handleDelete = async () => {
    if (selectedSuggestion) {
      await supabase.from('suggestions').delete().eq('id', selectedSuggestion.id);
      setSuggestions(prev => prev.filter(s => s.id !== selectedSuggestion.id));
    }
    setDeleteDialogOpen(false);
    handleMenuClose();
  };

  // Filter suggestions based on tab and search
  const filteredSuggestions = suggestions.filter(suggestion => {
    // Tab filter
    if (tabValue === 1 && suggestion.status !== 'Pending') return false;
    if (tabValue === 2 && suggestion.status !== 'Under Review') return false;
    if (tabValue === 3 && suggestion.status !== 'Approved' && suggestion.status !== 'Implemented') return false;
    if (tabValue === 4 && suggestion.status !== 'Rejected') return false;

    // Search filter
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      if (
        !suggestion.title.toLowerCase().includes(query) &&
        !suggestion.author.name.toLowerCase().includes(query)
      ) {
        return false;
      }
    }

    return true;
  });

  // Count by status
  const statusCounts = {
    all: suggestions.length,
    pending: suggestions.filter(s => s.status === 'Pending').length,
    under_review: suggestions.filter(s => s.status === 'Under Review').length,
    approved: suggestions.filter(s => s.status === 'Approved' || s.status === 'Implemented').length,
    rejected: suggestions.filter(s => s.status === 'Rejected').length,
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
                Suggestions
              </Typography>
              <Typography sx={{ fontSize: '0.813rem', color: 'text.secondary' }}>
                {statusCounts.all} total · {statusCounts.pending + statusCounts.under_review} need review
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
              placeholder="Search suggestions..."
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
            label={`Pending (${statusCounts.pending})`}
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
            label={`Under Review (${statusCounts.under_review})`}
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
            label={`Approved (${statusCounts.approved})`}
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
            label={`Rejected (${statusCounts.rejected})`}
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

      {/* Suggestions List */}
      <Box>
        {isLoading ? (
          <PostSkeleton count={3} />
        ) : filteredSuggestions.length === 0 ? (
          <Box sx={{ p: 4, textAlign: 'center' }}>
            <Typography sx={{ color: 'text.secondary', fontSize: '0.938rem' }}>
              No suggestions found
            </Typography>
          </Box>
        ) : (
          filteredSuggestions.map((suggestion) => {
            const StatusIcon = getStatusIcon(suggestion.status);
            return (
              <Box
                key={suggestion.id}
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
                      width: 40,
                      height: 40,
                      bgcolor: 'divider',
                      fontSize: '0.938rem',
                      fontWeight: 600,
                    }}
                  >
                    {suggestion.author.name.charAt(0)}
                  </Avatar>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    {/* Header */}
                    <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', mb: 0.5 }}>
                      <Box>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                          <Typography sx={{ fontWeight: 600, fontSize: '0.875rem', color: 'text.primary' }}>
                            {suggestion.author.name}
                          </Typography>
                          <Typography sx={{ fontSize: '0.813rem', color: 'text.secondary' }}>
                            · {formatDate(suggestion.createdAt)}
                          </Typography>
                        </Box>
                        <Typography sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                          {suggestion.author.district}
                        </Typography>
                      </Box>
                      <IconButton
                        size="small"
                        onClick={(e) => handleMenuOpen(e, suggestion)}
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
                      {suggestion.title}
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
                      {suggestion.description}
                    </Typography>

                    {/* Tags */}
                    <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap', mb: 1.5 }}>
                      <Chip
                        icon={<StatusIcon sx={{ fontSize: '14px !important' }} />}
                        label={getStatusLabel(suggestion.status)}
                        size="small"
                        sx={{
                          height: 24,
                          fontSize: '0.75rem',
                          bgcolor: `${getStatusColor(suggestion.status)}20`,
                          color: getStatusColor(suggestion.status),
                          '& .MuiChip-icon': {
                            color: getStatusColor(suggestion.status),
                          },
                        }}
                      />
                      <Chip
                        label={suggestion.category}
                        size="small"
                        sx={{
                          height: 24,
                          fontSize: '0.75rem',
                          bgcolor: 'rgba(113, 118, 123, 0.2)',
                          color: 'text.secondary',
                        }}
                      />
                    </Box>

                    {/* Vote Stats */}
                    <Box sx={{ display: 'flex', gap: 3, alignItems: 'center' }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                        <ThumbUpIcon sx={{ fontSize: 16, color: '#4CAF50' }} />
                        <Typography sx={{ fontSize: '0.813rem', color: '#4CAF50', fontWeight: 600 }}>
                          {suggestion.upvotes}
                        </Typography>
                      </Box>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                        <ThumbDownIcon sx={{ fontSize: 16, color: '#F44336' }} />
                        <Typography sx={{ fontSize: '0.813rem', color: '#F44336', fontWeight: 600 }}>
                          {suggestion.downvotes}
                        </Typography>
                      </Box>
                      <Typography sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                        {suggestion.comments} comments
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
            // View details
          }}
          sx={{ color: 'text.primary', '&:hover': { bgcolor: 'action.hover' } }}
        >
          <VisibilityIcon sx={{ mr: 1.5, fontSize: 20 }} />
          View Details
        </MenuItem>
        <MenuItem
          onClick={() => {
            setNewStatus(selectedSuggestion?.status || '');
            setStatusDialogOpen(true);
          }}
          sx={{ color: 'text.primary', '&:hover': { bgcolor: 'action.hover' } }}
        >
          <EditIcon sx={{ mr: 1.5, fontSize: 20 }} />
          Update Status
        </MenuItem>
        <MenuItem
          onClick={() => setDeleteDialogOpen(true)}
          sx={{ color: '#F44336', '&:hover': { bgcolor: 'rgba(244, 67, 54, 0.1)' } }}
        >
          <DeleteIcon sx={{ mr: 1.5, fontSize: 20 }} />
          Delete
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
              <MenuItem value="Pending">Pending</MenuItem>
              <MenuItem value="Under Review">Under Review</MenuItem>
              <MenuItem value="Approved">Approved</MenuItem>
              <MenuItem value="Implemented">Implemented</MenuItem>
              <MenuItem value="Rejected">Rejected</MenuItem>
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

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={deleteDialogOpen}
        onClose={() => setDeleteDialogOpen(false)}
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
          Delete Suggestion?
        </DialogTitle>
        <DialogContent>
          <Typography sx={{ color: 'text.secondary', fontSize: '0.938rem' }}>
            This action cannot be undone. The suggestion will be permanently deleted.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ p: 2, pt: 0 }}>
          <Button
            onClick={() => setDeleteDialogOpen(false)}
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
            onClick={handleDelete}
            variant="contained"
            sx={{
              bgcolor: '#F44336',
              color: '#fff',
              textTransform: 'none',
              borderRadius: 5,
              '&:hover': { bgcolor: '#d32f2f' },
            }}
          >
            Delete
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}



