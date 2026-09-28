import { createContext, useContext, useState } from "react";
import ConfirmDeleteDialog from "@/components/shared/ConfirmDeleteDialog";
import MasterPasswordDialog from "@/components/shared/MasterPasswordDialog";

const DeleteGuardContext = createContext(null);

export function DeleteGuardProvider({ children }) {
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [pending, setPending] = useState(null);
  const [masterOpen, setMasterOpen] = useState(false);
  const [masterPending, setMasterPending] = useState(null);

  const requestDeleteConfirmation = (onConfirm, message) => {
    setPending({ onConfirm, message: message || "Esta ação não pode ser desfeita." });
    setConfirmOpen(true);
  };

  // Exige autorização do Master + senha (ex.: exclusão de cotações).
  const requestMasterPasswordConfirmation = (onConfirm, message) => {
    setMasterPending({ onConfirm, message: message || "Esta ação exige a senha do Master." });
    setMasterOpen(true);
  };

  const handleConfirmOpenChange = (v) => {
    setConfirmOpen(v);
    if (!v) setPending(null);
  };
  const handleMasterOpenChange = (v) => {
    setMasterOpen(v);
    if (!v) setMasterPending(null);
  };

  return (
    <DeleteGuardContext.Provider value={{ requestDeleteConfirmation, requestMasterPasswordConfirmation }}>
      {children}
      <ConfirmDeleteDialog
        open={confirmOpen}
        onOpenChange={handleConfirmOpenChange}
        message={pending?.message}
        onConfirm={async () => { await pending?.onConfirm(); }}
      />
      <MasterPasswordDialog
        open={masterOpen}
        onOpenChange={handleMasterOpenChange}
        message={masterPending?.message}
        onConfirm={async () => { await masterPending?.onConfirm(); }}
      />
    </DeleteGuardContext.Provider>
  );
}

export function useDeleteGuard() {
  const ctx = useContext(DeleteGuardContext);
  if (!ctx) throw new Error("useDeleteGuard must be used within a DeleteGuardProvider");
  return ctx;
}