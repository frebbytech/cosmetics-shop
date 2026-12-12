import { NextResponse } from 'next/server';
import { getServerSession, verifyRequestOrigin } from '@/lib/auth';
import {
  ALLOWED_IMAGE_TYPES,
  isUserAccountActive,
  MAX_UPLOAD_IMAGE_BYTES,
  saveProductImage,
} from '@/lib/store-repo';
import { logRouteError } from '@/lib/logger';

/** Admin-only photo upload. Returns a /api/images/<id> address to use as a product or shade photo. */
export async function POST(req: Request) {
  if (!verifyRequestOrigin(req)) {
    return NextResponse.json({ success: false, error: 'Forbidden origin.' }, { status: 403 });
  }
  const session = await getServerSession();
  if (!session || session.role !== 'admin' || !(await isUserAccountActive(session.userId))) {
    return NextResponse.json({ success: false, error: 'Admin access required.' }, { status: 403 });
  }

  try {
    const form = await req.formData();
    const file = form.get('file');
    if (!(file instanceof File)) {
      return NextResponse.json({ success: false, error: 'Choose a photo to upload.' }, { status: 400 });
    }
    if (file.size > MAX_UPLOAD_IMAGE_BYTES) {
      return NextResponse.json(
        { success: false, error: 'Photo is larger than 1.5 MB.' },
        { status: 400 }
      );
    }
    if (!(ALLOWED_IMAGE_TYPES as readonly string[]).includes(file.type)) {
      return NextResponse.json(
        { success: false, error: 'Photos must be JPEG, PNG or WebP.' },
        { status: 400 }
      );
    }
    const res = await saveProductImage({
      contentType: file.type,
      data: Buffer.from(await file.arrayBuffer()),
    });
    if (!res.success) {
      return NextResponse.json({ success: false, error: res.error }, { status: 400 });
    }
    return NextResponse.json({ success: true, url: res.url }, { status: 201 });
  } catch (err) {
    await logRouteError('api/admin/upload', err);
    return NextResponse.json({ success: false, error: 'Upload failed.' }, { status: 500 });
  }
}
