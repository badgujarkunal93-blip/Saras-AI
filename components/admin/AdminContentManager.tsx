// components/admin/AdminContentManager.tsx
'use client';

import React, { useState, useEffect, useRef } from 'react';
import {
  FolderArchive,
  Upload,
  Copy,
  Check,
  FileText,
  Video,
  Image as ImageIcon,
  ExternalLink,
  Download,
  Trash2,
} from 'lucide-react';
import {
  NEO_BORDER,
  NEO_BORDER_SM,
  NeoBadge,
  NeoButton,
} from '@/components/ui/NeoBrutalPrimitives';

export function AdminContentManager() {
  const [assets, setAssets] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [folderFilter, setFolderFilter] = useState('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadAssets = async () => {
    try {
      const url = folderFilter === 'all' ? '/api/upload' : `/api/upload?folder=${folderFilter}`;
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        setAssets(data.assets || []);
      }
    } catch (err) {
      console.error('Failed to load assets:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAssets();
  }, [folderFilter]);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    const formData = new FormData();
    formData.append('file', file);
    formData.append('folder', folderFilter === 'all' ? 'general' : folderFilter);

    try {
      const res = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });
      if (res.ok) {
        loadAssets();
      } else {
        const data = await res.json();
        alert(data.error || 'Upload failed');
      }
    } catch {
      alert('Upload failed');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const copyUrl = (url: string, id: string) => {
    navigator.clipboard.writeText(window.location.origin + url);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <div className="space-y-4">
      {/* Controls Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 p-4 bg-[#FFFBEB] border-[3px] border-[#291509] rounded">
        {/* Folder Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto text-xs font-black uppercase">
          {['all', 'modules', 'resources', 'assignments', 'sources', 'general'].map((f) => (
            <button
              key={f}
              onClick={() => setFolderFilter(f)}
              className={`px-3 py-1 border-[2px] border-[#291509] rounded whitespace-nowrap transition-all ${
                folderFilter === f ? 'bg-[#FDE047]' : 'bg-[#FEF9C3] hover:bg-[#FFFBEB]'
              }`}
            >
              {f}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleUpload}
            className="hidden"
          />
          <NeoButton
            size="sm"
            disabled={uploading}
            onClick={() => fileInputRef.current?.click()}
          >
            <Upload className="w-3.5 h-3.5" />
            <span>{uploading ? 'Uploading...' : 'Upload Asset'}</span>
          </NeoButton>
        </div>
      </div>

      {/* Assets Table */}
      <div className="bg-[#FFFBEB] border-[3px] border-[#291509] rounded overflow-x-auto shadow-[4px_4px_0px_#291509]">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-[#FEF9C3] border-b-[2px] border-[#291509] text-[10px] font-black uppercase tracking-wider text-[#291509]">
              <th className="p-3">File Asset</th>
              <th className="p-3">Folder</th>
              <th className="p-3">MIME / Type</th>
              <th className="p-3">Size</th>
              <th className="p-3">Uploaded By</th>
              <th className="p-3">Date</th>
              <th className="p-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#291509]/10">
            {loading ? (
              <tr>
                <td colSpan={7} className="p-8 text-center font-bold text-[#78350F]">
                  Loading file assets...
                </td>
              </tr>
            ) : assets.length === 0 ? (
              <tr>
                <td colSpan={7} className="p-8 text-center font-bold text-[#78350F]">
                  No files found in folder &quot;{folderFilter}&quot;. Upload videos, PDFs or documents to populate the campus asset registry.
                </td>
              </tr>
            ) : (
              assets.map((a) => (
                <tr key={a.id} className="hover:bg-[#FEF9C3]/50 transition-colors">
                  <td className="p-3">
                    <div className="flex items-center gap-2">
                      <FileText className="w-4 h-4 text-[#78350F] shrink-0" />
                      <span className="font-black text-[#291509] truncate max-w-xs">{a.filename}</span>
                    </div>
                  </td>
                  <td className="p-3">
                    <span className="px-1.5 py-0.5 bg-[#FEF9C3] border border-[#291509] rounded text-[10px] font-bold uppercase">
                      {a.folder}
                    </span>
                  </td>
                  <td className="p-3 font-mono text-[11px] text-[#78350F]">{a.file_type}</td>
                  <td className="p-3 font-mono text-[11px] font-bold text-[#291509]">{formatSize(a.file_size)}</td>
                  <td className="p-3 text-[#78350F] font-semibold">{a.uploader_name}</td>
                  <td className="p-3 text-[11px] text-[#78350F]">
                    {new Date(a.created_at).toLocaleDateString([], { month: 'short', day: 'numeric' })}
                  </td>
                  <td className="p-3 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        onClick={() => copyUrl(a.file_url, a.id)}
                        className="p-1 hover:bg-[#FEF9C3] border border-[#291509] rounded text-[11px] font-bold text-[#291509] flex items-center gap-1"
                        title="Copy Public URL"
                      >
                        {copiedId === a.id ? <Check className="w-3 h-3 text-[#16A34A]" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedId === a.id ? 'Copied' : 'Copy'}</span>
                      </button>
                      <a
                        href={a.file_url}
                        target="_blank"
                        rel="noreferrer"
                        className="p-1 hover:bg-[#FEF9C3] border border-[#291509] rounded text-[#291509]"
                        title="Open File"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
