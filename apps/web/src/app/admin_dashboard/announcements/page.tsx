'use client';

import { useState } from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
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
import TextField from '@mui/material/TextField';
import FormControl from '@mui/material/FormControl';
import InputLabel from '@mui/material/InputLabel';
import Select from '@mui/material/Select';
import Switch from '@mui/material/Switch';
import FormControlLabel from '@mui/material/FormControlLabel';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import VisibilityIcon from '@mui/icons-material/Visibility';
import VisibilityOffIcon from '@mui/icons-material/VisibilityOff';
import PushPinIcon from '@mui/icons-material/PushPin';
import PushPinOutlinedIcon from '@mui/icons-material/PushPinOutlined';
import SearchIcon from '@mui/icons-material/Search';
import CircularProgress from '@mui/material/CircularProgress';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { useEffect, useCallback } from 'react';
import type { AnnouncementView } from '@/types/views';
import { getSessionUser } from '@/lib/supabase/session';
const categories = [
  { value: 'all', label: 'All Categories' },
  { value: 'general', label: 'General' },
  { value: 'events', label: 'Events' },
  { value: 'utilities', label: 'Utilities' },
  { value: 'services', label: 'Services' },
  { value: 'emergency', label: 'Emergency' },
];

const getPriorityColor = (priority: string) => {
  switch (priority) {
    case 'urgent':
      return '#F44336';
    case 'high':
      return '#FF9800';
    case 'normal':
      return '#2196F3';
    case 'low':
      return '#4CAF50';
    default:
      return 'text.secondary';
  }
};

const getCategoryColor = (category: string) => {
  switch (category) {
    case 'events':
      return '#9C27B0';
    case 'utilities':
      return '#FF9800';
    case 'services':
      return '#2196F3';
    case 'emergency':
      return '#F44336';
    default:
      return 'text.secondary';
  }
};

const formatDate = (dateString: string | null) => {
  if (!dateString) return 'Not set';
  const date = new Date(dateString);
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
};


export default function AdminAnnouncementsPage() {
  const router = useRouter();
  const supabase = createClient();
  const [tabValue, setTabValue] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [menuAnchorEl, setMenuAnchorEl] = useState<null | HTMLElement>(null);
  const [selectedAnnouncement, setSelectedAnnouncement] = useState<AnnouncementView | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [announcements, setAnnouncements] = useState<AnnouncementView[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [newAnnouncement, setNewAnnouncement] = useState({ title: '', content: '', category: 'general', priority: 'normal', isPublished: false, isPinned: false });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const fetchAnnouncements = useCallback(async () => {
    setIsLoading(true);
    const { data } = await supabase
      .from('announcements')
      .select('*, author:user_profiles(id, full_name)')
      .order('created_at', { ascending: false });

    if (data) {
      const mapped = data.map((a) => ({
        id: a.id,
        title: a.title,
        content: a.content,
        category: a.category || 'general',
        priority: a.priority || 'normal',
        isPublished: a.is_published || false,
        isPinned: a.is_pinned || false,
        author: a.author?.full_name || 'Admin',
        createdAt: a.created_at,
        publishedAt: a.published_at,
        expiresAt: a.expires_at,
        viewCount: a.view_count || 0,
        targetDistricts: a.target_districts || [],
      }));
      setAnnouncements(mapped);
    }
    setIsLoading(false);
  }, [supabase]);

  useEffect(() => {
    fetchAnnouncements();

    const channel = supabase.channel('admin_announcements_feed')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'announcements' }, () => {
        fetchAnnouncements();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchAnnouncements, supabase]);

  const handleTabChange = (event: React.SyntheticEvent, newValue: number) => {
    setTabValue(newValue);
  };

  const handleMenuOpen = (event: React.MouseEvent<HTMLElement>, announcement: AnnouncementView) => {
    setMenuAnchorEl(event.currentTarget);
    setSelectedAnnouncement(announcement);
  };

  const handleMenuClose = () => {
    setMenuAnchorEl(null);
  };

  const handleTogglePublish = async () => {
    if (selectedAnnouncement) {
      const newPublishedState = !selectedAnnouncement.isPublished;
      const publishedAt = newPublishedState ? new Date().toISOString() : null;
      
      // Optimistic update
      setAnnouncements(prev =>
        prev.map(a =>
          a.id === selectedAnnouncement.id
            ? { ...a, isPublished: newPublishedState, publishedAt: publishedAt }
            : a
        )
      );
      
      await supabase.from('announcements')
        .update({ is_published: newPublishedState, published_at: publishedAt })
        .eq('id', selectedAnnouncement.id);
    }
    handleMenuClose();
  };

  const handleTogglePin = async () => {
    if (selectedAnnouncement) {
      const newPinnedState = !selectedAnnouncement.isPinned;
      
      // Optimistic update
      setAnnouncements(prev =>
        prev.map(a =>
          a.id === selectedAnnouncement.id ? { ...a, isPinned: newPinnedState } : a
        )
      );
      
      await supabase.from('announcements')
        .update({ is_pinned: newPinnedState })
        .eq('id', selectedAnnouncement.id);
    }
    handleMenuClose();
  };

  const handleDelete = async () => {
    if (selectedAnnouncement) {
      await supabase.from('announcements').delete().eq('id', selectedAnnouncement.id);
      setAnnouncements(prev => prev.filter(a => a.id !== selectedAnnouncement.id));
    }
    setDeleteDialogOpen(false);
    handleMenuClose();
  };

  const handleCreateAnnouncement = async (publishImmediately: boolean) => {
    if (!newAnnouncement.title.trim() || !newAnnouncement.content.trim()) return;
    setIsSubmitting(true);
    
    const user = await getSessionUser();
    if (user) {
      const publishedAt = publishImmediately ? new Date().toISOString() : null;
      
      const { error } = await supabase.from('announcements').insert({
        title: newAnnouncement.title,
        content: newAnnouncement.content,
        category: newAnnouncement.category,
        priority: newAnnouncement.priority,
        is_published: publishImmediately,
        is_pinned: newAnnouncement.isPinned,
        published_at: publishedAt,
        author_id: user.id
      });
      
      if (!error) {
        setCreateModalOpen(false);
        setNewAnnouncement({ title: '', content: '', category: 'general', priority: 'normal', isPublished: false, isPinned: false });
      }
    }
    
    setIsSubmitting(false);
  };

  // Filter announcements based on tab, search, and category
  const filteredAnnouncements = announcements.filter(announcement => {
    // Tab filter
    if (tabValue === 1 && !announcement.isPublished) return false;
    if (tabValue === 2 && announcement.isPublished) return false;
    if (tabValue === 3 && !announcement.isPinned) return false;

    // Search filter
    if (searchQuery && !announcement.title.toLowerCase().includes(searchQuery.toLowerCase())) {
      return false;
    }

    // Category filter
    if (categoryFilter !== 'all' && announcement.category !== categoryFilter) {
      return false;
    }

    return true;
  });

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
            <Typography sx={{ fontWeight: 700, fontSize: '1.25rem', color: 'text.primary' }}>
              Announcements
            </Typography>
            <Button
              variant="contained"
              startIcon={<AddIcon />}
              onClick={() => setCreateModalOpen(true)}
              sx={{
                bgcolor: '#7B1113',
                color: '#fff',
                textTransform: 'none',
                borderRadius: 5,
                px: 2,
                '&:hover': { bgcolor: '#9B1315' },
              }}
            >
              New
            </Button>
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
              placeholder="Search announcements..."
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
            onChange={(e, val) => setTabValue(val)}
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
              label="All"
              sx={{
                color: tabValue === 0 ? 'text.primary' : 'text.secondary',
                textTransform: 'none',
                fontWeight: tabValue === 0 ? 700 : 400,
                fontSize: '0.875rem',
                '&:hover': { bgcolor: 'action.hover' },
              }}
            />
            <Tab
              label="Published"
              sx={{
                color: tabValue === 1 ? 'text.primary' : 'text.secondary',
                textTransform: 'none',
                fontWeight: tabValue === 1 ? 700 : 400,
                fontSize: '0.875rem',
                '&:hover': { bgcolor: 'action.hover' },
              }}
            />
            <Tab
              label="Drafts"
              sx={{
                color: tabValue === 2 ? 'text.primary' : 'text.secondary',
                textTransform: 'none',
                fontWeight: tabValue === 2 ? 700 : 400,
                fontSize: '0.875rem',
                '&:hover': { bgcolor: 'action.hover' },
              }}
            />
            <Tab
              label="Pinned"
              sx={{
                color: tabValue === 3 ? 'text.primary' : 'text.secondary',
                textTransform: 'none',
                fontWeight: tabValue === 3 ? 700 : 400,
                fontSize: '0.875rem',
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
                  <MenuItem key={cat.value} value={cat.value} sx={{ fontSize: '0.875rem' }}>
                    {cat.label}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Box>
        </Box>

        {/* Mobile Filter */}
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
                <MenuItem key={cat.value} value={cat.value} sx={{ fontSize: '0.875rem' }}>
                  {cat.label}
                </MenuItem>
              ))}
            </Select>
          </FormControl>
        </Box>
      </Box>

      {/* Announcements List */}
      <Box>
        {isLoading ? (
          <Box sx={{ p: 4, display: 'flex', justifyContent: 'center' }}>
            <CircularProgress sx={{ color: '#7B1113' }} />
          </Box>
        ) : filteredAnnouncements.length === 0 ? (
          <Box sx={{ p: 4, textAlign: 'center' }}>
            <Typography sx={{ color: 'text.secondary', fontSize: '0.938rem' }}>
              No announcements found
            </Typography>
          </Box>
        ) : (
          filteredAnnouncements.map((announcement) => (
            <Box
              key={announcement.id}
              sx={{
                p: 2,
                borderBottom: 1, borderColor: 'divider',
                '&:hover': { bgcolor: 'action.hover' },
              }}
            >
              <Box sx={{ display: 'flex', gap: 1.5 }}>
                <Box sx={{ flex: 1 }}>
                  {/* Header */}
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1, flexWrap: 'wrap' }}>
                    {announcement.isPinned && (
                      <PushPinIcon sx={{ fontSize: 16, color: '#7B1113' }} />
                    )}
                    <Typography
                      sx={{
                        fontWeight: 700,
                        fontSize: '1rem',
                        color: 'text.primary',
                        flex: 1,
                      }}
                    >
                      {announcement.title}
                    </Typography>
                    <IconButton
                      size="small"
                      onClick={(e) => handleMenuOpen(e, announcement)}
                      sx={{ color: 'text.secondary' }}
                    >
                      <MoreVertIcon fontSize="small" />
                    </IconButton>
                  </Box>

                  {/* Content Preview */}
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
                    {announcement.content}
                  </Typography>

                  {/* Tags */}
                  <Box sx={{ display: 'flex', gap: 1, alignItems: 'center', flexWrap: 'wrap', mb: 1.5 }}>
                    <Chip
                      label={announcement.isPublished ? 'Published' : 'Draft'}
                      size="small"
                      icon={announcement.isPublished ? <VisibilityIcon sx={{ fontSize: '14px !important' }} /> : <VisibilityOffIcon sx={{ fontSize: '14px !important' }} />}
                      sx={{
                        height: 24,
                        fontSize: '0.75rem',
                        bgcolor: announcement.isPublished ? 'rgba(76, 175, 80, 0.2)' : 'rgba(113, 118, 123, 0.2)',
                        color: announcement.isPublished ? '#4CAF50' : 'text.secondary',
                        '& .MuiChip-icon': {
                          color: announcement.isPublished ? '#4CAF50' : 'text.secondary',
                        },
                      }}
                    />
                    <Chip
                      label={announcement.priority.charAt(0).toUpperCase() + announcement.priority.slice(1)}
                      size="small"
                      sx={{
                        height: 24,
                        fontSize: '0.75rem',
                        bgcolor: `${getPriorityColor(announcement.priority)}20`,
                        color: getPriorityColor(announcement.priority),
                      }}
                    />
                    <Chip
                      label={announcement.category.charAt(0).toUpperCase() + announcement.category.slice(1)}
                      size="small"
                      sx={{
                        height: 24,
                        fontSize: '0.75rem',
                        bgcolor: `${getCategoryColor(announcement.category)}20`,
                        color: getCategoryColor(announcement.category),
                      }}
                    />
                    {announcement.targetDistricts.length > 0 && (
                      <Chip
                        label={announcement.targetDistricts.join(', ')}
                        size="small"
                        sx={{
                          height: 24,
                          fontSize: '0.75rem',
                          bgcolor: 'rgba(33, 150, 243, 0.2)',
                          color: '#2196F3',
                        }}
                      />
                    )}
                  </Box>

                  {/* Meta Info */}
                  <Box sx={{ display: 'flex', gap: 2, alignItems: 'center', flexWrap: 'wrap' }}>
                    <Typography sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                      Created: {formatDate(announcement.createdAt)}
                    </Typography>
                    {announcement.publishedAt && (
                      <Typography sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                        Published: {formatDate(announcement.publishedAt)}
                      </Typography>
                    )}
                    {announcement.expiresAt && (
                      <Typography sx={{ fontSize: '0.75rem', color: '#FF9800' }}>
                        Expires: {formatDate(announcement.expiresAt)}
                      </Typography>
                    )}
                    <Typography sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                      👁 {announcement.viewCount.toLocaleString()} views
                    </Typography>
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
            if (selectedAnnouncement) {
              router.push(`/admin_dashboard/announcements/${selectedAnnouncement.id}/edit`);
            }
          }}
          sx={{ color: 'text.primary', '&:hover': { bgcolor: 'action.hover' } }}
        >
          <EditIcon sx={{ mr: 1.5, fontSize: 20 }} />
          Edit
        </MenuItem>
        <MenuItem
          onClick={handleTogglePublish}
          sx={{ color: 'text.primary', '&:hover': { bgcolor: 'action.hover' } }}
        >
          {selectedAnnouncement?.isPublished ? (
            <>
              <VisibilityOffIcon sx={{ mr: 1.5, fontSize: 20 }} />
              Unpublish
            </>
          ) : (
            <>
              <VisibilityIcon sx={{ mr: 1.5, fontSize: 20 }} />
              Publish
            </>
          )}
        </MenuItem>
        <MenuItem
          onClick={handleTogglePin}
          sx={{ color: 'text.primary', '&:hover': { bgcolor: 'action.hover' } }}
        >
          {selectedAnnouncement?.isPinned ? (
            <>
              <PushPinOutlinedIcon sx={{ mr: 1.5, fontSize: 20 }} />
              Unpin
            </>
          ) : (
            <>
              <PushPinIcon sx={{ mr: 1.5, fontSize: 20 }} />
              Pin
            </>
          )}
        </MenuItem>
        <MenuItem
          onClick={() => {
            setDeleteDialogOpen(true);
          }}
          sx={{ color: '#F44336', '&:hover': { bgcolor: 'rgba(244, 67, 54, 0.1)' } }}
        >
          <DeleteIcon sx={{ mr: 1.5, fontSize: 20 }} />
          Delete
        </MenuItem>
      </Menu>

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
          Delete Announcement?
        </DialogTitle>
        <DialogContent>
          <Typography sx={{ color: 'text.secondary', fontSize: '0.938rem' }}>
            This action cannot be undone. The announcement &quot;{selectedAnnouncement?.title}&quot; will be permanently deleted.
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

      {/* Create Announcement Dialog */}
      <Dialog
        open={createModalOpen}
        onClose={() => !isSubmitting && setCreateModalOpen(false)}
        maxWidth="sm"
        fullWidth
        PaperProps={{
          sx: { borderRadius: 3, p: 1 },
        }}
      >
        <DialogTitle sx={{ color: 'text.primary', fontWeight: 700, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          Create Announcement
        </DialogTitle>
        <DialogContent>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2.5, mt: 1 }}>
            <TextField
              label="Title"
              fullWidth
              value={newAnnouncement.title}
              onChange={(e) => setNewAnnouncement({ ...newAnnouncement, title: e.target.value })}
              sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
            />
            
            <TextField
              label="Content"
              fullWidth
              multiline
              rows={4}
              value={newAnnouncement.content}
              onChange={(e) => setNewAnnouncement({ ...newAnnouncement, content: e.target.value })}
              sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
            />

            <Box sx={{ display: 'flex', gap: 2 }}>
              <FormControl fullWidth size="small">
                <InputLabel>Category</InputLabel>
                <Select
                  value={newAnnouncement.category}
                  label="Category"
                  onChange={(e) => setNewAnnouncement({ ...newAnnouncement, category: e.target.value })}
                  sx={{ borderRadius: 2 }}
                >
                  {categories.filter(c => c.value !== 'all').map(cat => (
                    <MenuItem key={cat.value} value={cat.value}>{cat.label}</MenuItem>
                  ))}
                </Select>
              </FormControl>

              <FormControl fullWidth size="small">
                <InputLabel>Priority</InputLabel>
                <Select
                  value={newAnnouncement.priority}
                  label="Priority"
                  onChange={(e) => setNewAnnouncement({ ...newAnnouncement, priority: e.target.value })}
                  sx={{ borderRadius: 2 }}
                >
                  <MenuItem value="low">Low</MenuItem>
                  <MenuItem value="normal">Normal</MenuItem>
                  <MenuItem value="high">High</MenuItem>
                  <MenuItem value="urgent">Urgent</MenuItem>
                </Select>
              </FormControl>
            </Box>

            <FormControlLabel
              control={
                <Switch 
                  checked={newAnnouncement.isPinned} 
                  onChange={(e) => setNewAnnouncement({ ...newAnnouncement, isPinned: e.target.checked })} 
                  sx={{
                    '& .MuiSwitch-switchBase.Mui-checked': { color: '#7B1113' },
                    '& .MuiSwitch-switchBase.Mui-checked + .MuiSwitch-track': { backgroundColor: '#7B1113' },
                  }}
                />
              }
              label={<Typography sx={{ fontSize: '0.875rem' }}>Pin to top</Typography>}
            />
          </Box>
        </DialogContent>
        <DialogActions sx={{ p: 2, pt: 0, justifyContent: 'space-between' }}>
          <Button
            onClick={() => setCreateModalOpen(false)}
            disabled={isSubmitting}
            sx={{
              color: 'text.primary',
              textTransform: 'none',
              borderRadius: 5,
              '&:hover': { bgcolor: 'action.hover' },
            }}
          >
            Cancel
          </Button>
          <Box sx={{ display: 'flex', gap: 1 }}>
            <Button
              onClick={() => handleCreateAnnouncement(false)}
              disabled={isSubmitting || !newAnnouncement.title.trim() || !newAnnouncement.content.trim()}
              sx={{
                color: '#7B1113',
                textTransform: 'none',
                borderRadius: 5,
                fontWeight: 600,
                border: '1px solid #7B1113',
                '&:hover': { bgcolor: 'rgba(123, 17, 19, 0.04)' },
              }}
            >
              Save as Draft
            </Button>
            <Button
              onClick={() => handleCreateAnnouncement(true)}
              variant="contained"
              disabled={isSubmitting || !newAnnouncement.title.trim() || !newAnnouncement.content.trim()}
              sx={{
                bgcolor: '#7B1113',
                color: '#fff',
                textTransform: 'none',
                borderRadius: 5,
                fontWeight: 700,
                '&:hover': { bgcolor: '#9B1315' },
              }}
            >
              {isSubmitting ? <CircularProgress size={24} color="inherit" /> : 'Publish'}
            </Button>
          </Box>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
