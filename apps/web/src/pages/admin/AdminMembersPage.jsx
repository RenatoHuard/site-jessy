import React, { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext.jsx';
import { authGetSession } from '@/lib/authClient.js';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toast } from 'sonner';
import { Loader2, UserPlus, ShieldCheck, Calendar } from 'lucide-react';
import { Helmet } from 'react-helmet';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;

async function createAdminUser(nome, email, password, project = 'jr') {
  const res = await window.fetch(`${SUPABASE_URL}/auth/v1/signup`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: SUPABASE_KEY },
    body: JSON.stringify({ email, password, data: { nome, role: 'admin' } }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error_description || data.msg || 'Falha ao criar administrador');

  const userId = data.user?.id || data.id;
  const newToken = data.access_token;
  const adminToken = authGetSession()?.access_token;
  const patchToken = newToken || adminToken;

  if (userId && patchToken) {
    const projectFlags = project === 'rp'
      ? { role: 'admin', nome, rp_admin: true, rp_member: true }
      : { role: 'admin', nome, jr_admin: true, jr_member: true };

    await window.fetch(`${SUPABASE_URL}/rest/v1/profiles?id=eq.${userId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        apikey: SUPABASE_KEY,
        Authorization: `Bearer ${patchToken}`,
        Prefer: 'return=representation',
      },
      body: JSON.stringify(projectFlags),
    });
  }

  return data.user || data;
}

async function fetchAdmins(project = 'jr') {
  const session = authGetSession();
  const token = session?.access_token || SUPABASE_KEY;
  const flag = project === 'rp' ? 'rp_admin' : 'jr_admin';
  const res = await window.fetch(
    `${SUPABASE_URL}/rest/v1/profiles?${flag}=eq.true&select=id,nome,role,created_at&order=created_at.asc`,
    { headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${token}` } }
  );
  const data = await res.json();
  if (!res.ok) throw new Error(data?.message || data?.error || 'Erro ao carregar admins');
  return Array.isArray(data) ? data : [];
}

export default function AdminMembersPage({ project = 'jr' }) {
  const { currentUser } = useAuth();
  const [admins, setAdmins] = useState([]);
  const [loadingAdmins, setLoadingAdmins] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ nome: '', email: '', password: '', confirm: '' });

  const load = async () => {
    setLoadingAdmins(true);
    try {
      const data = await fetchAdmins(project);
      setAdmins(Array.isArray(data) ? data : []);
    } catch (e) {
      toast.error('Erro ao carregar lista de administradores');
    } finally {
      setLoadingAdmins(false);
    }
  };

  useEffect(() => { load(); }, []);

  const handleChange = (e) => setForm(prev => ({ ...prev, [e.target.name]: e.target.value }));

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.nome || !form.email || !form.password || !form.confirm) {
      toast.error('Preencha todos os campos');
      return;
    }
    if (form.password !== form.confirm) {
      toast.error('As senhas não coincidem');
      return;
    }
    if (form.password.length < 8) {
      toast.error('A senha deve ter pelo menos 8 caracteres');
      return;
    }

    setSaving(true);
    try {
      await createAdminUser(form.nome, form.email, form.password, project);
      toast.success(`Administrador "${form.nome}" criado com sucesso`);
      setForm({ nome: '', email: '', password: '', confirm: '' });
      await load();
    } catch (err) {
      const msg = err.message || 'Erro ao criar administrador';
      toast.error(msg.includes('already registered') ? 'Este email já está cadastrado' : msg);
    } finally {
      setSaving(false);
    }
  };

  const formatDate = (iso) => {
    if (!iso) return '—';
    return new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  return (
    <div className="p-6 space-y-8 overflow-y-auto h-full">
      <Helmet><title>Administradores | Admin</title></Helmet>

      <div>
        <h1 className="text-2xl font-bold">Administradores</h1>
        <p className="text-muted-foreground text-sm mt-1">
          Gerencie quem tem acesso ao painel administrativo.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">

        {/* Lista de admins */}
        <Card className="border-border/50 shadow-sm">
          <CardHeader className="flex flex-row items-center justify-between pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-amber-600" />
              Administradores Ativos
            </CardTitle>
            <span className="text-xs text-muted-foreground bg-muted px-2 py-1 rounded-full">
              {loadingAdmins ? '…' : admins.length}
            </span>
          </CardHeader>
          <CardContent>
            {loadingAdmins ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
              </div>
            ) : admins.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-6">Nenhum administrador encontrado.</p>
            ) : (
              <ul className="space-y-2">
                {admins.map((admin) => (
                  <li
                    key={admin.id}
                    className={`flex items-start gap-3 p-3 rounded-lg border ${admin.id === currentUser?.id ? 'border-primary/30 bg-primary/5' : 'border-border/50 bg-muted/20'}`}
                  >
                    <div className="w-8 h-8 rounded-full bg-amber-500/15 flex items-center justify-center flex-shrink-0 mt-0.5">
                      <ShieldCheck className="h-4 w-4 text-amber-600" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium truncate">
                        {admin.nome || '(sem nome)'}
                        {admin.id === currentUser?.id && (
                          <span className="ml-2 text-[10px] font-normal text-primary bg-primary/10 px-1.5 py-0.5 rounded-full">você</span>
                        )}
                      </p>
                      <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                        <Calendar className="h-3 w-3 flex-shrink-0" />desde {formatDate(admin.created_at)}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        {/* Formulário de criação */}
        <Card className="border-border/50 shadow-sm">
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <UserPlus className="h-4 w-4 text-primary" />
              Adicionar Administrador
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="nome">Nome Completo</Label>
                <Input
                  id="nome"
                  name="nome"
                  placeholder="Nome do administrador"
                  value={form.nome}
                  onChange={handleChange}
                  disabled={saving}
                  className="bg-background"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="email">Email</Label>
                <Input
                  id="email"
                  name="email"
                  type="email"
                  placeholder="email@exemplo.com"
                  value={form.email}
                  onChange={handleChange}
                  disabled={saving}
                  className="bg-background"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="password">Senha</Label>
                <Input
                  id="password"
                  name="password"
                  type="password"
                  placeholder="Mínimo 8 caracteres"
                  value={form.password}
                  onChange={handleChange}
                  disabled={saving}
                  className="bg-background"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="confirm">Confirmar Senha</Label>
                <Input
                  id="confirm"
                  name="confirm"
                  type="password"
                  placeholder="Repita a senha"
                  value={form.confirm}
                  onChange={handleChange}
                  disabled={saving}
                  className="bg-background"
                />
              </div>
              <Button type="submit" className="w-full mt-2" disabled={saving}>
                {saving ? (
                  <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Criando…</>
                ) : (
                  <><UserPlus className="mr-2 h-4 w-4" />Criar Administrador</>
                )}
              </Button>
            </form>
          </CardContent>
        </Card>

      </div>
    </div>
  );
}
