import { prisma } from './prisma'
import type { RecipeBook, RecipeBookPage } from '@prisma/client'

export type { RecipeBook, RecipeBookPage }

export type RecipeBookWithPages = RecipeBook & { recipes: RecipeBookPage[] }

// ─── App-level recipe type (used in builder / renderer) ──────────────────────

export type RecipePage = {
  id: string
  title: string
  description?: string | null
  ingredients: string[]
  instructions: string[]
  notes?: string | null
  imageUrl?: string | null
  templateId: string
  order: number
}

// ─── Queries ─────────────────────────────────────────────────────────────────

export async function getPublicBooks(limit = 24): Promise<RecipeBookWithPages[]> {
  return prisma.recipeBook.findMany({
    where: { isPublic: true },
    include: { recipes: { orderBy: { sortOrder: 'asc' } } },
    orderBy: { createdAt: 'desc' },
    take: limit,
  })
}

export async function getBookBySlug(slug: string): Promise<RecipeBookWithPages | null> {
  return prisma.recipeBook.findFirst({
    where: { slug, isPublic: true },
    include: { recipes: { orderBy: { sortOrder: 'asc' } } },
  })
}

export async function publishBook(payload: {
  slug: string
  title: string
  description?: string
  authorName?: string
  authorId?: string       // nullable — wired up when shared auth lands
  coverImage?: string
  pageSize: string
  accentColor: string
  recipes: RecipePage[]
}): Promise<RecipeBookWithPages> {
  const { recipes, ...bookFields } = payload

  return prisma.recipeBook.create({
    data: {
      ...bookFields,
      isPublic: true,
      recipes: {
        create: recipes.map((r, i) => ({
          title: r.title,
          description: r.description,
          ingredients: r.ingredients,
          instructions: r.instructions,
          notes: r.notes,
          imageUrl: r.imageUrl,
          templateId: r.templateId,
          sortOrder: i,
        })),
      },
    },
    include: { recipes: { orderBy: { sortOrder: 'asc' } } },
  })
}

export async function incrementViews(id: string): Promise<void> {
  await prisma.recipeBook.update({
    where: { id },
    data: { viewCount: { increment: 1 } },
  })
}

// ─── Utilities ────────────────────────────────────────────────────────────────

export function generateSlug(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 60)
    .replace(/^-|-$/g, '')
}
