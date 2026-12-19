'use client';

import { useState, useEffect, useCallback } from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import Avatar from '@mui/material/Avatar';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import TextField from '@mui/material/TextField';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import CircularProgress from '@mui/material/CircularProgress';
import ImageOutlinedIcon from '@mui/icons-material/ImageOutlined';
import PollOutlinedIcon from '@mui/icons-material/PollOutlined';
import EmojiEmotionsOutlinedIcon from '@mui/icons-material/EmojiEmotionsOutlined';
import LocationOnOutlinedIcon from '@mui/icons-material/LocationOnOutlined';
import GifBoxOutlinedIcon from '@mui/icons-material/GifBoxOutlined';
import VisibilityOffIcon from '@mui/icons-material/VisibilityOff';
import VisibilityIcon from '@mui/icons-material/Visibility';
import FlagIcon from '@mui/icons-material/Flag';
import { createClient } from '@/lib/supabase/client';
import PostCard, { Post } from '@/components/dashboard/PostCard';
import PostSkeleton from '@/components/dashboard/PostSkeleton';
import { handleFromName, timeAgo } from '@/lib/utils/formatters';
import type { User } from '@supabase/supabase-js';
import { useSupabaseUser } from '@/hooks/useSupabaseUser';
import { getSessionUser } from '@/lib/supabase/session';

// Helper to format relative time
export default function ModeratorHomePage() {
  const supabase = createClient();
  const [posts, setPosts] = useState<Post[]>([]);
  const [newPostText, setNewPostText] = useState('');
  const [postToDelete, setPostToDelete] = useState<string | null>(null);
  const [postToFlag, setPostToFlag] = useState<string | null>(null);
  const [flagReason, setFlagReason] = useState('');
  const [showHidden, setShowHidden] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isPosting, setIsPosting] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);

  useEffect(() => {
    getSessionUser().then(setCurrentUser);
  }, [supabase]);

  const fetchPosts = useCallback(async () => {
    setIsLoading(true);
    const { data } = await supabase
      .from('posts')
      .select('*, author:user_profiles(id, full_name, avatar_url, role, is_verified)')
      .order('created_at', { ascending: false });

    const mapped: Post[] = (data || []).map((post) => ({
      id: post.id,
      type: 'post',
      author: {
        id: post.author?.id,
        name: post.author?.full_name || 'Unknown',
        handle: `@${handleFromName(post.author?.full_name)}`,
        avatar: post.author?.avatar_url || null,
        isVerified: post.author?.is_verified || false,
        isOfficial: post.author?.role === 'ADMIN' || post.author?.role === 'MODERATOR',
      },
      time: timeAgo(post.created_at),
      timestamp: post.created_at,
      content: post.content,
      image: post.image_urls?.[0] || null,
      stats: { comments: post.comments_count || 0, likes: post.likes_count || 0, views: post.views_count || 0, reposts: 0 },
      isLiked: false,
      isReposted: false,
      isBookmarked: false,
      isPinned: post.is_pinned || false,
      isHidden: post.is_hidden || false,
    }));

    setPosts(mapped);
    setIsLoading(false);
  }, [supabase]);

  useEffect(() => {
    fetchPosts();
  }, [fetchPosts]);

  const handleLike = (postId: string | number) => {
    setPosts((prevPosts) =>
      prevPosts.map((post) =>
        post.id === postId
          ? {
              ...post,
              isLiked: !post.isLiked,
              stats: {
                ...post.stats,
                likes: post.isLiked ? post.stats.likes - 1 : post.stats.likes + 1,
              },
            }
          : post
      )
    );
  };

  const handleHide = (postId: string) => {
    setPosts((prevPosts) =>
      prevPosts.map((post) =>
        post.id.toString() === postId ? { ...post, isHidden: !post.isHidden } : post
      )
    );
  };

  const handleBlockUser = (userId: string) => {
    alert(`Block user triggered for ID: ${userId}`);
  };

  const handleReport = (postId: string) => {
    setPostToFlag(postId);
  };

  const submitFlag = () => {
    if (postToFlag && flagReason.trim()) {
      // Optimitic update / mock flag
      alert(`Post ${postToFlag} flagged for reason: ${flagReason}`);
    }
    setPostToFlag(null);
    setFlagReason('');
  };

  const confirmDelete = async () => {
    if (postToDelete) {
      const { error: delError } = await supabase
        .from('posts')
        .delete()
        .eq('id', Number(postToDelete));

      if (!delError) {
        setPosts((prevPosts) => prevPosts.filter((post) => post.id.toString() !== postToDelete));
      }
    }
    setPostToDelete(null);
  };

  const handlePost = async () => {
    if (!newPostText.trim()) return;
    setIsPosting(true);

    const user = await getSessionUser();
    if (!user) {
      setIsPosting(false);
      return;
    }

    const { error: insertError } = await supabase.from('posts').insert({
      content: newPostText,
      author_id: user.id,
      post_type: 'general'
    });

    if (!insertError) {
      setNewPostText('');
      await fetchPosts();
    }
    setIsPosting(false);
  };

  const visiblePosts = showHidden ? posts : posts.filter((post) => !post.isHidden);

  // Same source as the sidebar avatar, so the two initials agree.
  const { profile } = useSupabaseUser();

  const composeInitial =
    (profile?.full_name?.trim() || profile?.first_name || '')
      .charAt(0)
      .toUpperCase() || 'M';

  return (
    <Box sx={{ minHeight: '100vh', bgcolor: 'background.paper' }}>
      <Box
        sx={{
          position: 'sticky',
          top: 0,
          bgcolor: 'rgba(250, 250, 250, 0.85)',
          backdropFilter: 'blur(12px)',
          zIndex: 10,
          borderBottom: 1, borderColor: 'divider',
          px: 2,
          py: 1.5,
        }}
      >
        <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Typography
            variant="h6"
            sx={{ fontWeight: 700, color: 'text.primary', fontSize: '1.25rem' }}
          >
            Moderator Home
          </Typography>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Button
              size="small"
              startIcon={showHidden ? <VisibilityOffIcon /> : <VisibilityIcon />}
              onClick={() => setShowHidden(!showHidden)}
              sx={{
                color: showHidden ? '#228B22' : 'text.secondary',
                textTransform: 'none',
                fontSize: '0.813rem',
                '&:hover': { bgcolor: 'rgba(0, 0, 0, 0.04)' },
              }}
            >
              {showHidden ? 'Hide hidden posts' : `Show hidden posts`}
            </Button>
          </Box>
        </Box>
      </Box>

      {/* Compose Post */}
      <Box sx={{ p: 2, borderBottom: 1, borderColor: 'divider' }}>
        <Box sx={{ display: 'flex', gap: 1.5 }}>
          <Avatar
            sx={{
              width: 48,
              height: 48,
              bgcolor: '#228B22',
              fontSize: '1.25rem',
              fontWeight: 600,
            }}
          >
            {composeInitial}
          </Avatar>
          <Box sx={{ flex: 1 }}>
            <TextField
              placeholder="Share an update or warning..."
              multiline
              minRows={2}
              maxRows={6}
              fullWidth
              value={newPostText}
              onChange={(e) => setNewPostText(e.target.value)}
              sx={{
                '& .MuiOutlinedInput-root': {
                  color: 'text.primary',
                  fontSize: '1.188rem',
                  '& fieldset': { border: 'none' },
                  '&:hover fieldset': { border: 'none' },
                  '&.Mui-focused fieldset': { border: 'none' },
                },
                '& .MuiInputBase-input::placeholder': {
                  color: 'text.secondary',
                  opacity: 1,
                },
              }}
            />

            <Box
              sx={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                pt: 1,
                borderTop: '1px solid rgba(0, 0, 0, 0.12)',
                mt: 1,
              }}
            >
              <Box sx={{ display: 'flex', gap: 0.5 }}>
                <IconButton size="small" sx={{ color: '#228B22' }}><ImageOutlinedIcon /></IconButton>
                <IconButton size="small" sx={{ color: '#228B22' }}><GifBoxOutlinedIcon /></IconButton>
                <IconButton size="small" sx={{ color: '#228B22' }}><PollOutlinedIcon /></IconButton>
                <IconButton size="small" sx={{ color: '#228B22' }}><EmojiEmotionsOutlinedIcon /></IconButton>
                <IconButton size="small" sx={{ color: '#228B22' }}><LocationOnOutlinedIcon /></IconButton>
              </Box>
              <Button
                variant="contained"
                disabled={!newPostText.trim() || isPosting}
                onClick={handlePost}
                sx={{
                  bgcolor: '#228B22',
                  color: '#fff',
                  borderRadius: 5,
                  fontWeight: 700,
                  textTransform: 'none',
                  px: 2.5,
                  '&:hover': { bgcolor: '#1a6b1a' },
                }}
              >
                {isPosting ? <CircularProgress size={24} color="inherit" /> : 'Post'}
              </Button>
            </Box>
          </Box>
        </Box>
      </Box>

      {/* Posts Feed */}
      {isLoading ? (
        <PostSkeleton count={3} />
      ) : (
        visiblePosts.map((post) => (
          <PostCard
            key={post.id}
            post={post}
            currentUser={currentUser}
            isModerator={true}
            onLike={handleLike}
            onCommentToggle={() => alert("Comments functionality")}
            onDelete={(id) => setPostToDelete(id)}
            onReport={handleReport}
            onHide={handleHide}
            onBlockUser={handleBlockUser}
          />
        ))
      )}

      {/* Delete Confirmation Dialog */}
      <Dialog
        open={Boolean(postToDelete)}
        onClose={() => setPostToDelete(null)}
        PaperProps={{
          sx: { borderRadius: 3, maxWidth: 320, p: 1 },
        }}
      >
        <DialogTitle sx={{ color: 'text.primary', fontWeight: 700 }}>
          Delete post?
        </DialogTitle>
        <DialogContent>
          <Typography sx={{ color: 'text.secondary', fontSize: '0.875rem' }}>
            This action cannot be undone. It will remove the post permanently.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ p: 2, pt: 0 }}>
          <Button
            onClick={() => setPostToDelete(null)}
            sx={{
              color: 'text.primary',
              textTransform: 'none',
              borderRadius: 5,
              '&:hover': { bgcolor: 'rgba(0, 0, 0, 0.04)' },
            }}
          >
            Cancel
          </Button>
          <Button
            onClick={confirmDelete}
            variant="contained"
            sx={{
              bgcolor: '#F44336',
              color: '#fff',
              textTransform: 'none',
              borderRadius: 5,
              fontWeight: 700,
              '&:hover': { bgcolor: '#d32f2f' },
            }}
          >
            Delete
          </Button>
        </DialogActions>
      </Dialog>
      
      {/* Flag Dialog */}
      <Dialog
        open={Boolean(postToFlag)}
        onClose={() => setPostToFlag(null)}
        PaperProps={{
          sx: { borderRadius: 3, minWidth: 400, p: 1 },
        }}
      >
        <DialogTitle sx={{ color: 'text.primary', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 1 }}>
          <FlagIcon sx={{ color: '#FF9800' }} />
          Flag Content
        </DialogTitle>
        <DialogContent>
          <Typography sx={{ color: 'text.secondary', fontSize: '0.875rem', mb: 2 }}>
            Provide a reason for flagging this content for admin review.
          </Typography>
          <TextField
            fullWidth
            multiline
            rows={3}
            placeholder="Enter reason for flagging..."
            value={flagReason}
            onChange={(e) => setFlagReason(e.target.value)}
          />
        </DialogContent>
        <DialogActions sx={{ p: 2, pt: 0 }}>
          <Button onClick={() => setPostToFlag(null)} sx={{ color: 'text.secondary' }}>
            Cancel
          </Button>
          <Button
            onClick={submitFlag}
            disabled={!flagReason.trim()}
            variant="contained"
            sx={{ bgcolor: '#FF9800', '&:hover': { bgcolor: '#F57C00' } }}
          >
            Flag Content
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
