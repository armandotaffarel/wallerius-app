import { Input } from "@/components/ui/input";

// Campo de moeda com máscara ao digitar: o usuário digita apenas números e o
// valor aparece sempre no padrão brasileiro (R$ 13.500,25). "1350025",
// "13.500,25" ou qualquer pontuação digitada resultam no mesmo valor.
const fmt = (cents) =>
  `R$ ${(cents / 100).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function CurrencyMaskInput({ value, onChange, className = "", disabled = false, placeholder = "R$ 0,00" }) {
  const cents = Math.round((Number(value) || 0) * 100);
  const display = cents ? fmt(cents) : "";

  const handleChange = (e) => {
    const digits = e.target.value.replace(/\D/g, "").slice(0, 13);
    onChange(digits ? Number(digits) / 100 : 0);
  };

  return (
    <Input
      inputMode="numeric"
      value={display}
      onChange={handleChange}
      disabled={disabled}
      placeholder={placeholder}
      className={className}
    />
  );
}