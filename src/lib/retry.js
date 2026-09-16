// Re-tentativa simples para erros transientes (429 = limite de taxa, 5xx).
// Espera com backoff exponencial antes de tentar de novo.
export async function withRetry(fn, { attempts = 4, baseDelay = 600 } = {}) {
  let lastErr;
  for (let i = 0; i < attempts; i++) {
    try {
      return await fn();
    } catch (e) {
      lastErr = e;
      // Não retenta se for o último tentativa
      if (i === attempts - 1) throw e;
      // Backoff: 600ms, 1200ms, 2400ms...
      const wait = baseDelay * Math.pow(2, i);
      await new Promise((r) => setTimeout(r, wait));
    }
  }
  throw lastErr;
}

// Executa chamadas em lotes sequenciais para reduzir requisições concorrentes
// (evita 429). Cada lote roda em paralelo; lotes rodam um após o outro.
export async function batchedAll(calls, batchSize = 3) {
  const results = [];
  for (let i = 0; i < calls.length; i += batchSize) {
    const batch = calls.slice(i, i + batchSize);
    // Cada item é uma função que retorna uma Promise
    const batchResults = await Promise.all(batch.map((fn) => fn()));
    results.push(...batchResults);
  }
  return results;
}