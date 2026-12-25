'use client';

import React, { useState, useEffect } from 'react';
import NextLink from 'next/link';
import { BookOpen, ExternalLink, ArrowLeft, Filter, FolderGit2, FileText, Palette } from 'lucide-react';
import {
  NEO_BORDER,
  NEO_SHADOW,
  NEO_SHADOW_SM,
  NeoBadge,
  NeoButton,
} from '@/components/ui/NeoBrutalPrimitives';

export default function ResourcesPage() {
  const [resources, setResources] = useState<any[]>([]);
  const [filter, setFilter] = useState<'all' | 'doc' | 'repo' | 'asset'>('all');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    async function loadResources() {
      try {
        const url = filter === 'all' ? '/api/resources' : `/api/resources?category=${filter}`;
        const res = await fetch(url);
        if (res.ok) {
          const data = await res.json();
          setResources(data.resources || []);
        }
      } catch (err) {
        console.warn('Resources fetch error:', err);
      } finally {
        setIsLoading(false);
      }
    }
    loadResources();
  }, [filter]);

  return (
    <main className="min-h-screen bg-[#FEF9C3] text-[#291509] p-4 sm:p-6 lg:p-8">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Navigation Breadcrumb */}
        <div className="flex items-center justify-between border-b-[3px] border-[#291509] pb-3">
          <NextLink
            href="/dashboard"
            className="inline-flex items-center gap-2 text-xs font-black uppercase tracking-wider font-display text-[#291509] hover:underline"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Dashboard</span>
          </NextLink>

          <NeoBadge variant="amber">Vertex GDNA Assets</NeoBadge>
        </div>

        {/* Header */}
        <div className={`${NEO_BORDER} bg-[#FFFBEB] ${NEO_SHADOW} p-6 sm:p-8 rounded-[2px] space-y-2`}>
          <div className="flex items-center gap-2">
            <BookOpen className="w-6 h-6 text-[#78350F]" />
            <h1 className="text-2xl sm:text-3xl font-black uppercase tracking-tight font-display text-[#291509]">
              Resource & Starter Hub
            </h1>
          </div>
          <p className="text-xs sm:text-sm font-semibold text-[#78350F] max-w-2xl leading-relaxed">
            Curated club documentation, starter repositories, PyTorch templates, and benchmark datasets published by mentors for Vertex GDNA modules.
          </p>
        </div>

        {/* Filter Pills */}
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setFilter('all')}
            className={`px-4 py-2 border-[2px] border-[#291509] text-xs font-black uppercase tracking-wider rounded-[2px] ${
              filter === 'all'
                ? 'bg-[#291509] text-[#FEF9C3] shadow-[2px_2px_0px_#291509]'
                : 'bg-[#FFFBEB] text-[#291509]'
            }`}
          >
            All Resources ({resources.length})
          </button>
          <button
            onClick={() => setFilter('repo')}
            className={`px-4 py-2 border-[2px] border-[#291509] text-xs font-black uppercase tracking-wider rounded-[2px] flex items-center gap-1.5 ${
              filter === 'repo'
                ? 'bg-[#291509] text-[#FEF9C3] shadow-[2px_2px_0px_#291509]'
                : 'bg-[#FFFBEB] text-[#291509]'
            }`}
          >
            <FolderGit2 className="w-3.5 h-3.5" /> Starter Repos
          </button>
          <button
            onClick={() => setFilter('doc')}
            className={`px-4 py-2 border-[2px] border-[#291509] text-xs font-black uppercase tracking-wider rounded-[2px] flex items-center gap-1.5 ${
              filter === 'doc'
                ? 'bg-[#291509] text-[#FEF9C3] shadow-[2px_2px_0px_#291509]'
                : 'bg-[#FFFBEB] text-[#291509]'
            }`}
          >
            <FileText className="w-3.5 h-3.5" /> Documentation
          </button>
          <button
            onClick={() => setFilter('asset')}
            className={`px-4 py-2 border-[2px] border-[#291509] text-xs font-black uppercase tracking-wider rounded-[2px] flex items-center gap-1.5 ${
              filter === 'asset'
                ? 'bg-[#291509] text-[#FEF9C3] shadow-[2px_2px_0px_#291509]'
                : 'bg-[#FFFBEB] text-[#291509]'
            }`}
          >
            <Palette className="w-3.5 h-3.5" /> Datasets & Assets
          </button>
        </div>

        {/* Resources Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {resources.map((res) => (
            <div
              key={res.id}
              className={`${NEO_BORDER} bg-[#FFFBEB] ${NEO_SHADOW} p-5 rounded-[2px] flex flex-col justify-between space-y-4`}
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <NeoBadge
                    variant={
                      res.category === 'repo'
                        ? 'amber'
                        : res.category === 'doc'
                        ? 'brown'
                        : 'yellow'
                    }
                  >
                    {res.category.toUpperCase()}
                  </NeoBadge>

                  {res.room && (
                    <span className="font-mono text-[10px] font-bold text-[#78350F]">
                      {res.room.code}
                    </span>
                  )}
                </div>

                <h3 className="text-base font-black uppercase text-[#291509] leading-snug">
                  {res.title}
                </h3>

                {/* Tags */}
                {Array.isArray(res.tags) && res.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1 pt-1">
                    {res.tags.map((tag: string, tIdx: number) => (
                      <span
                        key={tIdx}
                        className="bg-[#FEF9C3] text-[#78350F] border border-[#291509]/30 px-1.5 py-0.5 text-[9px] font-bold uppercase rounded-[2px]"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                )}
              </div>

              <div className="pt-3 border-t border-[#291509]/20">
                <a
                  href={res.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block w-full"
                >
                  <NeoButton variant="amber" size="sm" fullWidth>
                    <ExternalLink className="w-3.5 h-3.5" /> Open Resource
                  </NeoButton>
                </a>
              </div>
            </div>
          ))}

          {resources.length === 0 && !isLoading && (
            <div className="col-span-full p-12 border-2 border-dashed border-[#291509]/40 bg-[#FFFBEB] text-center text-xs font-bold text-[#78350F]">
              No resources uploaded for this category yet.
            </div>
          )}
        </div>
      </div>
    </main>
  );
}
