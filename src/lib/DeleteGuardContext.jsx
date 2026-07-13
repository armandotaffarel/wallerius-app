import { createContext, useContext, useState } from "react";
import MasterPasswordDialog from "@/components/shared/MasterPasswordDialog";

const DeleteGuardContext = createContext(null);

export function DeleteGuardProvider({ children }) {
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(null);

  const requestDeleteConfirmation = (onConfirm, message) => {
    setPending({ onConfirm, message: message || "Esta ação não pode ser desfeita." });
    setOpen(true);
  };

  const handleOpenChange = (v) => {
    setOpen(v);
    if (!v) setPending(null);
  };

  return (
    <DeleteGuardContext.Provider value={{ requestDeleteConfirmation }}>
      {children}
      <MasterPasswordDialog
        open={open}
        onOpenChange={handleOpenChange}
        message={pending?.message}
        onConfirm={async () => { await pending?.onConfirm(); }}
      />
    </DeleteGuardContext.Provider>
  );
}

export function useDeleteGuard() {
  const ctx = useContext(DeleteGuardContext);
  if (!ctx) throw new Error("useDeleteGuard must be used within a DeleteGuardProvider");
  return ctx;
}