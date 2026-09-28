import { useState } from 'react';
import { base44 } from '@/api/base44Client';
import StoredDocumentLink from '@/components/shared/StoredDocumentLink';
import { Button } from '@/components/ui/button';
export default function CrmPrivateDocuments({ documents = [], onChange, onBusy }) {
  const [busy,setBusy] = useState(false); const [error,setError] = useState('');
  const upload = async e => {
    const input=e.target, file=input.files?.[0]; if(!file)return;
    if(file.size > 25*1024*1024){setError('O arquivo deve ter até 25 MB.');return;}
    setBusy(true);onBusy?.(true);setError('');
    try { const {file_uri}=await base44.integrations.Core.UploadPrivateFile({file}); onChange([...documents,{name:file.name,url:file_uri}]); }
    catch(e){setError(e.message || 'Não foi possível anexar o arquivo.');}
    finally {setBusy(false);onBusy?.(false);input.value='';}
  };
  return <div className="space-y-3 border-t border-border pt-5">
    <h3 className="font-heading font-semibold">Documentos da oportunidade</h3>
    <p className="text-xs text-muted-foreground">PDF, imagens, planilhas e documentos. Novos anexos ficam em armazenamento privado.</p>
    {documents.map((doc,i)=><div key={`${doc.url}-${i}`} className="flex gap-3 items-center justify-between rounded-lg bg-muted/40 p-3 text-xs"><StoredDocumentLink uri={doc.url} label={doc.name} /><Button type="button" size="sm" variant="ghost" disabled={busy} onClick={()=>onChange(documents.filter((_,j)=>j!==i))}>Remover anexo</Button></div>)}
    <input aria-label="Anexar documento" type="file" accept=".pdf,.png,.jpg,.jpeg,.webp,.xls,.xlsx,.csv,.doc,.docx,.txt" disabled={busy} onChange={upload} className="text-xs max-w-full" />
    {busy && <p role="status" className="text-xs text-muted-foreground">Enviando documento…</p>}{error&&<p role="alert" className="text-xs text-destructive">{error}</p>}
  </div>;
}