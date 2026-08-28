// Helper compartilhado para gerar o próximo número de processo Quote (7 dígitos).
// Garante o mesmo contador único 'quote_process_number' entre os handlers que
// precisam criar processos (quoteProcessAction e walletRenewalScheduler).

export async function nextProcessNumber(svc) {
  for (let i = 0; i < 10; i++) {
    let counters = await svc.entities.Counter.filter({ name: 'quote_process_number' });
    let counter = counters[0];
    if (!counter) {
      try {
        counter = await svc.entities.Counter.create({ name: 'quote_process_number', value: 0 });
      } catch (e) {
        counters = await svc.entities.Counter.filter({ name: 'quote_process_number' });
        counter = counters[0];
      }
    }
    const current = counter.value || 0;
    const next = current + 1;
    await svc.entities.Counter.updateMany({ id: counter.id, value: current }, { $set: { value: next } });
    const check = await svc.entities.Counter.filter({ id: counter.id });
    if (check[0] && check[0].value === next) {
      return String(next).padStart(7, '0');
    }
    await new Promise((r) => setTimeout(r, 60 + Math.random() * 120));
  }
  throw new Error('Não foi possível gerar o número do processo. Tente novamente.');
}