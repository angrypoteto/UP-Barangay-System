/**
 * Shared status and priority helper functions for concern/suggestion pages.
 * Consolidates the different implementations that existed across admin and user dashboards.
 */

export interface StatusColor {
  bg: string;
  text: string;
}

/**
 * Get the color scheme for a concern status.
 */
export function getStatusColor(status: string): StatusColor {
  switch (status) {
    case 'open':
      return { bg: 'rgba(33, 150, 243, 0.15)', text: '#2196F3' };
    case 'in_progress':
      return { bg: 'rgba(255, 152, 0, 0.15)', text: '#FF9800' };
    case 'resolved':
      return { bg: 'rgba(76, 175, 80, 0.15)', text: '#4CAF50' };
    case 'closed':
      return { bg: 'rgba(113, 118, 123, 0.15)', text: '#71767b' };
    default:
      return { bg: 'rgba(158, 158, 158, 0.15)', text: '#9E9E9E' };
  }
}

/**
 * Get the display label for a concern status.
 */
export function getStatusLabel(status: string): string {
  switch (status) {
    case 'open':
      return 'Open';
    case 'in_progress':
      return 'In Progress';
    case 'resolved':
      return 'Resolved';
    case 'closed':
      return 'Closed';
    default:
      return status;
  }
}

/**
 * Get the color scheme for a concern priority.
 */
export function getPriorityColor(priority: string): StatusColor {
  switch (priority) {
    case 'urgent':
      return { bg: 'rgba(244, 67, 54, 0.15)', text: '#F44336' };
    case 'high':
      return { bg: 'rgba(255, 87, 34, 0.15)', text: '#FF5722' };
    case 'medium':
      return { bg: 'rgba(255, 193, 7, 0.15)', text: '#FFC107' };
    case 'low':
      return { bg: 'rgba(76, 175, 80, 0.15)', text: '#4CAF50' };
    default:
      return { bg: 'rgba(158, 158, 158, 0.15)', text: '#9E9E9E' };
  }
}

/**
 * Get the display label for a concern priority.
 */
export function getPriorityLabel(priority: string): string {
  switch (priority) {
    case 'urgent':
      return 'Urgent';
    case 'high':
      return 'High';
    case 'medium':
      return 'Medium';
    case 'low':
      return 'Low';
    default:
      return priority;
  }
}

/**
 * Concern status lives in the database as a display label
 * ('Submitted' | 'Under Review' | 'Resolved') while the UI works in slugs
 * ('open' | 'in_progress' | 'resolved').
 *
 * Both directions live here so the dashboards cannot drift apart -- admin,
 * moderator, and profile each used to carry their own copy, and the profile
 * page passed raw database values into getStatusColor(), which silently fell
 * through to the default grey.
 */
export type ConcernStatusDb = 'Submitted' | 'Under Review' | 'Resolved';
export type ConcernStatusUi = 'open' | 'in_progress' | 'resolved';

export function dbStatusToUI(status: string): ConcernStatusUi {
  switch (status) {
    case 'Submitted':
      return 'open';
    case 'Under Review':
      return 'in_progress';
    case 'Resolved':
      return 'resolved';
    default:
      return 'open';
  }
}

export function uiStatusToDB(status: string): ConcernStatusDb {
  switch (status) {
    case 'open':
      return 'Submitted';
    case 'in_progress':
      return 'Under Review';
    case 'resolved':
      return 'Resolved';
    default:
      return 'Submitted';
  }
}
