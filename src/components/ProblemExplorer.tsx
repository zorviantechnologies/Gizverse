import React, { useMemo, useState } from 'react';
import {
  Search, SlidersHorizontal, ArrowRight, BrainCircuit, Sparkles, Globe,
  HeartPulse, Sprout, ShieldCheck, Cpu, Leaf, GraduationCap, Rocket,
  ChevronLeft, ChevronRight,
} from 'lucide-react';
import type { ProblemCategory, ProblemStatement } from '@/lib/types';

interface EnrichedProblem extends ProblemStatement {
  selected_count: number;
}

interface Props {
  categories: ProblemCategory[];
  problems: EnrichedProblem[];
}

const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  BrainCircuit, Sparkles, Globe, HeartPulse, Sprout, ShieldCheck, Cpu, Leaf, GraduationCap, Rocket,
};

const DIFF_COLORS: Record<string, string> = {
  Beginner: 'border-[#F5D061]/40 bg-[#F5D061]/10 text-[#FDE68A]',
  Intermediate: 'border-[#CBD5E1]/45 bg-[#CBD5E1]/10 text-[#E2E8F0]',
  Advanced: 'border-[#E5C158]/45 bg-[#E5C158]/10 text-[#FDE68A]',
};

const PAGE_SIZE = 6;

export default function ProblemExplorer({ categories, problems }: Props) {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [difficulty, setDifficulty] = useState('all');
  const [sort, setSort] = useState('code_asc');
  const [page, setPage] = useState(1);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = [...problems];
    if (selectedCategory !== 'all') {
      list = list.filter((p) => p.category_id === selectedCategory);
    }
    if (difficulty !== 'all') {
      list = list.filter((p) => p.difficulty === difficulty);
    }
    if (q) {
      list = list.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.problem_code.toLowerCase().includes(q) ||
          p.short_description.toLowerCase().includes(q) ||
          p.technologies.some((t) => t.toLowerCase().includes(q)),
      );
    }
    switch (sort) {
      case 'title_asc':
        list.sort((a, b) => a.title.localeCompare(b.title));
        break;
      case 'popular':
        list.sort((a, b) => b.selected_count - a.selected_count);
        break;
      case 'difficulty': {
        const order = { Beginner: 1, Intermediate: 2, Advanced: 3 };
        list.sort((a, b) => order[a.difficulty] - order[b.difficulty]);
        break;
      }
      default:
        list.sort((a, b) => a.problem_code.localeCompare(b.problem_code));
    }
    return list;
  }, [problems, search, selectedCategory, difficulty, sort]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paged = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
    <div className="space-y-10">
      {/* Category Cards */}
      <div>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-bold text-[#F1F5F9]">Innovation Categories</h2>
          {selectedCategory !== 'all' && (
            <button
              onClick={() => { setSelectedCategory('all'); setPage(1); }}
              className="cursor-pointer font-mono text-xs text-[#CBD5E1] hover:underline"
            >
              Reset Filter
            </button>
          )}
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {categories.map((cat) => {
            const Icon = ICON_MAP[cat.icon] ?? Cpu;
            const active = selectedCategory === cat.id;
            const count = problems.filter((p) => p.category_id === cat.id).length;
            return (
              <button
                key={cat.id}
                onClick={() => {
                  setSelectedCategory(active ? 'all' : cat.id);
                  setPage(1);
                }}
                className={`glass-card glass-card-hover cursor-pointer rounded-xl p-4 text-left ${
                  active ? 'border-[#E5C158] ring-1 ring-[#E5C158]/60' : ''
                }`}
              >
                <div className="mb-2.5 flex items-center justify-between">
                  <div
                    className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/10"
                    style={{ background: `${cat.accent_color}22`, color: cat.accent_color }}
                  >
                    <Icon className="h-4.5 w-4.5" />
                  </div>
                  <span className="badge-mono text-[#94A3B8]">{count}</span>
                </div>
                <h3 className="text-sm font-semibold text-[#F1F5F9]">{cat.name}</h3>
                <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-[#94A3B8]">
                  {cat.description}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="glass-card flex flex-col gap-3 rounded-2xl p-4 md:flex-row md:items-center">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
          <input
            type="text"
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder="Search by title, ID (GZ-AI-01), keyword, or technology..."
            className="input-cyber pl-9"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1.5 text-xs text-[#94A3B8]">
            <SlidersHorizontal className="h-3.5 w-3.5" />
          </div>
          <select
            value={difficulty}
            onChange={(e) => { setDifficulty(e.target.value); setPage(1); }}
            className="input-cyber !w-auto min-w-[140px]"
          >
            <option value="all">All Difficulties</option>
            <option value="Beginner">Beginner</option>
            <option value="Intermediate">Intermediate</option>
            <option value="Advanced">Advanced</option>
          </select>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="input-cyber !w-auto min-w-[155px]"
          >
            <option value="code_asc">Sort: Problem ID</option>
            <option value="title_asc">Sort: Title (A–Z)</option>
            <option value="popular">Sort: Most Selected</option>
            <option value="difficulty">Sort: Difficulty</option>
          </select>
        </div>
      </div>

      {/* Results Count */}
      <div className="flex items-center justify-between text-xs text-[#94A3B8]">
        <span>
          Showing <strong className="text-[#F1F5F9]">{paged.length}</strong> of{' '}
          <strong className="text-[#F1F5F9]">{filtered.length}</strong> problem statements
        </span>
        <span className="font-mono">Page {safePage} / {totalPages}</span>
      </div>

      {/* Problem Grid */}
      {paged.length === 0 ? (
        <div className="glass-card rounded-2xl p-12 text-center">
          <p className="text-lg font-semibold text-[#F1F5F9]">No matching problem statements</p>
          <p className="mt-1 text-sm text-[#94A3B8]">Try clearing your search or selecting a different category.</p>
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {paged.map((p) => {
            const cat = categories.find((c) => c.id === p.category_id);
            return (
              <article key={p.id} className="glass-card glass-card-hover flex flex-col rounded-2xl p-5">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <span className="badge-mono rounded-md border border-[#2F3545] bg-[#08090E] px-2 py-0.5 text-[#FDE68A]">
                    {p.problem_code}
                  </span>
                  <span className={`badge-mono rounded-full border px-2.5 py-0.5 ${DIFF_COLORS[p.difficulty] ?? ''}`}>
                    {p.difficulty}
                  </span>
                </div>

                <p className="mb-1 text-xs font-medium" style={{ color: cat?.accent_color ?? '#E5C158' }}>
                  {cat?.name ?? 'Track'}
                </p>
                <h3 className="mb-2 text-lg font-bold leading-snug text-[#F1F5F9]">{p.title}</h3>
                <p className="mb-4 flex-1 text-sm leading-relaxed text-[#94A3B8] line-clamp-3">
                  {p.short_description}
                </p>

                <div className="mb-4 flex flex-wrap gap-1.5">
                  {p.technologies.slice(0, 4).map((tech) => (
                    <span
                      key={tech}
                      className="rounded-md border border-[#2F3545] bg-[#0F131D] px-2 py-0.5 font-mono text-[10px] text-[#CBD5E1]"
                    >
                      {tech}
                    </span>
                  ))}
                </div>

                <div className="flex items-center justify-between border-t border-[#2F3545]/80 pt-3.5">
                  <div className="flex items-center gap-2 text-xs">
                    <span
                      className={`h-2 w-2 rounded-full ${p.is_available ? 'bg-[#F5D061]' : 'bg-rose-500'}`}
                    />
                    <span className="text-[#94A3B8]">
                      {p.is_available ? `${p.selected_count}${p.max_teams ? `/${p.max_teams}` : ''} teams` : 'Closed'}
                    </span>
                  </div>
                  <a
                    href={`/problems/${p.id}`}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#FDE68A] transition hover:text-[#F5D061]"
                  >
                    View Details
                    <ArrowRight className="h-3.5 w-3.5" />
                  </a>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <button
            disabled={safePage <= 1}
            onClick={() => setPage((v) => Math.max(1, v - 1))}
            className="btn-secondary !px-3 !py-2 disabled:opacity-40 cursor-pointer"
          >
            <ChevronLeft className="h-4 w-4" /> Prev
          </button>
          {Array.from({ length: totalPages }).map((_, idx) => (
            <button
              key={idx}
              onClick={() => setPage(idx + 1)}
              className={`h-9 w-9 cursor-pointer rounded-lg font-mono text-xs font-semibold transition ${
                safePage === idx + 1
                  ? 'bg-[#E5C158] text-white'
                  : 'border border-[#2F3545] bg-[#0F131D] text-[#94A3B8] hover:text-white'
              }`}
            >
              {idx + 1}
            </button>
          ))}
          <button
            disabled={safePage >= totalPages}
            onClick={() => setPage((v) => Math.min(totalPages, v + 1))}
            className="btn-secondary !px-3 !py-2 disabled:opacity-40 cursor-pointer"
          >
            Next <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}
