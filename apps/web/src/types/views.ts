/**
 * View models: the shapes the dashboards render, as distinct from the database
 * rows they are mapped from.
 *
 * Anything shared by more than one dashboard belongs here, so admin and
 * moderator cannot drift apart the way their status mappers and timestamp
 * helpers did.
 */

/** An announcement as the admin and moderator announcement pages render it. */
export interface AnnouncementView {
  id: number;
  title: string;
  content: string;
  category: string;
  priority: string;
  isPublished: boolean;
  isPinned: boolean;
  author: string;
  createdAt: string;
  publishedAt: string | null;
  expiresAt: string | null;
  viewCount: number;
  targetDistricts: string[];
}

/** A suggestion as the admin and moderator suggestion pages render it. */
export interface SuggestionView {
  id: number;
  title: string;
  description: string;
  status: string;
  author: string;
  district: string;
  upvotes: number;
  createdAt: string;
}

/** A notification as every dashboard's notification page renders it. */
export interface NotificationView {
  id: number;
  type: string;
  title: string;
  message: string;
  time: string;
  isRead: boolean;
  link?: string | null;
  actor?: {
    name: string;
    avatar?: string;
    isOfficial?: boolean;
  };
}
