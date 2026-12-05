import { NextRequest, NextResponse } from 'next/server'
import { publishBook, generateSlug } from '@/lib/db'

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { title, description, authorName, pageSize, accentColor, recipes } = body

    if (!title?.trim()) {
      return NextResponse.json({ error: 'title is required' }, { status: 400 })
    }
    if (!Array.isArray(recipes) || recipes.length === 0) {
      return NextResponse.json({ error: 'at least one recipe is required' }, { status: 400 })
    }

    const slug = generateSlug(title) + '-' + Date.now().toString(36)

    const book = await publishBook({
      slug,
      title: title.trim(),
      description: description?.trim() || undefined,
      authorName: authorName?.trim() || undefined,
      coverImage: recipes[0]?.imageUrl ?? undefined,
      pageSize: pageSize ?? 'letter',
      accentColor: accentColor ?? '#c17b3f',
      recipes,
    })

    return NextResponse.json({ slug: book.slug, id: book.id })
  } catch (err) {
    console.error('[POST /api/books]', err)
    const message = err instanceof Error ? err.message : 'Internal server error'
    return NextResponse.json({ error: message }, { status: 500 })
  }
}
