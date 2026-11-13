import { getUserDisplayName } from "@/lib/userDisplay";

// Converte a opção escolhida no seletor de Vendedor nos dados gravados no processo.
// "revenda:<id>" → a própria revenda é a vendedora (sem vendedor exclusivo);
// "preposto:<id>" → preposto sem cadastro; demais valores → e-mail do vendedor.
export function resolveResponsible(value, { vendedores, revendas, prepostos }) {
  // A revenda do vendedor/preposto só acompanha a escolha quando é uma revenda válida.
  const knownReseller = (id) => (revendas.some((r) => r.id === id) ? id : undefined);
  if (value.startsWith("revenda:")) {
    const r = revendas.find((x) => x.id === value.slice(8));
    return { salesperson_email: r.email, salesperson_name: r.name, reseller_id: r.id };
  }
  if (value.startsWith("preposto:")) {
    const p = prepostos.find((x) => x.id === value.slice(9));
    return {
      preposto_id: p.id,
      salesperson_email: p.email || "",
      salesperson_name: p.nome,
      reseller_id: knownReseller(p.reseller_id),
    };
  }
  const v = vendedores.find((u) => u.email === value);
  return {
    salesperson_email: value,
    salesperson_name: getUserDisplayName(v),
    reseller_id: knownReseller(v.reseller_id),
  };
}

// Opção que corresponde ao responsável atualmente gravado no processo.
export function currentResponsibleValue(quote, { vendedores, revendas }) {
  const email = quote.salesperson_email || "";
  if (quote.preposto_id && (quote.preposto_email || "") === email) return `preposto:${quote.preposto_id}`;
  const isAccount = vendedores.some((v) => v.email === email);
  const reseller = revendas.find((r) => r.email === email && r.id === quote.reseller_id);
  return email && reseller && !isAccount ? `revenda:${reseller.id}` : email;
}