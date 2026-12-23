const CAFE_MARK = '\n\n[[NAVER_CAFE]]\n';
const CAFE_MARK_PATTERN = /(?:\r?\n){1,2}\[\[NAVER_CAFE\]\](?:\r?\n)?/;

export interface NaverChannelCopy {
  blogTitle: string;
  blogBody: string;
  cafeTitle: string;
  cafeBody: string;
}

function stripCafeMarker(raw: string): string {
  return (raw || '')
    .replace(/\r\n/g, '\n')
    .replace(CAFE_MARK_PATTERN, '\n')
    .replace(/\[\[NAVER_CAFE\]\]/g, '')
    .trim();
}

function asPlainBlog(blogTitle: string, raw: string): NaverChannelCopy {
  const blogBody = stripCafeMarker(raw);
  return {
    blogTitle,
    blogBody,
    cafeTitle: blogTitle,
    cafeBody: blogBody,
  };
}

function parseCafePayload(payload: string): { title: string; content: string } | null {
  try {
    const parsed = JSON.parse(payload);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    const title = String((parsed as { title?: unknown }).title || '').trim();
    const content = String((parsed as { content?: unknown }).content || '').trim();
    if (!title && !content) return null;
    return { title, content };
  } catch {
    return null;
  }
}

function splitPackedNaver(raw: string): { blogBody: string; payload: string } | null {
  const source = raw || '';
  const match = source.match(CAFE_MARK_PATTERN);
  if (!match || match.index == null) return null;
  return {
    blogBody: source.slice(0, match.index).replace(/\r\n/g, '\n').trim(),
    payload: source.slice(match.index + match[0].length).trim(),
  };
}

export function packNaverContent(blogBody: string, cafeTitle: string, cafeBody: string): string {
  const unpacked = unpackNaverChannels({ naver_content: blogBody });
  const blog = (unpacked.blogBody || blogBody || '').trim();
  const title = (cafeTitle || '').trim();
  const body = (cafeBody || '').trim();
  if (!title && !body) return blog;
  return `${blog}${CAFE_MARK}${JSON.stringify({ title, content: body })}`.trim();
}

export function unpackNaverChannels(post?: {
  naver_title?: string | null;
  naver_content?: string | null;
  naver_cafe_title?: string | null;
  naver_cafe_content?: string | null;
} | null): NaverChannelCopy {
  const blogTitle = (post?.naver_title || '').trim();
  const raw = post?.naver_content || '';
  const dedicatedTitle = (post?.naver_cafe_title || '').trim();
  const dedicatedBody = (post?.naver_cafe_content || '').trim();
  const packed = splitPackedNaver(raw);
  const parsedCafe = packed ? parseCafePayload(packed.payload) : null;

  if (dedicatedBody) {
    return {
      blogTitle,
      blogBody: packed ? packed.blogBody : asPlainBlog(blogTitle, raw).blogBody,
      cafeTitle: dedicatedTitle || blogTitle,
      cafeBody: dedicatedBody,
    };
  }

  if (!packed) {
    return asPlainBlog(blogTitle, raw);
  }

  if (!parsedCafe) {
    return {
      blogTitle,
      blogBody: packed.blogBody,
      cafeTitle: dedicatedTitle || blogTitle,
      cafeBody: dedicatedBody,
    };
  }

  return {
    blogTitle,
    blogBody: packed.blogBody,
    cafeTitle: parsedCafe.title || dedicatedTitle || blogTitle,
    cafeBody: parsedCafe.content || dedicatedBody,
  };
}

export function hydrateNaverChannels<T extends {
  naver_title?: string | null;
  naver_content?: string | null;
  naver_cafe_title?: string | null;
  naver_cafe_content?: string | null;
}>(post: T): T & { naver_cafe_title: string; naver_cafe_content: string; naver_content: string } {
  const unpacked = unpackNaverChannels(post);
  return {
    ...post,
    naver_content: unpacked.blogBody,
    naver_cafe_title: unpacked.cafeTitle,
    naver_cafe_content: unpacked.cafeBody,
  };
}
