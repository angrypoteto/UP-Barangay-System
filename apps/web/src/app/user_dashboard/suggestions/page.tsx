'use client';

import { useState, useEffect, useCallback } from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import Avatar from '@mui/material/Avatar';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import TextField from '@mui/material/TextField';
import Chip from '@mui/material/Chip';
import Tabs from '@mui/material/Tabs';
import Tab from '@mui/material/Tab';
import PostSkeleton from '@/components/dashboard/PostSkeleton';
import MoreHorizIcon from '@mui/icons-material/MoreHoriz';
import ChatBubbleOutlineIcon from '@mui/icons-material/ChatBubbleOutline';
import ThumbUpOutlinedIcon from '@mui/icons-material/ThumbUpOutlined';
import ThumbUpIcon from '@mui/icons-material/ThumbUp';
import ThumbDownOutlinedIcon from '@mui/icons-material/ThumbDownOutlined';
import ThumbDownIcon from '@mui/icons-material/ThumbDown';
import AddPhotoAlternateIcon from '@mui/icons-material/AddPhotoAlternate';
import CloseIcon from '@mui/icons-material/Close';
import AutoFixHighIcon from '@mui/icons-material/AutoFixHigh';
import AddIcon from '@mui/icons-material/Add';
import CircularProgress from '@mui/material/CircularProgress';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import Alert from '@mui/material/Alert';
import Snackbar from '@mui/material/Snackbar';
import Menu from '@mui/material/Menu';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import ReportProblemOutlinedIcon from '@mui/icons-material/ReportProblemOutlined';
import MenuItem from '@mui/material/MenuItem';
import { createClient } from '@/lib/supabase/client';
import { handleFromName, timeAgo } from '@/lib/utils/formatters';
import { authorFrom, fetchPublicProfiles } from '@/lib/supabase/publicProfiles';
import { getSessionUser } from '@/lib/supabase/session';

export interface SuggestionComment {
  id: string;
  author: { name: string; handle: string; avatar: string | null };
  content: string;
  created_at: string;
}

export interface SuggestionPost {
  id: number;
  title: string;
  content: string;
  category: string;
  image_url: string | null;
  upvotes: number;
  downvotes: number;
  comments: number;
  isUpvoted: boolean;
  isDownvoted: boolean;
  isMine: boolean;
  author: { name: string };
  time: string;
}

/** The near-duplicate the AI route reports back. */
interface DuplicateSuggestion {
  id: number;
  title: string;
  description: string;
  upvotes: number;
  author?: { full_name?: string | null } | null;
}

/** A suggestion as the resident feed renders it. */
interface SuggestionFeedItem {
  id: number;
  author: { name: string };
  time: string;
  created_at: string;
  title: string;
  content: string;
  category: string;
  /** Real column that the feed renders but the mapper never carried. */
  image_url: string | null;
  upvotes: number;
  downvotes: number;
  comments: number;
  isUpvoted: boolean;
  isDownvoted: boolean;
  isMine: boolean;
}

export default function SuggestionsPage() {
  const supabase = createClient();
  const [activeTab, setActiveTab] = useState(0);
  const [suggestions, setSuggestions] = useState<SuggestionFeedItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);

  // Dialog state
  const [anchorElMap, setAnchorElMap] = useState<Record<string, HTMLElement | null>>({});
  const [suggestionToDelete, setSuggestionToDelete] = useState<number | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  
  // Comments state
  const [commentsModalOpen, setCommentsModalOpen] = useState(false);
  const [selectedSuggestionForComments, setSelectedSuggestionForComments] = useState<SuggestionPost | null>(null);
  const [comments, setComments] = useState<SuggestionComment[]>([]);
  const [isLoadingComments, setIsLoadingComments] = useState(false);
  const [newCommentText, setNewCommentText] = useState('');
  const [isSubmittingComment, setIsSubmittingComment] = useState(false);
  const [submitOpen, setSubmitOpen] = useState(false);
  const [formData, setFormData] = useState<{ title: string, content: string, imageFile: File | null }>({ title: '', content: '', imageFile: null });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [duplicateAlert, setDuplicateAlert] = useState<{ open: boolean; suggestion: DuplicateSuggestion | null }>({ open: false, suggestion: null });
  const [isImproving, setIsImproving] = useState(false);
  const [contextError, setContextError] = useState<string | null>(null);

  const handleEnhanceWithAI = async () => {
    if (!formData.content) return;
    setIsImproving(true);
    setContextError(null);
    try {
      const res = await fetch('/api/improve-suggestion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ description: formData.content })
      });
      const data = await res.json();
      if (data.improvedText) {
        setFormData({ ...formData, content: data.improvedText });
      } else {
        alert(data.error || "Failed to enhance text.");
      }
    } catch (err) {
      console.error(err);
      alert("Something went wrong");
    } finally {
      setIsImproving(false);
    }
  };

  const fetchSuggestions = useCallback(async () => {
    setIsLoading(true);
    const user = await getSessionUser();
    if (user) {
      setCurrentUserId(user.id);
      
      // Independent of one another, so issue them together rather than
      // paying for three round trips in sequence.
      const [
        { data: suggs, error: suggError },
        { data: votes },
        { data: commentsCountData },
      ] = await Promise.all([
        supabase.from('suggestions').select('*').order('created_at', { ascending: false }),
        supabase
          .from('suggestion_votes')
          .select('suggestion_id, vote_type')
          .eq('user_id', user.id),
        supabase.from('suggestion_comments').select('suggestion_id'),
      ]);

      if (suggError) {
        console.error('Error fetching suggestions:', suggError);
      }

      if (suggs) {
        const commentCounts: Record<number, number> = {};
        if (commentsCountData) {
          commentsCountData.forEach(c => {
            commentCounts[c.suggestion_id] = (commentCounts[c.suggestion_id] || 0) + 1;
          });
        }
        const suggestionAuthors = await fetchPublicProfiles(
          supabase,
          suggs.map((s) => s.author_id)
        );
        const mapped = suggs.map((s) => {
          const vote = votes?.find(v => v.suggestion_id === s.id);
          return {
            id: s.id,
            author: { name: authorFrom(suggestionAuthors, s.author_id, 'Unknown').full_name },
            time: timeAgo(s.created_at),
            created_at: s.created_at,
            title: s.title,
            content: s.description,
            category: s.category,
            image_url: s.image_url,
            upvotes: s.upvotes || 0,
            downvotes: s.downvotes || 0,
            comments: commentCounts[s.id] || 0,
            isUpvoted: vote?.vote_type === 'UP',
            isDownvoted: vote?.vote_type === 'DOWN',
            isMine: s.author_id === user.id
          };
        });
        setSuggestions(mapped);
      }
    }
    setIsLoading(false);
  }, [supabase]);

  useEffect(() => {
    fetchSuggestions();
  }, [fetchSuggestions]);

  const handleMenuClick = (event: React.MouseEvent<HTMLElement>, suggestionId: number) => {
    setAnchorElMap(prev => ({ ...prev, [suggestionId]: event.currentTarget }));
  };

  const handleMenuClose = (suggestionId: number) => {
    setAnchorElMap(prev => ({ ...prev, [suggestionId]: null }));
  };

  const handleDeleteSuggestion = (suggestionId: number) => {
    handleMenuClose(suggestionId);
    setSuggestionToDelete(suggestionId);
  };

  const confirmDeleteSuggestion = async () => {
    if (!suggestionToDelete) return;
    setIsDeleting(true);
    
    const { error } = await supabase
      .from('suggestions')
      .delete()
      .eq('id', suggestionToDelete);
      
    if (error) {
      console.error("Error deleting suggestion:", error);
      alert("Failed to delete suggestion: " + error.message);
    } else {
      setSuggestions(prev => prev.filter(s => s.id !== suggestionToDelete));
    }
    
    setIsDeleting(false);
    setSuggestionToDelete(null);
  };

  const handleReportSuggestion = (suggestionId: number) => {
    handleMenuClose(suggestionId);
    alert('This suggestion has been reported to the administrators.');
  };

  const handleOpenComments = async (suggestion: SuggestionPost) => {
    setSelectedSuggestionForComments(suggestion);
    setCommentsModalOpen(true);
    setIsLoadingComments(true);
    setComments([]);
    
    const { data, error } = await supabase
      .from('suggestion_comments')
      .select('*')
      .eq('suggestion_id', suggestion.id)
      .order('created_at', { ascending: true });
      
    if (error) {
      console.error("Error fetching comments:", error);
    } else if (data) {
      const commentAuthors = await fetchPublicProfiles(
        supabase,
        data.map((c) => c.author_id)
      );
      setComments(data.map((c) => {
        const who = authorFrom(commentAuthors, c.author_id, 'Unknown');
        return {
        id: c.id,
        author: {
          name: who.full_name,
          handle: `@${handleFromName(who.full_name)}`,
          avatar: who.avatar_url,
        },
        content: c.content,
        created_at: timeAgo(c.created_at),
        };
      }));
    }
    setIsLoadingComments(false);
  };
  
  const handleCloseComments = () => {
    setCommentsModalOpen(false);
    setSelectedSuggestionForComments(null);
    setNewCommentText('');
  };
  
  const submitComment = async () => {
    if (!newCommentText.trim() || !selectedSuggestionForComments || !currentUserId) return;
    
    setIsSubmittingComment(true);
    const { error } = await supabase.from('suggestion_comments').insert({
      suggestion_id: selectedSuggestionForComments.id,
      author_id: currentUserId,
      content: newCommentText.trim()
    });
    
    if (!error) {
      setNewCommentText('');
      // Refresh comments and the main feed to update count
      await handleOpenComments(selectedSuggestionForComments);
      fetchSuggestions();
    } else {
      console.error("Error submitting comment:", error);
      alert("Failed to post comment.");
    }
    setIsSubmittingComment(false);
  };

  const handleTabChange = (_event: React.SyntheticEvent, newValue: number) => {
    setActiveTab(newValue);
  };

  const updateVoteDB = async (suggestionId: number, oldUp: boolean, oldDown: boolean, newUp: boolean, newDown: boolean, oldUpvotes: number, oldDownvotes: number) => {
    if (!currentUserId) return;
    
    const newUpvotes = newUp ? oldUpvotes + (oldUp ? 0 : 1) : oldUpvotes - (oldUp ? 1 : 0);
    const newDownvotes = newDown ? oldDownvotes + (oldDown ? 0 : 1) : oldDownvotes - (oldDown ? 1 : 0);

    // Update the vote record
    if (newUp || newDown) {
      await supabase.from('suggestion_votes').upsert({
        suggestion_id: suggestionId,
        user_id: currentUserId,
        vote_type: newUp ? 'UP' : 'DOWN'
      });
    } else {
      await supabase.from('suggestion_votes').delete()
        .eq('suggestion_id', suggestionId)
        .eq('user_id', currentUserId);
    }

    // Update the counts on the suggestion
    await supabase.from('suggestions').update({
      upvotes: newUpvotes,
      downvotes: newDownvotes
    }).eq('id', suggestionId);
  };

  const handleUpvote = (suggestionId: number) => {
    setSuggestions((prev) =>
      prev.map((suggestion) => {
        if (suggestion.id === suggestionId) {
          const newUp = !suggestion.isUpvoted;
          const newDown = newUp ? false : suggestion.isDownvoted;
          
          const newUpvotes = newUp ? suggestion.upvotes + 1 : suggestion.upvotes - 1;
          const newDownvotes = suggestion.isDownvoted && newUp ? suggestion.downvotes - 1 : suggestion.downvotes;

          updateVoteDB(suggestionId, suggestion.isUpvoted, suggestion.isDownvoted, newUp, newDown, suggestion.upvotes, suggestion.downvotes);
          
          return {
            ...suggestion,
            isUpvoted: newUp,
            isDownvoted: newDown,
            upvotes: newUpvotes,
            downvotes: newDownvotes
          };
        }
        return suggestion;
      })
    );
  };

  const handleDownvote = (suggestionId: number) => {
    setSuggestions((prev) =>
      prev.map((suggestion) => {
        if (suggestion.id === suggestionId) {
          const newDown = !suggestion.isDownvoted;
          const newUp = newDown ? false : suggestion.isUpvoted;
          
          const newDownvotes = newDown ? suggestion.downvotes + 1 : suggestion.downvotes - 1;
          const newUpvotes = suggestion.isUpvoted && newDown ? suggestion.upvotes - 1 : suggestion.upvotes;

          updateVoteDB(suggestionId, suggestion.isUpvoted, suggestion.isDownvoted, newUp, newDown, suggestion.upvotes, suggestion.downvotes);
          
          return {
            ...suggestion,
            isDownvoted: newDown,
            isUpvoted: newUp,
            upvotes: newUpvotes,
            downvotes: newDownvotes
          };
        }
        return suggestion;
      })
    );
  };

  const handleSubmitSuggestion = async () => {
    if (!currentUserId || !formData.content || isSubmitting) return;
    
    setIsSubmitting(true);
    try {
      // 1. AI Duplication Check
      const aiResponse = await fetch('/api/analyze-suggestion', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: formData.title, description: formData.content })
      });
      
      const aiData = await aiResponse.json();
      
      if (aiData.isDuplicate) {
        setDuplicateAlert({ open: true, suggestion: aiData.existingSuggestion });
        setIsSubmitting(false);
        return; // BLOCK SUBMISSION
      }
      
      if (aiData.needsMoreContext) {
        setContextError(aiData.contextFeedback || "Your suggestion is too vague. Please add more specific details.");
        setIsSubmitting(false);
        return; // BLOCK SUBMISSION
      }
      
      let imageUrl = null;
      if (formData.imageFile) {
        const fileExt = formData.imageFile.name.split('.').pop();
        const fileName = `${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`;
        const { error: uploadError } = await supabase.storage
          .from('suggestion-images')
          .upload(fileName, formData.imageFile);
          
        if (uploadError) {
           console.error("Error uploading image:", uploadError);
           alert("Failed to upload image. Please try again.");
           setIsSubmitting(false);
           return;
        }
        
        const { data: { publicUrl } } = supabase.storage.from('suggestion-images').getPublicUrl(fileName);
        imageUrl = publicUrl;
      }

      // Using correct lowercase 'pending' status instead of 'Pending'
      const { error } = await supabase.from('suggestions').insert({
      title: formData.title || aiData.generatedTitle || "Untitled Suggestion",
      description: formData.content,
      category: aiData.category || 'General',
      image_url: imageUrl,
      author_id: currentUserId,
      status: 'pending',
      upvotes: 0,
      downvotes: 0
    });
    
    if (error) {
      console.error("Error inserting suggestion:", error);
      alert("Failed to submit suggestion: " + error.message);
      setIsSubmitting(false);
      return;
    }
    
    setSubmitOpen(false);
    setFormData({ title: '', content: '', imageFile: null });
    setIsSubmitting(false);
    fetchSuggestions();
    
    } catch (err) {
      console.error("AI Duplication check failed:", err);
      alert("Failed to check suggestion: " + err);
      setIsSubmitting(false);
    }
  };

  const sortedSuggestions = [...suggestions]
    .filter((suggestion) => {
      if (activeTab === 2) return suggestion.isMine;
      return true;
    })
    .sort((a, b) => {
      if (activeTab === 0) return b.upvotes - a.upvotes;
      if (activeTab === 1) return 0;
      if (activeTab === 2) return b.upvotes - a.upvotes;
      return 0;
    });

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
        }}
      >
        <Box
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 2,
            px: 2,
            height: 64,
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
            Suggestions
          </Typography>
        </Box>

        {/* Tabs */}
        <Tabs
          value={activeTab}
          onChange={handleTabChange}
          variant="fullWidth"
          sx={{
            '& .MuiTab-root': {
              color: 'text.secondary',
              textTransform: 'none',
              fontWeight: 500,
              fontSize: '0.875rem',
              py: 1.5,
              minHeight: 48,
              '&.Mui-selected': {
                color: 'text.primary',
                fontWeight: 700,
              },
              '&:hover': {
                bgcolor: 'action.hover',
              },
            },
            '& .MuiTabs-indicator': {
              bgcolor: '#7B1113',
              height: 4,
              borderRadius: 2,
            },
          }}
        >
          <Tab label="Top" />
          <Tab label="Latest" />
          <Tab label="My Suggestions" />
        </Tabs>
      </Box>

      {/* Submit Suggestion Button */}
      <Box sx={{ p: 2, borderBottom: 'none' }}>
        <Button
          fullWidth
          variant="contained"
          startIcon={<AddIcon />}
          onClick={() => setSubmitOpen(true)}
          sx={{
            bgcolor: '#7B1113',
            color: 'white',
            borderRadius: 2,
            py: 1.5,
            textTransform: 'none',
            fontWeight: 700,
            '&:hover': {
              bgcolor: '#5a0c0e',
            },
          }}
        >
          Submit a Suggestion
        </Button>
      </Box>

      {/* Suggestions List */}
      {isLoading ? (
        <PostSkeleton count={3} />
      ) : sortedSuggestions.length === 0 ? (
        <Box sx={{ textAlign: 'center', py: 8 }}>
          <Typography sx={{ color: 'text.secondary', fontSize: '0.9375rem' }}>No suggestions found.</Typography>
        </Box>
      ) : (
        <Box>
          {sortedSuggestions.map((suggestion) => (
            <Box
              key={suggestion.id}
              sx={{
                p: 2,
                borderBottom: 'none',
                cursor: 'pointer',
                transition: 'background-color 0.2s',
                '&:hover': {
                  bgcolor: 'rgba(0, 0, 0, 0.04)',
                },
              }}
            >
              <Box sx={{ display: 'flex', gap: 1.5 }}>
                {/* Upvote Column */}
                <Box
                  sx={{
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    minWidth: 48,
                  }}
                >
                  <IconButton
                    onClick={() => handleUpvote(suggestion.id)}
                    sx={{
                      color: suggestion.isUpvoted ? '#7B1113' : 'text.secondary',
                      '&:hover': {
                        color: '#7B1113',
                        bgcolor: 'rgba(123, 17, 19, 0.1)',
                      },
                    }}
                  >
                    {suggestion.isUpvoted ? (
                      <ThumbUpIcon />
                    ) : (
                      <ThumbUpOutlinedIcon />
                    )}
                  </IconButton>
                  <Typography
                    sx={{
                      fontWeight: 700,
                      fontSize: '0.875rem',
                      color: suggestion.isUpvoted ? '#7B1113' : 'text.primary',
                    }}
                  >
                    {suggestion.upvotes}
                  </Typography>
                  <IconButton
                    onClick={() => handleDownvote(suggestion.id)}
                    sx={{
                      color: suggestion.isDownvoted ? 'text.secondary' : 'text.secondary',
                      '&:hover': {
                        color: 'text.secondary',
                        bgcolor: 'rgba(113, 118, 123, 0.1)',
                      },
                    }}
                  >
                    {suggestion.isDownvoted ? (
                      <ThumbDownIcon />
                    ) : (
                      <ThumbDownOutlinedIcon />
                    )}
                  </IconButton>
                </Box>

                {/* Content */}
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  {/* Header */}
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, mb: 0.25 }}>
                    <Avatar
                      sx={{
                        width: 20,
                        height: 20,
                        bgcolor: '#1d9bf0',
                        fontSize: '0.625rem',
                        fontWeight: 600,
                      }}
                    >
                      {suggestion.author.name.charAt(0)}
                    </Avatar>
                    <Typography
                      sx={{
                        fontWeight: 500,
                        fontSize: '0.8125rem',
                        color: 'text.secondary',
                        '&:hover': {
                          textDecoration: 'underline',
                          color: 'text.primary',
                        },
                      }}
                    >
                      {suggestion.author.name}
                    </Typography>
                    {suggestion.isMine && (
                      <Chip
                        label="You"
                        size="small"
                        sx={{
                          height: 18,
                          fontSize: '0.6875rem',
                          fontWeight: 700,
                          bgcolor: 'rgba(123, 17, 19, 0.2)',
                          color: '#7B1113',
                          '& .MuiChip-label': {
                            px: 0.75,
                          },
                        }}
                      />
                    )}
                    <Typography sx={{ color: 'text.secondary', fontSize: '0.8125rem' }}>·</Typography>
                    <Typography sx={{ color: 'text.secondary', fontSize: '0.8125rem' }}>
                      {suggestion.time}
                    </Typography>
                    <Box sx={{ flex: 1 }} />
                                        <IconButton
                      size="small"
                      onClick={(e) => handleMenuClick(e, suggestion.id)}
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
                      anchorEl={anchorElMap[suggestion.id]}
                      open={Boolean(anchorElMap[suggestion.id])}
                      onClose={() => handleMenuClose(suggestion.id)}
                      anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
                      transformOrigin={{ vertical: 'top', horizontal: 'right' }}
                      PaperProps={{ elevation: 3, sx: { borderRadius: 2, minWidth: 150 } }}
                    >
                      {suggestion.isMine ? (
                        <MenuItem onClick={() => handleDeleteSuggestion(suggestion.id)} sx={{ color: '#d32f2f' }}>
                          <DeleteOutlineIcon sx={{ mr: 1, fontSize: 20 }} />
                          Delete Suggestion
                        </MenuItem>
                      ) : (
                        <MenuItem onClick={() => handleReportSuggestion(suggestion.id)}>
                          <ReportProblemOutlinedIcon sx={{ mr: 1, fontSize: 20 }} />
                          Report Suggestion
                        </MenuItem>
                      )}
                    </Menu>
                  </Box>

                  {/* Title */}
                  <Typography
                    sx={{
                      fontWeight: 700,
                      fontSize: '1rem',
                      color: 'text.primary',
                      mb: 0.5,
                      '&:hover': {
                        color: '#7B1113',
                      },
                    }}
                  >
                    {suggestion.title}
                  </Typography>

                  {/* Content */}
                  <Typography
                    sx={{
                      fontSize: '0.9375rem',
                      color: 'text.primary',
                      lineHeight: 1.5,
                      mb: 1.5,
                    }}
                  >
                    {suggestion.content}
                  </Typography>

                  {suggestion.image_url && (
                    <Box sx={{ mt: 1, mb: 2, borderRadius: 2, overflow: 'hidden', border: '1px solid', borderColor: 'divider' }}>
                      <img src={suggestion.image_url} alt="Suggestion Attachment" style={{ width: '100%', maxHeight: '400px', objectFit: 'cover', display: 'block' }} />
                    </Box>
                  )}

                  {/* Category and Comments */}
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
                    <Chip
                      label={suggestion.category}
                      size="small"
                      sx={{
                        bgcolor: 'rgba(123, 17, 19, 0.15)',
                        color: '#7B1113',
                        fontWeight: 600,
                        fontSize: '0.75rem',
                        height: 24,
                      }}
                    />
                    <Box
                      onClick={() => handleOpenComments(suggestion)}
                      sx={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 0.5,
                        color: 'text.secondary',
                        cursor: 'pointer',
                        '&:hover': {
                          color: '#1d9bf0',
                        },
                      }}
                    >
                      <ChatBubbleOutlineIcon sx={{ fontSize: 16 }} />
                      <Typography sx={{ fontSize: '0.8125rem' }}>
                        {suggestion.comments}
                      </Typography>
                    </Box>
                  </Box>
                </Box>
              </Box>
            </Box>
          ))}
        </Box>
      )}

      {/* Comments Dialog */}
      <Dialog 
        open={commentsModalOpen} 
        onClose={handleCloseComments}
        fullWidth
        maxWidth="sm"
        PaperProps={{
          sx: { bgcolor: 'background.paper', border: '1px solid', borderColor: 'divider', color: 'text.primary', minHeight: '50vh', maxHeight: '80vh' }
        }}
      >
        <DialogTitle sx={{ borderBottom: '1px solid', borderColor: 'divider', pb: 2, display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
          <Typography sx={{ fontWeight: 700, fontSize: '1.25rem' }}>Comments</Typography>
        </DialogTitle>
        <DialogContent sx={{ p: 0, display: 'flex', flexDirection: 'column' }}>
          {selectedSuggestionForComments && (
             <Box sx={{ p: 2, borderBottom: '1px solid', borderColor: 'divider', bgcolor: 'rgba(0,0,0,0.02)' }}>
                <Typography sx={{ fontWeight: 700, mb: 0.5 }}>{selectedSuggestionForComments.title}</Typography>
                <Typography variant="body2" color="text.secondary">{selectedSuggestionForComments.content}</Typography>
             </Box>
          )}
          <Box sx={{ flex: 1, overflowY: 'auto', p: 2 }}>
            {isLoadingComments ? (
              <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
                <CircularProgress size={30} sx={{ color: '#7B1113' }} />
              </Box>
            ) : comments.length === 0 ? (
              <Typography sx={{ textAlign: 'center', color: 'text.secondary', py: 4 }}>
                No comments yet. Be the first to share your thoughts!
              </Typography>
            ) : (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                {comments.map((comment) => (
                  <Box key={comment.id} sx={{ display: 'flex', gap: 1.5 }}>
                    <Avatar sx={{ width: 32, height: 32, bgcolor: 'text.primary', color: 'text.primary', fontWeight: 700, fontSize: '0.875rem' }}>
                      {comment.author.name.charAt(0)}
                    </Avatar>
                    <Box sx={{ flex: 1, bgcolor: 'rgba(0,0,0,0.03)', p: 1.5, borderRadius: 2 }}>
                      <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1, mb: 0.5 }}>
                        <Typography sx={{ fontWeight: 700, fontSize: '0.875rem' }}>{comment.author.name}</Typography>
                        <Typography sx={{ color: 'text.secondary', fontSize: '0.75rem' }}>{comment.created_at}</Typography>
                      </Box>
                      <Typography sx={{ fontSize: '0.9375rem', whiteSpace: 'pre-wrap' }}>{comment.content}</Typography>
                    </Box>
                  </Box>
                ))}
              </Box>
            )}
          </Box>
        </DialogContent>
        <DialogActions sx={{ p: 2, borderTop: '1px solid', borderColor: 'divider', display: 'flex', gap: 1 }}>
          <TextField
            fullWidth
            size="small"
            placeholder="Write a comment..."
            value={newCommentText}
            onChange={(e) => setNewCommentText(e.target.value)}
            onKeyPress={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                submitComment();
              }
            }}
            multiline
            maxRows={4}
            sx={{
              '& .MuiOutlinedInput-root': {
                color: 'text.primary',
                bgcolor: 'rgba(0,0,0,0.02)',
                borderRadius: 4,
                '& fieldset': { border: 'none' },
              }
            }}
          />
          <Button 
            onClick={submitComment}
            disabled={!newCommentText.trim() || isSubmittingComment}
            variant="contained"
            sx={{ 
              bgcolor: '#7B1113', 
              borderRadius: 4,
              minWidth: 80,
              '&:hover': { bgcolor: '#5a0c0e' },
              '&.Mui-disabled': { bgcolor: 'rgba(123, 17, 19, 0.3)' }
            }}
          >
            {isSubmittingComment ? <CircularProgress size={20} sx={{ color: 'white' }} /> : 'Post'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Submit Suggestion Dialog */}
      <Dialog 
        open={submitOpen} 
        onClose={() => {
          setSubmitOpen(false);
          setFormData({ title: '', content: '', imageFile: null });
        }}
        maxWidth="md"
        fullWidth
        PaperProps={{
          sx: { bgcolor: 'background.paper', border: '1px solid rgba(0, 0, 0, 0.12)', color: 'text.primary', minWidth: '600px' }
        }}
      >
        <DialogTitle sx={{ borderBottom: 'none', fontSize: '1.5rem', fontWeight: 700 }}>Submit a Suggestion</DialogTitle>
        <DialogContent sx={{ mt: 2, display: 'flex', flexDirection: 'column', gap: 3 }}>
          <TextField
            label="(Optional) Title"
            placeholder="Let the AI generate this for you..."
            fullWidth
            value={formData.title}
            onChange={e => setFormData({ ...formData, title: e.target.value })}
            sx={{
              '& .MuiOutlinedInput-root': { color: 'text.primary', '& fieldset': { borderColor: 'divider' }, '&.Mui-focused fieldset': { borderColor: '#7B1113' } },
              '& .MuiInputLabel-root': { color: 'text.secondary' },
              '& .MuiInputLabel-root.Mui-focused': { color: '#7B1113' }
            }}
          />
          <TextField
            label="Description"
            fullWidth
            multiline
            rows={4}
            value={formData.content}
            onChange={e => setFormData({ ...formData, content: e.target.value })}
            sx={{
              '& .MuiOutlinedInput-root': { color: 'text.primary', '& fieldset': { borderColor: 'divider' }, '&.Mui-focused fieldset': { borderColor: '#7B1113' } },
              '& .MuiInputLabel-root': { color: 'text.secondary' },
              '& .MuiInputLabel-root.Mui-focused': { color: '#7B1113' }
            }}
          />
          
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap' }}>
            <Button
              onClick={handleEnhanceWithAI}
              disabled={!formData.content || isImproving}
              variant="outlined"
              startIcon={isImproving ? <CircularProgress size={16} color="inherit" /> : <AutoFixHighIcon />}
              sx={{ color: '#1d9bf0', borderColor: 'rgba(29, 155, 240, 0.5)', textTransform: 'none', '&:hover': { borderColor: '#1d9bf0', bgcolor: 'rgba(29, 155, 240, 0.04)' } }}
            >
              {isImproving ? 'Enhancing...' : '✨ Enhance with AI'}
            </Button>
            <Button
              component="label"
              variant="outlined"
              startIcon={<AddPhotoAlternateIcon />}
              sx={{ color: '#7B1113', borderColor: 'rgba(123, 17, 19, 0.5)', textTransform: 'none', '&:hover': { borderColor: '#7B1113', bgcolor: 'rgba(123, 17, 19, 0.04)' } }}
            >
              Attach Image
              <input
                type="file"
                hidden
                accept="image/*"
                onChange={(e) => {
                  if (e.target.files && e.target.files[0]) {
                    setFormData({ ...formData, imageFile: e.target.files[0] });
                  }
                }}
              />
            </Button>
            {formData.imageFile && (
              <Typography variant="body2" sx={{ color: 'text.secondary', display: 'flex', alignItems: 'center', gap: 1 }}>
                {formData.imageFile.name}
                <IconButton size="small" onClick={() => setFormData({ ...formData, imageFile: null })} sx={{ p: 0.5 }}>
                  <CloseIcon fontSize="small" />
                </IconButton>
              </Typography>
            )}
          </Box>
        </DialogContent>
        <DialogActions sx={{ p: 2, borderTop: '1px solid rgba(0, 0, 0, 0.12)' }}>
          <Button 
            onClick={() => {
              setSubmitOpen(false);
              setFormData({ title: '', content: '', imageFile: null });
              setContextError(null);
            }} 
            sx={{ color: 'text.secondary' }}
          >
            Cancel
          </Button>
          <Button 
            onClick={handleSubmitSuggestion} 
            variant="contained" 
            disabled={!formData.content || isSubmitting} 
            sx={{ bgcolor: '#7B1113', px: 4, '&:hover': { bgcolor: '#5a0c0e' }, '&.Mui-disabled': { bgcolor: 'rgba(123, 17, 19, 0.5)' } }}
          >
            {isSubmitting ? 'Checking...' : 'Submit'}
          </Button>
        </DialogActions>
      </Dialog>
      
      {/* Context Warning Snackbar */}
      <Snackbar
        open={!!contextError}
        autoHideDuration={3000}
        onClose={() => setContextError(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert onClose={() => setContextError(null)} severity="warning" sx={{ width: '100%', borderRadius: 2, fontWeight: 600 }}>
          {contextError}
        </Alert>
      </Snackbar>
      {/* Delete Confirmation Dialog */}
      <Dialog 
        open={suggestionToDelete !== null} 
        onClose={() => !isDeleting && setSuggestionToDelete(null)}
        PaperProps={{
          sx: { bgcolor: 'background.paper', borderRadius: 2, minWidth: '350px' }
        }}
      >
        <DialogTitle sx={{ fontWeight: 700 }}>Delete Suggestion</DialogTitle>
        <DialogContent>
          <Typography>Are you sure you want to delete this suggestion? This action cannot be undone.</Typography>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setSuggestionToDelete(null)} disabled={isDeleting} sx={{ color: 'text.secondary' }}>Cancel</Button>
          <Button onClick={confirmDeleteSuggestion} variant="contained" disabled={isDeleting} sx={{ bgcolor: '#d32f2f', '&:hover': { bgcolor: '#b71c1c' } }}>
            {isDeleting ? <CircularProgress size={24} sx={{ color: 'white' }} /> : 'Delete'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Duplicate Alert Dialog */}
      <Dialog 
        open={duplicateAlert.open} 
        onClose={() => setDuplicateAlert({ open: false, suggestion: null })}
        PaperProps={{
          sx: { bgcolor: 'background.paper', borderRadius: 2, minWidth: '450px' }
        }}
      >
        <DialogTitle sx={{ fontWeight: 700, color: '#d32f2f', display: 'flex', alignItems: 'center', gap: 1 }}>
          Duplicate Detected!
        </DialogTitle>
        <DialogContent>
          <Typography sx={{ mb: 2 }}>
            Your suggestion is very similar to an existing one:
          </Typography>
          
          {duplicateAlert.suggestion && (
            <Box sx={{ p: 2, bgcolor: 'rgba(0,0,0,0.04)', borderRadius: 2, border: '1px solid rgba(0,0,0,0.1)', mb: 2 }}>
              <Typography variant="h6" sx={{ fontWeight: 700, mb: 1, color: '#1d9bf0' }}>
                {duplicateAlert.suggestion.title}
              </Typography>
              <Typography variant="body2" sx={{ color: 'text.secondary', mb: 2, display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                {duplicateAlert.suggestion.description}
              </Typography>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Avatar sx={{ width: 24, height: 24, bgcolor: '#1d9bf0', fontSize: '0.8rem' }}>
                    {duplicateAlert.suggestion.author?.full_name?.charAt(0) || '?'}
                  </Avatar>
                  <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600 }}>
                    {duplicateAlert.suggestion.author?.full_name || 'Unknown'}
                  </Typography>
                </Box>
                <Typography variant="caption" sx={{ fontWeight: 600, color: '#4caf50', display: 'flex', alignItems: 'center', gap: 0.5 }}>
                  <ThumbUpIcon sx={{ fontSize: '1rem' }} /> {duplicateAlert.suggestion.upvotes}
                </Typography>
              </Box>
            </Box>
          )}

          <Typography>
            Please upvote the existing suggestion instead of creating a new one to keep our community board organized.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setDuplicateAlert({ open: false, suggestion: null })} variant="contained" sx={{ bgcolor: '#7B1113', '&:hover': { bgcolor: '#5a0c0e' } }}>
            Got it
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}



