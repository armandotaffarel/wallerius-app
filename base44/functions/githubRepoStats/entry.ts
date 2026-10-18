import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

// Busca estatísticas (stars, forks, watchers) de uma lista de repositórios GitHub
// usando a conexão compartilhada (conta do builder). Escopo mínimo: public_repo.
// Recebe args.repos = ["owner/repo", ...].
export default async function (req) {
  try {
    const base44 = createClientFromRequest(req);
    const user = await base44.auth.me();
    if (!user) return Response.json({ error: 'Unauthorized' }, { status: 401 });

    const payload = await req.json().catch(() => ({}));
    const repos = (payload?.args?.repos || [])
      .map((r) => String(r).trim())
      .filter((r) => r && r.includes('/'));

    if (!repos.length) return Response.json({ stats: [] });

    const { accessToken } = await base44.asServiceRole.connectors.getConnection('github');

    const stats = [];
    for (const repo of repos) {
      const [owner, name] = repo.split('/');
      if (!owner || !name) {
        stats.push({ repo, error: 'formato inválido (use owner/repo)' });
        continue;
      }
      try {
        const res = await fetch(`https://api.github.com/repos/${owner}/${name}`, {
          headers: {
            Authorization: `Bearer ${accessToken}`,
            Accept: 'application/vnd.github+json',
            'User-Agent': 'wallerius-app',
          },
        });
        if (!res.ok) {
          stats.push({ repo, error: res.status === 404 ? 'repositório não encontrado' : `HTTP ${res.status}` });
          continue;
        }
        const j = await res.json();
        stats.push({
          repo,
          full_name: j.full_name,
          html_url: j.html_url,
          description: j.description || '',
          stars: j.stargazers_count ?? 0,
          forks: j.forks_count ?? 0,
          watchers: j.subscribers_count ?? j.watchers_count ?? 0,
          open_issues: j.open_issues_count ?? 0,
          updated_at: j.updated_at || '',
        });
      } catch (e) {
        stats.push({ repo, error: e.message });
      }
    }

    return Response.json({ stats });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}