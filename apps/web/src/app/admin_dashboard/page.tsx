'use client';

import { useState, useEffect, useCallback } from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import Avatar from '@mui/material/Avatar';
import Alert from '@mui/material/Alert';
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
import ScheduleIcon from '@mui/icons-material/Schedule';
import VisibilityOffIcon from '@mui/icons-material/VisibilityOff';
import VisibilityIcon from '@mui/icons-material/Visibility';
import CloseIcon from '@mui/icons-material/Close';
import ChatBubbleOutlineIcon from '@mui/icons-material/ChatBubbleOutline';
import FavoriteIcon from '@mui/icons-material/Favorite';
import FavoriteBorderIcon from '@mui/icons-material/FavoriteBorder';
import VerifiedIcon from '@mui/icons-material/Verified';
import SendIcon from '@mui/icons-material/Send';
import { formatNumber, timeAgo } from '@/lib/utils/formatters';
import { createClient } from '@/lib/supabase/client';
import PostCard, { Post } from '@/components/dashboard/PostCard';
import PostSkeleton from '@/components/dashboard/PostSkeleton';
import type { User } from '@supabase/supabase-js';
import type { Database } from '@barangay/shared';
import { authorFrom, fetchPublicProfiles } from '@/lib/supabase/publicProfiles';
import { useSupabaseUser } from '@/hooks/useSupabaseUser';
import { getSessionUser } from '@/lib/supabase/session';

// Helper to format relative time
/** A post comment as fetched, with the author embed. */
type PostCommentWithAuthor = Database['public']['Tables']['post_comments']['Row'] & {
  author: { full_name: string | null; avatar_url: string | null } | null;
};

export default function AdminHomePage() {
  const supabase = createClient();
  const [posts, setPosts] = useState<Post[]>([]);
  const [newPostText, setNewPostText] = useState('');
  const [postToDelete, setPostToDelete] = useState<string | null>(null);
  
  // Comments state
  const [activeCommentPostId, setActiveCommentPostId] = useState<string | number | null>(null);
  const [commentsMap, setCommentsMap] = useState<Record<string, PostCommentWithAuthor[]>>({});
  const [commentText, setCommentText] = useState('');
  const [isSubmittingComment, setIsSubmittingComment] = useState(false);
  
  // Flagging state
  const [postToFlag, setPostToFlag] = useState<string | null>(null);
  const [flagReason, setFlagReason] = useState('');

  const [showHidden, setShowHidden] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isPosting, setIsPosting] = useState(false);
  const [error, setError] = useState('');
  const [currentUser, setCurrentUser] = useState<User | null>(null);

  // Same source as the sidebar avatar, so the two initials agree.
  const { profile } = useSupabaseUser();

  const composeInitial =
    (profile?.full_name?.trim() || profile?.first_name || '')
      .charAt(0)
      .toUpperCase() || 'A';

  useEffect(() => {
    getSessionUser().then(setCurrentUser);
  }, [supabase]);

  // Fetch posts from DB
  const fetchPosts = useCallback(async () => {
    setIsLoading(true);
    const user = await getSessionUser();

    const { data, error: fetchError } = await supabase
      .from('posts')
      .select('*, author:user_profiles(id, full_name, avatar_url, role, is_verified), post_likes(user_id), post_comments(id)')
      .order('created_at', { ascending: false });

    if (fetchError) {
      setError('Failed to load posts: ' + fetchError.message);
      setIsLoading(false);
      return;
    }

    const mapped: Post[] = (data || []).map((post) => ({
      id: post.id,
      type: 'post',
      author: {
        id: post.author?.id || post.author_id,
        name: post.author?.full_name || 'Barangay U.P. Campus',
        handle: '@' + (post.author?.full_name?.toLowerCase().replace(/\s+/g, '') || 'user'),
        avatar: post.author?.avatar_url || null,
        isVerified: post.author?.is_verified || false,
        isOfficial: post.author?.role === 'ADMIN' || post.author?.role === 'MODERATOR',
      },
      time: timeAgo(post.created_at),
      timestamp: post.created_at,
      content: post.content,
      image: post.image_urls?.[0] || null,
      stats: { comments: post.post_comments?.length || 0, reposts: 0, likes: post.post_likes?.length || 0, views: post.views_count || 0 },
      isLiked: user ? post.post_likes?.some((like) => like.user_id === user.id) : false,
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
    
    const channel = supabase.channel('admin_feed')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'posts' }, () => {
        fetchPosts();
      })
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'posts' }, (payload) => {
        setPosts(prev => prev.filter(p => p.id.toString() !== payload.old.id?.toString()));
      })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'post_comments' }, (payload) => {
        setPosts(prev => prev.map(p => 
          p.id.toString() === payload.new.post_id?.toString()
            ? { ...p, stats: { ...p.stats, comments: (p.stats.comments || 0) + 1 } }
            : p
        ));
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'post_likes' }, () => {
        // When likes change (insert/delete), we can refetch to get accurate counts and liked status
        fetchPosts();
      })
      .subscribe();

  return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchPosts, supabase]);

  const handleLike = async (postId: string | number) => {
    const user = await getSessionUser();
    if (!user) return;

    // optimistic update
    setPosts((prevPosts) =>
      prevPosts.map((post) =>
        post.id.toString() === postId.toString()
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

    const post = posts.find(p => p.id.toString() === postId.toString());
    if (post?.isLiked) {
      await supabase.from('post_likes').delete().eq('post_id', Number(postId)).eq('user_id', user.id);
    } else {
      await supabase.from('post_likes').insert({ post_id: Number(postId), user_id: user.id });
    }
  };

  const handleToggleComments = async (postId: string | number) => {
    if (activeCommentPostId === postId) {
      setActiveCommentPostId(null);
      return;
    }
    setActiveCommentPostId(postId);
    
    // Fetch comments
    const { data } = await supabase
      .from('post_comments')
      .select('*')
      .eq('post_id', Number(postId))
      .order('created_at', { ascending: true });

    if (data) {
      const commentAuthors = await fetchPublicProfiles(
        supabase,
        data.map((c) => c.author_id)
      );
      setCommentsMap((prev) => ({
        ...prev,
        [postId]: data.map((c) => ({
          ...c,
          author: authorFrom(commentAuthors, c.author_id),
        })),
      }));
    }
  };

  const handleSubmitComment = async (postId: string | number) => {
    if (!commentText.trim() || isSubmittingComment) return;
    setIsSubmittingComment(true);
    
    const user = await getSessionUser();
    if (user) {
      const { data, error } = await supabase.from('post_comments').insert({
        post_id: Number(postId),
        author_id: user.id,
        content: commentText
      }).select('*').single();
      
      if (error) {
        // Previously discarded: a failed comment disappeared with no feedback.
        console.error('Failed to post comment:', error.message);
        setError('Your comment could not be posted. Please try again.');
      } else if (data) {
        const self = await fetchPublicProfiles(supabase, [user.id]);
        setCommentsMap((prev) => ({
          ...prev,
          [postId]: [
            ...(prev[postId] || []),
            { ...data, author: authorFrom(self, user.id) },
          ],
        }));
        setCommentText('');
        
        // Optimitic update for comment count
        setPosts(prevPosts => prevPosts.map(p => 
          p.id === postId ? { ...p, stats: { ...p.stats, comments: p.stats.comments + 1 } } : p
        ));
      }
    }
    setIsSubmittingComment(false);
  };

  const handlePin = async (postId: string) => {
    const post = posts.find(p => p.id.toString() === postId);
    if (!post) return;
    
    // Optimistic update
    setPosts((prevPosts) =>
      prevPosts.map((p) =>
        p.id.toString() === postId ? { ...p, isPinned: !p.isPinned } : p
      )
    );
    
    await supabase.from('posts').update({ is_pinned: !post.isPinned }).eq('id', Number(postId));
  };

  const handleHide = async (postId: string) => {
    const post = posts.find(p => p.id.toString() === postId);
    if (!post) return;
    
    // Optimistic update
    setPosts((prevPosts) =>
      prevPosts.map((p) =>
        p.id.toString() === postId ? { ...p, isHidden: !p.isHidden } : p
      )
    );
    
    await supabase.from('posts').update({ is_hidden: !post.isHidden }).eq('id', Number(postId));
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

  const handleBlockUser = (userId: string) => {
    // Mute User: locally filter out posts by this user.
    setPosts((prevPosts) => prevPosts.filter(p => p.author.id !== userId));
  };

  const handleReport = (postId: string) => {
    setPostToFlag(postId);
  };

  const submitFlag = async () => {
    if (postToFlag && flagReason.trim()) {
      const user = await getSessionUser();
      if (user) {
        await supabase.from('flagged_content').insert({
          item_type: 'post',
          item_id: Number(postToFlag),
          reported_by: user.id,
          reason: flagReason,
          status: 'pending'
        });
      }
    }
    setPostToFlag(null);
    setFlagReason('');
  };

  const handlePost = async () => {
    if (!newPostText.trim()) return;
    setIsPosting(true);

    const user = await getSessionUser();
    if (!user) {
      setError('You must be logged in to post.');
      setIsPosting(false);
      return;
    }

    const { error: insertError } = await supabase.from('posts').insert({
      content: newPostText,
      author_id: user.id,
      post_type: 'general',
    });

    if (insertError) {
      setError('Failed to create post: ' + insertError.message);
      setIsPosting(false);
      return;
    }

    setNewPostText('');
    setIsPosting(false);
    await fetchPosts();
  };

  const sortedPosts = [...posts]
    .filter(post => showHidden || !post.isHidden)
    .sort((a, b) => {
      if (a.isPinned && !b.isPinned) return -1;
      if (!a.isPinned && b.isPinned) return 1;
      return 0;
    });

  const hiddenCount = posts.filter(p => p.isHidden).length;

  return (
    <Box sx={{ minHeight: '100vh' }}>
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
            Home
          </Typography>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            {hiddenCount > 0 && (
              <Button
                size="small"
                startIcon={showHidden ? <VisibilityOffIcon /> : <VisibilityIcon />}
                onClick={() => setShowHidden(!showHidden)}
                sx={{
                  color: showHidden ? '#7B1113' : 'text.secondary',
                  textTransform: 'none',
                  fontSize: '0.813rem',
                  '&:hover': { bgcolor: 'rgba(0, 0, 0, 0.04)' },
                }}
              >
                {showHidden ? 'Hide hidden' : `Show hidden (${hiddenCount})`}
              </Button>
            )}
          </Box>
        </Box>
      </Box>

      {/* Surfaces the `error` state, which was previously set but never shown. */}
      {error && (
        <Box sx={{ px: 2, pt: 2 }}>
          <Alert severity="error" onClose={() => setError('')}>
            {error}
          </Alert>
        </Box>
      )}

      {/* Compose Post */}
      <Box sx={{ p: 2, borderBottom: 1, borderColor: 'divider' }}>
        <Box sx={{ display: 'flex', gap: 1.5 }}>
          <Avatar
            sx={{
              width: 48,
              height: 48,
              bgcolor: '#7B1113',
              fontSize: '1.25rem',
              fontWeight: 600,
            }}
          >
            {composeInitial}
          </Avatar>
          <Box sx={{ flex: 1 }}>
            <TextField
              placeholder="Share an update with the community..."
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
                <IconButton size="small" sx={{ color: '#7B1113' }}><ImageOutlinedIcon /></IconButton>
                <IconButton size="small" sx={{ color: '#7B1113' }}><PollOutlinedIcon /></IconButton>
                <IconButton size="small" sx={{ color: '#7B1113' }}><EmojiEmotionsOutlinedIcon /></IconButton>
                <IconButton size="small" sx={{ color: '#7B1113' }}><ScheduleIcon /></IconButton>
              </Box>
              <Button
                variant="contained"
                disabled={!newPostText.trim() || isPosting}
                onClick={handlePost}
                sx={{
                  bgcolor: '#7B1113',
                  color: '#fff',
                  borderRadius: 5,
                  fontWeight: 700,
                  textTransform: 'none',
                  px: 2.5,
                  '&:hover': { bgcolor: '#9B1315' },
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
        sortedPosts.map((post) => (
          <PostCard
            key={post.id}
            post={post}
            currentUser={currentUser}
            isAdmin={true}
            onLike={handleLike}
            onCommentToggle={handleToggleComments}
            onDelete={(id) => setPostToDelete(id)}
            onReport={handleReport}
            onPin={handlePin}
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
            This can&apos;t be undone and it will be removed from the feed permanently.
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

      {/* Flag/Report Confirmation Dialog */}
      <Dialog
        open={Boolean(postToFlag)}
        onClose={() => setPostToFlag(null)}
        PaperProps={{
          sx: { borderRadius: 3, maxWidth: 320, p: 1 },
        }}
      >
        <DialogTitle sx={{ color: 'text.primary', fontWeight: 700 }}>
          Flag Post?
        </DialogTitle>
        <DialogContent>
          <Typography sx={{ color: 'text.secondary', fontSize: '0.875rem', mb: 2 }}>
            Provide a reason for flagging this post.
          </Typography>
          <TextField
            autoFocus
            fullWidth
            multiline
            rows={3}
            placeholder="Reason for flagging..."
            value={flagReason}
            onChange={(e) => setFlagReason(e.target.value)}
            sx={{
              '& .MuiOutlinedInput-root': {
                borderRadius: 2,
              }
            }}
          />
        </DialogContent>
        <DialogActions sx={{ p: 2, pt: 0 }}>
          <Button
            onClick={() => setPostToFlag(null)}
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
            onClick={submitFlag}
            variant="contained"
            disabled={!flagReason.trim()}
            sx={{
              bgcolor: '#7B1113',
              color: '#fff',
              textTransform: 'none',
              borderRadius: 5,
              fontWeight: 700,
              '&:hover': { bgcolor: '#9B1315' },
            }}
          >
            Submit Flag
          </Button>
        </DialogActions>
      </Dialog>

      {/* Comments Dialog */}
      <Dialog 
        open={Boolean(activeCommentPostId)} 
        onClose={() => setActiveCommentPostId(null)}
        maxWidth="sm"
        fullWidth
        PaperProps={{
          sx: { 
            borderRadius: { xs: 0, sm: 4 },
            height: { xs: '100%', sm: 'auto' },
            maxHeight: { xs: '100%', sm: '85vh' },
            m: { xs: 0, sm: 2 }
          }
        }}
      >
        {(() => {
          const activePost = posts.find(p => p.id === activeCommentPostId);
          if (!activePost) return null;
          return (
            <>
              <DialogTitle sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', pb: 1.5, pt: 1.5, borderBottom: '1px solid rgba(0,0,0,0.1)', position: 'relative' }}>
                <Typography sx={{ fontWeight: 700, fontSize: '1.1rem' }}>{activePost.author?.name}&apos;s Post</Typography>
                <IconButton onClick={() => setActiveCommentPostId(null)} size="small" sx={{ position: 'absolute', right: 16, bgcolor: 'rgba(0,0,0,0.04)' }}>
                  <CloseIcon />
                </IconButton>
              </DialogTitle>
              
              <DialogContent sx={{ p: 0, '&::-webkit-scrollbar': { width: '8px' }, '&::-webkit-scrollbar-thumb': { bgcolor: 'rgba(0,0,0,0.2)', borderRadius: '4px' } }}>
                <Box sx={{ display: 'flex', flexDirection: 'column', minHeight: '100%' }}>
                  <Box sx={{ p: 2, pb: 1.5 }}>
                    {/* Author Info */}
                    <Box sx={{ display: 'flex', gap: 1.5, mb: 1.5 }}>
                      <Avatar src={activePost.author?.avatar || undefined} sx={{ width: 40, height: 40 }}>
                         {activePost.author?.name?.charAt(0)}
                      </Avatar>
                      <Box>
                        <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                          <Typography sx={{ fontWeight: 600, fontSize: '0.95rem' }}>{activePost.author?.name}</Typography>
                          {activePost.author?.isVerified && <VerifiedIcon sx={{ fontSize: 16, color: '#1d9bf0' }} />}
                        </Box>
                        <Typography sx={{ color: 'text.secondary', fontSize: '0.8rem' }}>{activePost.time}</Typography>
                      </Box>
                    </Box>

                    {/* Post Content */}
                    <Typography sx={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word', fontSize: '0.95rem' }}>
                      {activePost.content}
                    </Typography>
                  </Box>

                  {/* Post Image */}
                  {activePost.image && (
                    <Box sx={{ width: '100%' }}>
                      <img src={activePost.image} alt="Post image" style={{ width: '100%', maxHeight: '500px', objectFit: 'cover', display: 'block' }} />
                    </Box>
                  )}

                  {/* Action Buttons */}
                  <Box sx={{ px: 2, py: 1, borderBottom: '1px solid rgba(0,0,0,0.1)' }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                       <Box sx={{ display: 'flex', gap: 2 }}>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, color: activePost.isLiked ? '#f91880' : 'text.secondary', cursor: 'pointer' }} onClick={() => handleLike(activePost.id)}>
                             {activePost.isLiked ? <FavoriteIcon sx={{ fontSize: 22 }} /> : <FavoriteBorderIcon sx={{ fontSize: 22 }} />}
                          </Box>
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, color: 'text.secondary', cursor: 'pointer' }}>
                             <ChatBubbleOutlineIcon sx={{ fontSize: 22 }} />
                          </Box>
                       </Box>
                       <Box sx={{ display: 'flex', gap: 1.5, color: 'text.secondary', fontSize: '0.85rem' }}>
                          <Typography variant="body2">{formatNumber(activePost.stats.likes)} likes</Typography>
                          <Typography variant="body2">{formatNumber(activePost.stats.comments)} comments</Typography>
                       </Box>
                    </Box>
                  </Box>

                  {/* Comments Section */}
                  <Box sx={{ flex: 1, p: 2 }}>
                    {(!commentsMap[activePost.id] || commentsMap[activePost.id].length === 0) ? (
                      <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', py: 4, color: 'text.secondary' }}>
                        <Box sx={{ bgcolor: 'rgba(0,0,0,0.05)', borderRadius: '50%', p: 2, mb: 1.5 }}>
                          <ChatBubbleOutlineIcon sx={{ fontSize: 32, opacity: 0.6 }} />
                        </Box>
                        <Typography sx={{ fontWeight: 600, color: 'text.primary', fontSize: '1rem' }}>No comments yet</Typography>
                        <Typography sx={{ fontSize: '0.875rem' }}>Be the first to comment.</Typography>
                      </Box>
                    ) : (
                      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                        {commentsMap[activePost.id].map((comment) => (
                          <Box key={comment.id} sx={{ display: 'flex', gap: 1.5 }}>
                            <Avatar src={comment.author?.avatar_url || undefined} sx={{ width: 32, height: 32 }}>
                              {comment.author?.full_name?.charAt(0) || 'U'}
                            </Avatar>
                            <Box sx={{ flex: 1 }}>
                              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                                <Typography sx={{ fontWeight: 600, fontSize: '0.875rem' }}>
                                  {comment.author?.full_name || 'Unknown'}
                                </Typography>
                                <Typography sx={{ color: 'text.secondary', fontSize: '0.75rem' }}>
                                  · {timeAgo(comment.created_at)}
                                </Typography>
                              </Box>
                              <Typography sx={{ fontSize: '0.875rem', mt: 0.5, wordBreak: 'break-word' }}>
                                {comment.content}
                              </Typography>
                            </Box>
                          </Box>
                        ))}
                      </Box>
                    )}
                  </Box>
                </Box>
              </DialogContent>

              {/* Comment Input */}
              <Box sx={{ p: 2, borderTop: '1px solid rgba(0,0,0,0.1)', bgcolor: '#fff' }}>
                <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'center' }}>
                  <Avatar src={currentUser?.user_metadata?.avatar_url || undefined} sx={{ width: 32, height: 32 }}>
                    A
                  </Avatar>
                  <TextField
                    fullWidth
                    size="small"
                    placeholder="Write a comment..."
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    onKeyPress={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        handleSubmitComment(activePost.id);
                      }
                    }}
                    sx={{
                      '& .MuiOutlinedInput-root': {
                        borderRadius: 5,
                        bgcolor: 'rgba(0,0,0,0.04)',
                        '& fieldset': { border: 'none' },
                      }
                    }}
                  />
                  <IconButton 
                    onClick={() => handleSubmitComment(activePost.id)}
                    disabled={!commentText.trim() || isSubmittingComment}
                    sx={{ 
                      color: commentText.trim() ? '#7B1113' : 'text.disabled',
                      bgcolor: commentText.trim() ? 'rgba(123, 17, 19, 0.08)' : 'transparent',
                    }}
                  >
                    {isSubmittingComment ? <CircularProgress size={20} color="inherit" /> : <SendIcon sx={{ fontSize: 20 }} />}
                  </IconButton>
                </Box>
              </Box>
            </>
          );
        })()}
      </Dialog>
    </Box>
  );
}
