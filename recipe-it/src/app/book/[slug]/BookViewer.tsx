'use client'

import { useState } from 'react'
import Link from 'next/link'
import type { RecipeBookWithPages } from '@/lib/db'
import { PAGE_SIZES } from '@/lib/constants'
import RecipePageRenderer from '@/components/RecipePageRenderer'

export default function BookViewer({ book }: { book: RecipeBookWithPages }) {
  const recipes = book.recipes
  const accent = book.accentColor
  const pageSize = book.pageSize
  const [idx, setIdx] = useState(0)
  const [mode, setMode] = useState<'single' | 'all'>('single')

  const ps = PAGE_SIZES.find(p => p.id === pageSize) ?? PAGE_SIZES[0]
  const scale = Math.min(0.75, 760 / ps.w)

  const toPage = (r: typeof recipes[0], order: number) => ({
    id: r.id, title: r.title, description: r.description,
    ingredients: r.ingredients, instructions: r.instructions,
    notes: r.notes, imageUrl: r.imageUrl, templateId: r.templateId, order,
  })

  return (
    <div style={{ minHeight: '100vh', background: '#fdf7f0', fontFamily: '"Crimson Text", Georgia, serif' }}>
      <header className="no-print" style={{ background: '#2a1f14', padding: '0 24px' }}>
        <div style={{ maxWidth: 1100, margin: '0 auto', display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: 56 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <Link href="/" style={{ textDecoration: 'none' }}>
              <span style={{ fontFamily: '"Playfair Display", serif', fontSize: 22, color: '#f0e0cc', fontWeight: 900 }}>
                Recipe<span style={{ color: '#c17b3f' }}>·</span>It
              </span>
            </Link>
            <span style={{ color: '#5a4530' }}>›</span>
            <span style={{ color: '#c4a882', fontSize: 15 }}>{book.title}</span>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button onClick={() => setMode(m => m === 'single' ? 'all' : 'single')}
              style={{ background: 'transparent', border: '1px solid rgba(255,255,255,0.3)', color: '#f0e0cc', padding: '6px 14px', borderRadius: 6, cursor: 'pointer', fontFamily: 'inherit', fontSize: 13 }}>
              {mode === 'single' ? '⊞ All Pages' : '◻ Single Page'}
            </button>
            <button onClick={() => window.print()}
              style={{ background: '#c17b3f', border: 'none', color: '#fff', padding: '6px 18px', borderRadius: 6, cursor: 'pointer', fontFamily: 'inherit', fontSize: 13 }}>
              🖨 Print / PDF
            </button>
            <Link href="/build" style={{ background: 'transparent', border: '1px solid rgba(255,255,255,0.3)', color: '#f0e0cc', padding: '6px 14px', borderRadius: 6, textDecoration: 'none', fontSize: 13 }}>
              + Create Yours
            </Link>
          </div>
        </div>
      </header>

      <div style={{ display: 'flex', maxWidth: 1100, margin: '0 auto', padding: '32px 24px', gap: 32 }}>
        {/* Recipe list sidebar */}
        <aside className="no-print" style={{ width: 210, flexShrink: 0 }}>
          <div style={{ background: '#fff', borderRadius: 10, border: '1px solid #e0d0bf', overflow: 'hidden', position: 'sticky', top: 24 }}>
            <div style={{ background: accent, padding: '14px 16px' }}>
              <div style={{ fontFamily: '"Playfair Display", serif', fontSize: 16, color: '#fff', fontWeight: 700, lineHeight: 1.3 }}>{book.title}</div>
              {book.authorName && <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.75)', marginTop: 3 }}>by {book.authorName}</div>}
            </div>
            <div style={{ padding: '8px' }}>
              {recipes.map((r, i) => (
                <button key={r.id} onClick={() => { setIdx(i); setMode('single') }}
                  style={{ width: '100%', textAlign: 'left', padding: '8px 10px', borderRadius: 6, border: 'none', cursor: 'pointer', fontFamily: '"Crimson Text", serif', fontSize: 14, background: idx === i && mode === 'single' ? '#fef5ec' : 'transparent', color: idx === i && mode === 'single' ? accent : '#2a1f14', fontWeight: idx === i && mode === 'single' ? 600 : 400, display: 'block' }}>
                  <span style={{ color: '#b08060', fontSize: 11, display: 'block', fontFamily: 'sans-serif' }}>{i + 1}</span>
                  {r.title}
                </button>
              ))}
            </div>
          </div>
        </aside>

        {/* Page preview */}
        <main style={{ flex: 1, minWidth: 0 }}>
          {mode === 'single' ? (
            <>
              <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 24 }}>
                <div style={{ boxShadow: '0 8px 48px rgba(0,0,0,0.18)' }}>
                  <RecipePageRenderer recipe={toPage(recipes[idx], idx)} accent={accent} scale={scale} pageSize={pageSize} />
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <button onClick={() => setIdx(i => Math.max(0, i - 1))} disabled={idx === 0}
                  style={{ background: 'transparent', border: '1px solid #d4b896', borderRadius: 6, padding: '8px 20px', cursor: idx === 0 ? 'not-allowed' : 'pointer', color: '#6b5c4c', fontFamily: 'inherit', fontSize: 15, opacity: idx === 0 ? 0.4 : 1 }}>
                  ← Previous
                </button>
                <span style={{ color: '#8a7060', fontSize: 14 }}>{idx + 1} / {recipes.length}</span>
                <button onClick={() => setIdx(i => Math.min(recipes.length - 1, i + 1))} disabled={idx === recipes.length - 1}
                  style={{ background: 'transparent', border: '1px solid #d4b896', borderRadius: 6, padding: '8px 20px', cursor: idx === recipes.length - 1 ? 'not-allowed' : 'pointer', color: '#6b5c4c', fontFamily: 'inherit', fontSize: 15, opacity: idx === recipes.length - 1 ? 0.4 : 1 }}>
                  Next →
                </button>
              </div>
            </>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 40, alignItems: 'center' }}>
              {recipes.map((r, i) => (
                <div key={r.id} className="print-page">
                  <div className="no-print" style={{ marginBottom: 8, color: '#8a7060', fontSize: 12, fontFamily: 'sans-serif', textAlign: 'center' }}>Page {i + 1}</div>
                  <div style={{ boxShadow: '0 4px 32px rgba(0,0,0,0.12)' }}>
                    <RecipePageRenderer recipe={toPage(r, i)} accent={accent} scale={scale} pageSize={pageSize} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </main>
      </div>
    </div>
  )
}
