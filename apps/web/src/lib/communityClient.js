import { getValidSession } from '@/lib/authClient';

const URL = import.meta.env.VITE_SUPABASE_URL;
const KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;

const headers = async () => {
  const s = await getValidSession();
  const token = s?.access_token || KEY;
  return { apikey: KEY, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' };
};

const userId = async () => {
  const s = await getValidSession();
  return s?.user?.id || null;
};

// ── Posts ──────────────────────────────────────────────────────

export const fetchFeed = async (project = 'jr', limit = 30, offset = 0) => {
  const h = await headers();
  const uid = await userId();

  try {
    const [postsRes, reactionsRes, commentsRes] = await Promise.all([
      fetch(`${URL}/rest/v1/community_posts?project=eq.${project}&select=*&order=is_pinned.desc,created_at.desc&limit=${limit}&offset=${offset}`, { headers: h }),
      fetch(`${URL}/rest/v1/community_reactions?select=post_id,author_id`, { headers: h }),
      fetch(`${URL}/rest/v1/community_comments?select=post_id,id,parent_id`, { headers: h }),
    ]);

    if (!postsRes.ok) return [];
    const posts = await postsRes.json();
    const reactions = reactionsRes.ok ? await reactionsRes.json() : [];
    const comments = commentsRes.ok ? await commentsRes.json() : [];

    return posts.map(p => ({
      ...p,
      reaction_count: reactions.filter(r => r.post_id === p.id).length,
      user_reacted: uid ? reactions.some(r => r.post_id === p.id && r.author_id === uid) : false,
      comment_count: comments.filter(c => c.post_id === p.id).length,
    }));
  } catch {
    return [];
  }
};

export const fetchPost = async (id) => {
  const h = await headers();
  try {
    const res = await fetch(`${URL}/rest/v1/community_posts?id=eq.${id}&select=*&limit=1`, { headers: h });
    const data = await res.json();
    return Array.isArray(data) && data.length > 0 ? data[0] : null;
  } catch { return null; }
};

export const createPost = async (data) => {
  const h = await headers();
  const res = await fetch(`${URL}/rest/v1/community_posts`, {
    method: 'POST',
    headers: { ...h, Prefer: 'return=representation' },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || 'Erro ao publicar');
  }
  return res.json();
};

export const deletePost = async (id) => {
  const h = await headers();
  await fetch(`${URL}/rest/v1/community_posts?id=eq.${id}`, { method: 'DELETE', headers: h });
};

// ── Comments ───────────────────────────────────────────────────

export const fetchComments = async (postId) => {
  const h = await headers();
  const uid = await userId();
  try {
    const [commentsRes, reactionsRes] = await Promise.all([
      fetch(`${URL}/rest/v1/community_comments?post_id=eq.${postId}&select=*&order=created_at.asc`, { headers: h }),
      fetch(`${URL}/rest/v1/community_comment_reactions?select=comment_id,author_id`, { headers: h }),
    ]);
    const comments = commentsRes.ok ? await commentsRes.json() : [];
    const reactions = reactionsRes.ok ? await reactionsRes.json() : [];

    return comments.map(c => ({
      ...c,
      reaction_count: reactions.filter(r => r.comment_id === c.id).length,
      user_reacted: uid ? reactions.some(r => r.comment_id === c.id && r.author_id === uid) : false,
    }));
  } catch { return []; }
};

export const createComment = async (data) => {
  const h = await headers();
  const res = await fetch(`${URL}/rest/v1/community_comments`, {
    method: 'POST',
    headers: { ...h, Prefer: 'return=representation' },
    body: JSON.stringify(data),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || 'Erro ao comentar');
  }
  const result = await res.json();
  return Array.isArray(result) ? result[0] : result;
};

export const deleteComment = async (id) => {
  const h = await headers();
  await fetch(`${URL}/rest/v1/community_comments?id=eq.${id}`, { method: 'DELETE', headers: h });
};

// ── Reactions ──────────────────────────────────────────────────

export const togglePostReaction = async (postId) => {
  const h = await headers();
  const uid = await userId();
  if (!uid) throw new Error('Não autenticado');

  const checkRes = await fetch(`${URL}/rest/v1/community_reactions?post_id=eq.${postId}&author_id=eq.${uid}&limit=1`, { headers: h });
  const existing = await checkRes.json();

  if (Array.isArray(existing) && existing.length > 0) {
    await fetch(`${URL}/rest/v1/community_reactions?post_id=eq.${postId}&author_id=eq.${uid}`, { method: 'DELETE', headers: h });
    return false;
  }
  await fetch(`${URL}/rest/v1/community_reactions`, {
    method: 'POST',
    headers: { ...h, Prefer: 'return=representation' },
    body: JSON.stringify({ post_id: postId, author_id: uid, type: 'heart' }),
  });
  return true;
};

export const toggleCommentReaction = async (commentId) => {
  const h = await headers();
  const uid = await userId();
  if (!uid) throw new Error('Não autenticado');

  const checkRes = await fetch(`${URL}/rest/v1/community_comment_reactions?comment_id=eq.${commentId}&author_id=eq.${uid}&limit=1`, { headers: h });
  const existing = await checkRes.json();

  if (Array.isArray(existing) && existing.length > 0) {
    await fetch(`${URL}/rest/v1/community_comment_reactions?comment_id=eq.${commentId}&author_id=eq.${uid}`, { method: 'DELETE', headers: h });
    return false;
  }
  await fetch(`${URL}/rest/v1/community_comment_reactions`, {
    method: 'POST',
    headers: { ...h, Prefer: 'return=representation' },
    body: JSON.stringify({ comment_id: commentId, author_id: uid, type: 'heart' }),
  });
  return true;
};

// ── Admin IDs ──────────────────────────────────────────────────

export const fetchAdminIds = async () => {
  const h = await headers();
  try {
    const res = await fetch(`${URL}/rest/v1/profiles?role=eq.admin&select=id`, { headers: h });
    const data = res.ok ? await res.json() : [];
    return new Set(Array.isArray(data) ? data.map(p => p.id) : []);
  } catch { return new Set(); }
};

// ── Moderation ─────────────────────────────────────────────────

export const fetchPendingLinkComments = async () => {
  const h = await headers();
  try {
    const res = await fetch(
      `${URL}/rest/v1/community_comments?links_approved=eq.false&select=*&order=created_at.desc&limit=200`,
      { headers: h }
    );
    const data = res.ok ? await res.json() : [];
    return data.filter(c => /https?:\/\//.test(c.content || ''));
  } catch { return []; }
};

export const fetchAllComments = async (limit = 100, offset = 0) => {
  const h = await headers();
  try {
    const res = await fetch(
      `${URL}/rest/v1/community_comments?select=*&order=created_at.desc&limit=${limit}&offset=${offset}`,
      { headers: h }
    );
    return res.ok ? await res.json() : [];
  } catch { return []; }
};

export const approveCommentLinks = async (commentId) => {
  const h = await headers();
  const res = await fetch(`${URL}/rest/v1/community_comments?id=eq.${commentId}`, {
    method: 'PATCH',
    headers: { ...h, Prefer: 'return=representation' },
    body: JSON.stringify({ links_approved: true }),
  });
  if (!res.ok) throw new Error('Erro ao aprovar links');
};

export const fetchPostsByIds = async (ids) => {
  if (!ids.length) return [];
  const h = await headers();
  try {
    const res = await fetch(
      `${URL}/rest/v1/community_posts?id=in.(${ids.join(',')})&select=id,title,content,project`,
      { headers: h }
    );
    return res.ok ? await res.json() : [];
  } catch { return []; }
};

// ── Storage ────────────────────────────────────────────────────

export const uploadCommunityImage = async (file) => {
  const s = await getValidSession();
  const token = s?.access_token || KEY;
  const ext = file.name.split('.').pop();
  const path = `community/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
  const res = await fetch(`${URL}/storage/v1/object/images/${path}`, {
    method: 'POST',
    headers: { apikey: KEY, Authorization: `Bearer ${token}`, 'Content-Type': file.type, 'x-upsert': 'true' },
    body: file,
  });
  if (!res.ok) throw new Error('Falha ao enviar imagem');
  return `${URL}/storage/v1/object/public/images/${path}`;
};
