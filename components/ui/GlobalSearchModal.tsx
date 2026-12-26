// components/ui/GlobalSearchModal.tsx
'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { Search, X, Hash, BookOpen, HelpCircle, FileText, Users, ExternalLink, ArrowRight } from 'lucide-react';
import { NEO_BORDER, NEO_SHADOW } from './NeoBrutalPrimitives';
import { isSafeExternalUrl } from '@/lib/routes';

interface SearchResult {
  type: 'room' | 'module' | 'doubt' | 'channel' | 'resource';
  category: string;
  title: string;
  subtitle: string;
  url: string;
  isExternal?: boolean;
}

export function GlobalSearchModal({
  isOpen,
  onClose,
}: {
  isOpen: boolean;
  onClose: () => void;
}) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();

  useEffect(() => {
    if (isOpen) {
      setTimeout(() => inputRef.current?.focus(), 50);
    } else {
      setQuery('');
      setResults([]);
    }
  }, [isOpen]);

  useEffect(() => {
    if (!query.trim() || query.length < 2) {
      setResults([]);
      setLoading(false);
      return;
    }

    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/search?q=${encodeURIComponent(query)}`);
        if (!res.ok) throw new Error('Search request failed');
        const data = await res.json();
        setResults(data.results || []);
        setSelectedIndex(0);
      } catch (err) {
        console.error('Search error:', err);
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 200);

    return () => clearTimeout(timer);
  }, [query]);

  const handleSelect = (item: SearchResult) => {
    onClose();
    if (item.isExternal) {
      if (isSafeExternalUrl(item.url)) {
        window.open(item.url, '_blank', 'noopener,noreferrer');
      }
    } else {
      router.push(item.url);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev < results.length - 1 ? prev + 1 : prev));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev > 0 ? prev - 1 : prev));
    } else if (e.key === 'Enter' && results[selectedIndex]) {
      e.preventDefault();
      handleSelect(results[selectedIndex]);
    }
  };

  if (!isOpen) return null;

  const getIcon = (type: string) => {
    switch (type) {
      case 'room':
        return <Users className="w-4 h-4 text-[#78350F]" />;
      case 'module':
        return <BookOpen className="w-4 h-4 text-[#F59E0B]" />;
      case 'doubt':
        return <HelpCircle className="w-4 h-4 text-[#DC2626]" />;
      case 'channel':
        return <Hash className="w-4 h-4 text-[#291509]" />;
      case 'resource':
        return <FileText className="w-4 h-4 text-[#16A34A]" />;
      default:
        return <Search className="w-4 h-4 text-[#291509]" />;
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-20 px-4 bg-[#291509]/60 backdrop-blur-sm animate-fade-in">
      <div
        className={`w-full max-w-2xl bg-[#FFFBEB] ${NEO_BORDER} ${NEO_SHADOW} rounded-[2px] overflow-hidden flex flex-col max-h-[75vh]`}
        onKeyDown={handleKeyDown}
      >
        {/* Search Input Bar */}
        <div className="flex items-center gap-3 px-4 py-3 border-b-[3px] border-[#291509] bg-[#FEF9C3]">
          <Search className="w-5 h-5 text-[#291509]" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search channels, modules, doubts, resources (e.g. VTX-94A, gradient descent)..."
            className="flex-1 bg-transparent text-[#291509] font-bold text-base outline-none placeholder:text-[#78350F]/60"
          />
          {query && (
            <button
              onClick={() => setQuery('')}
              className="text-[#78350F] hover:text-[#291509] p-1 font-bold"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <kbd className="hidden sm:inline-block px-2 py-0.5 text-xs font-mono font-bold bg-[#FFFBEB] border-[2px] border-[#291509] rounded">
            ESC
          </kbd>
        </div>

        {/* Results List */}
        <div className="flex-1 overflow-y-auto p-2 divide-y divide-[#291509]/10">
          {loading && (
            <div className="p-8 text-center text-sm font-bold text-[#78350F]">
              Searching campus knowledge graph...
            </div>
          )}

          {!loading && query && results.length === 0 && (
            <div className="p-8 text-center text-sm font-bold text-[#78350F]">
              No results found for &quot;{query}&quot;
            </div>
          )}

          {!query && (
            <div className="p-6 text-center text-xs font-bold text-[#78350F]/70 uppercase tracking-wider">
              Type at least 2 characters to search across Saras AI digital campus
            </div>
          )}

          {results.map((res, idx) => (
            <div
              key={`${res.type}-${res.url}-${idx}`}
              onClick={() => handleSelect(res)}
              className={`flex items-center justify-between p-3 rounded-[2px] cursor-pointer transition-colors ${
                selectedIndex === idx ? 'bg-[#FDE047] border-[2px] border-[#291509]' : 'hover:bg-[#FEF9C3]'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="p-2 bg-[#FFFBEB] border-[2px] border-[#291509] rounded-[2px] shrink-0">
                  {getIcon(res.type)}
                </div>
                <div className="truncate">
                  <div className="flex items-center gap-2">
                    <span className="font-black text-sm text-[#291509] truncate">{res.title}</span>
                    <span className="text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.2 bg-[#FFFBEB] border border-[#291509] text-[#78350F] rounded">
                      {res.category}
                    </span>
                  </div>
                  <div className="text-xs font-medium text-[#78350F] truncate">{res.subtitle}</div>
                </div>
              </div>
              <div className="shrink-0 pl-2">
                {res.isExternal ? (
                  <ExternalLink className="w-4 h-4 text-[#78350F]" />
                ) : (
                  <ArrowRight className="w-4 h-4 text-[#291509]" />
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Bottom shortcut bar */}
        <div className="flex items-center justify-between px-4 py-2 border-t-[2px] border-[#291509] bg-[#FFFBEB] text-[11px] font-bold text-[#78350F]">
          <div className="flex items-center gap-3">
            <span>↑↓ Navigate</span>
            <span>↵ Select</span>
            <span>ESC Close</span>
          </div>
          <span className="font-mono">Saras AI Vertex Campus Search</span>
        </div>
      </div>
    </div>
  );
}
