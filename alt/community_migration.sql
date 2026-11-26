-- =============================================================
-- COMUNIDADE — Feed de posts, comentários e reações
-- Execute no SQL Editor do Supabase (projeto grhljhackmnbbglnbkks)
-- =============================================================

-- Posts criados pelo admin
CREATE TABLE IF NOT EXISTS public.community_posts (
  id           uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  title        text,
  content      text        NOT NULL,
  image_urls   jsonb       NOT NULL DEFAULT '[]',
  link_url     text,
  link_title   text,
  video_url    text,
  author_id    uuid        REFERENCES auth.users(id) ON DELETE SET NULL,
  author_name  text        NOT NULL DEFAULT 'Admin',
  is_pinned    boolean     NOT NULL DEFAULT false,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);

-- Comentários e respostas
CREATE TABLE IF NOT EXISTS public.community_comments (
  id           uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id      uuid        NOT NULL REFERENCES public.community_posts(id) ON DELETE CASCADE,
  parent_id    uuid        REFERENCES public.community_comments(id) ON DELETE CASCADE,
  content      text        NOT NULL,
  image_url    text,
  author_id    uuid        REFERENCES auth.users(id) ON DELETE SET NULL,
  author_name  text        NOT NULL DEFAULT 'Membro',
  created_at   timestamptz NOT NULL DEFAULT now()
);

-- Reações (❤️) em posts
CREATE TABLE IF NOT EXISTS public.community_reactions (
  id           uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id      uuid        NOT NULL REFERENCES public.community_posts(id) ON DELETE CASCADE,
  author_id    uuid        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  type         text        NOT NULL DEFAULT 'heart',
  created_at   timestamptz NOT NULL DEFAULT now(),
  UNIQUE(post_id, author_id)
);

-- Reações (❤️) em comentários
CREATE TABLE IF NOT EXISTS public.community_comment_reactions (
  id           uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
  comment_id   uuid        NOT NULL REFERENCES public.community_comments(id) ON DELETE CASCADE,
  author_id    uuid        NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  type         text        NOT NULL DEFAULT 'heart',
  created_at   timestamptz NOT NULL DEFAULT now(),
  UNIQUE(comment_id, author_id)
);

-- ── RLS ─────────────────────────────────────────────────────────

ALTER TABLE public.community_posts              ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_comments           ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_reactions          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_comment_reactions  ENABLE ROW LEVEL SECURITY;

-- Posts: leitura por qualquer autenticado; escrita só por admins
CREATE POLICY "community_posts_select" ON public.community_posts
  FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY "community_posts_insert" ON public.community_posts
  FOR INSERT WITH CHECK (
    EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
  );

CREATE POLICY "community_posts_update" ON public.community_posts
  FOR UPDATE USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
  );

CREATE POLICY "community_posts_delete" ON public.community_posts
  FOR DELETE USING (
    EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
  );

-- Comentários: leitura por qualquer autenticado; escrita pelo próprio usuário
CREATE POLICY "community_comments_select" ON public.community_comments
  FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY "community_comments_insert" ON public.community_comments
  FOR INSERT WITH CHECK (auth.role() = 'authenticated' AND author_id = auth.uid());

CREATE POLICY "community_comments_delete" ON public.community_comments
  FOR DELETE USING (
    author_id = auth.uid()
    OR EXISTS (SELECT 1 FROM public.profiles WHERE id = auth.uid() AND role = 'admin')
  );

-- Reações em posts
CREATE POLICY "community_reactions_select" ON public.community_reactions
  FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY "community_reactions_insert" ON public.community_reactions
  FOR INSERT WITH CHECK (auth.role() = 'authenticated' AND author_id = auth.uid());

CREATE POLICY "community_reactions_delete" ON public.community_reactions
  FOR DELETE USING (author_id = auth.uid());

-- Reações em comentários
CREATE POLICY "community_comment_reactions_select" ON public.community_comment_reactions
  FOR SELECT USING (auth.role() = 'authenticated');

CREATE POLICY "community_comment_reactions_insert" ON public.community_comment_reactions
  FOR INSERT WITH CHECK (auth.role() = 'authenticated' AND author_id = auth.uid());

CREATE POLICY "community_comment_reactions_delete" ON public.community_comment_reactions
  FOR DELETE USING (author_id = auth.uid());
