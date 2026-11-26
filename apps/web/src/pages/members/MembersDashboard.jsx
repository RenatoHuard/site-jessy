import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext.jsx';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { User, Wind, ArrowUpRight, Loader2, MessageCircle, RefreshCw } from 'lucide-react';
import { Helmet } from 'react-helmet';
import PostCard, { getInitials } from '@/components/community/PostCard.jsx';
import { fetchFeed, togglePostReaction } from '@/lib/communityClient.js';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;

export default function MembersDashboard() {
  const { currentUser } = useAuth();
  const [posts, setPosts] = useState([]);
  const [loadingFeed, setLoadingFeed] = useState(true);
  const [servicesList, setServicesList] = useState([]);

  const loadFeed = useCallback(async () => {
    setLoadingFeed(true);
    try {
      const data = await fetchFeed('jr');
      setPosts(data);
    } finally {
      setLoadingFeed(false);
    }
  }, []);

  useEffect(() => {
    loadFeed();
    // Fetch services for sidebar
    window.fetch(`${SUPABASE_URL}/rest/v1/services_content?select=services&limit=1`, {
      headers: { apikey: SUPABASE_KEY },
    }).then(r => r.json()).then(d => {
      const list = Array.isArray(d?.[0]?.services) ? d[0].services : [];
      setServicesList(list);
    }).catch(() => {});
  }, [loadFeed]);

  const handleReact = async (postId) => {
    // Optimistic update
    setPosts(prev => prev.map(p => {
      if (p.id !== postId) return p;
      const reacted = !p.user_reacted;
      return { ...p, user_reacted: reacted, reaction_count: (p.reaction_count || 0) + (reacted ? 1 : -1) };
    }));
    try {
      await togglePostReaction(postId);
    } catch {
      // Revert on error
      setPosts(prev => prev.map(p => {
        if (p.id !== postId) return p;
        const reacted = !p.user_reacted;
        return { ...p, user_reacted: reacted, reaction_count: (p.reaction_count || 0) + (reacted ? 1 : -1) };
      }));
    }
  };

  return (
    <div className="min-h-screen bg-muted/20 py-8">
      <Helmet><title>Comunidade | Área de Membros</title></Helmet>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">

        {/* Header compacto */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <Avatar className="h-10 w-10 border border-primary/20">
              {currentUser?.foto_perfil_url && (
                <AvatarImage src={currentUser.foto_perfil_url} className="object-cover" />
              )}
              <AvatarFallback className="text-sm bg-primary/10 text-primary font-semibold">
                {getInitials(currentUser?.nome || currentUser?.email)}
              </AvatarFallback>
            </Avatar>
            <p className="font-semibold text-sm">
              Olá, {currentUser?.nome?.split(' ')[0] || 'Membro'}
            </p>
          </div>
          <Button asChild variant="ghost" size="sm" className="text-muted-foreground">
            <Link to="/members/profile">
              <User className="h-4 w-4 mr-1.5" />
              Perfil
            </Link>
          </Button>
        </div>

        {/* Layout: feed + sidebar */}
        <div className="flex flex-col lg:flex-row gap-6 items-start">

          {/* Feed principal */}
          <div className="flex-1 min-w-0 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                Comunidade
              </h2>
              <button
                onClick={loadFeed}
                disabled={loadingFeed}
                className="text-muted-foreground hover:text-foreground transition-colors"
                title="Atualizar"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loadingFeed ? 'animate-spin' : ''}`} />
              </button>
            </div>

            {loadingFeed && posts.length === 0 ? (
              <div className="flex items-center justify-center py-20 text-muted-foreground">
                <Loader2 className="h-6 w-6 animate-spin mr-2" />
                <span className="text-sm">Carregando...</span>
              </div>
            ) : posts.length === 0 ? (
              <div className="text-center py-16 text-muted-foreground">
                <MessageCircle className="h-10 w-10 mx-auto mb-3 opacity-20" />
                <p className="text-sm">Nenhuma publicação ainda.</p>
                <p className="text-xs mt-1 opacity-60">Aguarde novidades da equipe!</p>
              </div>
            ) : (
              posts.map(post => (
                <PostCard key={post.id} post={post} onReact={handleReact} />
              ))
            )}
          </div>

          {/* Sidebar */}
          <aside className="w-full lg:w-56 flex-shrink-0 space-y-5">

            {servicesList.length > 0 && (
              <div>
                <h2 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground mb-2">
                  Serviços
                </h2>
                <ul className="space-y-1">
                  {servicesList.map((srv, i) => (
                    <li key={i}>
                      {srv.link ? (
                        srv.link.startsWith('/') ? (
                          <Link
                            to={srv.link}
                            className="flex items-center gap-2 px-3 py-1.5 rounded-md border border-border/50 bg-card text-xs font-medium hover:bg-muted/50 hover:border-primary/30 transition-colors group"
                          >
                            <span className="w-1 h-1 rounded-full bg-primary/40 group-hover:bg-primary flex-shrink-0" />
                            {srv.title}
                          </Link>
                        ) : (
                          <a
                            href={srv.link}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-2 px-3 py-1.5 rounded-md border border-border/50 bg-card text-xs font-medium hover:bg-muted/50 hover:border-primary/30 transition-colors group"
                          >
                            <span className="w-1 h-1 rounded-full bg-primary/40 group-hover:bg-primary flex-shrink-0" />
                            {srv.title}
                          </a>
                        )
                      ) : (
                        <div className="flex items-center gap-2 px-3 py-1.5 rounded-md border border-border/50 bg-card text-xs font-medium">
                          <span className="w-1 h-1 rounded-full bg-primary/30 flex-shrink-0" />
                          {srv.title}
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            <div>
              <h2 className="text-xs font-semibold uppercase tracking-widest mb-2" style={{ color: '#C4634A', opacity: 0.75 }}>
                Evento
              </h2>
              <Link to="/respira-preta">
                <div
                  className="flex items-center gap-2 px-3 py-1.5 rounded-md border text-xs font-medium transition-colors hover:opacity-90"
                  style={{ background: 'rgba(61,31,20,0.1)', borderColor: 'rgba(196,99,74,0.3)', color: '#5C2D1E' }}
                >
                  <Wind className="h-3 w-3 flex-shrink-0" style={{ color: '#C4634A' }} />
                  Respira, Preta
                  <ArrowUpRight className="h-3 w-3 ml-auto flex-shrink-0" style={{ color: '#C4634A', opacity: 0.6 }} />
                </div>
              </Link>
            </div>

          </aside>
        </div>

      </div>
    </div>
  );
}
