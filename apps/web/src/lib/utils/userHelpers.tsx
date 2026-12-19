import AdminPanelSettingsIcon from '@mui/icons-material/AdminPanelSettings';
import SupervisorAccountIcon from '@mui/icons-material/SupervisorAccount';
import PersonIcon from '@mui/icons-material/Person';

export const getRoleColor = (role: string) => {
  switch (role) {
    case 'ADMIN':
      return '#7B1113';
    case 'MODERATOR':
      return '#2196F3';
    case 'USER':
      return '#4CAF50';
    default:
      return '#71767b';
  }
};

export const getRoleIcon = (role: string) => {
  switch (role) {
    case 'ADMIN':
      return AdminPanelSettingsIcon;
    case 'MODERATOR':
      return SupervisorAccountIcon;
    default:
      return PersonIcon;
  }
};

export const getUserStatusColor = (status: string) => {
  switch (status) {
    case 'verified':
      return '#4CAF50';
    case 'pending':
      return '#FF9800';
    case 'rejected':
      return '#F44336';
    default:
      return '#71767b';
  }
};
