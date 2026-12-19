'use client';

import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import Accordion from '@mui/material/Accordion';
import AccordionSummary from '@mui/material/AccordionSummary';
import AccordionDetails from '@mui/material/AccordionDetails';
import Alert from '@mui/material/Alert';
import Chip from '@mui/material/Chip';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import ShieldIcon from '@mui/icons-material/Shield';
import FlagIcon from '@mui/icons-material/Flag';
import ReportProblemIcon from '@mui/icons-material/ReportProblem';
import CampaignIcon from '@mui/icons-material/Campaign';
import LightbulbIcon from '@mui/icons-material/Lightbulb';
import GavelIcon from '@mui/icons-material/Gavel';

interface Guideline {
  icon: typeof ShieldIcon;
  color: string;
  title: string;
  intro?: string;
  points: string[];
}

const guidelines: Guideline[] = [
  {
    icon: GavelIcon,
    color: '#7B1113',
    title: 'Principles',
    intro: 'Moderation exists to keep the barangay feed usable, not to control opinion.',
    points: [
      'Residents may criticise barangay services. Criticism is not a violation.',
      'Act on the content, never on who posted it.',
      'When a post sits on the line, leave it up and note it for discussion.',
      'Every action you take is attributable to you. Assume it will be reviewed.',
    ],
  },
  {
    icon: FlagIcon,
    color: '#f44336',
    title: 'When to flag content',
    intro: 'Flagging routes a post to the Flagged Content queue for a second look.',
    points: [
      'Personal attacks, slurs, or harassment aimed at a resident or official.',
      'Personal information posted without consent — addresses, numbers, ID photos.',
      'Content that is plainly false and could cause harm, such as fake health advisories.',
      'Commercial spam or repeated identical posts.',
      'Anything that appears to be a threat. Flag it and tell an administrator directly.',
    ],
  },
  {
    icon: ReportProblemIcon,
    color: '#FF9800',
    title: 'Handling concerns',
    points: [
      'Move a concern to Under Review once someone has actually picked it up.',
      'Mark it Resolved only when the resident could reasonably see the outcome.',
      'A concern that turns out to be a duplicate should point at the original rather than being closed silently.',
      'Urgent and High priority concerns should not sit untouched for more than a day.',
    ],
  },
  {
    icon: LightbulbIcon,
    color: '#4caf50',
    title: 'Handling suggestions',
    points: [
      'Let suggestions gather votes before judging them. Low interest is itself a signal.',
      'Merge near-duplicates so the vote count reflects real support.',
      'A suggestion outside barangay authority should be answered, not deleted.',
    ],
  },
  {
    icon: CampaignIcon,
    color: '#2196f3',
    title: 'Posting announcements',
    points: [
      'Announcements carry the barangay’s name. Check facts, dates, and venues before posting.',
      'Write in the language residents use. Filipino and English are both fine.',
      'Correct an error by editing the original, not by posting a second announcement.',
      'Pin sparingly — everything pinned makes nothing prominent.',
    ],
  },
];

export default function ModerationGuidelinesPage() {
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
        }}
      >
        <Typography variant="h6" sx={{ fontWeight: 700, fontSize: '1.25rem' }}>
          Moderation Guidelines
        </Typography>
      </Box>

      <Box sx={{ p: 2 }}>
        <Box sx={{ textAlign: 'center', py: 3, mb: 1 }}>
          <ShieldIcon sx={{ fontSize: 56, color: '#228B22', mb: 1 }} />
          <Typography sx={{ fontWeight: 700, fontSize: '1.25rem', mb: 0.5 }}>
            How we moderate
          </Typography>
          <Typography sx={{ color: 'text.secondary', fontSize: '0.9375rem' }}>
            The standards every moderator on Barangay U.P. Campus works to.
          </Typography>
        </Box>

        <Alert severity="info" sx={{ mb: 2, borderRadius: 2 }}>
          Moderator actions are recorded. If you are unsure whether something crosses a
          line, leave it up and raise it with an administrator.
        </Alert>

        {guidelines.map((guideline, index) => (
          <Accordion
            key={guideline.title}
            defaultExpanded={index === 0}
            sx={{
              mb: 1.5,
              borderRadius: '12px !important',
              border: '1px solid',
              borderColor: 'divider',
              '&:before': { display: 'none' },
              boxShadow: 'none',
            }}
          >
            <AccordionSummary
              expandIcon={<ExpandMoreIcon />}
              sx={{ '&:hover': { bgcolor: 'rgba(0,0,0,0.02)' } }}
            >
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                <Box
                  sx={{
                    width: 36,
                    height: 36,
                    borderRadius: '50%',
                    bgcolor: guideline.color + '20',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <guideline.icon sx={{ color: guideline.color, fontSize: 20 }} />
                </Box>
                <Typography sx={{ fontWeight: 700, fontSize: '0.9375rem' }}>
                  {guideline.title}
                </Typography>
              </Box>
            </AccordionSummary>
            <AccordionDetails sx={{ pt: 0 }}>
              {guideline.intro && (
                <Typography
                  sx={{ color: 'text.secondary', fontSize: '0.875rem', mb: 1.5, fontStyle: 'italic' }}
                >
                  {guideline.intro}
                </Typography>
              )}
              <Box component="ul" sx={{ pl: 2, m: 0 }}>
                {guideline.points.map((point) => (
                  <Box
                    component="li"
                    key={point}
                    sx={{ mb: 1, color: 'text.secondary', fontSize: '0.875rem', lineHeight: 1.6 }}
                  >
                    {point}
                  </Box>
                ))}
              </Box>
            </AccordionDetails>
          </Accordion>
        ))}

        <Box sx={{ mt: 3, textAlign: 'center' }}>
          <Chip
            label="Questions? Ask an administrator."
            size="small"
            sx={{ bgcolor: 'rgba(34, 139, 34, 0.12)', color: '#228B22', fontWeight: 600 }}
          />
        </Box>
      </Box>
    </Box>
  );
}
