'use client';

import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import Accordion from '@mui/material/Accordion';
import AccordionSummary from '@mui/material/AccordionSummary';
import AccordionDetails from '@mui/material/AccordionDetails';
import ExpandMoreIcon from '@mui/icons-material/ExpandMore';
import HelpOutlineIcon from '@mui/icons-material/HelpOutline';
import HomeIcon from '@mui/icons-material/Home';
import CampaignIcon from '@mui/icons-material/Campaign';
import ReportProblemIcon from '@mui/icons-material/ReportProblem';
import LightbulbIcon from '@mui/icons-material/Lightbulb';
import PersonIcon from '@mui/icons-material/Person';
import NotificationsIcon from '@mui/icons-material/Notifications';

const guides = [
  {
    icon: HomeIcon,
    color: '#7B1113',
    title: 'Using the Home Feed',
    steps: [
      'The Home page is your central hub where you can see all community posts and announcements.',
      'Create a new post by typing in the "What\'s on your mind?" box at the top.',
      'Like posts by clicking the heart icon, and comment by clicking the chat bubble.',
      'Posts are sorted by most recent by default.',
    ],
  },
  {
    icon: CampaignIcon,
    color: '#FF9800',
    title: 'Viewing Announcements',
    steps: [
      'Navigate to the Announcements page from the sidebar.',
      'All official barangay announcements will appear here.',
      'Important announcements are pinned at the top.',
      'Click on an announcement to read the full details and any attached images.',
    ],
  },
  {
    icon: ReportProblemIcon,
    color: '#f44336',
    title: 'Reporting Concerns',
    steps: [
      'Go to the Concerns page and click "Report a Concern".',
      'Fill in the title and description of your concern.',
      'Optionally, attach photos for visual evidence.',
      'Click "Analyze Concern" — our AI will automatically categorize and prioritize it.',
      'If the AI detects a duplicate, it will notify you to check the existing concern instead.',
      'Once analyzed, click "Submit Concern" to send it to the barangay.',
    ],
  },
  {
    icon: LightbulbIcon,
    color: '#4caf50',
    title: 'Submitting Suggestions',
    steps: [
      'Go to the Suggestions page and click "New Suggestion".',
      'Write a clear title and detailed description for your idea.',
      'The system will check for duplicates — if a similar suggestion exists, you\'ll be asked to upvote it instead.',
      'Other residents can upvote your suggestion to show their support.',
      'The more upvotes, the higher priority it gets for the barangay to review.',
    ],
  },
  {
    icon: NotificationsIcon,
    color: '#2196F3',
    title: 'Managing Notifications',
    steps: [
      'Click "Notifications" in the sidebar to see all your alerts.',
      'Notifications include concern updates, suggestion votes, comments, and announcements.',
      'Unread notifications show a badge count on the sidebar icon.',
      'Click any notification to go directly to the related content.',
    ],
  },
  {
    icon: PersonIcon,
    color: '#9c27b0',
    title: 'Editing Your Profile',
    steps: [
      'Go to the Profile page from the sidebar.',
      'Click the "Edit Profile" button to update your personal information.',
      'You can change your contact number, address, occupation, and more.',
      'Click "Save Changes" to update your profile in the system.',
      'Your profile shows your activity summary including posts, concerns, and suggestions.',
    ],
  },
];

export default function HowToPage() {
  return (
    <Box sx={{ minHeight: '100vh' }}>
      <Box sx={{ position: 'sticky', top: 0, bgcolor: 'rgba(250,250,250,0.85)', backdropFilter: 'blur(12px)', zIndex: 10, px: 2, py: 1.5 }}>
        <Typography variant="h6" sx={{ fontWeight: 700, fontSize: '1.25rem' }}>How To Guide</Typography>
      </Box>

      <Box sx={{ p: 2 }}>
        <Box sx={{ textAlign: 'center', py: 3, mb: 2 }}>
          <HelpOutlineIcon sx={{ fontSize: 56, color: '#7B1113', mb: 1 }} />
          <Typography sx={{ fontWeight: 700, fontSize: '1.25rem', mb: 0.5 }}>Welcome to the Help Center</Typography>
          <Typography sx={{ color: 'text.secondary', fontSize: '0.9375rem' }}>Learn how to use all the features of the Barangay U.P. Campus platform.</Typography>
        </Box>

        {guides.map((guide, index) => (
          <Accordion key={index} defaultExpanded={index === 0} sx={{ mb: 1.5, borderRadius: '12px !important', border: '1px solid', borderColor: 'divider', '&:before': { display: 'none' }, boxShadow: 'none' }}>
            <AccordionSummary expandIcon={<ExpandMoreIcon />} sx={{ '&:hover': { bgcolor: 'rgba(0,0,0,0.02)' } }}>
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5 }}>
                <Box sx={{ width: 36, height: 36, borderRadius: '50%', bgcolor: guide.color + '20', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <guide.icon sx={{ color: guide.color, fontSize: 20 }} />
                </Box>
                <Typography sx={{ fontWeight: 700, fontSize: '0.9375rem' }}>{guide.title}</Typography>
              </Box>
            </AccordionSummary>
            <AccordionDetails sx={{ pt: 0 }}>
              <Box component="ol" sx={{ pl: 2, m: 0 }}>
                {guide.steps.map((step, i) => (
                  <Box component="li" key={i} sx={{ mb: 1, color: 'text.secondary', fontSize: '0.875rem', lineHeight: 1.6 }}>
                    {step}
                  </Box>
                ))}
              </Box>
            </AccordionDetails>
          </Accordion>
        ))}
      </Box>
    </Box>
  );
}
