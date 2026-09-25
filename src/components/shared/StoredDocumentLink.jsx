import { useState } from 'react';
import { base44 } from '@/api/base44Client';

export default function StoredDocumentLink({ uri, label = 'Ver documento' }) {
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  if (!uri) return <span>—</span>;
  if (/^https?:\/\//i.test(uri)) return <a href={uri} target="_blank" rel="noopener noreferrer" className="text-primary underline" onClick={e => e.stopPropagation()}>{label}</a>;
  const prepare = async (event) => {
    event.stopPropagation();
    setLoading(true); setError('');
    try {
      const result = await base44.integrations.Core.CreateFileSignedUrl({ file_uri: uri, expires_in: 300 });
      setUrl(result.signed_url);
    } catch (err) { setError('Não foi possível abrir o documento. Tente novamente.'); }
    finally { setLoading(false); }
  };
  return <span onClick={e => e.stopPropagation()}>
    {url ? <a href={url} target="_blank" rel="noopener noreferrer" className="text-primary underline" onClick={() => setUrl('')}>Abrir documento</a> : <button type="button" disabled={loading} onClick={prepare} className="text-primary underline disabled:opacity-50">{loading ? 'Preparando...' : label}</button>}
    {error && <span role="alert" className="block text-xs text-destructive">{error}</span>}
  </span>;
}