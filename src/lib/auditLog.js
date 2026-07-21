import { base44 } from "@/api/base44Client";
import { getUserDisplayName } from "@/lib/userDisplay";

// Records a change to Policy/Commission for the master audit trail.
export async function logChange({ user, entityType, entityId, recordLabel, action, oldData, newData }) {
  let changedFields = [];
  if (action === "update" && oldData && newData) {
    changedFields = Object.keys(newData).filter(
      (k) => JSON.stringify(oldData[k] ?? null) !== JSON.stringify(newData[k] ?? null)
    );
    if (changedFields.length === 0) return; // nothing actually changed
  }

  await base44.entities.AuditLog.create({
    entity_type: entityType,
    entity_id: entityId || "",
    record_label: recordLabel || "",
    action,
    changed_fields: changedFields,
    previous_values: action === "update" ? oldData : undefined,
    new_values: action !== "delete" ? newData : undefined,
    user_email: user?.email || "",
    user_name: user ? getUserDisplayName(user) : "",
  });
}