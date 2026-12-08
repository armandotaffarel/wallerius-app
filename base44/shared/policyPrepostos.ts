// Prepostos do processo (Quote) → campos denormalizados da apólice (Policy).
//
// A apólice nasce do fechamento da cotação e precisa carregar os prepostos
// vinculados para que cada preposto enxergue, via RLS, as apólices em que
// participa. Centralizado aqui para que todo caminho que cria ou sincroniza
// apólice use exatamente a mesma regra (novas apólices e correções futuras).

export function prepostoFieldsFromQuote(quote: any) {
  const q = quote || {};
  return {
    preposto_email: q.preposto_email || '',
    preposto1_vendedor_email: q.preposto1_vendedor_email || '',
    preposto2_vendedor_email: q.preposto2_vendedor_email || '',
  };
}