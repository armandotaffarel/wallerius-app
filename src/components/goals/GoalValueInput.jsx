import { useState, useEffect } from "react";
import { Input } from "@/components/ui/input";

// Formata o valor da meta em moeda brasileira (R$ 100.000,00).
// Diferente do CurrencyInput genérico, trata o número digitado como valor CHEIO
// (não assume centavos automáticos). Aceita "100000", "100000,00" ou "100.000,00".
function parseGoalValue(raw) {
  if (!raw) return 0;
  const trimmed = String(raw).replace(/r\$/i, "").trim();
  // Se houver vírgula, separa centavos.
  const commaIdx = trimmed.lastIndexOf(",");
  if (commaIdx >= 0 && commaIdx === trimmed.length - 3) {
    const intPart = trimmed.slice(0, commaIdx).replace(/\D/g, "");
    const cents = trimmed.slice(commaIdx + 1);
    return parseFloat(`${intPart || "0"}.${cents}`);
  }
  const digits = trimmed.replace(/\D/g, "");
  return digits ? parseInt(digits, 10) : 0;
}

function formatGoalValue(value) {
  const num = Number(value) || 0;
  return `R$ ${num.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export default function GoalValueInput({ value, onChange, className = "", placeholder = "R$ 0,00" }) {
  const [text, setText] = useState(value ? formatGoalValue(value) : "");

  useEffect(() => {
    setText(value ? formatGoalValue(value) : "");
  }, [value]);

  const handleBlur = () => {
    const parsed = parseGoalValue(text);
    setText(parsed ? formatGoalValue(parsed) : "");
    onChange(parsed);
  };

  return (
    <Input
      inputMode="decimal"
      value={text}
      onChange={(e) => setText(e.target.value)}
      onBlur={handleBlur}
      placeholder={placeholder}
      className={className}
    />
  );
}