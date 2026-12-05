import { notFound } from 'next/navigation'
import type { Metadata } from 'next'
import { getBookBySlug, incrementViews } from '@/lib/db'
import BookViewer from './BookViewer'

interface Props { params: { slug: string } }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const book = await getBookBySlug(params.slug)
  if (!book) return { title: 'Not found — Recipe·It' }
  return {
    title: `${book.title} — Recipe·It`,
    description: book.description ?? `${book.recipes.length} recipes`,
    openGraph: {
      title: book.title,
      description: book.description ?? '',
      images: book.coverImage ? [book.coverImage] : [],
    },
  }
}

export default async function BookPage({ params }: Props) {
  const book = await getBookBySlug(params.slug)
  if (!book) notFound()
  incrementViews(book.id).catch(() => {})
  return <BookViewer book={book} />
}
