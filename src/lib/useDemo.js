import { isDemoActive } from "@/lib/demoMode";

// Hook simples: reflete o estado do modo demo (incluindo ?demo=1).
// O valor é definido durante o login (AuthContext) e permanece estável na sessão.
export function useDemo() {
  return isDemoActive();
}