import Link from 'next/link'
import { getPublicBooks, type RecipeBookWithPages } from '@/lib/db'

export const revalidate = 60

export default async function HomePage() {
  let books: RecipeBookWithPages[] = []
  let dbError = false

  try {
    books = await getPublicBooks(24)
  } catch {
    dbError = true
  }

  return (
    <main style={{ minHeight: '100vh', background: '#fdf7f0', fontFamily: '"Crimson Text", Georgia, serif' }}>
      {/* Header */}
      <header style={{ background: '#2a1f14', padding: '0 32px' }}>
        <div style={{ maxWidth: 1100, margin: '0 auto', display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: 64 }}>
          <Link href="/" style={{ textDecoration: 'none' }}>
            <span style={{ fontFamily: '"Playfair Display", serif', fontSize: 28, color: '#f0e0cc', fontWeight: 900 }}>
              Recipe<span style={{ color: '#c17b3f' }}>·</span>It
            </span>
          </Link>
          <Link href="/build" style={{ background: '#c17b3f', color: '#fff', padding: '10px 24px', borderRadius: 6, textDecoration: 'none', fontSize: 16, fontFamily: '"Crimson Text", serif' }}>
            + Create Book
          </Link>
        </div>
      </header>

      {/* Hero */}
      <section style={{ background: 'linear-gradient(135deg, #2a1f14 0%, #3d2e1e 100%)', padding: '64px 32px', textAlign: 'center' }}>
        <div style={{ maxWidth: 640, margin: '0 auto' }}>
          <div style={{ fontSize: 13, letterSpacing: '0.25em', textTransform: 'uppercase', color: '#c17b3f', marginBottom: 16 }}>A Recipe Publishing Tool</div>
          <h1 style={{ fontFamily: '"Playfair Display", serif', fontSize: 56, color: '#f0e0cc', margin: '0 0 20px', lineHeight: 1.1, fontWeight: 900 }}>
            Beautiful recipe books<br />from Markdown
          </h1>
          <p style={{ fontSize: 20, color: '#c4a882', lineHeight: 1.6, margin: '0 0 36px' }}>
            Upload a <code style={{ background: 'rgba(255,255,255,0.1)', padding: '2px 8px', borderRadius: 4, fontSize: 17 }}>.md</code> file and instantly get a gorgeous, print-ready recipe book.
          </p>
          <Link href="/build" style={{ display: 'inline-block', background: '#c17b3f', color: '#fff', padding: '16px 40px', borderRadius: 8, textDecoration: 'none', fontSize: 20, fontFamily: '"Crimson Text", serif' }}>
            Create Your Recipe Book →
          </Link>
        </div>
      </section>

      {/* Library */}
      <section style={{ maxWidth: 1100, margin: '0 auto', padding: '56px 32px' }}>
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 36 }}>
          <h2 style={{ fontFamily: '"Playfair Display", serif', fontSize: 36, margin: 0, color: '#2a1f14' }}>Community Recipe Books</h2>
          <span style={{ color: '#8a7060', fontSize: 15 }}>{books.length} books published</span>
        </div>

        {dbError && (
          <div style={{ background: '#fff3cd', border: '1px solid #ffc107', borderRadius: 8, padding: '16px 20px', marginBottom: 32, color: '#856404' }}>
            ⚠️ Database not reachable. Check DATABASE_URL and confirm the ttrpg_db container is running.
          </div>
        )}

        {!dbError && books.length === 0 && (
          <div style={{ textAlign: 'center', padding: '80px 32px', color: '#8a7060' }}>
            <div style={{ fontSize: 48, marginBottom: 16 }}>📖</div>
            <div style={{ fontSize: 24, marginBottom: 8 }}>No books published yet</div>
            <div style={{ fontSize: 16 }}>Be the first to share a recipe book!</div>
          </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 28 }}>
          {books.map(book => (
            <Link key={book.id} href={`/book/${book.slug}`} style={{ textDecoration: 'none' }}>
              <div style={{ background: '#fff', borderRadius: 12, overflow: 'hidden', border: '1px solid #e0d0bf', cursor: 'pointer', transition: 'box-shadow 0.2s' }}>
                <div style={{ height: 160, background: 'linear-gradient(135deg, #f0d4b0, #e8c090)', overflow: 'hidden', position: 'relative' }}>
                  {book.coverImage
                    ? <img src={book.coverImage} alt={book.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    : <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%' }}><span style={{ fontSize: 48 }}>📖</span></div>
                  }
                  <div style={{ position: 'absolute', top: 10, right: 10, background: 'rgba(42,31,20,0.7)', color: '#fff', fontSize: 11, padding: '3px 10px', borderRadius: 100, fontFamily: 'sans-serif' }}>
                    {book.recipes.length} recipe{book.recipes.length !== 1 ? 's' : ''}
                  </div>
                </div>
                <div style={{ padding: '16px 18px' }}>
                  <h3 style={{ fontFamily: '"Playfair Display", serif', fontSize: 20, margin: '0 0 6px', color: '#2a1f14', lineHeight: 1.3 }}>{book.title}</h3>
                  {book.description && <p style={{ fontSize: 14, color: '#6b5c4c', margin: '0 0 12px', lineHeight: 1.5 }}>{book.description.slice(0, 80)}{book.description.length > 80 ? '…' : ''}</p>}
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#8a7060', fontFamily: 'sans-serif' }}>
                    <span>{book.authorName ?? 'Anonymous'}</span>
                    <span>👁 {book.viewCount}</span>
                  </div>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <footer style={{ borderTop: '1px solid #e0d0bf', padding: '32px', textAlign: 'center', color: '#8a7060', fontSize: 14, fontFamily: 'sans-serif' }}>
        Recipe·It — Turn Markdown into beautiful recipe books
      </footer>
    </main>
  )
}
