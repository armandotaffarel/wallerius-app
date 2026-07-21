// Nome de exibição padrão do usuário em toda a aplicação: apelido > nome cadastrado > nome da conta > e-mail.
export function getUserDisplayName(user) {
  if (!user) return "Usuário";
  return user.nickname || user.display_name || user.full_name || user.email || "Usuário";
}