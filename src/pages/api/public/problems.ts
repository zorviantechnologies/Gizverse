import type { APIRoute } from 'astro';
import { getStore } from '@/lib/store';
import { jsonResponse } from '@/lib/auth';

export const GET: APIRoute = async ({ url }) => {
  const db = getStore();
  const q = (url.searchParams.get('q') ?? '').trim().toLowerCase();
  const category = (url.searchParams.get('category') ?? '').trim();
  const difficulty = (url.searchParams.get('difficulty') ?? '').trim();
  const sort = url.searchParams.get('sort') ?? 'code_asc';
  const page = Math.max(1, Number(url.searchParams.get('page') ?? 1) || 1);
  const limit = Math.min(50, Math.max(1, Number(url.searchParams.get('limit') ?? 9) || 9));

  let items = db.problem_statements.map((p) => {
    const cat = db.problem_categories.find((c) => c.id === p.category_id);
    const selectedCount = db.team_problem_selections.filter(
      (s) => s.problem_statement_id === p.id && s.is_active,
    ).length;
    return { ...p, category: cat ?? null, selected_count: selectedCount };
  });

  if (q) {
    items = items.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.problem_code.toLowerCase().includes(q) ||
        p.short_description.toLowerCase().includes(q) ||
        p.technologies.some((t) => t.toLowerCase().includes(q)),
    );
  }
  if (category && category !== 'all') {
    items = items.filter((p) => p.category?.slug === category || p.category_id === category);
  }
  if (difficulty && difficulty !== 'all') {
    items = items.filter((p) => p.difficulty === difficulty);
  }

  switch (sort) {
    case 'title_asc':
      items.sort((a, b) => a.title.localeCompare(b.title));
      break;
    case 'popular':
      items.sort((a, b) => b.selected_count - a.selected_count);
      break;
    case 'difficulty': {
      const rank = { Beginner: 1, Intermediate: 2, Advanced: 3 };
      items.sort((a, b) => rank[a.difficulty] - rank[b.difficulty]);
      break;
    }
    default:
      items.sort((a, b) => a.problem_code.localeCompare(b.problem_code));
  }

  const total = items.length;
  const start = (page - 1) * limit;
  const paged = items.slice(start, start + limit);

  return jsonResponse({
    categories: db.problem_categories.filter((c) => c.is_active).sort((a, b) => a.sort_order - b.sort_order),
    items: paged,
    total,
    page,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  });
};
