import React, { useState, useEffect, useCallback } from 'react';
import { useAuth } from '@/contexts/AuthContext.jsx';
import { authGetSession } from '@/lib/authClient.js';
import { toast } from 'sonner';
import { Helmet } from 'react-helmet';
import { Loader2, Users, Check, X as XIcon, RefreshCw, Search } from 'lucide-react';
import { Input } from '@/components/ui/input';

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;

async function fetchAllClients() {
  const session = authGetSession();
  const token = session?.access_token || SUPABASE_KEY;
  const res = await window.fetch(
    `${SUPABASE_URL}/rest/v1/profiles?select=id,nome,role,jr_admin,rp_admin,jr_member,rp_member,created_at&order=created_at.desc&limit=500`,
    { headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${token}` } }
  );
  const data = await res.json();
  if (!res.ok) throw new Error(data?.message || 'Erro ao carregar clientes');
  return Array.isArray(data) ? data : [];
}

async function patchProfile(userId, fields) {
  const session = authGetSession();
  const token = session?.access_token || SUPABASE_KEY;
  const res = await window.fetch(`${SUPABASE_URL}/rest/v1/profiles?id=eq.${userId}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${token}`,
      Prefer: 'return=representation',
    },
    body: JSON.stringify(fields),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.message || 'Erro ao atualizar acesso');
  }
}

function Toggle({ active, onClick, disabled, color = 'primary' }) {
  const bg = active
    ? color === 'rp' ? '#C4634A' : 'hsl(var(--primary))'
    : 'hsl(var(--muted))';
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      title={active ? 'Revogar acesso' : 'Liberar acesso'}
      style={{
        width: '36px', height: '20px', borderRadius: '10px', border: 'none', cursor: disabled ? 'not-allowed' : 'pointer',
        background: bg, position: 'relative', transition: 'background 0.2s', flexShrink: 0, opacity: disabled ? 0.4 : 1,
      }}
    >
      <span style={{
        display: 'block', width: '14px', height: '14px', borderRadius: '50%', background: '#fff',
        position: 'absolute', top: '3px', left: active ? '19px' : '3px', transition: 'left 0.2s',
        boxShadow: '0 1px 3px rgba(0,0,0,0.3)',
      }} />
    </button>
  );
}

export default function AdminClientsPage() {
  const { currentUser, isJrAdmin, isRpAdmin } = useAuth();
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [toggling, setToggling] = useState(null); // userId being updated
  const [search, setSearch] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try { setClients(await fetchAllClients()); }
    catch { toast.error('Erro ao carregar clientes'); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const toggle = async (user, field) => {
    const newVal = !user[field];
    setToggling(user.id + field);
    setClients(prev => prev.map(c => c.id === user.id ? { ...c, [field]: newVal } : c));
    try {
      await patchProfile(user.id, { [field]: newVal });
      toast.success(newVal ? 'Acesso liberado' : 'Acesso revogado');
    } catch (err) {
      setClients(prev => prev.map(c => c.id === user.id ? { ...c, [field]: !newVal } : c));
      toast.error(err.message);
    } finally {
      setToggling(null);
    }
  };

  const formatDate = (iso) => {
    if (!iso) return '—';
    return new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  const filtered = clients.filter(c => {
    if (!search.trim()) return true;
    return (c.nome || '').toLowerCase().includes(search.toLowerCase());
  });

  // Separate admins from members for display
  const admins  = filtered.filter(c => c.role === 'admin');
  const members = filtered.filter(c => c.role !== 'admin');

  return (
    <div className="p-6 overflow-y-auto h-full space-y-6">
      <Helmet><title>Clientes | Admin</title></Helmet>

      <div>
        <h1 className="text-2xl font-bold flex items-center gap-2">
          <Users className="h-5 w-5 text-primary" />
          Clientes
        </h1>
        <p className="text-muted-foreground text-sm mt-1">
          Gerencie o acesso dos usuários às áreas de membros.
        </p>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap gap-4 text-xs text-muted-foreground">
        {isJrAdmin && (
          <span className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-sm bg-primary/80 inline-block" />
            JR = Área de Membros Jéssica Rayane
          </span>
        )}
        {isRpAdmin && (
          <span className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-sm inline-block" style={{ background: '#C4634A' }} />
            RP = Área de Membros Respira, Preta
          </span>
        )}
      </div>

      {/* Search + refresh */}
      <div className="flex gap-2 max-w-sm">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <Input
            placeholder="Buscar por nome…"
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-8 h-8 text-sm bg-background"
          />
        </div>
        <button
          onClick={load}
          disabled={loading}
          className="p-2 rounded-md border border-border text-muted-foreground hover:text-foreground transition-colors"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </div>
      ) : (
        <div className="space-y-6 max-w-3xl">

          {/* Members */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                Membros
              </h2>
              <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full">{members.length}</span>
            </div>

            {members.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">Nenhum membro encontrado.</p>
            ) : (
              <div className="rounded-xl border border-border/50 overflow-hidden">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border/50 bg-muted/30">
                      <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">Nome</th>
                      <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">Cadastro</th>
                      {isJrAdmin && <th className="text-center px-3 py-2.5 text-xs font-medium text-muted-foreground">JR</th>}
                      {isRpAdmin && <th className="text-center px-3 py-2.5 text-xs font-medium" style={{ color: '#9B4A35' }}>RP</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/30">
                    {members.map(c => (
                      <tr key={c.id} className="hover:bg-muted/20 transition-colors">
                        <td className="px-4 py-2.5">
                          <span className="font-medium truncate block max-w-[180px]">{c.nome || <span className="text-muted-foreground italic">(sem nome)</span>}</span>
                        </td>
                        <td className="px-4 py-2.5 text-xs text-muted-foreground whitespace-nowrap">
                          {formatDate(c.created_at)}
                        </td>
                        {isJrAdmin && (
                          <td className="px-3 py-2.5 text-center">
                            <div className="flex justify-center">
                              <Toggle
                                active={c.jr_member === true}
                                onClick={() => toggle(c, 'jr_member')}
                                disabled={toggling === c.id + 'jr_member' || c.id === currentUser?.id}
                              />
                            </div>
                          </td>
                        )}
                        {isRpAdmin && (
                          <td className="px-3 py-2.5 text-center">
                            <div className="flex justify-center">
                              <Toggle
                                active={c.rp_member === true}
                                onClick={() => toggle(c, 'rp_member')}
                                disabled={toggling === c.id + 'rp_member' || c.id === currentUser?.id}
                                color="rp"
                              />
                            </div>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Admins */}
          {admins.length > 0 && (
            <div>
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                  Administradores
                </h2>
                <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded-full">{admins.length}</span>
              </div>
              <div className="rounded-xl border border-border/50 overflow-hidden">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-border/50 bg-muted/30">
                      <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">Nome</th>
                      <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">Cadastro</th>
                      <th className="text-left px-4 py-2.5 text-xs font-medium text-muted-foreground">Acesso</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/30">
                    {admins.map(c => (
                      <tr key={c.id} className="hover:bg-muted/20 transition-colors">
                        <td className="px-4 py-2.5">
                          <span className="font-medium">{c.nome || '—'}</span>
                          {c.id === currentUser?.id && (
                            <span className="ml-2 text-[10px] text-primary bg-primary/10 px-1.5 py-0.5 rounded-full">você</span>
                          )}
                        </td>
                        <td className="px-4 py-2.5 text-xs text-muted-foreground">{formatDate(c.created_at)}</td>
                        <td className="px-4 py-2.5">
                          <div className="flex gap-1.5">
                            {c.jr_admin && <span className="text-[10px] bg-primary/10 text-primary px-1.5 py-0.5 rounded">JR Admin</span>}
                            {c.rp_admin && <span className="text-[10px] px-1.5 py-0.5 rounded" style={{ background: 'rgba(196,99,74,0.12)', color: '#9B4A35' }}>RP Admin</span>}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

        </div>
      )}
    </div>
  );
}
