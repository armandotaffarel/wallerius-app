// Agrupa chamadas repetidas numa única execução após `wait` ms.
// Usado nas assinaturas realtime: sem isso, uma rajada de gravações
// (contatos, tarefas, cotações) dispara um refetch completo para cada evento.
export function coalesce(fn, wait = 1500) {
  let timer = null;
  const wrapped = (...args) => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      fn(...args);
    }, wait);
  };
  wrapped.cancel = () => {
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
  };
  return wrapped;
}