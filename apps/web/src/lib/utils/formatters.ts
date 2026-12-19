/**
 * Shared formatting utilities for dashboard pages.
 */

/**
 * Format a date string into a relative time string.
 * Examples: "Just now", "5h ago", "3d ago", "Dec 15"
 */
export function formatDate(dateString: string): string {
  const date = new Date(dateString);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMinutes = Math.floor(diffMs / (1000 * 60));
  const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

  if (diffMinutes < 1) {
    return 'Just now';
  } else if (diffMinutes < 60) {
    return `${diffMinutes}m ago`;
  } else if (diffHours < 24) {
    return `${diffHours}h ago`;
  } else if (diffDays < 7) {
    return `${diffDays}d ago`;
  } else {
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  }
}

/**
 * Format a number with abbreviation.
 * Examples: 1200 → "1.2K", 3500000 → "3.5M"
 */
export function formatNumber(num: number): string {
  if (num >= 1000000) {
    return (num / 1000000).toFixed(1).replace(/\.0$/, '') + 'M';
  }
  if (num >= 1000) {
    return (num / 1000).toFixed(1).replace(/\.0$/, '') + 'K';
  }
  return num.toString();
}

/**
 * Short relative timestamp: "Just now", "5m", "3h", "2d", then a date.
 *
 * Seven dashboards each carried their own copy of this, and the profile page's
 * had already drifted -- it rendered "5s" instead of "Just now" and "400d"
 * instead of a date. One implementation keeps the feeds reading the same.
 */
export function timeAgo(dateString: string): string {
  const date = new Date(dateString);
  const seconds = Math.floor((Date.now() - date.getTime()) / 1000);

  if (seconds < 60) return 'Just now';
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h`;
  if (seconds < 604800) return `${Math.floor(seconds / 86400)}d`;
  return date.toLocaleDateString();
}

/**
 * Derives a display handle from a person's name.
 *
 * The feeds rendered a literal '@user' under every post, so every author on
 * the page appeared to share one handle. The concerns and suggestions pages
 * already derived one from the name; this is that logic, in one place.
 */
export function handleFromName(fullName: string | null | undefined): string {
  const slug = (fullName ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '')
    .slice(0, 24);
  return slug || 'resident';
}
