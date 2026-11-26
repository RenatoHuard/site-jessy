import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '@/contexts/AuthContext.jsx';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { toast } from 'sonner';
import {
  Loader2, Plus, Trash2, Pin, PinOff, Image as ImageIcon,
  Link as LinkIcon, Youtube, MessageCircle, Heart, X,
} from 'lucide-react';
import { Helmet } from 'react-helmet';
import { createPost, deletePost, fetchFeed, uploadCommunityImage } from '@/lib/communityClient.js';
import { formatRelativeTime } from '@/components/community/PostCard.jsx';

const EMPTY = {
  title: '',
  content: '',
  link_url: '',
  link_title: '',
  video_url: '',
  is_pinned: false,
};

export default function AdminCommunityPage({ project = 'jr' }) {
  const { currentUser } = useAuth();
  const [form, setForm] = useState(EMPTY);
  const [images, setImages] = useState([]); // File objects
  const [imagePreviews, setImagePreviews] = useState([]);
  const [saving, setSaving] = useState(false);
  const [posts, setPosts] = useState([]);
  const [loadingPosts, setLoadingPosts] = useState(true);
  const fileRef = useRef(null);

  const loadPosts = async () => {
    setLoadingPosts(true);
    try { setPosts(await fetchFeed(project, 50)); } finally { setLoadingPosts(false); }
  };

  useEffect(() => { loadPosts(); }, []);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setForm(prev => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
  };

  const handleFiles = (e) => {
    const files = Array.from(e.target.files || []);
    if (images.length + files.length > 4) { toast.error('Máximo de 4 imagens'); return; }
    setImages(prev => [...prev, ...files]);
    setImagePreviews(prev => [...prev, ...files.map(f => URL.createObjectURL(f))]);
  };

  const removeImage = (i) => {
    setImages(prev => prev.filter((_, idx) => idx !== i));
    setImagePreviews(prev => prev.filter((_, idx) => idx !== i));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.content.trim()) { toast.error('O texto é obrigatório'); return; }
    setSaving(true);
    try {
      // Upload images first
      const imageUrls = await Promise.all(images.map(f => uploadCommunityImage(f)));

      await createPost({
        title: form.title.trim() || null,
        content: form.content.trim(),
        image_urls: imageUrls,
        link_url: form.link_url.trim() || null,
        link_title: form.link_title.trim() || null,
        video_url: form.video_url.trim() || null,
        is_pinned: form.is_pinned,
        author_id: currentUser?.id,
        author_name: currentUser?.nome || 'Admin',
        project,
      });

      toast.success('Publicação criada!');
      setForm(EMPTY);
      setImages([]);
      setImagePreviews([]);
      await loadPosts();
    } catch (err) {
      toast.error(err.message || 'Erro ao publicar');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (postId) => {
    if (!window.confirm('Deletar esta publicação e todos os comentários?')) return;
    try {
      await deletePost(postId);
      toast.success('Publicação deletada');
      setPosts(prev => prev.filter(p => p.id !== postId));
    } catch {
      toast.error('Erro ao deletar');
    }
  };

  return (
    <div className="p-6 space-y-8 overflow-y-auto h-full">
      <Helmet><title>Comunidade | Admin</title></Helmet>

      <div>
        <h1 className="text-2xl font-bold">Comunidade</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Crie publicações, discussões e novidades para os membros.
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-8 items-start">

        {/* Formulário */}
        <Card className="border-border/50 shadow-sm">
          <CardHeader className="pb-4">
            <CardTitle className="text-base flex items-center gap-2">
              <Plus className="h-4 w-4 text-primary" />
              Nova Publicação
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">

              <div className="space-y-1.5">
                <Label htmlFor="title" className="text-xs text-muted-foreground">Título (opcional)</Label>
                <Input
                  id="title"
                  name="title"
                  value={form.title}
                  onChange={handleChange}
                  placeholder="Título da publicação"
                  disabled={saving}
                  className="bg-background"
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="content" className="text-xs text-muted-foreground">Texto *</Label>
                <Textarea
                  id="content"
                  name="content"
                  value={form.content}
                  onChange={handleChange}
                  placeholder="O que você quer compartilhar com a comunidade?"
                  disabled={saving}
                  rows={4}
                  className="bg-background resize-none"
                  required
                />
              </div>

              {/* Imagens */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="text-xs text-muted-foreground flex items-center gap-1.5">
                    <ImageIcon className="h-3.5 w-3.5" /> Imagens (até 4)
                  </Label>
                  {images.length < 4 && (
                    <button
                      type="button"
                      onClick={() => fileRef.current?.click()}
                      className="text-xs text-primary hover:underline"
                    >
                      + Adicionar
                    </button>
                  )}
                </div>
                <input ref={fileRef} type="file" accept="image/*" multiple onChange={handleFiles} className="hidden" />
                {imagePreviews.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {imagePreviews.map((src, i) => (
                      <div key={i} className="relative group">
                        <img src={src} alt="" className="h-16 w-16 object-cover rounded-lg border border-border/50" />
                        <button
                          type="button"
                          onClick={() => removeImage(i)}
                          className="absolute -top-1.5 -right-1.5 bg-background border border-border rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* YouTube */}
              <div className="space-y-1.5">
                <Label htmlFor="video_url" className="text-xs text-muted-foreground flex items-center gap-1.5">
                  <Youtube className="h-3.5 w-3.5" /> Link do YouTube (opcional)
                </Label>
                <Input
                  id="video_url"
                  name="video_url"
                  value={form.video_url}
                  onChange={handleChange}
                  placeholder="https://youtube.com/watch?v=..."
                  disabled={saving}
                  className="bg-background"
                />
              </div>

              {/* Link */}
              <div className="space-y-2">
                <Label className="text-xs text-muted-foreground flex items-center gap-1.5">
                  <LinkIcon className="h-3.5 w-3.5" /> Link externo (opcional)
                </Label>
                <Input
                  name="link_url"
                  value={form.link_url}
                  onChange={handleChange}
                  placeholder="https://..."
                  disabled={saving}
                  className="bg-background"
                />
                {form.link_url && (
                  <Input
                    name="link_title"
                    value={form.link_title}
                    onChange={handleChange}
                    placeholder="Título do link (opcional)"
                    disabled={saving}
                    className="bg-background"
                  />
                )}
              </div>

              {/* Fixar */}
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  name="is_pinned"
                  checked={form.is_pinned}
                  onChange={handleChange}
                  disabled={saving}
                  className="rounded border-border"
                />
                <span className="text-sm flex items-center gap-1">
                  <Pin className="h-3.5 w-3.5" />
                  Fixar no topo do feed
                </span>
              </label>

              <Button type="submit" className="w-full" disabled={saving}>
                {saving ? (
                  <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Publicando...</>
                ) : (
                  <>Publicar</>
                )}
              </Button>
            </form>
          </CardContent>
        </Card>

        {/* Lista de posts */}
        <Card className="border-border/50 shadow-sm">
          <CardHeader className="pb-3 flex flex-row items-center justify-between">
            <CardTitle className="text-base">Publicações Recentes</CardTitle>
            <span className="text-xs text-muted-foreground bg-muted px-2 py-1 rounded-full">
              {loadingPosts ? '…' : posts.length}
            </span>
          </CardHeader>
          <CardContent>
            {loadingPosts ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
              </div>
            ) : posts.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">
                Nenhuma publicação ainda.
              </p>
            ) : (
              <ul className="space-y-3">
                {posts.map(post => (
                  <li key={post.id} className="flex items-start gap-3 p-3 rounded-lg border border-border/50 group hover:bg-muted/20 transition-colors">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 mb-0.5">
                        {post.is_pinned && <Pin className="h-3 w-3 text-primary flex-shrink-0" />}
                        <p className="text-sm font-medium truncate">{post.title || post.content?.slice(0, 50) + '…'}</p>
                      </div>
                      <p className="text-xs text-muted-foreground">{formatRelativeTime(post.created_at)}</p>
                      <div className="flex items-center gap-3 mt-1">
                        <span className="flex items-center gap-1 text-xs text-muted-foreground">
                          <Heart className="h-3 w-3" />{post.reaction_count || 0}
                        </span>
                        <span className="flex items-center gap-1 text-xs text-muted-foreground">
                          <MessageCircle className="h-3 w-3" />{post.comment_count || 0}
                        </span>
                      </div>
                    </div>
                    <button
                      onClick={() => handleDelete(post.id)}
                      className="opacity-0 group-hover:opacity-100 transition-opacity text-muted-foreground hover:text-destructive flex-shrink-0 p-1"
                      title="Deletar"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

      </div>
    </div>
  );
}
