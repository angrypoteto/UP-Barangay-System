import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { requireUser, rateLimit } from '@/lib/auth';
import {
  ALLOWED_IMAGE_TYPES,
  MAX_UPLOAD_BYTES,
  sniffImageType,
} from '@/lib/upload/imageType';
import { errorMessage } from '@/lib/utils/errors';

// Service role is needed to write to storage, but every request is
// authenticated and validated before it gets here.
const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY!
);

const BUCKET = 'post-images';

export async function POST(request: Request) {
  try {
    // Previously unauthenticated: anyone on the internet could write to the
    // public bucket, under any user's folder, with any file type.
    const auth = await requireUser();
    if ('response' in auth) return auth.response;

    const limit = rateLimit(`upload:${auth.userId}`, 20, 60_000);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: 'Too many uploads. Please wait a moment.' },
        { status: 429, headers: { 'Retry-After': String(limit.retryAfterSeconds) } }
      );
    }

    const formData = await request.formData();
    const file = formData.get('file');

    if (!(file instanceof File)) {
      return NextResponse.json({ error: 'Missing file' }, { status: 400 });
    }

    if (file.size === 0) {
      return NextResponse.json({ error: 'File is empty' }, { status: 400 });
    }

    if (file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        { error: 'File too large. Maximum size is 5 MB.' },
        { status: 413 }
      );
    }

    const buffer = new Uint8Array(await file.arrayBuffer());
    const detected = sniffImageType(buffer);

    if (!detected || !ALLOWED_IMAGE_TYPES[detected]) {
      return NextResponse.json(
        { error: 'Unsupported file type. Upload a JPEG, PNG, WebP, or GIF image.' },
        { status: 415 }
      );
    }

    // The owner is the authenticated caller. The previous version read `userId`
    // from the form body, which let a caller write into anyone else's folder.
    const extension = ALLOWED_IMAGE_TYPES[detected];
    const objectName = `${auth.userId}/${Date.now()}-${crypto.randomUUID()}.${extension}`;

    const { error } = await supabaseAdmin.storage
      .from(BUCKET)
      .upload(objectName, buffer, {
        contentType: detected,
        // Never overwrite: the name carries a UUID, and upsert would otherwise
        // let a crafted name clobber an existing object.
        upsert: false,
      });

    if (error) {
      console.error('Storage upload failed:', errorMessage(error));
      return NextResponse.json({ error: 'Upload failed' }, { status: 500 });
    }

    const { data: urlData } = supabaseAdmin.storage.from(BUCKET).getPublicUrl(objectName);

    return NextResponse.json({ url: urlData.publicUrl });
  } catch (error) {
    // Do not leak internal error text to the caller.
    console.error('Upload route error:', error);
    return NextResponse.json({ error: 'Upload failed' }, { status: 500 });
  }
}
