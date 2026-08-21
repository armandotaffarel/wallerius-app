import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";

export function Field({ label, value, onChange, placeholder, type = "text", required, rows, className }) {
  if (rows) {
    return (
      <div className={className}>
        {label && <Label className="text-xs text-slate-600 mb-1 block">{label}{required && " *"}</Label>}
        <Textarea
          value={value ?? ""}
          onChange={(e) => onChange?.(e.target.value)}
          placeholder={placeholder}
          rows={rows}
          className="bg-white border-[#e2e8f0] rounded-md text-sm"
        />
      </div>
    );
  }
  return (
    <div className={className}>
      {label && <Label className="text-xs text-slate-600 mb-1 block">{label}{required && " *"}</Label>}
      <Input
        type={type}
        value={value ?? ""}
        onChange={(e) => onChange?.(e.target.value)}
        placeholder={placeholder}
        className="bg-white border-[#e2e8f0] rounded-md h-9 text-sm"
      />
    </div>
  );
}

export function SelectField({ label, value, onChange, options, placeholder, required, className }) {
  return (
    <div className={className}>
      {label && <Label className="text-xs text-slate-600 mb-1 block">{label}{required && " *"}</Label>}
      <Select value={value || ""} onValueChange={onChange}>
        <SelectTrigger className="bg-white border-[#e2e8f0] rounded-md h-9 text-sm">
          <SelectValue placeholder={placeholder || "Selecione..."} />
        </SelectTrigger>
        <SelectContent>
          {options.map((o) => (
            <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

export function Card({ title, children, right }) {
  return (
    <div className="bg-white border border-[#e2e8f0] rounded-lg shadow-sm">
      {title && (
        <div className="flex items-center justify-between px-5 py-3 border-b border-[#e2e8f0]">
          <h3 className="text-sm font-semibold text-slate-800">{title}</h3>
          {right}
        </div>
      )}
      <div className="p-5">{children}</div>
    </div>
  );
}