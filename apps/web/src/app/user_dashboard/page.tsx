'use client';

import { useState, useEffect, useCallback } from 'react';
import Box from '@mui/material/Box';
import Dialog from '@mui/material/Dialog';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import CloseIcon from '@mui/icons-material/Close';
import SendIcon from '@mui/icons-material/Send';
import Typography from '@mui/material/Typography';
import Avatar from '@mui/material/Avatar';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import TextField from '@mui/material/TextField';
import CircularProgress from '@mui/material/CircularProgress';
import ImageOutlinedIcon from '@mui/icons-material/ImageOutlined';
import ChatBubbleOutlineIcon from '@mui/icons-material/ChatBubbleOutline';
import FavoriteBorderIcon from '@mui/icons-material/FavoriteBorder';
import FavoriteIcon from '@mui/icons-material/Favorite';
import VerifiedIcon from '@mui/icons-material/Verified';
import { formatNumber, handleFromName, timeAgo } from '@/lib/utils/formatters';
import { createClient } from '@/lib/supabase/client';
import PostCard, { Post } from '@/components/dashboard/PostCard';
import PostSkeleton from '@/components/dashboard/PostSkeleton';
import { errorMessage } from '@/lib/utils/errors';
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

export default function UserDashboardPage() {
  const supabase = createClient();
  const [posts, setPosts] = useState<Post[]>([]);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const POSTS_PER_PAGE = 10;
  
  const [newPostText, setNewPostText] = useState('');
  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  
  const [activeCommentPostId, setActiveCommentPostId] = useState<string | number | null>(null);
  const [commentText, setCommentText] = useState('');
  const [isSubmittingComment, setIsSubmittingComment] = useState(false);
  const [error, setError] = useState('');
  const [commentsMap, setCommentsMap] = useState<Record<string, PostCommentWithAuthor[]>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);

  // Same source as the sidebar avatar, so the two initials agree.
  const { profile } = useSupabaseUser();

  const composeInitial =
    (profile?.full_name?.trim() || profile?.first_name || '')
      .charAt(0)
      .toUpperCase() || 'R';
    const [postToDelete, setPostToDelete] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [anchorElMap, setAnchorElMap] = useState<Record<string, HTMLElement | null>>({});

  useEffect(() => {
    getSessionUser().then(setCurrentUser);
  }, [supabase]);

  const handleMenuClick = (event: React.MouseEvent<HTMLElement>, postId: string) => {
    setAnchorElMap(prev => ({ ...prev, [postId]: event.currentTarget }));
  };

  const handleMenuClose = (postId: string) => {
    setAnchorElMap(prev => ({ ...prev, [postId]: null }));
  };

  const handleDeletePost = (postId: string) => {
    handleMenuClose(postId);
    setPostToDelete(postId);
  };

  const confirmDeletePost = async () => {
    if (!postToDelete) return;
    setIsDeleting(true);
    
    const { error } = await supabase.from('posts').delete().eq('id', Number(postToDelete));
    if (error) {
      alert('Error deleting post: ' + error.message);
    } else {
      setPosts(posts.filter(p => p.id.toString() !== postToDelete));
    }
    
    setIsDeleting(false);
    setPostToDelete(null);
  };

  const handleReportPost = (postId: string) => {
    alert('This post has been reported to the administrators.');
  };

  const fetchPosts = useCallback(async (isLoadMore = false) => {
    if (!isLoadMore) {
      setIsLoading(true);
      setPage(0);
    } else {
      setIsLoadingMore(true);
    }
    
    const currentPage = isLoadMore ? page + 1 : 0;
    const user = await getSessionUser();

    // Fetch posts
    const { data: postsData } = await supabase
      .from('posts')
      .select('*, post_likes(user_id), post_comments(id)')
      .eq('is_hidden', false)
      .order('created_at', { ascending: false })
      .range(currentPage * POSTS_PER_PAGE, (currentPage + 1) * POSTS_PER_PAGE - 1);

    // Author details come from get_public_profiles rather than an embed:
    // residents can no longer read one another's profile rows, which carry
    // email, mobile number, birthdate and address.
    const authors = await fetchPublicProfiles(
      supabase,
      (postsData || []).map((post) => post.author_id)
    );

    const mappedPosts: Post[] = (postsData || []).map((post) => {
      const author = authorFrom(authors, post.author_id, 'Unknown');
      return {
      id: post.id,
      type: 'post',
      author: {
        id: author.id,
        name: author.full_name,
        handle: `@${handleFromName(author.full_name)}`,
        avatar: author.avatar_url,
        isVerified: author.is_verified,
        isOfficial: author.role === 'ADMIN' || author.role === 'MODERATOR',
      },
      time: timeAgo(post.created_at),
      timestamp: post.created_at,
      content: post.content,
      image: post.image_urls?.[0] || null,
      stats: { comments: post.post_comments?.length || 0, reposts: 0, likes: post.post_likes?.length || 0, views: post.views_count || 0 },
      isLiked: user ? post.post_likes?.some((like) => like.user_id === user.id) : false,
      isReposted: false,
      isBookmarked: false,
      };
    });

    if (isLoadMore) {
      setPosts(prev => [...prev, ...mappedPosts]);
      setPage(currentPage);
    } else {
      setPosts(mappedPosts);
    }

    // posts.views_count was rendered but never incremented, so every post
    // showed zero views. Counted server-side so simultaneous readers cannot
    // overwrite each other. Fire-and-forget: a failed count must not break
    // the feed.
    const seen = (postsData || []).map((post) => post.id);
    if (seen.length > 0) {
      // Supabase query builders are lazy -- they only run when something
      // subscribes. `void builder` builds the request and never sends it.
      supabase
        .rpc('increment_post_views', { post_ids: seen })
        .then(({ error: viewError }) => {
          if (viewError) console.error('Could not record views:', viewError.message);
        });
    }
    
    setHasMore((postsData?.length || 0) === POSTS_PER_PAGE);
    setIsLoading(false);
    setIsLoadingMore(false);
  }, [page, supabase]);

  useEffect(() => {
    fetchPosts();
    
    const channel = supabase.channel('user_feed')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'posts' }, () => {
        // Refetch to get newly inserted posts and their relations (author)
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
      .subscribe();

  return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchPosts, supabase]);

  const handleLike = async (postId: string | number, type: 'post' | 'announcement') => {
    const user = await getSessionUser();
    if (!user) return;

    // optimistic update
    setPosts((prevPosts) =>
      prevPosts.map((post) =>
        post.id.toString() === postId.toString() && post.type === type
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

    const post = posts.find(p => p.id.toString() === postId.toString() && p.type === type);
    const numericId = Number(postId);
    const liked = Boolean(post?.isLiked);

    // Branch on the concrete table rather than computing its name: a computed
    // table/column pair defeats the typed client, which is what hid the
    // string/number mismatch on these ids.
    if (type === 'post') {
      if (liked) {
        await supabase.from('post_likes').delete().eq('post_id', numericId).eq('user_id', user.id);
      } else {
        await supabase.from('post_likes').insert({ post_id: numericId, user_id: user.id });
      }
    } else {
      if (liked) {
        await supabase.from('announcement_likes').delete().eq('announcement_id', numericId).eq('user_id', user.id);
      } else {
        await supabase.from('announcement_likes').insert({ announcement_id: numericId, user_id: user.id });
      }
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
        // We do NOT optimistically update the stats.comments count here because
        // the Supabase Realtime subscription will receive the INSERT event
        // and increment the count for us, preventing a double count bug!
      }
    }
    setIsSubmittingComment(false);
  };



  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setSelectedImage(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handlePostSubmit = async () => {
    if (!newPostText.trim() && !selectedImage) return;
    if (isSubmitting) return;
    setIsSubmitting(true);
    
    const user = await getSessionUser();
    if (user) {
      let imageUrls: string[] = [];
      
      if (selectedImage) {
        try {
          const formData = new FormData();
          formData.append('file', selectedImage);

          const response = await fetch('/api/upload', {
            method: 'POST',
            body: formData,
          });

          const data = await response.json();
          if (data.url) {
            imageUrls = [data.url];
          } else {
            throw new Error(data.error || 'Upload failed');
          }
        } catch (e) {
          console.error("Storage API error:", e);
          alert('Error uploading image: ' + errorMessage(e));
          setIsSubmitting(false);
          return;
        }
      }

      const { data: newPost, error } = await supabase.from('posts').insert({
        content: newPostText,
        author_id: user.id,
        post_type: 'general',
        ...(imageUrls.length > 0 && { image_urls: imageUrls })
      }).select().single();
      
      if (!error && newPost) {
        // Trigger AI moderation asynchronously (do not await)
        fetch('/api/moderate-post', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ postId: newPost.id, content: newPost.content })
        })
        .then(res => res.json())
        .then(data => {
          if (data.action === 'comment_added') {
            setPosts(prevPosts => prevPosts.map(post => 
              post.id === newPost.id 
                ? { ...post, stats: { ...post.stats, comments: (post.stats?.comments || 0) + 1 } }
                : post
            ));
          }
        })
        .catch(err => console.error("AI moderation error:", err));
        setNewPostText('');
        setSelectedImage(null);
        setImagePreview(null);
        fetchPosts();
      } else {
        alert('Error posting: ' + error?.message);
        console.error('Post insert error:', error);
      }
    }
    setIsSubmitting(false);
  };

  return (
    <Box>
      {/* Header */}
      <Box
        sx={{
          position: 'sticky',
          top: 0,
            bgcolor: 'rgba(250, 250, 250, 0.85)',
            backdropFilter: 'blur(12px)',
            zIndex: 10,
            borderBottom: 'none',
            height: 64,
            display: 'flex',
            alignItems: 'center',
            px: 2,
          }}
        >
          <Typography
            variant="h6"
            sx={{
              fontWeight: 700,
              color: 'text.primary',
              fontSize: '1.25rem',
            }}
          >
            Home
          </Typography>
        </Box>

        {error && (
          <Box sx={{ px: 2, pt: 2 }}>
            <Alert severity="error" onClose={() => setError('')}>
              {error}
            </Alert>
          </Box>
        )}

        {/* Compose Post */}
        <Box sx={{ p: 2, borderBottom: 'none' }}>
          <Box sx={{ display: 'flex', gap: 1.5 }}>
            <Avatar
              sx={{
                width: 40,
                height: 40,
                bgcolor: '#7B1113',
                fontSize: '1rem',
                fontWeight: 600,
              }}
            >
              {composeInitial}
            </Avatar>
            <Box sx={{ flex: 1 }}>
              <TextField
                fullWidth
                multiline
                placeholder="What's happening?"
                value={newPostText}
                onChange={(e) => setNewPostText(e.target.value)}
                variant="standard"
                InputProps={{
                  disableUnderline: true,
                  sx: {
                    color: 'text.primary',
                    fontSize: '1.25rem',
                    '&::placeholder': {
                      color: 'text.secondary',
                    },
                  },
                }}
                sx={{
                  '& .MuiInputBase-input::placeholder': {
                    color: 'text.secondary',
                    opacity: 1,
                  },
                }}
              />
              {imagePreview && (
                <Box sx={{ mt: 2, position: 'relative', display: 'inline-block' }}>
                  <img src={imagePreview} alt="Preview" style={{ maxHeight: 200, borderRadius: 8 }} />
                  <IconButton 
                    size="small" 
                    onClick={() => { setSelectedImage(null); setImagePreview(null); }}
                    sx={{ position: 'absolute', top: 4, right: 4, bgcolor: 'rgba(0,0,0,0.5)', color: 'white', '&:hover': { bgcolor: 'rgba(0,0,0,0.7)' } }}
                  >
                    <CloseIcon fontSize="small" />
                  </IconButton>
                </Box>
              )}
              <Box
                sx={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  mt: 2,
                  pt: 1.5,
                  borderTop: '1px solid rgba(0, 0, 0, 0.12)',
                }}
              >
                <Box sx={{ display: 'flex', gap: 0.5, ml: -1 }}>
                  <IconButton size="small" sx={{ color: '#7B1113' }} component="label">
                    <input type="file" hidden accept="image/*" onChange={handleImageSelect} />
                    <ImageOutlinedIcon fontSize="small" />
                  </IconButton>
                  
                </Box>
                <Button
                  variant="contained"
                  disabled={(!newPostText.trim() && !selectedImage) || isSubmitting}
                  onClick={handlePostSubmit}
                  sx={{
                    bgcolor: '#7B1113',
                    color: 'white',
                    borderRadius: 5,
                    textTransform: 'none',
                    fontWeight: 700,
                    px: 2.5,
                    '&:hover': {
                      bgcolor: '#5a0c0e',
                    },
                    '&.Mui-disabled': {
                      bgcolor: 'rgba(123, 17, 19, 0.5)',
                      color: 'rgba(255, 255, 255, 0.5)',
                    },
                  }}
                >
                  {isSubmitting ? <CircularProgress size={24} color="inherit" /> : 'Post'}
                </Button>
              </Box>
            </Box>
          </Box>
        </Box>

        {/* Posts Feed */}
        {isLoading ? (
          <PostSkeleton count={3} />
        ) : (
          <>
            {posts.map((post) => (
              <PostCard
                key={`${post.type}-${post.id}`}
                post={post}
                currentUser={currentUser}
                onLike={handleLike}
                onCommentToggle={handleToggleComments}
                onDelete={handleDeletePost}
                onReport={handleReportPost}
              />
            ))}
            
            {/* Pagination */}
            {posts.length > 0 && (
              <Box sx={{ display: 'flex', justifyContent: 'center', p: 3, borderTop: '1px solid rgba(0,0,0,0.05)' }}>
                {hasMore ? (
                  <Button 
                    variant="outlined" 
                    onClick={() => fetchPosts(true)}
                    disabled={isLoadingMore}
                    sx={{ borderRadius: 5, textTransform: 'none', fontWeight: 600 }}
                  >
                    {isLoadingMore ? <CircularProgress size={20} /> : 'Load More'}
                  </Button>
                ) : (
                  <Typography sx={{ color: 'text.secondary', fontSize: '0.875rem' }}>
                    You&apos;re all caught up!
                  </Typography>
                )}
              </Box>
            )}
          </>
        )}
    
      {/* Comment Modal */}
      <Dialog
        open={!!activeCommentPostId}
        onClose={() => setActiveCommentPostId(null)}
        maxWidth="sm"
        fullWidth
        PaperProps={{
          sx: { borderRadius: 3, bgcolor: 'background.paper', maxHeight: '90vh' }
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
                      <Avatar src={activePost.author?.avatar || undefined} sx={{ width: 40, height: 40 }} />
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
                          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, color: activePost.isLiked ? '#f91880' : 'text.secondary', cursor: 'pointer' }} onClick={() => handleLike(activePost.id, activePost.type)}>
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
                            <Avatar 
                              src={comment.author?.avatar_url ?? undefined} 
                              sx={{ 
                                width: 32, 
                                height: 32,
                                ...(comment.author_id === '27346da2-2ea7-4ada-a8c4-5b25fab35b8e' && { bgcolor: '#7b1113', color: 'white' }) 
                              }} 
                            >
                              {comment.author_id === '27346da2-2ea7-4ada-a8c4-5b25fab35b8e' ? 'UP' : ''}
                            </Avatar>
                            <Box sx={{ flex: 1 }}>
                              <Box sx={{ bgcolor: 'rgba(0, 0, 0, 0.05)', px: 1.5, py: 1, borderRadius: 3, display: 'inline-block', maxWidth: '100%' }}>
                                <Typography sx={{ fontWeight: 600, fontSize: '0.85rem' }}>
                                  {comment.author_id === '27346da2-2ea7-4ada-a8c4-5b25fab35b8e' ? 'Kuya UP (AI Moderator)' : (comment.author?.full_name || 'Unknown')}
                                </Typography>
                                <Typography sx={{ fontSize: '0.9rem', wordBreak: 'break-word' }}>
                                  {comment.content}
                                </Typography>
                              </Box>
                            </Box>
                          </Box>
                        ))}
                      </Box>
                    )}
                  </Box>
                </Box>
              </DialogContent>

              {/* Comment Input Fixed at Bottom */}
              <Box sx={{ p: 2, borderTop: '1px solid rgba(0,0,0,0.1)', bgcolor: 'background.paper', position: 'sticky', bottom: 0, zIndex: 2 }}>
                <Box sx={{ display: 'flex', gap: 1.5, alignItems: 'center' }}>
                  <Avatar sx={{ width: 32, height: 32 }} />
                  <TextField
                    fullWidth
                    size="small"
                    placeholder="Write a comment..."
                    value={commentText}
                    onChange={(e) => setCommentText(e.target.value)}
                    multiline
                    maxRows={4}
                    onKeyDown={(e) => {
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
                        px: 2,
                        py: 1
                      }
                    }}
                  />
                  <IconButton 
                    disabled={!commentText.trim() || isSubmittingComment}
                    onClick={() => handleSubmitComment(activePost.id)}
                    sx={{ color: commentText.trim() ? '#1d9bf0' : 'text.disabled' }}
                  >
                    <SendIcon fontSize="small" />
                  </IconButton>
                </Box>
              </Box>
            </>
          );
        })()}
      </Dialog>
    
      {/* Delete Confirmation Modal */}
      <Dialog
        open={Boolean(postToDelete)}
        onClose={() => !isDeleting && setPostToDelete(null)}
        PaperProps={{
          sx: { borderRadius: 3, padding: 1, minWidth: 320, maxWidth: 400 }
        }}
      >
        <DialogTitle sx={{ fontWeight: 700, pb: 1, fontSize: '1.25rem' }}>Delete Post?</DialogTitle>
        <DialogContent sx={{ color: 'text.secondary', fontSize: '0.95rem', lineHeight: 1.5 }}>
          This can&apos;t be undone and it will be removed from the community feed immediately.
        </DialogContent>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5, p: 2.5, pt: 1 }}>
          <Button
            variant="contained"
            fullWidth
            onClick={confirmDeletePost}
            disabled={isDeleting}
            sx={{
              bgcolor: '#f4212e',
              color: 'white',
              borderRadius: 5,
              fontWeight: 700,
              py: 1,
              textTransform: 'none',
              '&:hover': { bgcolor: '#c51b26' },
            }}
          >
            {isDeleting ? <CircularProgress size={24} color="inherit" /> : 'Delete'}
          </Button>
          <Button
            variant="outlined"
            fullWidth
            onClick={() => setPostToDelete(null)}
            disabled={isDeleting}
            sx={{
              borderColor: 'rgba(0, 0, 0, 0.12)',
              color: 'text.primary',
              borderRadius: 5,
              fontWeight: 700,
              py: 1,
              textTransform: 'none',
              '&:hover': { bgcolor: 'rgba(0, 0, 0, 0.04)', borderColor: 'rgba(0, 0, 0, 0.12)' },
            }}
          >
            Cancel
          </Button>
        </Box>
      </Dialog>
    </Box>
  );
}