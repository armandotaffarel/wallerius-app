import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';

export default function CrmField({ label, name, value, onChange, options, multiline, required, ...props }) {
  const shared = { id: `crm-${name}`, name, value: value ?? '', onChange: e => onChange(e.target.value), required, ...props };
  return <label className="block space-y-2 text-xs font-medium min-w-0" htmlFor={`crm-${name}`}>
    <span>{label}{required ? ' *' : ''}</span>
    {options ? <select {...shared} className="w-full h-10 rounded-md border border-input bg-card text-foreground px-3 text-sm"><option value="">Selecione</option>{options.map(([key, text]) => <option key={key} value={key}>{text}</option>)}</select>
      : multiline ? <Textarea {...shared} rows={4} /> : <Input {...shared} className="bg-card" />}
  </label>;
}