import { useEffect, useState } from "react";
import { base44 } from "@/api/base44Client";

// Contas que podem responder por um processo: vendedores e contas de revenda.
const ROLES = ["vendedor", "admin_revenda", "revenda"];

// Opções de vendedor/revenda de um processo. Só carrega quando `enabled`
// (ao abrir a edição), para não pesar a abertura da tela.
export default function useResponsibleOptions(enabled) {
  const [options, setOptions] = useState({ vendedores: [], revendas: [], prepostos: [], loaded: false });

  useEffect(() => {
    if (!enabled) return;
    const usersByRole = ROLES.map((role) =>
      base44.functions.invoke("listUsersByRole", { role }).then((res) => res.data?.users || [])
    );
    Promise.all([
      Promise.all(usersByRole),
      base44.entities.Reseller.filter({ status: "active" }, "name", 200),
      base44.entities.Preposto.filter({ status: "ativo" }, "nome", 500),
    ]).then(([users, revendas, prepostos]) =>
      setOptions({ vendedores: users.flat(), revendas, prepostos, loaded: true })
    );
  }, [enabled]);

  return options;
}