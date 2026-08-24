// Painel compacto que exibe o resultado da verificação da IA (montagem):
// divergências entre PDF e cotação do sistema, e campos que não puderam ser
// preenchidos. Permite que o operador revise antes de gerar o PDF.
import { AlertTriangle, FileWarning, CheckCircle2, X } from "lucide-react";

export default function AssemblyVerificationBanner({ verificacao, onClose }) {
  if (!verificacao) return null;
  const divergencias = Array.isArray(verificacao.divergencias) ? verificacao.divergencias : [];
  const faltantes = Array.isArray(verificacao.campos_faltantes) ? verificacao.campos_faltantes : [];
  const resumo = (verificacao.resumo || "").toString().trim();
  const hasIssues = divergencias.length > 0 || faltantes.length > 0;

  return (
    <div className="mx-6 mt-3 rounded-lg border border-primary/20 bg-primary/5 px-3 py-2.5">
      <div className="flex items-start gap-2">
        {hasIssues ? (
          <AlertTriangle className="h-4 w-4 text-primary shrink-0 mt-0.5" />
        ) : (
          <CheckCircle2 className="h-4 w-4 text-secondary shrink-0 mt-0.5" />
        )}
        <div className="flex-1 min-w-0 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-primary">
              Verificação da IA {hasIssues ? "— atenção" : "— dados conferidos"}
            </span>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="text-muted-foreground hover:text-foreground"
                aria-label="Fechar verificação"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {resumo && (
            <p className="text-[12px] text-foreground/80 leading-snug">{resumo}</p>
          )}

          {divergencias.length > 0 && (
            <div className="space-y-1">
              {divergencias.slice(0, 4).map((d, i) => (
                <div key={i} className="flex items-start gap-1.5 text-[11px] text-foreground/80">
                  <FileWarning className="h-3 w-3 text-primary shrink-0 mt-0.5" />
                  <span>
                    <span className="font-medium text-foreground">{d.campo || "campo"}</span>:{" "}
                    sistema <span className="font-medium">{d.valor_sistema || "—"}</span> × PDF{" "}
                    <span className="font-medium">{d.valor_pdf || "—"}</span>
                    {d.observacao ? ` — ${d.observacao}` : ""}
                  </span>
                </div>
              ))}
              {divergencias.length > 4 && (
                <p className="text-[11px] text-muted-foreground pl-4">
                  +{divergencias.length - 4} outras divergências…
                </p>
              )}
            </div>
          )}

          {faltantes.length > 0 && (
            <p className="text-[11px] text-foreground/70">
              <span className="font-medium text-foreground">Campos não preenchidos:</span>{" "}
              {faltantes.join(", ")}
            </p>
          )}

          {!hasIssues && !resumo && (
            <p className="text-[11px] text-muted-foreground">Nenhuma divergência detectada.</p>
          )}
        </div>
      </div>
    </div>
  );
}