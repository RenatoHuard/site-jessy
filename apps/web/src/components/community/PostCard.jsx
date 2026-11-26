import React from 'react';
import { Link } from 'react-router-dom';
import { Heart, MessageCircle, Pin, ExternalLink } from 'lucide-react';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';

// Detecta URLs no texto e renderiza como links ativos ou inativos
export function RichText({ text, linksActive = true, className = '' }) {
  if (!text) return null;
  const parts = text.split(/(https?:\/\/[^\s<>"{}|\\^`[\]]+)/);
  const hasInactive = !linksActive && parts.some(p => /^https?:\/\//.test(p));
  return (
    <div>
      <div className={className}>
        {parts.map((part, i) => {
          if (!/^https?:\/\//.test(part)) return part;
          return linksActive ? (
            <a
              key={i}
              href={part}
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary underline underline-offset-2 hover:opacity-75 break-all transition-opacity"
            >
              {part}
            </a>
          ) : (
            <span
              key={i}
              className="text-muted-foreground/50 underline underline-offset-2 decoration-dashed cursor-not-allowed break-all"
              title="Link aguardando revisão do moderador"
            >
              {part}
            </span>
          );
        })}
      </div>
      {hasInactive && (
        <p className="mt-1.5 text-[10px] text-amber-600/80 flex items-center gap-1">
          🔒 Link aguardando revisão de um moderador.
        </p>
      )}
    </div>
  );
}

export function getYouTubeId(url) {
  if (!url) return null;
  const m = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|v\/))([\w-]{11})/);
  return m?.[1] || null;
}

export function formatRelativeTime(iso) {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'agora';
  if (mins < 60) return `${mins}min`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d`;
  return new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });
}

export function getInitials(name) {
  if (!name) return 'A';
  return name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase();
}

function ImageGrid({ urls }) {
  const imgs = urls.filter(Boolean).slice(0, 4);
  if (!imgs.length) return null;
  const grid = imgs.length === 1 ? 'grid-cols-1' : 'grid-cols-2';
  return (
    <div className={`grid gap-0.5 rounded-lg overflow-hidden ${grid}`}>
      {imgs.map((url, i) => (
        <div key={i} className={`relative bg-muted ${imgs.length === 1 ? 'aspect-video' : 'aspect-square'}`}>
          <img src={url} alt="" className="w-full h-full object-cover" loading="lazy" />
          {i === 3 && urls.length > 4 && (
            <div className="absolute inset-0 bg-black/60 flex items-center justify-center text-white font-bold text-xl">
              +{urls.length - 4}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

export default function PostCard({ post, onReact }) {
  const youtubeId = getYouTubeId(post.video_url);
  const images = Array.isArray(post.image_urls) ? post.image_urls : [];

  return (
    <article className="bg-card border border-border/50 rounded-xl overflow-hidden shadow-sm hover:shadow-md transition-shadow">
      {/* Header */}
      <div className="flex items-center gap-3 px-4 pt-4 pb-2">
        <Avatar className="h-8 w-8 flex-shrink-0">
          <AvatarFallback className="text-xs bg-primary/10 text-primary font-semibold">
            {getInitials(post.author_name)}
          </AvatarFallback>
        </Avatar>
        <div className="flex-1 min-w-0">
          <span className="text-sm font-semibold">{post.author_name}</span>
          <span className="text-xs text-muted-foreground ml-2">{formatRelativeTime(post.created_at)}</span>
        </div>
        {post.is_pinned && <Pin className="h-3.5 w-3.5 text-primary flex-shrink-0" />}
      </div>

      {/* Body */}
      <div className="px-4 pb-3 space-y-2.5">
        {post.title && <p className="font-semibold text-sm leading-snug">{post.title}</p>}
        {post.content && (
          <RichText
            text={post.content}
            linksActive={true}
            className="text-sm text-foreground/85 leading-relaxed line-clamp-4 whitespace-pre-wrap"
          />
        )}
        {images.length > 0 && <ImageGrid urls={images} />}
        {youtubeId && (
          <div className="rounded-lg overflow-hidden aspect-video bg-black">
            <iframe
              src={`https://www.youtube.com/embed/${youtubeId}`}
              className="w-full h-full"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              loading="lazy"
              title="YouTube video"
            />
          </div>
        )}
        {post.link_url && (
          <a
            href={post.link_url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 px-3 py-2 rounded-lg border border-border/50 bg-muted/30 hover:bg-muted/60 transition-colors text-sm"
            onClick={e => e.stopPropagation()}
          >
            <ExternalLink className="h-3.5 w-3.5 text-muted-foreground flex-shrink-0" />
            <span className="truncate text-primary text-xs">{post.link_title || post.link_url}</span>
          </a>
        )}
      </div>

      {/* Footer */}
      <div className="px-4 py-2.5 border-t border-border/40 flex items-center gap-4">
        <button
          onClick={() => onReact?.(post.id)}
          className={`flex items-center gap-1.5 text-sm transition-colors ${
            post.user_reacted ? 'text-rose-500' : 'text-muted-foreground hover:text-rose-400'
          }`}
        >
          <Heart className={`h-4 w-4 ${post.user_reacted ? 'fill-rose-500' : ''}`} />
          <span className="text-xs">{post.reaction_count || 0}</span>
        </button>

        <Link
          to={`/members/post/${post.id}`}
          className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
        >
          <MessageCircle className="h-4 w-4" />
          <span className="text-xs">{post.comment_count || 0}</span>
        </Link>

        <Link
          to={`/members/post/${post.id}`}
          className="ml-auto text-xs text-primary hover:underline font-medium"
        >
          Ver discussão →
        </Link>
      </div>
    </article>
  );
}
