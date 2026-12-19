'use client';

import { useState } from 'react';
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
import PostSkeleton from '@/components/dashboard/PostSkeleton';
import SearchIcon from '@mui/icons-material/Search';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import ThumbUpIcon from '@mui/icons-material/ThumbUp';
import ThumbUpOutlinedIcon from '@mui/icons-material/ThumbUpOutlined';
import ChatBubbleOutlineIcon from '@mui/icons-material/ChatBubbleOutline';
import VisibilityIcon from '@mui/icons-material/Visibility';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import FlagIcon from '@mui/icons-material/Flag';
import VisibilityOffIcon from '@mui/icons-material/VisibilityOff';
import { createClient } from '@/lib/supabase/client';
import { useEffect, useCallback } from 'react';
const getStatusColor = (status: string) => {
  switch (status) {
    case 'Pending': return 'text.secondary';
    case 'Under Review': return '#FF9800';
    case 'Approved': return '#2196F3';
    case 'Implemented': return '#4CAF50';
    case 'Rejected': return '#F44336';
    default: return 'text.secondary';
  }
};

const formatDate = (dateString: string) => {
  const date = new Date(dateString);
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
};

/** A suggestion as the moderator page renders it. */
interface SuggestionView {
  id: number;
  title: string;
  description: string;
  author: { name: string };
  status: string;
  category: string;
  votes: number;
  comments: number;
  hasVoted: boolean;
  createdAt: string;
}


export default function ModeratorSuggestionsPage() {
  const supabase = createClient();
  const [tabValue, setTabValue] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [suggestions, setSuggestions] = useState<SuggestionView[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [menuAnchorEl, setMenuAnchorEl] = useState<null | HTMLElement>(null);
  const [selectedSuggestion, setSelectedSuggestion] = useState<SuggestionView | null>(null);

  const fetchSuggestions = useCallback(async () => {
    setIsLoading(true);
    const { data } = await supabase
      .from('suggestions')
      .select('*, author:user_profiles(id, full_name)')
      .order('created_at', { ascending: false });

    if (data) {
      const mapped = data.map((s) => ({
        id: s.id,
        title: s.title,
        description: s.description,
        author: { name: s.author?.full_name || 'Unknown User' },
        status: s.status || 'Pending',
        category: s.category || 'General',
        votes: s.upvotes || 0,
        comments: 0,
        hasVoted: false,
        createdAt: s.created_at
      }));
      setSuggestions(mapped);
    }
    setIsLoading(false);
  }, []);

  useEffect(() => {
    fetchSuggestions();
  }, [fetchSuggestions]);

  const handleMenuOpen = (event: React.MouseEvent<HTMLElement>, suggestion: SuggestionView) => {
    setMenuAnchorEl(event.currentTarget);
    setSelectedSuggestion(suggestion);
  };

  const handleMenuClose = () => {
    setMenuAnchorEl(null);
  };

  const handleStatusChange = async (newStatus: string) => {
    if (selectedSuggestion) {
      await supabase.from('suggestions').update({ status: newStatus }).eq('id', selectedSuggestion.id);
      setSuggestions(prev => prev.map(s => s.id === selectedSuggestion.id ? { ...s, status: newStatus } : s));
    }
    handleMenuClose();
  };

  const handleVote = (id: number) => {
    // Moderators just preview votes here, no DB update needed for MVP
  };

  const filteredSuggestions = suggestions.filter(suggestion => {
    const matchesSearch = suggestion.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      suggestion.description.toLowerCase().includes(searchQuery.toLowerCase());
    
    if (tabValue === 0) return matchesSearch;
    if (tabValue === 1) return matchesSearch && suggestion.status === 'Pending';
    if (tabValue === 2) return matchesSearch && suggestion.status === 'Under Review';
    if (tabValue === 3) return matchesSearch && (suggestion.status === 'Approved' || suggestion.status === 'Implemented');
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
          Suggestions
        </Typography>
        <Typography sx={{ fontSize: '0.8125rem', color: 'text.secondary' }}>
          Review community suggestions and feature requests
        </Typography>
      </Box>

      {/* Search */}
      <Box sx={{ p: 2, borderBottom: 1, borderColor: 'divider' }}>
        <TextField
          fullWidth
          placeholder="Search suggestions..."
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
        <Tab label={`All (${suggestions.length})`} />
        <Tab label={`Pending (${suggestions.filter(s => s.status === 'Pending').length})`} />
        <Tab label={`Under Review (${suggestions.filter(s => s.status === 'Under Review').length})`} />
        <Tab label={`Approved (${suggestions.filter(s => s.status === 'Approved' || s.status === 'Implemented').length})`} />
      </Tabs>

      {/* Suggestions List */}
      <Box>
        {isLoading ? (
          <PostSkeleton count={3} />
        ) : filteredSuggestions.length === 0 ? (
        <Box sx={{ p: 4, textAlign: 'center' }}>
          <Typography sx={{ color: 'text.secondary', fontSize: '0.938rem' }}>No suggestions found</Typography>
        </Box>
      ) : (
        filteredSuggestions.map((suggestion) => (
          <Box
          key={suggestion.id}
          sx={{
            p: 2,
            borderBottom: 1, borderColor: 'divider',
            '&:hover': { bgcolor: 'rgba(255, 255, 255, 0.03)' },
          }}
        >
          <Box sx={{ display: 'flex', gap: 1.5 }}>
            {/* Vote Section */}
            <Box
              sx={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                minWidth: 50,
              }}
            >
              <IconButton
                onClick={() => handleVote(suggestion.id)}
                sx={{
                  color: suggestion.hasVoted ? '#1d9bf0' : 'text.secondary',
                  '&:hover': { bgcolor: 'rgba(29, 155, 240, 0.1)' },
                }}
              >
                {suggestion.hasVoted ? <ThumbUpIcon /> : <ThumbUpOutlinedIcon />}
              </IconButton>
              <Typography
                sx={{
                  fontWeight: 700,
                  color: suggestion.hasVoted ? '#1d9bf0' : 'text.primary',
                }}
              >
                {suggestion.votes}
              </Typography>
            </Box>

            {/* Content */}
            <Box sx={{ flex: 1, minWidth: 0 }}>
              {/* Header */}
              <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', mb: 0.5 }}>
                <Box>
                  <Typography sx={{ fontWeight: 700, fontSize: '0.938rem', color: 'text.primary' }}>
                    {suggestion.title}
                  </Typography>
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mt: 0.5 }}>
                    <Avatar sx={{ width: 20, height: 20, fontSize: '0.7rem', bgcolor: 'divider' }}>
                      {suggestion.author.name.charAt(0)}
                    </Avatar>
                    <Typography sx={{ color: 'text.secondary', fontSize: '0.813rem' }}>
                      {suggestion.author.name}
                    </Typography>
                    <Typography sx={{ color: 'text.secondary', fontSize: '0.813rem' }}>·</Typography>
                    <Typography sx={{ color: 'text.secondary', fontSize: '0.813rem' }}>
                      {formatDate(suggestion.createdAt)}
                    </Typography>
                  </Box>
                </Box>
                <IconButton
                  size="small"
                  onClick={(e) => handleMenuOpen(e, suggestion)}
                  sx={{ color: 'text.secondary' }}
                >
                  <MoreVertIcon />
                </IconButton>
              </Box>

              {/* Badges */}
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, mb: 1 }}>
                <Chip
                  label={suggestion.status.replace('_', ' ')}
                  size="small"
                  sx={{
                    height: 22,
                    bgcolor: `${getStatusColor(suggestion.status)}20`,
                    color: getStatusColor(suggestion.status),
                    textTransform: 'capitalize',
                  }}
                />
                <Chip
                  label={suggestion.category}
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
                {suggestion.description}
              </Typography>

              {/* Comments */}
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, color: 'text.secondary' }}>
                <ChatBubbleOutlineIcon sx={{ fontSize: 16 }} />
                <Typography sx={{ fontSize: '0.813rem' }}>
                  {suggestion.comments} comments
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
          onClick={handleMenuClose}
          sx={{ color: 'text.primary', '&:hover': { bgcolor: 'action.hover' } }}
        >
          <ListItemIcon>
            <VisibilityIcon sx={{ color: 'text.primary', fontSize: 20 }} />
          </ListItemIcon>
          View Details
        </MenuItem>
        <MenuItem
          onClick={() => handleStatusChange('Approved')}
          sx={{ color: '#4CAF50', '&:hover': { bgcolor: 'action.hover' } }}
        >
          <ListItemIcon>
            <CheckCircleIcon sx={{ color: '#4CAF50', fontSize: 20 }} />
          </ListItemIcon>
          Approve
        </MenuItem>
        <MenuItem
          onClick={() => handleStatusChange('Under Review')}
          sx={{ color: '#FF9800', '&:hover': { bgcolor: 'action.hover' } }}
        >
          <ListItemIcon>
            <FlagIcon sx={{ color: '#FF9800', fontSize: 20 }} />
          </ListItemIcon>
          Flag for Admin
        </MenuItem>
        <MenuItem
          onClick={() => handleStatusChange('Rejected')}
          sx={{ color: '#F44336', '&:hover': { bgcolor: 'action.hover' } }}
        >
          <ListItemIcon>
            <VisibilityOffIcon sx={{ color: '#F44336', fontSize: 20 }} />
          </ListItemIcon>
          Hide (Reject)
        </MenuItem>
      </Menu>
    </Box>
  );
}



