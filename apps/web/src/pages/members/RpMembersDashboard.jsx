import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext.jsx';
import { Heart, MessageCircle, Loader2, RefreshCw, User, Pin, ExternalLink } from 'lucide-react';
import { Helmet } from 'react-helmet';
import { fetchFeed, togglePostReaction } from '@/lib/communityClient.js';
import { getYouTubeId, formatRelativeTime, getInitials, RichText } from '@/components/community/PostCard.jsx';

// RP color palette
const C = {
  bg:        '#120A04',
  card:      '#1C0F08',
  border:    '#3D1F14',
  primary:   '#C4634A',
  text:      '#F5EDE4',
  textMuted: '#DEB896',
  textFaint: 'rgba(222,184,150,0.5)',
  reaction:  '#E8647A',
};

function RpPostCard({ post, onReact }) {
  const youtubeId = getYouTubeId(post.video_url);
  const images = Array.isArray(post.image_urls) ? post.image_urls.filter(Boolean) : [];

  return (
    <article style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: '12px', overflow: 'hidden' }}>
      <div style={{ padding: '16px' }}>
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '10px' }}>
          <div style={{
            width: '32px', height: '32px', borderRadius: '50%',
            background: 'rgba(196,99,74,0.2)', display: 'flex', alignItems: 'center',
            justifyContent: 'center', flexShrink: 0,
          }}>
            <span style={{ color: C.primary, fontSize: '11px', fontWeight: '700' }}>
              {getInitials(post.author_name)}
            </span>
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ color: C.text, fontSize: '13px', fontWeight: '600', display: 'flex', alignItems: 'center', gap: '6px' }}>
              {post.author_name}
              {post.is_pinned && <Pin style={{ width: '12px', height: '12px', color: C.primary }} />}
            </div>
            <div style={{ color: C.textFaint, fontSize: '11px' }}>{formatRelativeTime(post.created_at)}</div>
          </div>
        </div>

        {/* Content */}
        {post.title && (
          <p style={{ color: C.text, fontWeight: '600', fontSize: '14px', marginBottom: '6px', lineHeight: 1.4 }}>
            {post.title}
          </p>
        )}
        {post.content && (
          <div style={{ color: 'rgba(245,237,228,0.85)', fontSize: '13px', lineHeight: 1.6, overflow: 'hidden', display: '-webkit-box', WebkitLineClamp: 4, WebkitBoxOrient: 'vertical' }}>
            <RichText text={post.content} linksActive={true} className="" />
          </div>
        )}

        {/* Images */}
        {images.length > 0 && (
          <div style={{ marginTop: '10px', borderRadius: '8px', overflow: 'hidden', display: 'grid', gap: '2px', gridTemplateColumns: images.length === 1 ? '1fr' : '1fr 1fr' }}>
            {images.slice(0, 4).map((url, i) => (
              <div key={i} style={{ position: 'relative', aspectRatio: images.length === 1 ? '16/9' : '1', background: '#0D0603' }}>
                <img src={url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} loading="lazy" />
              </div>
            ))}
          </div>
        )}

        {/* YouTube */}
        {youtubeId && (
          <div style={{ marginTop: '10px', borderRadius: '8px', overflow: 'hidden', aspectRatio: '16/9', background: '#000' }}>
            <iframe
              src={`https://www.youtube.com/embed/${youtubeId}`}
              style={{ width: '100%', height: '100%', border: 0 }}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              loading="lazy"
              title="YouTube video"
            />
          </div>
        )}

        {/* Link */}
        {post.link_url && (
          <a
            href={post.link_url}
            target="_blank"
            rel="noopener noreferrer"
            style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '10px', padding: '8px 12px', borderRadius: '8px', border: `1px solid ${C.border}`, background: 'rgba(196,99,74,0.07)', color: C.textMuted, fontSize: '12px', textDecoration: 'none' }}
          >
            <ExternalLink style={{ width: '12px', height: '12px', flexShrink: 0 }} />
            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: C.primary }}>
              {post.link_title || post.link_url}
            </span>
          </a>
        )}
      </div>

      {/* Footer */}
      <div style={{ padding: '10px 16px', borderTop: `1px solid ${C.border}`, display: 'flex', alignItems: 'center', gap: '16px' }}>
        <button
          onClick={() => onReact(post.id)}
          style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '12px', background: 'none', border: 'none', cursor: 'pointer', color: post.user_reacted ? C.reaction : C.textFaint, padding: 0 }}
        >
          <Heart style={{ width: '14px', height: '14px', fill: post.user_reacted ? C.reaction : 'none' }} />
          {post.reaction_count || 0}
        </button>
        <Link
          to={`/members/post/${post.id}`}
          state={{ returnTo: '/respira-preta/membros', returnLabel: 'Comunidade' }}
          style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '12px', color: C.textFaint, textDecoration: 'none' }}
        >
          <MessageCircle style={{ width: '14px', height: '14px' }} />
          {post.comment_count || 0}
        </Link>
        <Link
          to={`/members/post/${post.id}`}
          state={{ returnTo: '/respira-preta/membros', returnLabel: 'Comunidade' }}
          style={{ marginLeft: 'auto', fontSize: '12px', fontWeight: '500', color: C.primary, textDecoration: 'none' }}
        >
          Ver discussão →
        </Link>
      </div>
    </article>
  );
}

export default function RpMembersDashboard() {
  const { currentUser } = useAuth();
  const [posts, setPosts] = useState([]);
  const [loadingFeed, setLoadingFeed] = useState(true);

  const loadFeed = useCallback(async () => {
    setLoadingFeed(true);
    try {
      const data = await fetchFeed('rp');
      setPosts(data);
    } finally {
      setLoadingFeed(false);
    }
  }, []);

  useEffect(() => { loadFeed(); }, [loadFeed]);

  const handleReact = async (postId) => {
    setPosts(prev => prev.map(p => {
      if (p.id !== postId) return p;
      const reacted = !p.user_reacted;
      return { ...p, user_reacted: reacted, reaction_count: (p.reaction_count || 0) + (reacted ? 1 : -1) };
    }));
    try {
      await togglePostReaction(postId);
    } catch {
      setPosts(prev => prev.map(p => {
        if (p.id !== postId) return p;
        const reacted = !p.user_reacted;
        return { ...p, user_reacted: reacted, reaction_count: (p.reaction_count || 0) + (reacted ? 1 : -1) };
      }));
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: C.bg }}>
      <Helmet><title>Comunidade | Respira, Preta</title></Helmet>

      {/* Header */}
      <div style={{ background: '#0F0704', borderBottom: `1px solid ${C.border}`, padding: '16px 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <img
          src="/respira-preta/logos/RP_logo3_horizontal_bicolor_claro.png"
          alt="Respira, Preta"
          style={{ height: '40px', width: 'auto' }}
        />
        <Link
          to="/members/profile"
          style={{ display: 'flex', alignItems: 'center', gap: '6px', color: C.textMuted, fontSize: '13px', textDecoration: 'none', opacity: 0.7 }}
        >
          <User style={{ width: '15px', height: '15px' }} />
          {currentUser?.nome?.split(' ')[0] || 'Perfil'}
        </Link>
      </div>

      <div style={{ maxWidth: '640px', margin: '0 auto', padding: '24px 16px' }}>

        {/* Feed header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
          <span style={{ fontSize: '11px', fontWeight: '600', letterSpacing: '0.08em', textTransform: 'uppercase', color: C.textFaint }}>
            Comunidade
          </span>
          <button
            onClick={loadFeed}
            disabled={loadingFeed}
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: C.textFaint, padding: '4px' }}
            title="Atualizar"
          >
            <RefreshCw style={{ width: '13px', height: '13px', animation: loadingFeed ? 'spin 1s linear infinite' : 'none' }} />
          </button>
        </div>

        {/* Feed */}
        {loadingFeed && posts.length === 0 ? (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '64px 0', color: C.textFaint }}>
            <Loader2 style={{ width: '24px', height: '24px', animation: 'spin 1s linear infinite', marginRight: '8px' }} />
            <span style={{ fontSize: '13px' }}>Carregando...</span>
          </div>
        ) : posts.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '64px 0', color: C.textFaint }}>
            <MessageCircle style={{ width: '40px', height: '40px', margin: '0 auto 12px', opacity: 0.2 }} />
            <p style={{ fontSize: '13px' }}>Nenhuma publicação ainda.</p>
            <p style={{ fontSize: '11px', marginTop: '4px', opacity: 0.6 }}>Aguarde novidades da equipe!</p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            {posts.map(post => (
              <RpPostCard key={post.id} post={post} onReact={handleReact} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
