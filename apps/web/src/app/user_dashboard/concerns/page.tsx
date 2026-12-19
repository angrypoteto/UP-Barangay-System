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
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';

/** Mirrors the concern_priority enum in the database. */
type ConcernPriority = 'Low' | 'Medium' | 'High' | 'Urgent';
/** Its lowercase counterpart, used for display lookups. */
type PriorityUi = 'low' | 'medium' | 'high' | 'urgent';

const categoryUrgencyMap: Record<string, ConcernPriority> = {
  'Infrastructure': 'Medium',
  'Peace & Order': 'High',
  'Sanitation': 'Medium',
  'Health': 'Urgent',
  'Social Services': 'Low',
  'Environment': 'Medium',
  'Others': 'Low',
};

import FormControl from '@mui/material/FormControl';
import InputLabel from '@mui/material/InputLabel';
import Select from '@mui/material/Select';
import MenuItem from '@mui/material/MenuItem';
import Menu from '@mui/material/Menu';
import CircularProgress from '@mui/material/CircularProgress';
import Snackbar from '@mui/material/Snackbar';
import Alert from '@mui/material/Alert';
import PostSkeleton from '@/components/dashboard/PostSkeleton';
import MoreHorizIcon from '@mui/icons-material/MoreHoriz';
import ChatBubbleOutlineIcon from '@mui/icons-material/ChatBubbleOutline';
import FiberManualRecordIcon from '@mui/icons-material/FiberManualRecord';
import AddIcon from '@mui/icons-material/Add';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import ReportProblemOutlinedIcon from '@mui/icons-material/ReportProblemOutlined';
import { createClient } from '@/lib/supabase/client';
import { dbStatusToUI, getPriorityColor, getPriorityLabel, getStatusColor, getStatusLabel } from '@/lib/utils/statusHelpers';
import { errorMessage } from '@/lib/utils/errors';
import { handleFromName, timeAgo } from '@/lib/utils/formatters';
import type { User } from '@supabase/supabase-js';
import { authorFrom, fetchPublicProfiles } from '@/lib/supabase/publicProfiles';
import { getSessionUser } from '@/lib/supabase/session';

// Helper to format relative time

interface ConcernPost {
  id: number;
  author: { name: string; handle: string; avatar: string | null };
  time: string;
  title: string;
  content: string;
  status: string;
  category: string;
  /** Lowercase display slug, as consumed by getPriorityColor. */
  priority: PriorityUi;
  replies: number;
  isMine: boolean;
  image_urls?: string[];
}

const toBase64 = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = error => reject(error);
  });
};

/** The near-duplicate the AI route reports back. */
interface DuplicateConcern {
  id: number;
  title: string;
  description: string;
  status: string;
  author?: { full_name?: string | null } | null;
}

export default function ConcernsPage() {
  const supabase = createClient();
  const [activeTab, setActiveTab] = useState(0);
  const [concerns, setConcerns] = useState<ConcernPost[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  
  const [anchorElMap, setAnchorElMap] = useState<Record<number, HTMLElement | null>>({});
  const [concernToDelete, setConcernToDelete] = useState<number | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // Submit dialog state
  const [submitDialogOpen, setSubmitDialogOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isAnalyzed, setIsAnalyzed] = useState(false);
  const [attachedImages, setAttachedImages] = useState<File[]>([]);
  const [formData, setFormData] = useState<{
    title: string;
    description: string;
    category: string;
    priority: ConcernPriority;
    summary: string;
  }>({
    title: '',
    description: '',
    category: 'Infrastructure',
    priority: 'Medium',
    summary: '',
  });
  const [duplicateAlert, setDuplicateAlert] = useState<{ open: boolean; concern: DuplicateConcern | null }>({ open: false, concern: null });
  const [contextError, setContextError] = useState<string | null>(null);

  const categories = [
    'Infrastructure',
    'Peace & Order',
    'Sanitation',
    'Health',
    'Social Services',
    'Environment',
    'Others',
  ];

  const fetchConcerns = useCallback(async () => {
    setIsLoading(true);
    const user = await getSessionUser();
    setCurrentUser(user);

    const { data, error } = await supabase
      .from('concerns')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      console.error("Error fetching concerns:", error);
    }

    const submitters = await fetchPublicProfiles(
      supabase,
      (data || []).map((c) => c.submitter_id)
    );

    const mapped: ConcernPost[] = (data || []).map((c) => {
      const submitter = authorFrom(submitters, c.submitter_id, 'Unknown');
      return {
      id: c.id,
      author: {
        name: submitter.full_name,
        handle: `@${handleFromName(submitter.full_name)}`,
        avatar: submitter.avatar_url,
      },
      time: timeAgo(c.created_at),
      title: c.title,
      content: c.description,
      status: dbStatusToUI(c.status),
      category: c.category,
      priority: (c.priority?.toLowerCase() as PriorityUi) || 'medium',
      replies: 0,
      isMine: user ? c.submitter_id === user.id : false,
      image_urls: c.image_urls ?? [],
      };
    });

    setConcerns(mapped);
    setIsLoading(false);
  }, [supabase]);

  useEffect(() => {
    fetchConcerns();
  }, [fetchConcerns]);

  const handleTabChange = (_event: React.SyntheticEvent, newValue: number) => {
    setActiveTab(newValue);
  };

  const handleOpenSubmit = () => setSubmitDialogOpen(true);
  const handleCloseSubmit = () => {
    setSubmitDialogOpen(false);
    setIsAnalyzed(false);
    setIsAnalyzing(false);
    setAttachedImages([]);
    setFormData({ title: '', description: '', category: 'Infrastructure', priority: 'Medium', summary: '' });
  };

  const handleAnalyze = async () => {
    if (!formData.title || !formData.description) return;
    setIsAnalyzing(true);
    setContextError(null);
    try {
      const response = await fetch('/api/analyze-concern', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: formData.title,
          description: formData.description,
          images: await Promise.all(attachedImages.map(toBase64))
        })
      });
      if (response.ok) {
        const data = await response.json();
        
        if (data.isDuplicate) {
          setDuplicateAlert({ open: true, concern: data.existingConcern });
          setIsAnalyzing(false);
          return;
        }

        if (data.isNonsense) {
          setContextError("Cannot submit: Input is nonsense. Please describe a real concern.");
          setIsAnalyzing(false);
          return;
        }
        
        if (data.needsMoreContext) {
          setContextError(data.contextFeedback || "Your concern is too vague. Please add more specific details.");
          setIsAnalyzing(false);
          return;
        }

        setFormData(prev => ({
          ...prev,
          category: data.category,
          priority: data.priority,
          summary: data.summary || ''
        }));
        setIsAnalyzed(true);
      } else {
        const err = await response.json();
        alert(`Error analyzing concern: ${err.error}${err.details ? '\n\nDetails: ' + err.details : ''}`);
      }
    } catch (e) {
      console.error(e);
      alert('Error analyzing concern: ' + errorMessage(e));
    }
    setIsAnalyzing(false);
  };
  
  const handleCategoryChange = (newCategory: string) => {
    setFormData(prev => ({
      ...prev,
      category: newCategory,
      priority: categoryUrgencyMap[newCategory] || 'Medium'
    }));
  };

  const handleSubmit = async () => {
    if (!formData.title || !formData.description) return;
    
    setIsSubmitting(true);
    const user = await getSessionUser();
    
    if (user) {
      const imageUrls: string[] = [];
      for (const file of attachedImages) {
        const uploadFormData = new FormData();
        uploadFormData.append('file', file);
        
        try {
          const uploadRes = await fetch('/api/upload', {
            method: 'POST',
            body: uploadFormData
          });
          if (uploadRes.ok) {
            const uploadData = await uploadRes.json();
            imageUrls.push(uploadData.url);
          }
        } catch (e) {
          console.error("Upload failed", e);
        }
      }

      const finalDescription = formData.summary 
        ? `${formData.description}\n\n**AI Analysis Summary:**\n${formData.summary}`
        : formData.description;

      const { error } = await supabase.from('concerns').insert({
        title: formData.title,
        description: finalDescription,
        category: formData.category,
        priority: formData.priority,
        status: 'Submitted',
        submitter_id: user.id,
        image_urls: imageUrls,
      });

      if (!error) {
        handleCloseSubmit();
        fetchConcerns(); // Refresh the list
        window.dispatchEvent(new CustomEvent('refreshSidebar'));
      } else {
        alert("Error submitting concern: " + error.message);
      }
    }
    setIsSubmitting(false);
  };

  const handleMenuClick = (event: React.MouseEvent<HTMLElement>, concernId: number) => {
    setAnchorElMap(prev => ({ ...prev, [concernId]: event.currentTarget }));
  };

  const handleMenuClose = (concernId: number) => {
    setAnchorElMap(prev => ({ ...prev, [concernId]: null }));
  };

  const handleDeleteConcern = (concernId: number) => {
    handleMenuClose(concernId);
    setConcernToDelete(concernId);
  };

  const confirmDeleteConcern = async () => {
    if (!concernToDelete) return;
    setIsDeleting(true);
    
    const { error } = await supabase
      .from('concerns')
      .delete()
      .eq('id', concernToDelete);
      
    if (error) {
      console.error("Error deleting concern:", error);
      alert("Failed to delete concern: " + error.message);
    } else {
      setConcerns(prev => prev.filter(c => c.id !== concernToDelete));
    }
    
    setIsDeleting(false);
    setConcernToDelete(null);
  };

  const handleReportConcern = (concernId: number) => {
    handleMenuClose(concernId);
    alert('This concern has been reported to the administrators.');
  };

  const filteredConcerns = concerns.filter((concern) => {
    if (activeTab === 0) return true;
    if (activeTab === 1) return concern.isMine;
    if (activeTab === 2) return concern.status === 'open';
    if (activeTab === 3) return concern.status === 'in_progress';
    if (activeTab === 4) return concern.status === 'resolved';
    return true;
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
              Concerns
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
                fontSize: '0.8125rem',
                py: 1.5,
                minHeight: 48,
                minWidth: 0,
                px: 1,
                '&.Mui-selected': {
                  color: 'text.primary',
                  fontWeight: 700,
                },
                '&:hover': {
                  bgcolor: 'rgba(0, 0, 0, 0.04)',
                },
              },
              '& .MuiTabs-indicator': {
                bgcolor: '#7B1113',
                height: 4,
                borderRadius: '4px 4px 0 0',
              },
              borderBottom: '1px solid',
              borderColor: 'divider',
            }}
          >
            <Tab label="All" />
            <Tab label="My Concerns" />
            <Tab label="Open" />
            <Tab label="In Progress" />
            <Tab label="Resolved" />
          </Tabs>
        </Box>

        {/* Report Concern Button */}
        <Box sx={{ p: 2, borderBottom: '1px solid', borderColor: 'divider' }}>
          <Button
            fullWidth
            variant="contained"
            startIcon={<AddIcon />}
            onClick={handleOpenSubmit}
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
            Report a Concern
          </Button>
        </Box>

        {/* Concerns Feed */}
        {isLoading ? (
          <PostSkeleton count={3} />
        ) : filteredConcerns.length === 0 ? (
          <Box sx={{ textAlign: 'center', py: 8 }}>
            <Typography sx={{ color: 'text.primary', fontSize: '1.25rem', fontWeight: 700, mb: 1 }}>
              No concerns found
            </Typography>
            <Typography sx={{ color: 'text.secondary', fontSize: '0.9375rem' }}>
              There are no concerns in this category yet.
            </Typography>
          </Box>
        ) : (
          filteredConcerns.map((concern) => {
            const statusColorObj = getStatusColor(concern.status.toLowerCase());
            return (
              <Box
                key={concern.id}
                sx={{
                  p: 2,
                  borderBottom: '1px solid',
                  borderColor: 'divider',
                  cursor: 'pointer',
                  transition: 'background-color 0.2s',
                  '&:hover': {
                    bgcolor: 'rgba(0, 0, 0, 0.02)',
                  },
                }}
              >
                <Box sx={{ display: 'flex', gap: 1.5 }}>
                  <Avatar sx={{ width: 40, height: 40, bgcolor: 'text.primary', color: 'text.primary', fontWeight: 700 }}>
                    {concern.author.name[0]}
                  </Avatar>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Box sx={{ display: 'flex', alignItems: 'center', mb: 0.5 }}>
                      <Typography sx={{ fontWeight: 700, fontSize: '0.9375rem', color: 'text.primary', mr: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {concern.author.name}
                      </Typography>
                      {concern.isMine && (
                        <Box sx={{ bgcolor: 'rgba(0, 0, 0, 0.04)', color: 'text.secondary', px: 0.75, py: 0.25, borderRadius: 1, fontSize: '0.6875rem', fontWeight: 600, mr: 1 }}>
                          You
                        </Box>
                      )}
                      <Typography sx={{ color: 'text.secondary', fontSize: '0.9375rem', mr: 1, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {concern.author.handle}
                      </Typography>
                      <Typography sx={{ color: 'text.secondary', fontSize: '0.9375rem' }}>·</Typography>
                      <Typography sx={{ color: 'text.secondary', fontSize: '0.9375rem', ml: 1 }}>
                        {concern.time}
                      </Typography>
                      <Box sx={{ flex: 1 }} />
                      <IconButton
                        size="small"
                        onClick={(e) => handleMenuClick(e, concern.id)}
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
                        anchorEl={anchorElMap[concern.id]}
                        open={Boolean(anchorElMap[concern.id])}
                        onClose={() => handleMenuClose(concern.id)}
                        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
                        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
                        PaperProps={{ elevation: 3, sx: { borderRadius: 2, minWidth: 150 } }}
                      >
                        {concern.isMine ? (
                          concern.status === 'open' ? (
                            <MenuItem onClick={() => handleDeleteConcern(concern.id)} sx={{ color: '#d32f2f' }}>
                              <DeleteOutlineIcon sx={{ mr: 1, fontSize: 20 }} />
                              Delete Concern
                            </MenuItem>
                          ) : (
                            <MenuItem disabled>
                              <Typography variant="body2" color="text.secondary">Cannot delete while processing or resolved</Typography>
                            </MenuItem>
                          )
                        ) : (
                          <MenuItem onClick={() => handleReportConcern(concern.id)}>
                            <ReportProblemOutlinedIcon sx={{ mr: 1, fontSize: 20 }} />
                            Report Concern
                          </MenuItem>
                        )}
                      </Menu>
                    </Box>

                    {/* Title */}
                    <Typography sx={{ fontWeight: 700, fontSize: '1rem', color: 'text.primary', mb: 0.5 }}>
                      {concern.title}
                    </Typography>

                    {/* Content */}
                    <Typography sx={{ fontSize: '0.9375rem', color: 'text.primary', lineHeight: 1.5, mb: 1.5, whiteSpace: 'pre-wrap' }}>
                      {concern.content.includes('**AI Analysis Summary:**') ? (
                        <>
                          {concern.content.split('**AI Analysis Summary:**')[0].trim()}
                          <br /><br />
                          <strong>AI Analysis Summary:</strong>
                          <br />
                          <span style={{ fontStyle: 'italic', color: 'rgba(0,0,0,0.7)' }}>
                            {concern.content.split('**AI Analysis Summary:**')[1].trim()}
                          </span>
                        </>
                      ) : (
                        concern.content
                      )}
                    </Typography>

                    {/* Images */}
                    {concern.image_urls && concern.image_urls.length > 0 && (
                      <Box sx={{ display: 'flex', gap: 1, mb: 2, overflowX: 'auto', pb: 1 }}>
                        {concern.image_urls.map((url, i) => (
                          <Box
                            key={i}
                            component="img"
                            src={url}
                            alt={`Attachment ${i + 1}`}
                            sx={{
                              height: 160,
                              borderRadius: 2,
                              objectFit: 'cover',
                              border: '1px solid',
                              borderColor: 'divider'
                            }}
                          />
                        ))}
                      </Box>
                    )}

                    {/* Tags */}
                    <Box sx={{ display: 'flex', gap: 1, mb: 2, flexWrap: 'wrap' }}>
                      {/* Status Tag */}
                      <Chip 
                        label={getStatusLabel(concern.status)} 
                        size="small" 
                        icon={<FiberManualRecordIcon sx={{ fontSize: '10px !important' }} />}
                        sx={{ 
                          bgcolor: statusColorObj.bg, 
                          color: statusColorObj.text,
                          fontWeight: 600,
                          border: `1px solid ${statusColorObj.text}30`,
                          '& .MuiChip-icon': { color: statusColorObj.text }
                        }} 
                      />
                      {/* Priority Tag */}
                      <Chip 
                        label={getPriorityLabel(concern.priority)} 
                        size="small" 
                        sx={{ 
                          bgcolor: getPriorityColor(concern.priority?.toLowerCase() || "").bg, 
                          color: getPriorityColor(concern.priority?.toLowerCase() || "").text,
                          fontWeight: 600,
                          border: `1px solid ${getPriorityColor(concern.priority?.toLowerCase() || "").text}30`,
                        }} 
                      />
                      {/* Category Tag */}
                      <Chip 
                        label={concern.category} 
                        size="small" 
                        variant="outlined"
                        sx={{ 
                          borderColor: 'divider',
                          color: 'text.secondary',
                          fontWeight: 500,
                        }} 
                      />
                    </Box>

                    {/* Actions */}
                    <Box sx={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                      <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5, color: 'text.secondary', '&:hover': { color: '#1d9bf0' } }}>
                        <IconButton size="small" color="inherit">
                          <ChatBubbleOutlineIcon fontSize="small" />
                        </IconButton>
                        <Typography sx={{ fontSize: '0.8125rem' }}>{concern.replies}</Typography>
                      </Box>
                    </Box>
                  </Box>
                </Box>
              </Box>
            );
          })
        )}

      {/* Submit Dialog */}
      <Dialog 
        open={submitDialogOpen} 
        onClose={handleCloseSubmit}
        fullWidth
        maxWidth="sm"
        PaperProps={{
          sx: { bgcolor: 'background.paper', border: '1px solid', borderColor: 'divider', color: 'text.primary' }
        }}
      >
        <DialogTitle sx={{ borderBottom: 'none' }}>Report a Concern</DialogTitle>
        <DialogContent sx={{ mt: 2 }}>
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 3, pt: 1 }}>
            <TextField
              label="Title"
              fullWidth
              required
              value={formData.title}
              onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value }))}
              sx={{
                '& .MuiOutlinedInput-root': {
                  color: 'text.primary',
                  '& fieldset': { borderColor: 'divider' },
                  '&:hover fieldset': { borderColor: 'text.secondary' },
                  '&.Mui-focused fieldset': { borderColor: '#7B1113' },
                },
                '& .MuiInputLabel-root': { color: 'text.secondary' },
                '& .MuiInputLabel-root.Mui-focused': { color: '#7B1113' },
              }}
            />
            
            <TextField
              label="Description"
              fullWidth
              required
              multiline
              rows={4}
              value={formData.description}
              onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
              placeholder="Please describe the issue in detail..."
              sx={{
                '& .MuiOutlinedInput-root': {
                  color: 'text.primary',
                  '& fieldset': { borderColor: 'divider' },
                  '&:hover fieldset': { borderColor: 'text.secondary' },
                  '&.Mui-focused fieldset': { borderColor: '#7B1113' },
                },
                '& .MuiInputLabel-root': { color: 'text.secondary' },
                '& .MuiInputLabel-root.Mui-focused': { color: '#7B1113' },
              }}
            />

            <Box sx={{ mt: 2 }}>
              <input
                type="file"
                accept="image/*"
                multiple
                id="concern-image-upload"
                style={{ display: 'none' }}
                onChange={(e) => {
                  if (e.target.files) {
                    setAttachedImages(prev => [...prev, ...Array.from(e.target.files!)]);
                  }
                }}
              />
              <label htmlFor="concern-image-upload">
                <Button variant="outlined" component="span" size="small" sx={{ color: '#7B1113', borderColor: 'rgba(123, 17, 19, 0.5)', '&:hover': { borderColor: '#7B1113', bgcolor: 'rgba(123, 17, 19, 0.04)' }, textTransform: 'none', mb: 2 }}>
                  Add Photos
                </Button>
              </label>
              
              {attachedImages.length > 0 && (
                <Box sx={{ display: 'flex', gap: 2, flexWrap: 'wrap', mb: 2 }}>
                  {attachedImages.map((file, i) => (
                    <Box key={i} sx={{ position: 'relative' }}>
                      <Box component="img" src={URL.createObjectURL(file)} alt="preview" sx={{ width: 80, height: 80, borderRadius: 1, objectFit: 'cover', border: '1px solid', borderColor: 'divider' }} />
                      <Box
                        onClick={() => setAttachedImages(prev => prev.filter((_, index) => index !== i))}
                        sx={{ position: 'absolute', top: -8, right: -8, bgcolor: 'rgba(0,0,0,0.6)', color: 'white', width: 20, height: 20, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', fontSize: 12, '&:hover': { bgcolor: 'red' } }}
                      >
                        ×
                      </Box>
                    </Box>
                  ))}
                </Box>
              )}
            </Box>

            {isAnalyzed && (
              <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                <Box sx={{ display: 'flex', gap: 2, alignItems: 'center', p: 2, bgcolor: 'rgba(0,0,0,0.02)', borderRadius: 2, border: '1px solid', borderColor: 'divider' }}>
                  <FormControl fullWidth size="small">
                    <InputLabel sx={{ color: 'text.secondary', '&.Mui-focused': { color: '#7B1113' } }}>AI Suggested Category</InputLabel>
                    <Select
                      value={formData.category}
                      label="AI Suggested Category"
                      onChange={(e) => handleCategoryChange(e.target.value as string)}
                      sx={{
                        color: 'text.primary',
                        '& .MuiOutlinedInput-notchedOutline': { borderColor: 'divider' },
                        '&:hover .MuiOutlinedInput-notchedOutline': { borderColor: 'text.secondary' },
                        '&.Mui-focused .MuiOutlinedInput-notchedOutline': { borderColor: '#7B1113' },
                        '& .MuiSvgIcon-root': { color: 'text.secondary' },
                      }}
                    >
                      {categories.map((cat) => (
                        <MenuItem key={cat} value={cat} sx={{ color: 'text.primary' }}>
                          {cat}
                        </MenuItem>
                      ))}
                    </Select>
                  </FormControl>
                  
                  <Box sx={{ flex: 1 }}>
                    <Typography variant="caption" color="text.secondary">Determined Urgency:</Typography>
                    <Box>
                      <Chip 
                        label={getPriorityLabel(formData.priority)} 
                        size="small" 
                        sx={{ 
                          bgcolor: getPriorityColor(formData.priority?.toLowerCase() || "").bg, 
                          color: getPriorityColor(formData.priority?.toLowerCase() || "").text,
                          fontWeight: 600,
                          border: `1px solid ${getPriorityColor(formData.priority?.toLowerCase() || "").text}30`,
                        }} 
                      />
                    </Box>
                  </Box>
                </Box>
                
                {formData.summary && (
                  <Box sx={{ p: 2, bgcolor: 'rgba(0,0,0,0.02)', borderRadius: 2, border: '1px solid', borderColor: 'divider' }}>
                    <Typography variant="caption" color="text.secondary" fontWeight="bold">AI Analysis Summary:</Typography>
                    <Typography variant="body2" color="text.primary" sx={{ mt: 0.5 }}>{formData.summary}</Typography>
                  </Box>
                )}
              </Box>
            )}
          </Box>
        </DialogContent>
        <DialogActions sx={{ borderTop: '1px solid', borderColor: 'divider', p: 2 }}>
          <Button onClick={handleCloseSubmit} sx={{ color: 'text.secondary', textTransform: 'none' }}>
            Cancel
          </Button>
          {!isAnalyzed ? (
            <Button 
              onClick={handleAnalyze}
              disabled={!formData.title || !formData.description || isAnalyzing}
              variant="contained"
              sx={{ 
                bgcolor: '#7B1113', 
                '&:hover': { bgcolor: '#5a0c0e' },
                '&.Mui-disabled': { bgcolor: 'rgba(123, 17, 19, 0.3)', color: 'rgba(255,255,255,0.3)' },
                textTransform: 'none'
              }}
            >
              {isAnalyzing ? <CircularProgress size={24} sx={{ color: 'white' }} /> : 'Analyze Concern'}
            </Button>
          ) : (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 2 }}>
              {formData.priority?.toLowerCase() === 'low' && (
                <Typography variant="caption" sx={{ color: '#d32f2f', fontWeight: 600 }}>
                  Cannot submit: Determined urgency is too low.
                </Typography>
              )}
              <Button 
                onClick={handleSubmit}
                disabled={isSubmitting || formData.priority?.toLowerCase() === 'low'}
                variant="contained"
                sx={{ 
                  bgcolor: '#7B1113', 
                  '&:hover': { bgcolor: '#5a0c0e' },
                  '&.Mui-disabled': { bgcolor: 'rgba(123, 17, 19, 0.3)', color: 'rgba(255,255,255,0.3)' },
                  textTransform: 'none'
                }}
              >
                {isSubmitting ? <CircularProgress size={24} sx={{ color: 'white' }} /> : 'Submit Concern'}
              </Button>
            </Box>
          )}
        </DialogActions>
      </Dialog>

      {/* Delete Confirmation Dialog */}
      <Dialog 
        open={concernToDelete !== null} 
        onClose={() => !isDeleting && setConcernToDelete(null)}
        PaperProps={{
          sx: { bgcolor: 'background.paper', border: '1px solid', borderColor: 'divider', color: 'text.primary', minWidth: '400px' }
        }}
      >
        <DialogTitle sx={{ borderBottom: 'none' }}>Delete Concern</DialogTitle>
        <DialogContent sx={{ mt: 2 }}>
          <Typography sx={{ color: 'text.secondary' }}>
            Are you sure you want to delete this concern? This action cannot be undone.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ p: 2, borderTop: '1px solid', borderColor: 'divider' }}>
          <Button onClick={() => setConcernToDelete(null)} disabled={isDeleting} sx={{ color: 'text.secondary' }}>Cancel</Button>
          <Button onClick={confirmDeleteConcern} variant="contained" disabled={isDeleting} sx={{ bgcolor: '#d32f2f', '&:hover': { bgcolor: '#b71c1c' } }}>
            {isDeleting ? <CircularProgress size={24} sx={{ color: 'white' }} /> : 'Delete'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Duplicate Alert Dialog */}
      <Dialog 
        open={duplicateAlert.open} 
        onClose={() => setDuplicateAlert({ open: false, concern: null })}
        PaperProps={{
          sx: { bgcolor: 'background.paper', borderRadius: 2, minWidth: '450px' }
        }}
      >
        <DialogTitle sx={{ fontWeight: 700, color: '#d32f2f', display: 'flex', alignItems: 'center', gap: 1 }}>
          Duplicate Detected!
        </DialogTitle>
        <DialogContent>
          <Typography sx={{ mb: 2 }}>
            Your concern is very similar to an existing one:
          </Typography>
          
          {duplicateAlert.concern && (
            <Box sx={{ p: 2, bgcolor: 'rgba(0,0,0,0.04)', borderRadius: 2, border: '1px solid rgba(0,0,0,0.1)', mb: 2 }}>
              <Typography variant="h6" sx={{ fontWeight: 700, mb: 1, color: '#1d9bf0' }}>
                {duplicateAlert.concern.title}
              </Typography>
              <Typography variant="body2" sx={{ color: 'text.secondary', mb: 2, display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>
                {duplicateAlert.concern.description}
              </Typography>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                  <Avatar sx={{ width: 24, height: 24, bgcolor: '#1d9bf0', fontSize: '0.8rem' }}>
                    {duplicateAlert.concern.author?.full_name?.charAt(0) || '?'}
                  </Avatar>
                  <Typography variant="caption" sx={{ color: 'text.secondary', fontWeight: 600 }}>
                    {duplicateAlert.concern.author?.full_name || 'Unknown'}
                  </Typography>
                </Box>
                <Typography variant="caption" sx={{ fontWeight: 600, color: '#7B1113' }}>
                  {duplicateAlert.concern.status}
                </Typography>
              </Box>
            </Box>
          )}

          <Typography>
            Please check the existing concern to see its updates, instead of creating a duplicate.
          </Typography>
        </DialogContent>
        <DialogActions sx={{ p: 2 }}>
          <Button onClick={() => setDuplicateAlert({ open: false, concern: null })} variant="contained" sx={{ bgcolor: '#7B1113', '&:hover': { bgcolor: '#5a0c0e' } }}>
            Got it
          </Button>
        </DialogActions>
      </Dialog>
      
      <Snackbar
        open={!!contextError}
        autoHideDuration={6000}
        onClose={() => setContextError(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <Alert onClose={() => setContextError(null)} severity="warning" sx={{ width: '100%', borderRadius: 2, fontWeight: 600 }}>
          {contextError}
        </Alert>
      </Snackbar>
    </Box>
  );
}



