import { situationLabels, situationStyles } from '@/lib/crmWorkspace';
export default function CrmSituationBadge({ situation }) {
  const style = situationStyles[situation] || situationStyles.andamento;
  const label = situationLabels[situation] || situation;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider ${style.badge}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
      {label}
    </span>
  );
}