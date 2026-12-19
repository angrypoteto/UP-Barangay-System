import React, { useState } from 'react';
import Box from '@mui/material/Box';
import Avatar from '@mui/material/Avatar';
import Typography from '@mui/material/Typography';
import IconButton from '@mui/material/IconButton';
import Tooltip from '@mui/material/Tooltip';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import MoreHorizIcon from '@mui/icons-material/MoreHoriz';
import VerifiedIcon from '@mui/icons-material/Verified';
import FavoriteIcon from '@mui/icons-material/Favorite';
import FavoriteBorderIcon from '@mui/icons-material/FavoriteBorder';
import ChatBubbleOutlineIcon from '@mui/icons-material/ChatBubbleOutline';
import BarChartIcon from '@mui/icons-material/BarChart';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import Divider from '@mui/material/Divider';
import ReportProblemOutlinedIcon from '@mui/icons-material/ReportProblemOutlined';
import PushPinIcon from '@mui/icons-material/PushPin';
import PushPinOutlinedIcon from '@mui/icons-material/PushPinOutlined';
import VisibilityOffOutlinedIcon from '@mui/icons-material/VisibilityOffOutlined';
import BlockOutlinedIcon from '@mui/icons-material/BlockOutlined';
import { formatNumber } from '@/lib/utils/formatters';

export interface Post {
  id: string | number;
  type: 'post' | 'announcement';
  author: { id: string; name: string; handle: string; avatar: string | null; isVerified: boolean; isOfficial: boolean };
  time: string;
  timestamp: string;
  content: string;
  image: string | null;
  stats: { comments: number; reposts: number; likes: number; views: number };
  isLiked: boolean;
  isReposted: boolean;
  isBookmarked: boolean;
  showComments?: boolean;
  isPinned?: boolean;
  isHidden?: boolean;
}

interface PostCardProps {
  post: Post;
  /** Only the id is used, to decide whether the viewer owns the post. */
  currentUser: { id: string } | null;
  onLike: (postId: string | number, type: 'post' | 'announcement') => void;
  onCommentToggle: (postId: string | number) => void;
  onDelete: (postId: string) => void;
  onReport: (postId: string) => void;
  isActiveComment?: boolean;
  isAdmin?: boolean;
  isModerator?: boolean;
  onPin?: (postId: string) => void;
  onHide?: (postId: string) => void;
  onBlockUser?: (userId: string) => void;
}

export default function PostCard({
  post,
  currentUser,
  onLike,
  onCommentToggle,
  onDelete,
  onReport,
  isActiveComment = false,
  isAdmin = false,
  isModerator = false,
  onPin,
  onHide,
  onBlockUser,
}: PostCardProps) {
  const [anchorEl, setAnchorEl] = useState<null | HTMLElement>(null);

  const handleMenuOpen = (e: React.MouseEvent<HTMLElement>) => {
    e.stopPropagation();
    setAnchorEl(e.currentTarget);
  };

  const handleMenuClose = () => {
    setAnchorEl(null);
  };

  return (
    <Box
      sx={{
        p: 2,
        borderBottom: 'none',
        cursor: 'pointer',
        transition: 'background-color 0.2s',
        '&:hover': {
          bgcolor: 'rgba(0, 0, 0, 0.04)',
        },
      }}
      onClick={() => onCommentToggle(post.id)}
    >
      <Box sx={{ display: 'flex', gap: 1.5 }}>
        {/* Avatar */}
        <Avatar
          src={post.author.avatar || undefined}
          sx={{
            width: 40,
            height: 40,
            bgcolor: post.author.isOfficial ? '#7B1113' : '#1d9bf0',
            fontSize: '0.875rem',
            fontWeight: 600,
            flexShrink: 0,
          }}
        >
          {!post.author.avatar ? post.author.name.charAt(0) : ''}
        </Avatar>

        {/* Post Content */}
        <Box sx={{ flex: 1, minWidth: 0, opacity: post.isHidden ? 0.7 : 1 }}>
          {/* Header */}
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mb: 0.25 }}>
            <Typography
              sx={{
                fontWeight: 700,
                fontSize: '0.9375rem',
                color: 'text.primary',
                '&:hover': { textDecoration: 'underline' },
              }}
            >
              {post.author.name}
            </Typography>
            {post.author.isVerified && (
              <VerifiedIcon sx={{ fontSize: 18, color: '#7B1113' }} />
            )}
            <Typography sx={{ color: 'text.secondary', fontSize: '0.9375rem' }}>
              {post.author.handle}
            </Typography>
            <Typography sx={{ color: 'text.secondary', fontSize: '0.9375rem' }}>·</Typography>
            <Typography sx={{ color: 'text.secondary', fontSize: '0.9375rem' }}>
              {post.time}
            </Typography>
            <Box sx={{ flex: 1 }} />
            <IconButton
              size="small"
              onClick={handleMenuOpen}
              sx={{
                color: 'text.secondary',
                '&:hover': {
                  color: '#7B1113',
                  bgcolor: 'rgba(123, 17, 19, 0.1)',
                },
              }}
            >
              <MoreHorizIcon fontSize="small" />
            </IconButton>

            <Menu
              anchorEl={anchorEl}
              open={Boolean(anchorEl)}
              onClose={handleMenuClose}
              onClick={(e) => e.stopPropagation()}
              anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
              transformOrigin={{ vertical: 'top', horizontal: 'right' }}
              PaperProps={{
                elevation: 3,
                sx: { borderRadius: 2, minWidth: 150 },
              }}
            >
              {currentUser && post.author.id === currentUser.id ? (
                <MenuItem
                  onClick={() => {
                    handleMenuClose();
                    onDelete(post.id.toString());
                  }}
                  sx={{ color: '#d32f2f' }}
                >
                  <DeleteOutlineIcon sx={{ mr: 1, fontSize: 20 }} />
                  Delete Post
                </MenuItem>
              ) : (
                <MenuItem
                  onClick={() => {
                    handleMenuClose();
                    onReport(post.id.toString());
                  }}
                >
                  <ReportProblemOutlinedIcon sx={{ mr: 1, fontSize: 20 }} />
                  Report Post
                </MenuItem>
              )}

              {/* Admin/Moderator Actions */}
              {(isAdmin || isModerator) && (
                <Divider sx={{ my: 0.5 }} />
              )}
              {isAdmin && onPin && (
                <MenuItem
                  onClick={() => {
                    handleMenuClose();
                    onPin(post.id.toString());
                  }}
                >
                  <PushPinOutlinedIcon sx={{ mr: 1, fontSize: 20 }} />
                  {post.isPinned ? 'Unpin Post' : 'Pin to Top'}
                </MenuItem>
              )}
              {(isAdmin || isModerator) && onHide && (
                <MenuItem
                  onClick={() => {
                    handleMenuClose();
                    onHide(post.id.toString());
                  }}
                >
                  <VisibilityOffOutlinedIcon sx={{ mr: 1, fontSize: 20 }} />
                  {post.isHidden ? 'Unhide Post' : 'Hide from Feed'}
                </MenuItem>
              )}
              {(isAdmin || isModerator) && onBlockUser && (
                <MenuItem
                  onClick={() => {
                    handleMenuClose();
                    onBlockUser(post.author.id);
                  }}
                  sx={{ color: '#d32f2f' }}
                >
                  <BlockOutlinedIcon sx={{ mr: 1, fontSize: 20 }} />
                  Block User
                </MenuItem>
              )}
              {(isAdmin || isModerator) && (
                <MenuItem
                  onClick={() => {
                    handleMenuClose();
                    onDelete(post.id.toString());
                  }}
                  sx={{ color: '#d32f2f' }}
                >
                  <DeleteOutlineIcon sx={{ mr: 1, fontSize: 20 }} />
                  Delete Post
                </MenuItem>
              )}
            </Menu>
          </Box>

          {/* Badges */}
          {(post.isPinned || post.isHidden) && (
            <Box sx={{ display: 'flex', gap: 1, mb: 1 }}>
              {post.isPinned && (
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, color: '#7B1113', fontSize: '0.75rem', fontWeight: 700 }}>
                  <PushPinIcon sx={{ fontSize: 14 }} />
                  PINNED
                </Box>
              )}
              {post.isHidden && (
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, color: '#d32f2f', fontSize: '0.75rem', fontWeight: 700 }}>
                  <VisibilityOffOutlinedIcon sx={{ fontSize: 14 }} />
                  HIDDEN
                </Box>
              )}
            </Box>
          )}

          {/* Content */}
          <Typography
            sx={{
              fontSize: '0.9375rem',
              color: 'text.primary',
              whiteSpace: 'pre-line',
              lineHeight: 1.5,
              mb: 1.5,
            }}
          >
            {post.content}
          </Typography>

          {/* Post Image */}
          {post.image && (
            <Box sx={{ mb: 1.5, borderRadius: 3, overflow: 'hidden', border: '1px solid rgba(0, 0, 0, 0.12)' }}>
              <img
                src={post.image}
                alt="Post image"
                style={{ width: '100%', height: 'auto', display: 'block', maxHeight: '500px', objectFit: 'cover' }}
              />
            </Box>
          )}

          {/* Actions */}
          <Box
            sx={{
              display: 'flex',
              justifyContent: 'space-between',
              maxWidth: 425,
              ml: -1,
            }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Comments */}
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: 0.5,
                color: 'text.secondary',
                '&:hover': { color: '#1d9bf0' },
              }}
            >
              <IconButton
                size="small"
                onClick={(e) => { e.stopPropagation(); onCommentToggle(post.id); }}
                sx={{
                  color: isActiveComment ? '#1d9bf0' : 'inherit',
                  '&:hover': { bgcolor: 'rgba(29, 155, 240, 0.1)' },
                }}
              >
                <ChatBubbleOutlineIcon sx={{ fontSize: 18 }} />
              </IconButton>
              <Typography sx={{ fontSize: '0.8125rem' }}>
                {formatNumber(post.stats.comments)}
              </Typography>
            </Box>

            {/* Likes */}
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: 0.5,
                color: post.isLiked ? '#f91880' : 'text.secondary',
                '&:hover': { color: '#f91880' },
              }}
            >
              <IconButton
                size="small"
                onClick={(e) => { e.stopPropagation(); onLike(post.id, post.type); }}
                sx={{
                  color: 'inherit',
                  '&:hover': { bgcolor: 'rgba(249, 24, 128, 0.1)' },
                }}
              >
                {post.isLiked ? (
                  <FavoriteIcon sx={{ fontSize: 18 }} />
                ) : (
                  <FavoriteBorderIcon sx={{ fontSize: 18 }} />
                )}
              </IconButton>
              <Typography sx={{ fontSize: '0.8125rem' }}>
                {formatNumber(post.stats.likes)}
              </Typography>
            </Box>

            {/* Views */}
            <Box
              sx={{
                display: 'flex',
                alignItems: 'center',
                gap: 0.5,
                color: 'text.secondary',
                '&:hover': { color: '#1d9bf0' },
              }}
            >
              {/* A read-only stat. It was previously a button that only raised
                  an "analytics coming soon" alert, which read as a broken
                  control; the count itself is the information on offer. */}
              <Tooltip title="Views">
                <BarChartIcon sx={{ fontSize: 18, mx: 0.5 }} />
              </Tooltip>
              <Typography sx={{ fontSize: '0.8125rem' }}>
                {formatNumber(post.stats.views)}
              </Typography>
            </Box>
          </Box>
        </Box>
      </Box>
    </Box>
  );
}
