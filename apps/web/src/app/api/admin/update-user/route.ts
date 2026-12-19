import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { requireUser } from "@/lib/auth";

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

/**
 * Fields an admin is allowed to change on another user.
 *
 * The previous version spread the request body straight into the UPDATE, so an
 * admin (or anything that reached this route) could write any column at all,
 * including `id`, `created_at`, and columns the UI never exposes.
 */
const EDITABLE_FIELDS = [
  "role",
  "is_verified",
  "first_name",
  "last_name",
  "middle_name",
  "contact_number",
  "occupation",
  "sectoral_group",
  "address_area",
  "address_block",
  "address_unit",
  "email_notifications",
] as const;

const VALID_ROLES = ["USER", "MODERATOR", "ADMIN"] as const;

export async function POST(req: Request) {
  try {
    const auth = await requireUser(["ADMIN"]);
    if ("response" in auth) return auth.response;

    const { targetUserId, updates } = await req.json();

    if (!targetUserId || typeof targetUserId !== "string") {
      return NextResponse.json({ error: "Missing targetUserId" }, { status: 400 });
    }

    if (!updates || typeof updates !== "object") {
      return NextResponse.json({ error: "Missing updates" }, { status: 400 });
    }

    // Whitelist rather than blacklist: unknown keys are dropped, not written.
    const sanitised: Record<string, unknown> = {};
    for (const field of EDITABLE_FIELDS) {
      if (field in updates) sanitised[field] = updates[field];
    }

    if (Object.keys(sanitised).length === 0) {
      return NextResponse.json({ error: "No editable fields supplied" }, { status: 400 });
    }

    if ("role" in sanitised && !VALID_ROLES.includes(sanitised.role as never)) {
      return NextResponse.json({ error: "Invalid role specified" }, { status: 400 });
    }

    // An admin removing their own admin rights would lock them out mid-session
    // and can leave the barangay with no administrator at all.
    if (targetUserId === auth.userId && "role" in sanitised && sanitised.role !== "ADMIN") {
      return NextResponse.json(
        { error: "You cannot change your own role" },
        { status: 400 }
      );
    }

    // Read the current values first so the audit trail records what actually
    // changed, not just what was requested.
    const { data: before } = await supabaseAdmin
      .from("user_profiles")
      .select("role, is_verified")
      .eq("id", targetUserId)
      .single();

    const { error: updateError } = await supabaseAdmin
      .from("user_profiles")
      .update(sanitised)
      .eq("id", targetUserId);

    if (updateError) {
      console.error("Error updating user:", updateError.message);
      return NextResponse.json({ error: "Could not update user" }, { status: 500 });
    }

    // The database trigger cannot audit this path: it identifies the actor with
    // auth.uid(), and this route writes with the service role, where that is
    // null. The route knows who the caller is, so it records the entry itself.
    const auditRows: Array<{
      user_id: string;
      action_type: string;
      resource_type: string;
      resource_id: string;
      old_value: string | null;
      new_value: string | null;
    }> = [];

    if ("role" in sanitised && before && sanitised.role !== before.role) {
      auditRows.push({
        user_id: auth.userId,
        action_type: "ROLE_CHANGE",
        resource_type: "user_profiles",
        resource_id: targetUserId,
        old_value: String(before.role),
        new_value: String(sanitised.role),
      });
    }

    if ("is_verified" in sanitised && before && sanitised.is_verified !== before.is_verified) {
      auditRows.push({
        user_id: auth.userId,
        action_type: "VERIFICATION_CHANGE",
        resource_type: "user_profiles",
        resource_id: targetUserId,
        old_value: String(before.is_verified),
        new_value: String(sanitised.is_verified),
      });
    }

    if (auditRows.length > 0) {
      const { error: auditError } = await supabaseAdmin.from("audit_logs").insert(auditRows);
      // A missing audit row must be visible, but it should not fail a change
      // the administrator has already been told succeeded.
      if (auditError) {
        console.error("Failed to write audit log:", auditError.message);
      }
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("Unexpected error in /api/admin/update-user:", err);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
