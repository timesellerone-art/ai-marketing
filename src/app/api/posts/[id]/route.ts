import { NextRequest, NextResponse } from 'next/server';
import { supabaseAdmin } from '../../../../lib/supabase/admin';

export async function DELETE(
  request: NextRequest,
  { params }: { params: { id: string } | any }
) {
  try {
    // Next.js 15+ 대응을 위한 params 안전 await 처리
    const resolvedParams = typeof params.then === 'function' ? await params : params;
    const { id } = resolvedParams;

    if (!id) {
      return NextResponse.json({ success: false, error: 'Post ID is required' }, { status: 400 });
    }

    console.log(`[API DELETE] Deleting marketing post ${id}...`);

    // supabaseAdmin을 사용하여 marketing_posts 테이블에서 해당 포스트 삭제
    const { error } = await supabaseAdmin
      .from('marketing_posts')
      .delete()
      .eq('id', id);

    if (error) {
      console.error(`[API DELETE ERROR] Failed to delete post ${id}:`, error.message);
      return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error(`[API DELETE EXCEPTION]`, err);
    return NextResponse.json({ success: false, error: err.message || String(err) }, { status: 500 });
  }
}
