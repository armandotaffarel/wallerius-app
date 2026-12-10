import { useNavigate } from "react-router-dom";

// Transforma um nome de cliente em um link clicável que leva direto à página
// de processos do cliente (cotações, tarefas, oportunidades e apólices).
// Hover sublinha o nome indicando que é clicável.
//  • Com client_id: vai direto ao cliente vinculado.
//  • Sem client_id, mas com nome: busca clientes cadastrados pelo nome.
//  • Sem nome: renderiza texto comum (sem link).
export default function ClientNameLink({ clientId, name, className = "", fallback = "—" }) {
  const navigate = useNavigate();
  if (!clientId && !name) return <span className={className}>{fallback}</span>;
  if (!clientId) {
    return (
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          navigate(`/processos-clientes?nome=${encodeURIComponent(name)}`);
        }}
        className={`text-left text-primary hover:underline underline-offset-2 cursor-pointer ${className}`}
        title={`Buscar processos de ${name}`}
      >
        {name}
      </button>
    );
  }
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        navigate(`/processos-clientes/${clientId}`);
      }}
      className={`text-left text-primary hover:underline underline-offset-2 cursor-pointer ${className}`}
      title={`Ver processos de ${name || "cliente"}`}
    >
      {name || fallback}
    </button>
  );
}