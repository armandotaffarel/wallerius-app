import { useState, useEffect, useCallback } from "react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Star, GitFork, Eye, Plus, RefreshCw, X, Github, AlertCircle } from "lucide-react";

// Painel de estatísticas GitHub (stars, forks, watchers) para o dashboard Master.
// A lista de repositórios monitorados é persistida em AppSettings.github_repos.
// A busca das estatísticas usa a conexão compartilhada (conta do builder) via função backend.
export default function GitHubStatsPanel() {
  const [repos, setRepos] = useState([]);
  const [settingsId, setSettingsId] = useState(null);
  const [stats, setStats] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [newRepo, setNewRepo] = useState("");
  const [error, setError] = useState("");

  const fetchStats = useCallback(async (list) => {
    if (!list.length) { setStats([]); return; }
    setRefreshing(true);
    setError("");
    try {
      const res = await base44.functions.invoke("githubRepoStats", { args: { repos: list } });
      setStats(res?.data?.stats || []);
    } catch (e) {
      setError("Não foi possível buscar as estatísticas do GitHub.");
    } finally {
      setRefreshing(false);
    }
  }, []);

  const loadSettings = useCallback(async () => {
    try {
      const list = await base44.entities.AppSettings.list("-created_date", 10);
      const settings = list[0];
      if (settings) {
        setSettingsId(settings.id);
        setRepos(settings.github_repos || []);
        return settings.github_repos || [];
      }
      setRepos([]);
      return [];
    } catch (e) {
      setError("Sem permissão para carregar as configurações.");
      return [];
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    (async () => {
      const list = await loadSettings();
      await fetchStats(list);
    })();
  }, [loadSettings, fetchStats]);

  const persistRepos = async (next) => {
    const clean = next.map((r) => r.trim()).filter(Boolean);
    setRepos(clean);
    try {
      if (settingsId) {
        await base44.entities.AppSettings.update(settingsId, { github_repos: clean });
      } else {
        const created = await base44.entities.AppSettings.create({ github_repos: clean });
        setSettingsId(created.id);
      }
    } catch (e) {
      setError("Falha ao salvar a lista de repositórios.");
    }
  };

  const handleAdd = async () => {
    const value = newRepo.trim().replace(/^https?:\/\/github\.com\//, "").replace(/\/$/, "");
    if (!value || !value.includes("/")) { setError("Informe no formato owner/repo."); return; }
    if (repos.some((r) => r.toLowerCase() === value.toLowerCase())) { setNewRepo(""); return; }
    setNewRepo("");
    const next = [...repos, value];
    await persistRepos(next);
    await fetchStats(next);
  };

  const handleRemove = async (repo) => {
    const next = repos.filter((r) => r !== repo);
    await persistRepos(next);
    setStats((prev) => prev.filter((s) => s.repo !== repo));
  };

  if (loading) return null;

  return (
    <div className="bg-white border border-slate-200/70 rounded-xl shadow-[0_1px_2px_rgba(15,40,23,0.04)] overflow-hidden">
      <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-100">
        <div className="flex items-center gap-2">
          <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-slate-900 text-white">
            <Github className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-semibold text-slate-800 font-heading">Estatísticas dos Repositórios</h3>
            <p className="text-[11px] text-slate-400">GitHub · stars, forks e watchers</p>
          </div>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => fetchStats(repos)}
          disabled={refreshing || !repos.length}
          className="h-8 text-xs text-slate-500 hover:text-slate-800"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin" : ""}`} />
          Atualizar
        </Button>
      </div>

      <div className="px-5 py-3 border-b border-slate-50">
        <div className="flex gap-2">
          <Input
            value={newRepo}
            onChange={(e) => { setNewRepo(e.target.value); setError(""); }}
            onKeyDown={(e) => e.key === "Enter" && handleAdd()}
            placeholder="owner/repo"
            className="h-8 text-sm"
          />
          <Button size="sm" onClick={handleAdd} className="h-8">
            <Plus className="h-3.5 w-3.5" />
            Adicionar
          </Button>
        </div>
        {error && <p className="text-[11px] text-destructive mt-1.5 flex items-center gap-1"><AlertCircle className="h-3 w-3" />{error}</p>}
      </div>

      {!repos.length ? (
        <div className="px-5 py-10 text-center text-sm text-slate-400">
          Nenhum repositório monitorado. Adicione acima no formato <span className="font-mono text-slate-500">owner/repo</span>.
        </div>
      ) : (
        <div className="divide-y divide-slate-50">
          {stats.map((s) => (
            <div key={s.repo} className="flex items-center gap-4 px-5 py-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <a href={s.html_url || `https://github.com/${s.repo}`} target="_blank" rel="noreferrer" className="text-sm font-medium text-slate-800 hover:text-primary truncate">
                    {s.full_name || s.repo}
                  </a>
                  {s.error && <span className="text-[11px] text-destructive flex items-center gap-1"><AlertCircle className="h-3 w-3" />{s.error}</span>}
                </div>
                {s.description && <p className="text-[11px] text-slate-400 truncate mt-0.5">{s.description}</p>}
              </div>
              {!s.error && (
                <div className="flex items-center gap-4 shrink-0">
                  <span className="flex items-center gap-1 text-xs text-slate-600" title="Stars">
                    <Star className="h-3.5 w-3.5 text-amber-500" />
                    {s.stars}
                  </span>
                  <span className="flex items-center gap-1 text-xs text-slate-600" title="Forks">
                    <GitFork className="h-3.5 w-3.5 text-slate-400" />
                    {s.forks}
                  </span>
                  <span className="flex items-center gap-1 text-xs text-slate-600" title="Watchers">
                    <Eye className="h-3.5 w-3.5 text-slate-400" />
                    {s.watchers}
                  </span>
                </div>
              )}
              <button onClick={() => handleRemove(s.repo)} className="text-slate-300 hover:text-destructive shrink-0" title="Remover">
                <X className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}