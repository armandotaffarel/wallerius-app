import { useState, useEffect } from "react";
import { Input } from "@/components/ui/input";

function parseCurrencyInput(raw) {
  if (!raw) return 0;
  const trimmed = String(raw).trim();
  const hasComma = trimmed.includes(",");
  const hasRS = /r\$/i.test(trimmed);
  if (hasComma || hasRS) {
    let cleaned = trimmed.replace(/r\$/i, "").trim();
    cleaned = cleaned.replace(/\./g, "").replace(",", ".");
    return parseFloat(cleaned) || 0;
  }
  const digits = trimmed.replace(/\D/g, "");
  if (!digits) return 0;
  if (digits.length <= 4) return parseInt(digits, 10);
  const cents = digits.slice(-2);
  const intPart = digits.slice(0, -2) || "0";
  return parseFloat(`${intPart}.${cents}`);
}

function formatCurrency(value) {
  const num = Number(value) || 0;
  return `R$ ${num.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export default function CurrencyInput({ value, onChange, className = "", placeholder, required = false }) {
  const [text, setText] = useState(value ? formatCurrency(value) : "");

  useEffect(() => {
    setText(value ? formatCurrency(value) : "");
  }, [value]);

  const handleBlur = () => {
    const parsed = parseCurrencyInput(text);
    setText(parsed ? formatCurrency(parsed) : "");
    onChange(parsed);
  };

  return (
    <Input
      required={required}
      inputMode="decimal"
      value={text}
      onChange={(e) => setText(e.target.value)}
      onBlur={handleBlur}
      placeholder={placeholder}
      className={className}
    />
  );
}