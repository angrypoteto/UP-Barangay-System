import { createClient } from './client';
import { getSessionUser } from '@/lib/supabase/session';

export async function logAction(
  actionType: string,
  resourceType: string,
  resourceId: string,
  description: string,
  oldValue?: string,
  newValue?: string
) {
  try {
    const supabase = createClient();
    const user = await getSessionUser();
    if (!user) return;

    const userAgent = typeof window !== 'undefined' ? window.navigator.userAgent : '';
    
    // Storing description in new_value as a fallback since there's no description column
    const finalNewValue = description || newValue || null;

    await supabase.from('audit_logs').insert({
      user_id: user.id,
      action_type: actionType,
      resource_type: resourceType,
      resource_id: resourceId,
      old_value: oldValue || null,
      new_value: finalNewValue,
      user_agent: userAgent
    });
  } catch (err) {
    console.error('Failed to log action:', err);
  }
}
