'use client';

import { useState, useEffect } from 'react';
import { createClient } from '@/lib/supabase/client';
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
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import TextField from '@mui/material/TextField';
import PostSkeleton from '@/components/dashboard/PostSkeleton';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import FlagIcon from '@mui/icons-material/Flag';
import VisibilityOffIcon from '@mui/icons-material/VisibilityOff';
import VisibilityIcon from '@mui/icons-material/Visibility';
import DeleteIcon from '@mui/icons-material/Delete';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import WarningIcon from '@mui/icons-material/Warning';

interface FlaggedContent {
  id: number;
  type: 'post' | 'comment' | 'concern' | 'suggestion';
  content: string;
  author: {
    name: string;
    handle: string;
    avatar: string | null;
  };
  flaggedAt: string;
  flaggedBy: string;
  reason: string;
  status: 'pending' | 'reviewed' | 'resolved' | 'dismissed';
  severity: 'low' | 'medium' | 'high';
}

// Removed mockFlaggedContent

const getSeverityColor = (severity: string) => {
  switch (severity) {
    case 'high': return '#F44336';
    case 'medium': return '#FF9800';
    case 'low': return 'text.secondary';
    default: return 'text.secondary';
  }
};

const getStatusColor = (status: string) => {
  switch (status) {
    case 'pending': return '#FF9800';
    case 'reviewed': return '#2196F3';
    case 'resolved': return '#4CAF50';
    case 'dismissed': return 'text.secondary';
    default: return 'text.secondary';
  }
};

const getTypeColor = (type: string) => {
  switch (type) {
    case 'post': return '#1d9bf0';
    case 'comment': return 'text.secondary';
    case 'concern': return '#FF9800';
    case 'suggestion': return '#2196F3';
    default: return 'text.secondary';
  }
};

const formatDate = (dateString: string) => {
  const date = new Date(dateString);
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
};


/** flagged_content stores these as free text; narrow them for display. */
const FLAG_TYPES = ['post', 'comment', 'concern', 'suggestion'] as const;
const FLAG_STATUSES = ['pending', 'reviewed', 'resolved', 'dismissed'] as const;

function asFlagType(value: string): FlaggedContent['type'] {
  const found = FLAG_TYPES.find((t) => t === value.toLowerCase());
  return found ?? 'post';
}

function asFlagStatus(value: string): FlaggedContent['status'] {
  const found = FLAG_STATUSES.find((s) => s === value.toLowerCase());
  return found ?? 'pending';
}

export default function ModeratorFlaggedPage() {
  const supabase = createClient();
  const [tabValue, setTabValue] = useState(0);
  const [flaggedContent, setFlaggedContent] = useState<FlaggedContent[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [menuAnchorEl, setMenuAnchorEl] = useState<null | HTMLElement>(null);
  const [selectedContent, setSelectedContent] = useState<FlaggedContent | null>(null);
  const [actionDialogOpen, setActionDialogOpen] = useState(false);
  type ActionType = 'resolve' | 'dismiss' | 'hide' | 'delete';
  const [actionType, setActionType] = useState('resolve');
  const [actionNote, setActionNote] = useState('');

  useEffect(() => {
    async function fetchFlagged() {
      setIsLoading(true);
      const { data } = await supabase
        .from('flagged_content')
        .select('*, reported_by:user_profiles(id, full_name, avatar_url)')
        .order('created_at', { ascending: false });

      if (data) {
        // The queue used to show "Item ID: 5" and an Unknown author, which told
        // a moderator nothing. Resolve the reported posts in one extra query.
        const postIds = data.filter((f) => f.item_type === 'post').map((f) => f.item_id);

        const posts = new Map<number, { content: string; authorName: string; avatar: string | null }>();

        if (postIds.length > 0) {
          const { data: postRows } = await supabase
            .from('posts')
            .select('id, content, author:user_profiles(full_name, avatar_url)')
            .in('id', postIds);

          for (const row of postRows ?? []) {
            posts.set(row.id, {
              content: row.content,
              authorName: row.author?.full_name ?? 'Unknown',
              avatar: row.author?.avatar_url ?? null,
            });
          }
        }

        setFlaggedContent(
          data.map((f) => {
            const resolved = posts.get(f.item_id);
            return {
              id: f.id,
              type: asFlagType(f.item_type),
              content: resolved?.content ?? `${f.item_type} #${f.item_id} (no longer available)`,
              author: {
                name: resolved?.authorName ?? 'Unknown',
                handle: '@unknown',
                avatar: resolved?.avatar ?? null,
              },
              flaggedAt: f.created_at,
              flaggedBy: f.reported_by?.full_name || 'System',
              reason: f.reason,
              status: asFlagStatus(f.status),
              severity: 'medium' as const,
            };
          })
        );
      }
      setIsLoading(false);
    }
    fetchFlagged();
  }, []);

  const handleMenuOpen = (event: React.MouseEvent, content: FlaggedContent) => {
    setMenuAnchorEl(event.currentTarget as HTMLElement);
    setSelectedContent(content);
  };

  const handleMenuClose = () => {
    setMenuAnchorEl(null);
  };

  const openActionDialog = (type: 'resolve' | 'dismiss' | 'hide' | 'delete') => {
    setActionType(type);
    setActionDialogOpen(true);
    handleMenuClose();
  };

  const handleAction = async () => {
    if (selectedContent) {
      if (actionType === 'delete') {
        setFlaggedContent(prev => prev.filter(c => c.id !== selectedContent.id));
        await supabase.from('flagged_content').delete().eq('id', selectedContent.id);
      } else {
        const newStatus = actionType === 'dismiss' ? 'dismissed' : 'resolved';
        setFlaggedContent(prev =>
          prev.map(c =>
            c.id === selectedContent.id
              ? { ...c, status: newStatus }
              : c
          )
        );
        await supabase.from('flagged_content').update({ status: newStatus }).eq('id', selectedContent.id);
      }
    }
    setActionDialogOpen(false);
    setActionNote('');
  };

  const filteredContent = flaggedContent.filter(content => {
    if (tabValue === 0) return true;
    if (tabValue === 1) return content.status === 'pending';
    if (tabValue === 2) return content.status === 'reviewed';
    if (tabValue === 3) return content.status === 'resolved' || content.status === 'dismissed';
    return true;
  });

  const pendingCount = flaggedContent.filter((c) => c?.status === 'pending').length;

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
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
          <Typography sx={{ fontSize: '1.25rem', fontWeight: 700, color: 'text.primary' }}>
            Flagged Content
          </Typography>
          {pendingCount > 0 && (
            <Chip
              label={`${pendingCount} pending`}
              size="small"
              sx={{
                bgcolor: 'rgba(244, 67, 54, 0.2)',
                color: '#F44336',
                fontWeight: 600,
              }}
            />
          )}
        </Box>
        <Typography sx={{ fontSize: '0.8125rem', color: 'text.secondary' }}>
          Review and take action on flagged content
        </Typography>
      </Box>

      {/* Stats */}
      <Box
        sx={{
          display: 'flex',
          gap: 2,
          p: 2,
          borderBottom: 1, borderColor: 'divider',
          overflowX: 'auto',
        }}
      >
        <Box sx={{ bgcolor: 'background.default', borderRadius: 2, p: 2, minWidth: 120, textAlign: 'center' }}>
          <Typography sx={{ fontSize: '1.5rem', fontWeight: 700, color: '#F44336' }}>
            {flaggedContent.filter(c => c.severity === 'high' && c.status === 'pending').length}
          </Typography>
          <Typography sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>High Priority</Typography>
        </Box>
        <Box sx={{ bgcolor: 'background.default', borderRadius: 2, p: 2, minWidth: 120, textAlign: 'center' }}>
          <Typography sx={{ fontSize: '1.5rem', fontWeight: 700, color: '#FF9800' }}>
            {flaggedContent.filter(c => c.status === 'pending').length}
          </Typography>
          <Typography sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Pending Review</Typography>
        </Box>
        <Box sx={{ bgcolor: 'background.default', borderRadius: 2, p: 2, minWidth: 120, textAlign: 'center' }}>
          <Typography sx={{ fontSize: '1.5rem', fontWeight: 700, color: '#4CAF50' }}>
            {flaggedContent.filter(c => c.status === 'resolved').length}
          </Typography>
          <Typography sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>Resolved</Typography>
        </Box>
      </Box>

      {/* Tabs */}
      <Tabs
        value={tabValue}
        onChange={(_, v) => setTabValue(v)}
        sx={{
          borderBottom: 1, borderColor: 'divider',
          '& .MuiTab-root': {
            color: 'text.secondary',
            textTransform: 'none',
            fontSize: '0.875rem',
            fontWeight: 500,
            '&.Mui-selected': { color: 'text.primary' },
          },
          '& .MuiTabs-indicator': { bgcolor: '#1d9bf0' },
        }}
      >
        <Tab label="All" />
        <Tab label="Pending" />
        <Tab label="Reviewed" />
        <Tab label="Resolved" />
      </Tabs>

      {isLoading ? (
        <PostSkeleton count={3} />
      ) : filteredContent.length === 0 ? (
        <Box sx={{ p: 4, textAlign: 'center' }}>
          <Typography sx={{ color: 'text.secondary', fontSize: '0.938rem' }}>
            No flagged content matches the selected filter.
          </Typography>
        </Box>
      ) : (
        filteredContent.map((content) => (
          <Box
            key={content.id}
            sx={{
              p: 2,
              borderBottom: 1, borderColor: 'divider',
              bgcolor: content.severity === 'high' && content.status === 'pending'
                ? 'rgba(244, 67, 54, 0.05)'
                : 'transparent',
              '&:hover': { bgcolor: 'rgba(255, 255, 255, 0.03)' },
            }}
          >
          <Box sx={{ display: 'flex', gap: 1.5 }}>
            {/* Severity Indicator */}
            <Box
              sx={{
                width: 4,
                borderRadius: 1,
                bgcolor: getSeverityColor(content.severity),
                alignSelf: 'stretch',
              }}
            />

            <Box sx={{ flex: 1, minWidth: 0 }}>
              {/* Header */}
              <Box sx={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', mb: 1 }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <FlagIcon sx={{ fontSize: 18, color: getSeverityColor(content.severity) }} />
                  <Typography sx={{ fontWeight: 600, fontSize: '0.875rem', color: 'text.primary' }}>
                    {content.reason}
                  </Typography>
                </Box>
                <IconButton
                  size="small"
                  onClick={(e) => handleMenuOpen(e, content)}
                  sx={{ color: 'text.secondary' }}
                >
                  <MoreVertIcon />
                </IconButton>
              </Box>

              {/* Badges */}
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5, mb: 1 }}>
                <Chip
                  label={content.type}
                  size="small"
                  sx={{
                    height: 20,
                    fontSize: '0.65rem',
                    bgcolor: `${getTypeColor(content.type)}20`,
                    color: getTypeColor(content.type),
                    textTransform: 'capitalize',
                  }}
                />
                <Chip
                  label={content.status}
                  size="small"
                  sx={{
                    height: 20,
                    fontSize: '0.65rem',
                    bgcolor: `${getStatusColor(content.status)}20`,
                    color: getStatusColor(content.status),
                    textTransform: 'capitalize',
                  }}
                />
                <Chip
                  label={content.severity}
                  size="small"
                  sx={{
                    height: 20,
                    fontSize: '0.65rem',
                    bgcolor: `${getSeverityColor(content.severity)}20`,
                    color: getSeverityColor(content.severity),
                    textTransform: 'capitalize',
                  }}
                />
              </Box>

              {/* Content Preview */}
              <Box
                sx={{
                  bgcolor: 'background.default',
                  borderRadius: 2,
                  p: 1.5,
                  mb: 1,
                  borderLeft: `3px solid ${getSeverityColor(content.severity)}`,
                }}
              >
                <Typography
                  sx={{
                    fontSize: '0.875rem',
                    color: 'text.primary',
                    fontStyle: 'italic',
                  }}
                >
                  &quot;{content.content}&quot;
                </Typography>
              </Box>

              {/* Author Info */}
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, mb: 1 }}>
                <Avatar sx={{ width: 24, height: 24, fontSize: '0.7rem', bgcolor: 'divider' }}>
                  {content.author.name.charAt(0)}
                </Avatar>
                <Typography sx={{ fontSize: '0.813rem', color: 'text.primary' }}>
                  {content.author.name}
                </Typography>
                <Typography sx={{ fontSize: '0.813rem', color: 'text.secondary' }}>
                  {content.author.handle}
                </Typography>
              </Box>

              {/* Footer */}
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                <Typography sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                  Flagged by {content.flaggedBy}
                </Typography>
                <Typography sx={{ fontSize: '0.75rem', color: 'text.secondary' }}>
                  {formatDate(content.flaggedAt)}
                </Typography>
              </Box>
            </Box>
          </Box>
        </Box>
        ))
      )}

      {filteredContent.length === 0 && (
        <Box sx={{ p: 4, textAlign: 'center' }}>
          <CheckCircleIcon sx={{ fontSize: 48, color: '#4CAF50', mb: 2 }} />
          <Typography sx={{ color: 'text.primary', fontWeight: 600 }}>
            No flagged content
          </Typography>
          <Typography sx={{ color: 'text.secondary', fontSize: '0.875rem' }}>
            All content has been reviewed
          </Typography>
        </Box>
      )}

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
          onClick={() => openActionDialog('resolve')}
          sx={{ color: '#4CAF50', '&:hover': { bgcolor: 'action.hover' } }}
        >
          <ListItemIcon>
            <CheckCircleIcon sx={{ color: '#4CAF50', fontSize: 20 }} />
          </ListItemIcon>
          Mark Resolved
        </MenuItem>
        <MenuItem
          onClick={() => openActionDialog('dismiss')}
          sx={{ color: 'text.secondary', '&:hover': { bgcolor: 'action.hover' } }}
        >
          <ListItemIcon>
            <VisibilityIcon sx={{ color: 'text.secondary', fontSize: 20 }} />
          </ListItemIcon>
          Dismiss Flag
        </MenuItem>
        <MenuItem
          onClick={() => openActionDialog('hide')}
          sx={{ color: '#FF9800', '&:hover': { bgcolor: 'action.hover' } }}
        >
          <ListItemIcon>
            <VisibilityOffIcon sx={{ color: '#FF9800', fontSize: 20 }} />
          </ListItemIcon>
          Hide Content
        </MenuItem>
        <MenuItem
          onClick={() => openActionDialog('delete')}
          sx={{ color: '#F44336', '&:hover': { bgcolor: 'action.hover' } }}
        >
          <ListItemIcon>
            <DeleteIcon sx={{ color: '#F44336', fontSize: 20 }} />
          </ListItemIcon>
          Delete Content
        </MenuItem>
      </Menu>

      {/* Action Dialog */}
      <Dialog
        open={actionDialogOpen}
        onClose={() => setActionDialogOpen(false)}
        PaperProps={{
          sx: {
            bgcolor: '#000',
            border: 1, borderColor: 'divider',
            borderRadius: 3,
            minWidth: 400,
          },
        }}
      >
        <DialogTitle sx={{ color: 'text.primary', borderBottom: 1, borderColor: 'divider' }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            {actionType === 'delete' ? (
              <WarningIcon sx={{ color: '#F44336' }} />
            ) : (
              <CheckCircleIcon sx={{ color: '#4CAF50' }} />
            )}
            {actionType === 'resolve' && 'Mark as Resolved'}
            {actionType === 'dismiss' && 'Dismiss Flag'}
            {actionType === 'hide' && 'Hide Content'}
            {actionType === 'delete' && 'Delete Content'}
          </Box>
        </DialogTitle>
        <DialogContent sx={{ mt: 2 }}>
          <Typography sx={{ color: 'text.secondary', mb: 2, fontSize: '0.875rem' }}>
            {actionType === 'delete'
              ? 'This action cannot be undone. The content will be permanently removed.'
              : 'Add a note about this action (optional).'}
          </Typography>
          <TextField
            fullWidth
            multiline
            rows={3}
            placeholder="Add a note..."
            value={actionNote}
            onChange={(e) => setActionNote(e.target.value)}
            sx={{
              '& .MuiOutlinedInput-root': {
                color: 'text.primary',
                '& fieldset': { borderColor: 'divider' },
                '&:hover fieldset': { borderColor: '#1d9bf0' },
                '&.Mui-focused fieldset': { borderColor: '#1d9bf0' },
              },
            }}
          />
        </DialogContent>
        <DialogActions sx={{ p: 2, pt: 0 }}>
          <Button onClick={() => setActionDialogOpen(false)} sx={{ color: 'text.secondary' }}>
            Cancel
          </Button>
          <Button
            onClick={handleAction}
            variant="contained"
            sx={{
              bgcolor: actionType === 'delete' ? '#F44336' : '#1d9bf0',
              '&:hover': { bgcolor: actionType === 'delete' ? '#D32F2F' : '#1a8cd8' },
            }}
          >
            Confirm
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}



