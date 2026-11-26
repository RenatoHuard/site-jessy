import React, { useEffect, useState, useRef, useCallback } from 'react';
import { useParams, Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext.jsx';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { toast } from 'sonner';
import {
  Heart, MessageCircle, ArrowLeft, Loader2, Send, Image as ImageIcon,
  Trash2, CornerDownRight, ExternalLink, Pin, X
} from 'lucide-react';
import { Helmet } from 'react-helmet';
import {
  fetchPost, fetchComments, createComment, deleteComment,
  togglePostReaction, toggleCommentReaction, uploadCommunityImage, deletePost,
  fetchAdminIds,
} from '@/lib/communityClient.js';
import { getYouTubeId, formatRelativeTime, getInitials, RichText } from '@/components/community/PostCard.jsx';

// ── Comment Form ────────────────────────────────────────────────
function CommentForm({ onSubmit, currentUser, placeholder = 'Escreva um comentário...', autoFocus }) {
  const [text, setText] = useState('');
  const [image, setImage] = useState(null);
  const [preview, setPreview] = useState(null);
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef(null);

  const handleFile = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setImage(file);
    setPreview(URL.createObjectURL(file));
  };

  const removeImage = () => { setImage(null); setPreview(null); if (fileRef.current) fileRef.current.value = ''; };

  const handleSubmit = async (e) => {
    e?.preventDefault();
    if (!text.trim() && !image) return;
    setUploading(true);
    try {
      let imageUrl = null;
      if (image) imageUrl = await uploadCommunityImage(image);
      await onSubmit(text.trim(), imageUrl);
      setText('');
      removeImage();
    } catch (err) {
      toast.error(err.message || 'Erro ao comentar');
    } finally {
      setUploading(false);
    }
  };

  const handleKey = (e) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) handleSubmit();
  };

  return (
    <div className="flex gap-2.5 items-start">
      <Avatar className="h-7 w-7 flex-shrink-0 mt-0.5">
        {currentUser?.foto_perfil_url && <AvatarImage src={currentUser.foto_perfil_url} className="object-cover" />}
        <AvatarFallback className="text-[10px] bg-primary/10 text-primary font-semibold">
          {getInitials(currentUser?.nome || currentUser?.email)}
        </AvatarFallback>
      </Avatar>
      <div className="flex-1 space-y-1.5">
        <div className="relative">
          <Textarea
            value={text}
            onChange={e => setText(e.target.value)}
            onKeyDown={handleKey}
            placeholder={placeholder}
            autoFocus={autoFocus}
            rows={2}
            className="resize-none text-sm bg-muted/30 border-border/50 pr-10 min-h-0"
            style={{ lineHeight: '1.4' }}
          />
        </div>
        {preview && (
          <div className="relative inline-block">
            <img src={preview} alt="preview" className="h-24 rounded-lg object-cover border border-border/50" />
            <button onClick={removeImage} className="absolute -top-1.5 -right-1.5 bg-background border border-border rounded-full p-0.5">
              <X className="h-3 w-3" />
            </button>
          </div>
        )}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="text-muted-foreground hover:text-foreground transition-colors"
            title="Adicionar imagem"
          >
            <ImageIcon className="h-4 w-4" />
          </button>
          <input ref={fileRef} type="file" accept="image/*" onChange={handleFile} className="hidden" />
          <span className="text-[10px] text-muted-foreground/50 flex-1">Ctrl+Enter para enviar</span>
          <Button
            size="sm"
            onClick={handleSubmit}
            disabled={uploading || (!text.trim() && !image)}
            className="h-7 px-3 text-xs"
          >
            {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
          </Button>
        </div>
      </div>
    </div>
  );
}

// ── Comment Item ────────────────────────────────────────────────
function CommentItem({ comment, currentUser, isAdmin, adminIds, onReact, onDelete, onReply, depth = 0 }) {
  const [showReplyForm, setShowReplyForm] = useState(false);
  const linksActive = adminIds.has(comment.author_id) || comment.links_approved;

  const handleReply = async (text, imageUrl) => {
    await onReply(comment.id, text, imageUrl);
    setShowReplyForm(false);
  };

  const canDelete = isAdmin || comment.author_id === currentUser?.id;

  return (
    <div className={depth > 0 ? 'pl-8 border-l border-border/30' : ''}>
      <div className="flex gap-2.5 items-start group">
        <Avatar className="h-7 w-7 flex-shrink-0 mt-0.5">
          <AvatarFallback className="text-[10px] bg-muted text-muted-foreground font-medium">
            {getInitials(comment.author_name)}
          </AvatarFallback>
        </Avatar>
        <div className="flex-1 min-w-0">
          <div className="bg-muted/40 rounded-xl px-3 py-2">
            <div className="flex items-baseline gap-1.5 mb-0.5">
              <span className="text-xs font-semibold">{comment.author_name}</span>
              <span className="text-[10px] text-muted-foreground">{formatRelativeTime(comment.created_at)}</span>
            </div>
            <RichText
              text={comment.content}
              linksActive={linksActive}
              className="text-sm leading-relaxed whitespace-pre-wrap break-words"
            />
            {comment.image_url && (
              <img
                src={comment.image_url}
                alt=""
                className="mt-2 max-h-48 rounded-lg object-cover cursor-pointer hover:opacity-90 transition-opacity"
                onClick={() => window.open(comment.image_url, '_blank')}
              />
            )}
          </div>
          <div className="flex items-center gap-3 mt-1 ml-1">
            <button
              onClick={() => onReact(comment.id)}
              className={`flex items-center gap-1 text-xs transition-colors ${
                comment.user_reacted ? 'text-rose-500' : 'text-muted-foreground hover:text-rose-400'
              }`}
            >
              <Heart className={`h-3 w-3 ${comment.user_reacted ? 'fill-rose-500' : ''}`} />
              {comment.reaction_count > 0 && <span>{comment.reaction_count}</span>}
            </button>
            {depth === 0 && (
              <button
                onClick={() => setShowReplyForm(v => !v)}
                className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
              >
                <CornerDownRight className="h-3 w-3" />
                Responder
              </button>
            )}
            {canDelete && (
              <button
                onClick={() => onDelete(comment.id)}
                className="ml-auto text-xs text-muted-foreground hover:text-destructive transition-colors opacity-0 group-hover:opacity-100"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            )}
          </div>

          {showReplyForm && (
            <div className="mt-2 ml-1">
              <CommentForm
                onSubmit={handleReply}
                currentUser={currentUser}
                placeholder={`Responder a ${comment.author_name}...`}
                autoFocus
              />
            </div>
          )}
        </div>
      </div>

      {/* Replies */}
      {comment.replies?.length > 0 && (
        <div className="mt-3 space-y-3">
          {comment.replies.map(reply => (
            <CommentItem
              key={reply.id}
              comment={reply}
              currentUser={currentUser}
              isAdmin={isAdmin}
              adminIds={adminIds}
              onReact={onReact}
              onDelete={onDelete}
              onReply={onReply}
              depth={1}
            />
          ))}
        </div>
      )}
    </div>
  );
}

// ── Post Full View ──────────────────────────────────────────────
function PostFull({ post, onReact }) {
  const youtubeId = getYouTubeId(post.video_url);
  const images = Array.isArray(post.image_urls) ? post.image_urls.filter(Boolean) : [];
  const grid = images.length === 1 ? 'grid-cols-1' : 'grid-cols-2';

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <Avatar className="h-9 w-9">
          <AvatarFallback className="text-sm bg-primary/10 text-primary font-semibold">
            {getInitials(post.author_name)}
          </AvatarFallback>
        </Avatar>
        <div>
          <p className="text-sm font-semibold flex items-center gap-1.5">
            {post.author_name}
            {post.is_pinned && <Pin className="h-3.5 w-3.5 text-primary" />}
          </p>
          <p className="text-xs text-muted-foreground">{formatRelativeTime(post.created_at)}</p>
        </div>
      </div>

      {post.title && <h1 className="text-lg font-bold leading-snug">{post.title}</h1>}

      {post.content && (
        <RichText
          text={post.content}
          linksActive={true}
          className="text-sm leading-relaxed whitespace-pre-wrap text-foreground/90"
        />
      )}

      {images.length > 0 && (
        <div className={`grid gap-1 rounded-xl overflow-hidden ${grid}`}>
          {images.map((url, i) => (
            <div key={i} className={`relative bg-muted ${images.length === 1 ? 'aspect-video' : 'aspect-square'}`}>
              <img
                src={url}
                alt=""
                className="w-full h-full object-cover cursor-pointer hover:opacity-95 transition-opacity"
                onClick={() => window.open(url, '_blank')}
              />
            </div>
          ))}
        </div>
      )}

      {youtubeId && (
        <div className="rounded-xl overflow-hidden aspect-video bg-black">
          <iframe
            src={`https://www.youtube.com/embed/${youtubeId}`}
            className="w-full h-full"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            title="YouTube video"
          />
        </div>
      )}

      {post.link_url && (
        <a
          href={post.link_url}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center gap-2 px-3 py-2.5 rounded-lg border border-border/50 bg-muted/30 hover:bg-muted/60 transition-colors"
        >
          <ExternalLink className="h-4 w-4 text-muted-foreground flex-shrink-0" />
          <div className="min-w-0">
            {post.link_title && <p className="text-xs font-medium truncate">{post.link_title}</p>}
            <p className="text-xs text-primary truncate">{post.link_url}</p>
          </div>
        </a>
      )}

      {/* Reaction bar */}
      <div className="flex items-center gap-4 py-3 border-t border-b border-border/40">
        <button
          onClick={() => onReact(post.id)}
          className={`flex items-center gap-2 text-sm font-medium transition-colors ${
            post.user_reacted ? 'text-rose-500' : 'text-muted-foreground hover:text-rose-400'
          }`}
        >
          <Heart className={`h-5 w-5 ${post.user_reacted ? 'fill-rose-500' : ''}`} />
          {post.user_reacted ? 'Curtido' : 'Curtir'}
          {post.reaction_count > 0 && <span className="text-xs">· {post.reaction_count}</span>}
        </button>
      </div>
    </div>
  );
}

// ── Main Page ───────────────────────────────────────────────────
export default function PostDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const returnTo = location.state?.returnTo || '/members/dashboard';
  const returnLabel = location.state?.returnLabel || 'Comunidade';
  const { currentUser, isAdmin } = useAuth();

  const [post, setPost] = useState(null);
  const [comments, setComments] = useState([]);
  const [adminIds, setAdminIds] = useState(new Set());
  const [loadingPost, setLoadingPost] = useState(true);
  const [loadingComments, setLoadingComments] = useState(true);

  const loadPost = useCallback(async () => {
    setLoadingPost(true);
    const data = await fetchPost(id);
    setPost(data);
    setLoadingPost(false);
  }, [id]);

  const loadComments = useCallback(async () => {
    setLoadingComments(true);
    const data = await fetchComments(id);
    setComments(data);
    setLoadingComments(false);
  }, [id]);

  useEffect(() => {
    loadPost();
    loadComments();
    fetchAdminIds().then(setAdminIds);
  }, [loadPost, loadComments]);

  // Build 2-level comment tree
  const commentTree = (() => {
    const top = comments.filter(c => !c.parent_id);
    const replies = comments.filter(c => c.parent_id);
    return top.map(c => ({ ...c, replies: replies.filter(r => r.parent_id === c.id) }));
  })();

  const handlePostReact = async (postId) => {
    setPost(prev => {
      if (!prev) return prev;
      const reacted = !prev.user_reacted;
      return { ...prev, user_reacted: reacted, reaction_count: (prev.reaction_count || 0) + (reacted ? 1 : -1) };
    });
    try { await togglePostReaction(postId); } catch { loadPost(); }
  };

  const handleCommentReact = async (commentId) => {
    setComments(prev => prev.map(c => {
      if (c.id !== commentId) return c;
      const reacted = !c.user_reacted;
      return { ...c, user_reacted: reacted, reaction_count: (c.reaction_count || 0) + (reacted ? 1 : -1) };
    }));
    try { await toggleCommentReaction(commentId); } catch { loadComments(); }
  };

  const handleComment = async (text, imageUrl) => {
    if (!currentUser) return;
    const newComment = await createComment({
      post_id: id,
      content: text,
      image_url: imageUrl || null,
      author_id: currentUser.id,
      author_name: currentUser.nome || currentUser.email || 'Membro',
    });
    setComments(prev => [...prev, { ...newComment, reaction_count: 0, user_reacted: false }]);
  };

  const handleReply = async (parentId, text, imageUrl) => {
    if (!currentUser) return;
    const newReply = await createComment({
      post_id: id,
      parent_id: parentId,
      content: text,
      image_url: imageUrl || null,
      author_id: currentUser.id,
      author_name: currentUser.nome || currentUser.email || 'Membro',
    });
    setComments(prev => [...prev, { ...newReply, reaction_count: 0, user_reacted: false }]);
  };

  const handleDeleteComment = async (commentId) => {
    try {
      await deleteComment(commentId);
      setComments(prev => prev.filter(c => c.id !== commentId && c.parent_id !== commentId));
    } catch {
      toast.error('Erro ao deletar comentário');
    }
  };

  const handleDeletePost = async () => {
    if (!window.confirm('Deletar esta publicação?')) return;
    try {
      await deletePost(id);
      toast.success('Publicação deletada');
      navigate('/members/dashboard');
    } catch {
      toast.error('Erro ao deletar publicação');
    }
  };

  if (loadingPost) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  if (!post) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4">
        <p className="text-muted-foreground">Publicação não encontrada.</p>
        <Button asChild variant="outline" size="sm">
          <Link to="/members/dashboard"><ArrowLeft className="mr-2 h-4 w-4" />Voltar</Link>
        </Button>
      </div>
    );
  }

  const topLevelCount = commentTree.length;
  const totalReplies = commentTree.reduce((acc, c) => acc + (c.replies?.length || 0), 0);
  const totalComments = topLevelCount + totalReplies;

  return (
    <div className="min-h-screen bg-muted/20 py-8">
      <Helmet><title>{post.title || 'Discussão'} | Comunidade</title></Helmet>

      <div className="max-w-2xl mx-auto px-4 sm:px-6">

        {/* Nav */}
        <div className="flex items-center justify-between mb-6">
          <Button asChild variant="ghost" size="sm" className="-ml-2 text-muted-foreground">
            <Link to={returnTo}>
              <ArrowLeft className="mr-2 h-4 w-4" />
              {returnLabel}
            </Link>
          </Button>
          {isAdmin && (
            <Button variant="ghost" size="sm" onClick={handleDeletePost} className="text-destructive hover:text-destructive hover:bg-destructive/10">
              <Trash2 className="h-4 w-4 mr-1.5" />
              Deletar
            </Button>
          )}
        </div>

        {/* Post */}
        <div className="bg-card border border-border/50 rounded-xl p-5 mb-6">
          <PostFull post={post} onReact={handlePostReact} />
        </div>

        {/* Comments */}
        <div className="space-y-5">
          <div className="flex items-center gap-2">
            <MessageCircle className="h-4 w-4 text-muted-foreground" />
            <span className="text-sm font-semibold">
              {totalComments === 0 ? 'Nenhum comentário' : `${totalComments} comentário${totalComments !== 1 ? 's' : ''}`}
            </span>
          </div>

          {/* New comment form */}
          <CommentForm onSubmit={handleComment} currentUser={currentUser} />

          {/* Comment list */}
          {loadingComments ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            </div>
          ) : (
            <div className="space-y-4">
              {commentTree.map(comment => (
                <CommentItem
                  key={comment.id}
                  comment={comment}
                  currentUser={currentUser}
                  isAdmin={isAdmin}
                  adminIds={adminIds}
                  onReact={handleCommentReact}
                  onDelete={handleDeleteComment}
                  onReply={handleReply}
                />
              ))}
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
