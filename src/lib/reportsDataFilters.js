// Data de referência do último reset do banco — registros anteriores a esta data são ignorados
// nos relatórios e cálculos financeiros (Comissões, Relatórios, Resumo Mensal), para que todos
// os módulos financeiros considerem exatamente o mesmo conjunto de dados.
export const DATA_RESET_DATE = "2026-07-13T00:00:00.000Z";
export const afterReset = (record) => !record.created_date || record.created_date >= DATA_RESET_DATE;