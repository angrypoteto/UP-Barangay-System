'use client';

import { useCallback, useEffect, useState } from 'react';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Chip from '@mui/material/Chip';
import CircularProgress from '@mui/material/CircularProgress';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogActions from '@mui/material/DialogActions';
import TextField from '@mui/material/TextField';
import Switch from '@mui/material/Switch';
import IconButton from '@mui/material/IconButton';
import Snackbar from '@mui/material/Snackbar';
import Tooltip from '@mui/material/Tooltip';
import AddIcon from '@mui/icons-material/Add';
import EditIcon from '@mui/icons-material/Edit';
import CategoryIcon from '@mui/icons-material/Category';
import { createClient } from '@/lib/supabase/client';
import type { Database } from '@barangay/shared';

const supabase = createClient();

type CategoryRow = Database['public']['Tables']['concern_categories']['Row'];

interface CategoryForm {
  name: string;
  description: string;
  is_active: boolean;
}

const EMPTY_FORM: CategoryForm = { name: '', description: '', is_active: true };

export default function AdminCategoriesPage() {
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<CategoryRow | null>(null);
  const [form, setForm] = useState<CategoryForm>(EMPTY_FORM);
  const [isSaving, setIsSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [snackbar, setSnackbar] = useState<{ open: boolean; msg: string }>({
    open: false,
    msg: '',
  });

  const loadCategories = useCallback(async () => {
    setIsLoading(true);
    setLoadError(null);

    const { data, error } = await supabase
      .from('concern_categories')
      .select('*')
      .order('name', { ascending: true });

    if (error) {
      setLoadError('Could not load categories. Please try again.');
      setIsLoading(false);
      return;
    }

    setCategories(data ?? []);
    setIsLoading(false);
  }, []);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  function openCreate() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setDialogOpen(true);
  }

  function openEdit(category: CategoryRow) {
    setEditing(category);
    setForm({
      name: category.name,
      description: category.description ?? '',
      is_active: category.is_active,
    });
    setFormError(null);
    setDialogOpen(true);
  }

  async function handleSave() {
    const name = form.name.trim();

    if (!name) {
      setFormError('A category needs a name.');
      return;
    }

    // Categories are chosen by name on the concern form, so a duplicate would
    // be indistinguishable to residents.
    const clash = categories.some(
      (c) => c.name.toLowerCase() === name.toLowerCase() && c.id !== editing?.id
    );
    if (clash) {
      setFormError('A category with that name already exists.');
      return;
    }

    setIsSaving(true);
    setFormError(null);

    const payload = {
      name,
      description: form.description.trim() || null,
      is_active: form.is_active,
    };

    const { error } = editing
      ? await supabase.from('concern_categories').update(payload).eq('id', editing.id)
      : await supabase.from('concern_categories').insert(payload);

    setIsSaving(false);

    if (error) {
      setFormError(error.message);
      return;
    }

    setDialogOpen(false);
    setSnackbar({ open: true, msg: editing ? 'Category updated.' : 'Category added.' });
    loadCategories();
  }

  async function toggleActive(category: CategoryRow) {
    const { error } = await supabase
      .from('concern_categories')
      .update({ is_active: !category.is_active })
      .eq('id', category.id);

    if (error) {
      setSnackbar({ open: true, msg: 'Could not change that category.' });
      return;
    }

    setSnackbar({
      open: true,
      msg: category.is_active ? 'Category hidden from residents.' : 'Category is live again.',
    });
    loadCategories();
  }

  const activeCount = categories.filter((c) => c.is_active).length;

  return (
    <Box sx={{ minHeight: '100vh' }}>
      <Box
        sx={{
          position: 'sticky',
          top: 0,
          bgcolor: 'rgba(250,250,250,0.85)',
          backdropFilter: 'blur(12px)',
          zIndex: 10,
          px: 2,
          py: 1.5,
          borderBottom: 1,
          borderColor: 'divider',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 2,
        }}
      >
        <Box>
          <Typography variant="h6" sx={{ fontWeight: 700, fontSize: '1.25rem' }}>
            Concern Categories
          </Typography>
          <Typography sx={{ color: 'text.secondary', fontSize: '0.8125rem' }}>
            {activeCount} of {categories.length} shown to residents
          </Typography>
        </Box>

        <Button
          variant="contained"
          startIcon={<AddIcon />}
          onClick={openCreate}
          sx={{
            textTransform: 'none',
            fontWeight: 600,
            bgcolor: '#7B1113',
            '&:hover': { bgcolor: '#5e0d0f' },
          }}
        >
          Add category
        </Button>
      </Box>

      {loadError && (
        <Box sx={{ p: 3 }}>
          <Alert
            severity="error"
            action={
              <Button color="inherit" size="small" onClick={loadCategories}>
                Retry
              </Button>
            }
          >
            {loadError}
          </Alert>
        </Box>
      )}

      {isLoading && !loadError && (
        <Box sx={{ display: 'flex', justifyContent: 'center', p: 6 }}>
          <CircularProgress size={28} />
        </Box>
      )}

      {!isLoading && !loadError && categories.length === 0 && (
        <Box sx={{ p: 6, textAlign: 'center' }}>
          <CategoryIcon sx={{ fontSize: 48, color: 'text.disabled', mb: 1 }} />
          <Typography sx={{ color: 'text.secondary' }}>
            No categories yet. Add one so residents can classify their concerns.
          </Typography>
        </Box>
      )}

      {!isLoading &&
        !loadError &&
        categories.map((category) => (
          <Box
            key={category.id}
            sx={{
              display: 'flex',
              alignItems: 'center',
              gap: 1.5,
              p: 2,
              borderBottom: 1,
              borderColor: 'divider',
              opacity: category.is_active ? 1 : 0.6,
              '&:hover': { bgcolor: 'rgba(0,0,0,0.02)' },
            }}
          >
            <Box
              sx={{
                width: 36,
                height: 36,
                flexShrink: 0,
                borderRadius: '50%',
                bgcolor: 'rgba(123, 17, 19, 0.12)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <CategoryIcon sx={{ color: '#7B1113', fontSize: 20 }} />
            </Box>

            <Box sx={{ minWidth: 0, flex: 1 }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
                <Typography sx={{ fontWeight: 600, fontSize: '0.9375rem' }}>
                  {category.name}
                </Typography>
                {!category.is_active && (
                  <Chip
                    label="Hidden"
                    size="small"
                    sx={{
                      height: 20,
                      fontSize: '0.6875rem',
                      fontWeight: 600,
                      bgcolor: 'rgba(113, 118, 123, 0.15)',
                      color: '#71767b',
                    }}
                  />
                )}
              </Box>
              <Typography sx={{ color: 'text.secondary', fontSize: '0.875rem', mt: 0.25 }}>
                {category.description || 'No description'}
              </Typography>
            </Box>

            <Tooltip title={category.is_active ? 'Hide from residents' : 'Show to residents'}>
              <Switch
                checked={category.is_active}
                onChange={() => toggleActive(category)}
                size="small"
              />
            </Tooltip>

            <Tooltip title="Edit">
              <IconButton size="small" onClick={() => openEdit(category)}>
                <EditIcon fontSize="small" />
              </IconButton>
            </Tooltip>
          </Box>
        ))}

      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} fullWidth maxWidth="sm">
        <DialogTitle sx={{ fontWeight: 700 }}>
          {editing ? 'Edit category' : 'Add category'}
        </DialogTitle>
        <DialogContent>
          {formError && (
            <Alert severity="error" sx={{ mb: 2 }}>
              {formError}
            </Alert>
          )}

          <TextField
            label="Name"
            fullWidth
            size="small"
            value={form.name}
            onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
            sx={{ mb: 2, mt: 1 }}
          />

          <TextField
            label="Description"
            fullWidth
            multiline
            rows={3}
            size="small"
            value={form.description}
            onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
            placeholder="What kinds of concern belong here?"
            sx={{ mb: 1 }}
          />

          <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
            <Switch
              checked={form.is_active}
              onChange={(e) => setForm((prev) => ({ ...prev, is_active: e.target.checked }))}
              size="small"
            />
            <Typography sx={{ fontSize: '0.875rem', color: 'text.secondary' }}>
              Show this category to residents
            </Typography>
          </Box>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setDialogOpen(false)} sx={{ textTransform: 'none' }}>
            Cancel
          </Button>
          <Button
            variant="contained"
            onClick={handleSave}
            disabled={isSaving}
            sx={{
              textTransform: 'none',
              fontWeight: 600,
              bgcolor: '#7B1113',
              '&:hover': { bgcolor: '#5e0d0f' },
            }}
          >
            {isSaving ? 'Saving…' : editing ? 'Save changes' : 'Add category'}
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={snackbar.open}
        autoHideDuration={4000}
        onClose={() => setSnackbar({ open: false, msg: '' })}
        message={snackbar.msg}
      />
    </Box>
  );
}
