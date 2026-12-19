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
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import VisibilityIcon from '@mui/icons-material/Visibility';
import VisibilityOffIcon from '@mui/icons-material/VisibilityOff';
import PushPinIcon from '@mui/icons-material/PushPin';
import PushPinOutlinedIcon from '@mui/icons-material/PushPinOutlined';
import SearchIcon from '@mui/icons-material/Search';
import CloseIcon from '@mui/icons-material/Close';
import CircularProgress from '@mui/material/CircularProgress';
import { createClient } from '@/lib/supabase/client';
import { useEffect, useCallback } from 'react';
import type { AnnouncementView } from '@/types/views';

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

export default function ModeratorAnnouncementsPage() {
  const supabase = createClient();
  const [tabValue, setTabValue] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [menuAnchorEl, setMenuAnchorEl] = useState<null | HTMLElement>(null);
  const [selectedAnnouncement, setSelectedAnnouncement] = useState<AnnouncementView | null>(null);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [announcements, setAnnouncements] = useState<AnnouncementView[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [createDialogOpen, setCreateDialogOpen] = useState(false);
  const [editDialogOpen, setEditDialogOpen] = useState(false);
  const [newAnnouncement, setNewAnnouncement] = useState({
    title: '',
    content: '',
    category: 'general',
    priority: 'normal',
  });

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
        category: 'general',
        priority: 'normal',
        isPublished: !a.is_archived,
        isPinned: false,
        author: a.author?.full_name || 'Moderator',
        createdAt: a.created_at,
        publishedAt: !a.is_archived ? a.created_at : null,
        expiresAt: a.expires_at,
        viewCount: 0,
        targetDistricts: [],
      }));
      setAnnouncements(mapped);
    }
    setIsLoading(false);
  }, []);

  useEffect(() => {
    fetchAnnouncements();
  }, [fetchAnnouncements]);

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
      const newArchivedState = selectedAnnouncement.isPublished;
      await supabase.from('announcements').update({ is_archived: newArchivedState }).eq('id', selectedAnnouncement.id);
      setAnnouncements(prev =>
        prev.map(a =>
          a.id === selectedAnnouncement.id
            ? { ...a, isPublished: !newArchivedState, publishedAt: !newArchivedState ? new Date().toISOString() : '' }
            : a
        )
      );
    }
    handleMenuClose();
  };

  const handleTogglePin = () => {
    if (selectedAnnouncement) {
      setAnnouncements(prev =>
        prev.map(a =>
          a.id === selectedAnnouncement.id ? { ...a, isPinned: !a.isPinned } : a
        )
      );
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

  const handleCreateAnnouncement = async () => {
    if (newAnnouncement.title.trim() && newAnnouncement.content.trim()) {
      const { data: userAuth } = await supabase.auth.getUser();
      const user = userAuth?.user;
      
      const { data, error } = await supabase.from('announcements').insert({
        title: newAnnouncement.title,
        content: newAnnouncement.content,
        author_id: user!.id,
        is_archived: false,
      }).select('*, author:user_profiles(id, full_name)').single();
      
      if (data && !error) {
        setAnnouncements(prev => [
          {
            id: data.id,
            title: data.title,
            content: data.content,
            category: 'general',
            priority: 'normal',
            isPublished: true,
            isPinned: false,
            author: data.author?.full_name || 'Moderator User',
            createdAt: data.created_at,
            publishedAt: data.created_at,
            expiresAt: data.expires_at,
            viewCount: 0,
            targetDistricts: [],
          },
          ...prev,
        ]);
      }
      setNewAnnouncement({ title: '', content: '', category: 'general', priority: 'normal' });
      setCreateDialogOpen(false);
    }
  };

  const handleEditAnnouncement = async () => {
    if (selectedAnnouncement && newAnnouncement.title.trim() && newAnnouncement.content.trim()) {
      await supabase.from('announcements').update({
        title: newAnnouncement.title,
        content: newAnnouncement.content,
      }).eq('id', selectedAnnouncement.id);
      
      setAnnouncements(prev =>
        prev.map(a =>
          a.id === selectedAnnouncement.id
            ? {
                ...a,
                title: newAnnouncement.title,
                content: newAnnouncement.content,
              }
            : a
        )
      );
      setNewAnnouncement({ title: '', content: '', category: 'general', priority: 'normal' });
      setEditDialogOpen(false);
      handleMenuClose();
    }
  };

  const openEditDialog = () => {
    if (selectedAnnouncement) {
      setNewAnnouncement({
        title: selectedAnnouncement.title,
        content: selectedAnnouncement.content,
        category: selectedAnnouncement.category,
        priority: selectedAnnouncement.priority,
      });
      setEditDialogOpen(true);
    }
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
          bgcolor: 'rgba(0, 0, 0, 0.85)',
          backdropFilter: 'blur(12px)',
          zIndex: 100,
          borderBottom: 1, borderColor: 'divider',
        }}
      >
        <Box sx={{ px: 2, py: 1.5 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <Box>
              <Typography sx={{ fontWeight: 700, fontSize: '1.25rem', color: 'text.primary' }}>
                Announcements
              </Typography>
              <Typography sx={{ fontSize: '0.8125rem', color: 'text.secondary' }}>
                Create and manage announcements
              </Typography>
            </Box>
            <Button
              variant="contained"
              startIcon={<AddIcon />}
              onClick={() => setCreateDialogOpen(true)}
              sx={{
                bgcolor: '#1d9bf0',
                color: '#fff',
                textTransform: 'none',
                borderRadius: 5,
                px: 2,
                '&:hover': { bgcolor: '#1a8cd8' },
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
              bgcolor: 'background.paper',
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
            onChange={handleTabChange}
            variant="scrollable"
            scrollButtons="auto"
            sx={{
              flex: 1,
              '& .MuiTabs-indicator': {
                bgcolor: '#1d9bf0',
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
                  '&.Mui-focused fieldset': { borderColor: '#1d9bf0' },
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
            <CircularProgress sx={{ color: '#1d9bf0' }} />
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
                      <PushPinIcon sx={{ fontSize: 16, color: '#1d9bf0' }} />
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
                      By: {announcement.author}
                    </Typography>
                    <Typography sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                      Created: {formatDate(announcement.createdAt)}
                    </Typography>
                    {announcement.publishedAt && (
                      <Typography sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                        Published: {formatDate(announcement.publishedAt)}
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
            bgcolor: '#000',
            border: 1, borderColor: 'divider',
            borderRadius: 2,
            minWidth: 180,
          },
        }}
      >
        <MenuItem
          onClick={openEditDialog}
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

      {/* Create Announcement Dialog */}
      <Dialog
        open={createDialogOpen}
        onClose={() => setCreateDialogOpen(false)}
        fullWidth
        maxWidth="sm"
        PaperProps={{
          sx: {
            bgcolor: '#000',
            border: 1, borderColor: 'divider',
            borderRadius: 3,
          },
        }}
      >
        <DialogTitle sx={{ color: 'text.primary', fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          Create New Announcement
          <IconButton onClick={() => setCreateDialogOpen(false)} sx={{ color: 'text.secondary' }}>
            <CloseIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent>
          <TextField
            fullWidth
            label="Title"
            value={newAnnouncement.title}
            onChange={(e) => setNewAnnouncement(prev => ({ ...prev, title: e.target.value }))}
            sx={{
              mt: 1,
              mb: 2,
              '& .MuiOutlinedInput-root': {
                color: 'text.primary',
                '& fieldset': { borderColor: 'divider' },
                '&:hover fieldset': { borderColor: '#1d9bf0' },
                '&.Mui-focused fieldset': { borderColor: '#1d9bf0' },
              },
              '& .MuiInputLabel-root': { color: 'text.secondary' },
              '& .MuiInputLabel-root.Mui-focused': { color: '#1d9bf0' },
            }}
          />
          <TextField
            fullWidth
            label="Content"
            multiline
            rows={4}
            value={newAnnouncement.content}
            onChange={(e) => setNewAnnouncement(prev => ({ ...prev, content: e.target.value }))}
            sx={{
              mb: 2,
              '& .MuiOutlinedInput-root': {
                color: 'text.primary',
                '& fieldset': { borderColor: 'divider' },
                '&:hover fieldset': { borderColor: '#1d9bf0' },
                '&.Mui-focused fieldset': { borderColor: '#1d9bf0' },
              },
              '& .MuiInputLabel-root': { color: 'text.secondary' },
              '& .MuiInputLabel-root.Mui-focused': { color: '#1d9bf0' },
            }}
          />
          <Box sx={{ display: 'flex', gap: 2 }}>
            <FormControl fullWidth sx={{ mb: 2 }}>
              <InputLabel sx={{ color: 'text.secondary' }}>Category</InputLabel>
              <Select
                value={newAnnouncement.category}
                label="Category"
                onChange={(e) => setNewAnnouncement(prev => ({ ...prev, category: e.target.value }))}
                sx={{
                  color: 'text.primary',
                  '& .MuiOutlinedInput-notchedOutline': { borderColor: 'divider' },
                  '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: '#1d9bf0' },
                  '&.Mui-focused .MuiOutlinedInput-notchedOutline': { borderColor: '#1d9bf0' },
                  '& .MuiSvgIcon-root': { color: 'text.secondary' },
                }}
                MenuProps={{
                  PaperProps: {
                    sx: { bgcolor: 'background.default', border: 1, borderColor: 'divider' },
                  },
                }}
              >
                <MenuItem value="general" sx={{ color: 'text.primary' }}>General</MenuItem>
                <MenuItem value="events" sx={{ color: 'text.primary' }}>Events</MenuItem>
                <MenuItem value="utilities" sx={{ color: 'text.primary' }}>Utilities</MenuItem>
                <MenuItem value="services" sx={{ color: 'text.primary' }}>Services</MenuItem>
                <MenuItem value="emergency" sx={{ color: 'text.primary' }}>Emergency</MenuItem>
              </Select>
            </FormControl>
            <FormControl fullWidth sx={{ mb: 2 }}>
              <InputLabel sx={{ color: 'text.secondary' }}>Priority</InputLabel>
              <Select
                value={newAnnouncement.priority}
                label="Priority"
                onChange={(e) => setNewAnnouncement(prev => ({ ...prev, priority: e.target.value }))}
                sx={{
                  color: 'text.primary',
                  '& .MuiOutlinedInput-notchedOutline': { borderColor: 'divider' },
                  '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: '#1d9bf0' },
                  '&.Mui-focused .MuiOutlinedInput-notchedOutline': { borderColor: '#1d9bf0' },
                  '& .MuiSvgIcon-root': { color: 'text.secondary' },
                }}
                MenuProps={{
                  PaperProps: {
                    sx: { bgcolor: 'background.default', border: 1, borderColor: 'divider' },
                  },
                }}
              >
                <MenuItem value="low" sx={{ color: 'text.primary' }}>Low</MenuItem>
                <MenuItem value="normal" sx={{ color: 'text.primary' }}>Normal</MenuItem>
                <MenuItem value="high" sx={{ color: 'text.primary' }}>High</MenuItem>
                <MenuItem value="urgent" sx={{ color: 'text.primary' }}>Urgent</MenuItem>
              </Select>
            </FormControl>
          </Box>
          <Typography sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
            Note: Announcements are saved as drafts. You can publish them later.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ p: 2, pt: 0 }}>
          <Button
            onClick={() => setCreateDialogOpen(false)}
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
            onClick={handleCreateAnnouncement}
            variant="contained"
            disabled={!newAnnouncement.title.trim() || !newAnnouncement.content.trim()}
            sx={{
              bgcolor: '#1d9bf0',
              color: '#fff',
              textTransform: 'none',
              borderRadius: 5,
              '&:hover': { bgcolor: '#1a8cd8' },
              '&.Mui-disabled': { bgcolor: 'rgba(29, 155, 240, 0.5)', color: 'rgba(255, 255, 255, 0.5)' },
            }}
          >
            Create Draft
          </Button>
        </DialogActions>
      </Dialog>

      {/* Edit Announcement Dialog */}
      <Dialog
        open={editDialogOpen}
        onClose={() => setEditDialogOpen(false)}
        fullWidth
        maxWidth="sm"
        PaperProps={{
          sx: {
            bgcolor: '#000',
            border: 1, borderColor: 'divider',
            borderRadius: 3,
          },
        }}
      >
        <DialogTitle sx={{ color: 'text.primary', fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          Edit Announcement
          <IconButton onClick={() => setEditDialogOpen(false)} sx={{ color: 'text.secondary' }}>
            <CloseIcon />
          </IconButton>
        </DialogTitle>
        <DialogContent>
          <TextField
            fullWidth
            label="Title"
            value={newAnnouncement.title}
            onChange={(e) => setNewAnnouncement(prev => ({ ...prev, title: e.target.value }))}
            sx={{
              mt: 1,
              mb: 2,
              '& .MuiOutlinedInput-root': {
                color: 'text.primary',
                '& fieldset': { borderColor: 'divider' },
                '&:hover fieldset': { borderColor: '#1d9bf0' },
                '&.Mui-focused fieldset': { borderColor: '#1d9bf0' },
              },
              '& .MuiInputLabel-root': { color: 'text.secondary' },
              '& .MuiInputLabel-root.Mui-focused': { color: '#1d9bf0' },
            }}
          />
          <TextField
            fullWidth
            label="Content"
            multiline
            rows={4}
            value={newAnnouncement.content}
            onChange={(e) => setNewAnnouncement(prev => ({ ...prev, content: e.target.value }))}
            sx={{
              mb: 2,
              '& .MuiOutlinedInput-root': {
                color: 'text.primary',
                '& fieldset': { borderColor: 'divider' },
                '&:hover fieldset': { borderColor: '#1d9bf0' },
                '&.Mui-focused fieldset': { borderColor: '#1d9bf0' },
              },
              '& .MuiInputLabel-root': { color: 'text.secondary' },
              '& .MuiInputLabel-root.Mui-focused': { color: '#1d9bf0' },
            }}
          />
          <Box sx={{ display: 'flex', gap: 2 }}>
            <FormControl fullWidth sx={{ mb: 2 }}>
              <InputLabel sx={{ color: 'text.secondary' }}>Category</InputLabel>
              <Select
                value={newAnnouncement.category}
                label="Category"
                onChange={(e) => setNewAnnouncement(prev => ({ ...prev, category: e.target.value }))}
                sx={{
                  color: 'text.primary',
                  '& .MuiOutlinedInput-notchedOutline': { borderColor: 'divider' },
                  '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: '#1d9bf0' },
                  '&.Mui-focused .MuiOutlinedInput-notchedOutline': { borderColor: '#1d9bf0' },
                  '& .MuiSvgIcon-root': { color: 'text.secondary' },
                }}
                MenuProps={{
                  PaperProps: {
                    sx: { bgcolor: 'background.default', border: 1, borderColor: 'divider' },
                  },
                }}
              >
                <MenuItem value="general" sx={{ color: 'text.primary' }}>General</MenuItem>
                <MenuItem value="events" sx={{ color: 'text.primary' }}>Events</MenuItem>
                <MenuItem value="utilities" sx={{ color: 'text.primary' }}>Utilities</MenuItem>
                <MenuItem value="services" sx={{ color: 'text.primary' }}>Services</MenuItem>
                <MenuItem value="emergency" sx={{ color: 'text.primary' }}>Emergency</MenuItem>
              </Select>
            </FormControl>
            <FormControl fullWidth sx={{ mb: 2 }}>
              <InputLabel sx={{ color: 'text.secondary' }}>Priority</InputLabel>
              <Select
                value={newAnnouncement.priority}
                label="Priority"
                onChange={(e) => setNewAnnouncement(prev => ({ ...prev, priority: e.target.value }))}
                sx={{
                  color: 'text.primary',
                  '& .MuiOutlinedInput-notchedOutline': { borderColor: 'divider' },
                  '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: '#1d9bf0' },
                  '&.Mui-focused .MuiOutlinedInput-notchedOutline': { borderColor: '#1d9bf0' },
                  '& .MuiSvgIcon-root': { color: 'text.secondary' },
                }}
                MenuProps={{
                  PaperProps: {
                    sx: { bgcolor: 'background.default', border: 1, borderColor: 'divider' },
                  },
                }}
              >
                <MenuItem value="low" sx={{ color: 'text.primary' }}>Low</MenuItem>
                <MenuItem value="normal" sx={{ color: 'text.primary' }}>Normal</MenuItem>
                <MenuItem value="high" sx={{ color: 'text.primary' }}>High</MenuItem>
                <MenuItem value="urgent" sx={{ color: 'text.primary' }}>Urgent</MenuItem>
              </Select>
            </FormControl>
          </Box>
        </DialogContent>
        <DialogActions sx={{ p: 2, pt: 0 }}>
          <Button
            onClick={() => setEditDialogOpen(false)}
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
            onClick={handleEditAnnouncement}
            variant="contained"
            disabled={!newAnnouncement.title.trim() || !newAnnouncement.content.trim()}
            sx={{
              bgcolor: '#1d9bf0',
              color: '#fff',
              textTransform: 'none',
              borderRadius: 5,
              '&:hover': { bgcolor: '#1a8cd8' },
              '&.Mui-disabled': { bgcolor: 'rgba(29, 155, 240, 0.5)', color: 'rgba(255, 255, 255, 0.5)' },
            }}
          >
            Save Changes
          </Button>
        </DialogActions>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={deleteDialogOpen}
        onClose={() => setDeleteDialogOpen(false)}
        PaperProps={{
          sx: {
            bgcolor: '#000',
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
    </Box>
  );
}



