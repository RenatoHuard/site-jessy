import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';
import { Helmet } from 'react-helmet';
import {
  Loader2, Shield, Check, Trash2, MessageCircle,
  ExternalLink, Link2, AlertTriangle,
} from 'lucide-react';
import {
  fetchPendingLinkComments, fetchAllComments, deleteComment,
  approveCommentLinks, fetchAdminIds, fetchPostsByIds,
} from '@/lib/communityClient.js';
import { formatRelativeTime, RichText } from '@/components/community/PostCard.jsx';

function CommentCard({ comment, postMap, adminIds, showApprove, onApprove, onDelete }) {
  const linksActive = adminIds.has(comment.author_id) || comment.links_approved;
  const post = postMap[comment.post_id];

  return (
    <div className="flex items-start gap-3 p-4 rounded-xl border border-border/50 bg-card hover:bg-muted/10 transition-colors">
      <div className="flex-1 min-w-0 space-y-1.5">
        {/* Meta */}
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs font-semibold">{comment.author_name}</span>
          <span className="text-[10px] text-muted-foreground">{formatRelativeTime(comment.created_at)}</span>
          {comment.parent_id && (
            <span className="text-[10px] bg-muted text-muted-foreground px-1.5 py-0.5 rounded">resposta</span>
          )}
        </div>

        {/* Post context */}
        {post && (
          <Link
            to={`/members/post/${comment.post_id}`}
            target="_blank"
            className="inline-flex items-center gap-1 text-[11px] text-muted-foreground hover:text-primary transition-colors"
          >
            <ExternalLink className="h-3 w-3 flex-shrink-0" />
            <span className="truncate max-w-xs">
              {post.title || post.content?.slice(0, 60) + '…'}
            </span>
          </Link>
        )}

        {/* Content */}
        <div className="mt-1">
          <RichText
            text={comment.content}
            linksActive={linksActive}
            className="text-sm text-foreground/85 leading-relaxed whitespace-pre-wrap break-words"
          />
        </div>

        {comment.image_url && (
          <img
            src={comment.image_url}
            alt=""
            className="mt-1.5 h-20 rounded-lg object-cover border border-border/40"
          />
        )}
      </div>

      {/* Actions */}
      <div className="flex flex-col gap-1.5 flex-shrink-0 pt-0.5">
        {showApprove && !comment.links_approved && (
          <Button
            size="sm"
            variant="outline"
            className="h-7 px-2.5 text-xs text-emerald-600 border-emerald-200 hover:bg-emerald-50 hover:text-emerald-700 hover:border-emerald-300"
            onClick={() => onApprove(comment.id)}
          >
            <Check className="h-3.5 w-3.5 mr-1" />
            Liberar
          </Button>
        )}
        {showApprove && comment.links_approved && (
          <span className="text-[11px] text-emerald-600 flex items-center gap-1 px-1">
            <Check className="h-3 w-3" /> Aprovado
          </span>
        )}
        <Button
          size="sm"
          variant="ghost"
          className="h-7 px-2.5 text-xs text-muted-foreground hover:text-destructive hover:bg-destructive/10"
          onClick={() => onDelete(comment.id)}
        >
          <Trash2 className="h-3.5 w-3.5" />
        </Button>
      </div>
    </div>
  );
}

export default function AdminModerationPage({ project = 'jr' }) {
  const [tab, setTab] = useState('pending');
  const [pendingComments, setPendingComments] = useState([]);
  const [allComments, setAllComments] = useState([]);
  const [adminIds, setAdminIds] = useState(new Set());
  const [postMap, setPostMap] = useState({});
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [pending, all, aIds] = await Promise.all([
        fetchPendingLinkComments(),
        fetchAllComments(200),
        fetchAdminIds(),
      ]);

      // Load post context first to filter by project
      const allIds = [...new Set([...pending, ...all].map(c => c.post_id).filter(Boolean))];
      const postsData = allIds.length ? await fetchPostsByIds(allIds) : [];
      const map = Object.fromEntries(postsData.map(p => [p.id, p]));
      setPostMap(map);

      setAdminIds(aIds);

      // Filter by project and exclude admin authors from pending
      const nonAdminPending = pending.filter(c =>
        !aIds.has(c.author_id) && map[c.post_id]?.project === project
      );
      const projectAll = all.filter(c => map[c.post_id]?.project === project);

      setPendingComments(nonAdminPending);
      setAllComments(projectAll);
    } finally {
      setLoading(false);
    }
  }, [project]);

  useEffect(() => { loadData(); }, [loadData]);

  const handleApprove = async (commentId) => {
    try {
      await approveCommentLinks(commentId);
      setPendingComments(prev => prev.filter(c => c.id !== commentId));
      setAllComments(prev => prev.map(c => c.id === commentId ? { ...c, links_approved: true } : c));
      toast.success('Links liberados com sucesso');
    } catch {
      toast.error('Erro ao liberar links');
    }
  };

  const handleDelete = async (commentId) => {
    try {
      await deleteComment(commentId);
      setPendingComments(prev => prev.filter(c => c.id !== commentId));
      setAllComments(prev => prev.filter(c => c.id !== commentId));
      toast.success('Comentário removido');
    } catch {
      toast.error('Erro ao remover comentário');
    }
  };

  const cardProps = { postMap, adminIds, onApprove: handleApprove, onDelete: handleDelete };

  return (
    <div className="p-6 space-y-6 overflow-y-auto h-full">
      <Helmet><title>Moderação | Admin</title></Helmet>

      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Shield className="h-5 w-5 text-primary" />
          Moderação
        </h1>
        <p className="text-muted-foreground text-sm mt-1">
          Revise links e comentários enviados pela comunidade.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 p-1 bg-muted rounded-lg w-fit">
        <button
          onClick={() => setTab('pending')}
          className={`px-4 py-1.5 rounded-md text-sm font-medium transition-colors flex items-center gap-1.5 ${
            tab === 'pending'
              ? 'bg-background shadow-sm text-foreground'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <Link2 className="h-3.5 w-3.5" />
          Links Pendentes
          {pendingComments.length > 0 && (
            <span className="bg-amber-100 text-amber-700 text-[10px] font-bold px-1.5 py-0.5 rounded-full min-w-[18px] text-center">
              {pendingComments.length}
            </span>
          )}
        </button>
        <button
          onClick={() => setTab('all')}
          className={`px-4 py-1.5 rounded-md text-sm font-medium transition-colors flex items-center gap-1.5 ${
            tab === 'all'
              ? 'bg-background shadow-sm text-foreground'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <MessageCircle className="h-3.5 w-3.5" />
          Todos os Comentários
          <span className="bg-muted-foreground/15 text-muted-foreground text-[10px] font-semibold px-1.5 py-0.5 rounded-full min-w-[18px] text-center">
            {loading ? '…' : allComments.length}
          </span>
        </button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <>
          {tab === 'pending' && (
            <div className="space-y-3 max-w-2xl">
              {pendingComments.length === 0 ? (
                <div className="text-center py-20 text-muted-foreground">
                  <Shield className="h-10 w-10 mx-auto mb-3 opacity-20" />
                  <p className="text-sm font-medium">Nenhum link pendente</p>
                  <p className="text-xs mt-1 opacity-60">Todos os links foram revisados.</p>
                </div>
              ) : (
                <>
                  <div className="flex items-center gap-2 mb-4 p-3 rounded-lg bg-amber-50 border border-amber-100">
                    <AlertTriangle className="h-4 w-4 text-amber-500 flex-shrink-0" />
                    <p className="text-xs text-amber-700">
                      {pendingComments.length} comentário{pendingComments.length !== 1 ? 's' : ''} com links aguardando revisão.
                      Revise o conteúdo antes de liberar.
                    </p>
                  </div>
                  {pendingComments.map(c => (
                    <CommentCard key={c.id} comment={c} showApprove={true} {...cardProps} />
                  ))}
                </>
              )}
            </div>
          )}

          {tab === 'all' && (
            <div className="space-y-3 max-w-2xl">
              {allComments.length === 0 ? (
                <p className="text-center py-20 text-sm text-muted-foreground">
                  Nenhum comentário ainda.
                </p>
              ) : (
                allComments.map(c => (
                  <CommentCard key={c.id} comment={c} showApprove={false} {...cardProps} />
                ))
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
