import { base44 } from "@/api/base44Client";

// Convida um usuário por e-mail e aplica o cargo customizado (vendedor, backoffice, etc.)
// com retentativas de lookup — o registro pode não estar disponível imediatamente
// após o convite, especialmente sob carga no banco de dados.
//
// Retorna { ok: boolean, user?: object, error?: string }
export async function inviteAndSetRole(email, role, displayName, nickname) {
  const cleanEmail = email.trim();
  const platformRole = role === "master" ? "admin" : "user";

  // 1. Envia o convite (cria o usuário na plataforma)
  await base44.users.inviteUser(cleanEmail, platformRole);

  // 2. Tenta localizar o usuário recém-criado com retentativas
  //    (delay entre convite e disponibilidade do registro + possíveis timeouts de DB)
  let created = null;
  let lastError = null;
  for (let attempt = 0; attempt < 6; attempt++) {
    try {
      const list = await base44.entities.User.list("-created_date", 200);
      created = (list || []).find(
        (u) => (u.email || "").toLowerCase() === cleanEmail.toLowerCase()
      );
      if (created) break;
    } catch (e) {
      lastError = e;
    }
    await new Promise((r) => setTimeout(r, 1500));
  }

  if (!created) {
    return {
      ok: false,
      error:
        "Convite enviado, mas não foi possível aplicar o cargo automaticamente agora. Acesse a lista de usuários para definir o cargo manualmente." +
        (lastError ? ` (Detalhe: ${lastError.message || lastError})` : ""),
    };
  }

  // 3. Aplica o cargo customizado + nome/apelido
  const updates = { role };
  if (displayName?.trim()) updates.display_name = displayName.trim();
  if (nickname?.trim()) updates.nickname = nickname.trim();

  await base44.entities.User.update(created.id, updates);
  return { ok: true, user: created };
}