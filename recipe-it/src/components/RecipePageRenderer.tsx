'use client'

import type { RecipePage } from '@/lib/db'
import { PAGE_SIZES } from '@/lib/constants'

interface Props {
  recipe: RecipePage
  accent?: string
  scale?: number
  pageSize?: string
}

export default function RecipePageRenderer({ recipe, accent = '#c17b3f', scale = 1, pageSize = 'letter' }: Props) {
  const ps = PAGE_SIZES.find(p => p.id === pageSize) ?? PAGE_SIZES[0]
  const w = ps.w * scale
  const h = ps.h * scale
  const fs = Math.max(0.5, scale)
  const pad = Math.round(40 * scale)
  const img = recipe.imageUrl

  const base: React.CSSProperties = {
    width: w, height: h,
    fontFamily: '"Crimson Text", Georgia, serif',
    background: '#fffef9',
    overflow: 'hidden',
    position: 'relative',
    flexShrink: 0,
    color: '#2a1f14',
  }

  if (recipe.templateId === 'hero') return (
    <div style={base}>
      {img && (
        <div style={{ width: '100%', height: h * 0.42, overflow: 'hidden', position: 'relative' }}>
          <img src={img} alt={recipe.title} style={{ width: '100%', height: '100%', objectFit: 'cover' }} onError={e => (e.currentTarget.style.display = 'none')} />
          <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to bottom, transparent 40%, rgba(0,0,0,0.6))' }} />
          <h1 style={{ position: 'absolute', bottom: pad * 0.6, left: pad, right: pad, color: '#fff', margin: 0, fontSize: 32 * fs, lineHeight: 1.15, textShadow: '0 2px 8px rgba(0,0,0,0.5)' }}>{recipe.title}</h1>
        </div>
      )}
      {!img && <h1 style={{ padding: `${pad}px ${pad}px ${pad * 0.5}px`, fontSize: 32 * fs, borderBottom: `3px solid ${accent}`, margin: 0 }}>{recipe.title}</h1>}
      <div style={{ display: 'flex', gap: pad * 0.8, padding: `${pad * 0.7}px ${pad}px`, height: img ? h * 0.52 : h - pad * 2, overflow: 'hidden' }}>
        <Cols recipe={recipe} accent={accent} fs={fs} />
      </div>
    </div>
  )

  if (recipe.templateId === 'sidebar') return (
    <div style={{ ...base, display: 'flex' }}>
      {img && <div style={{ width: '38%', overflow: 'hidden', flexShrink: 0 }}><img src={img} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} onError={e => (e.currentTarget.style.display = 'none')} /></div>}
      <div style={{ flex: 1, padding: `${pad}px`, overflow: 'hidden' }}>
        <h1 style={{ fontSize: 26 * fs, borderBottom: `2px solid ${accent}`, paddingBottom: 8 * fs, margin: `0 0 ${14 * fs}px` }}>{recipe.title}</h1>
        {recipe.description && <p style={{ fontSize: 12 * fs, color: '#6b5c4c', fontStyle: 'italic', marginBottom: 12 * fs }}>{recipe.description}</p>}
        <Cols recipe={recipe} accent={accent} fs={fs} single />
      </div>
    </div>
  )

  if (recipe.templateId === 'noimage') return (
    <div style={{ ...base, padding: pad * 1.5 }}>
      <div style={{ borderTop: `4px solid ${accent}`, borderBottom: `1px solid ${accent}`, padding: `${pad * 0.6}px 0`, marginBottom: pad * 0.8, textAlign: 'center' }}>
        <h1 style={{ fontSize: 36 * fs, margin: 0, letterSpacing: '0.03em' }}>{recipe.title}</h1>
        {recipe.description && <p style={{ color: '#6b5c4c', fontStyle: 'italic', margin: `${8 * fs}px 0 0`, fontSize: 13 * fs }}>{recipe.description}</p>}
      </div>
      <div style={{ display: 'flex', gap: pad }}><Cols recipe={recipe} accent={accent} fs={fs} /></div>
    </div>
  )

  if (recipe.templateId === 'magazine') return (
    <div style={base}>
      <div style={{ background: accent, padding: `${pad * 0.8}px ${pad}px ${pad * 0.5}px` }}>
        <div style={{ fontSize: 10 * fs, color: 'rgba(255,255,255,0.7)', letterSpacing: '0.2em', textTransform: 'uppercase', marginBottom: 4 * fs }}>Recipe</div>
        <h1 style={{ color: '#fff', fontSize: 34 * fs, margin: 0, lineHeight: 1.1 }}>{recipe.title}</h1>
      </div>
      <div style={{ display: 'flex', height: h - pad * 3.5, overflow: 'hidden' }}>
        {img && <div style={{ width: '45%', overflow: 'hidden', flexShrink: 0 }}><img src={img} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} onError={e => (e.currentTarget.style.display = 'none')} /></div>}
        <div style={{ flex: 1, padding: `${pad * 0.8}px ${pad}px`, overflow: 'hidden' }}>
          {recipe.description && <p style={{ fontSize: 12 * fs, color: '#4a3728', fontStyle: 'italic', borderLeft: `3px solid ${accent}`, paddingLeft: 10 * fs, marginBottom: 14 * fs }}>{recipe.description}</p>}
          <Cols recipe={recipe} accent={accent} fs={fs} single />
        </div>
      </div>
    </div>
  )

  if (recipe.templateId === 'card') return (
    <div style={{ ...base, padding: pad, display: 'flex', flexDirection: 'column', gap: pad * 0.6 }}>
      <div style={{ display: 'flex', gap: pad * 0.8, alignItems: 'flex-start' }}>
        {img && <img src={img} alt="" style={{ width: 80 * scale, height: 80 * scale, objectFit: 'cover', borderRadius: 4, flexShrink: 0 }} onError={e => (e.currentTarget.style.display = 'none')} />}
        <h1 style={{ fontSize: 20 * fs, margin: 0, borderBottom: `2px solid ${accent}`, paddingBottom: 4 * fs, flex: 1 }}>{recipe.title}</h1>
      </div>
      <div style={{ display: 'flex', gap: pad, flex: 1, overflow: 'hidden' }}><Cols recipe={recipe} accent={accent} fs={fs} compact /></div>
    </div>
  )

  // Classic (default)
  return (
    <div style={{ ...base, padding: `${pad}px ${pad}px ${pad * 0.6}px` }}>
      <h1 style={{ fontSize: 30 * fs, borderBottom: `2px solid ${accent}`, paddingBottom: 8 * fs, margin: `0 0 ${12 * fs}px`, letterSpacing: '0.01em' }}>{recipe.title}</h1>
      {recipe.description && <p style={{ fontSize: 12 * fs, color: '#6b5c4c', fontStyle: 'italic', margin: `0 0 ${10 * fs}px` }}>{recipe.description}</p>}
      {img && <img src={img} alt={recipe.title} style={{ width: '100%', height: Math.round(180 * scale), objectFit: 'cover', borderRadius: 3, marginBottom: 12 * fs, display: 'block' }} onError={e => (e.currentTarget.style.display = 'none')} />}
      <div style={{ display: 'flex', gap: pad, overflow: 'hidden' }}><Cols recipe={recipe} accent={accent} fs={fs} /></div>
    </div>
  )
}

function Cols({ recipe, accent, fs, single, compact }: { recipe: RecipePage; accent: string; fs: number; single?: boolean; compact?: boolean }) {
  const lfs = compact ? 10 * fs : 12 * fs
  const hfs = compact ? 11 * fs : 13 * fs

  const Ing = recipe.ingredients.length > 0 && (
    <div style={{ flex: single ? 'none' : 1, minWidth: 0 }}>
      <div style={{ fontSize: hfs, fontWeight: 700, color: accent, letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: 6 * fs, fontFamily: 'sans-serif' }}>Ingredients</div>
      <ul style={{ margin: 0, padding: 0, listStyle: 'none' }}>
        {recipe.ingredients.map((ing, i) => (
          <li key={i} style={{ fontSize: lfs, padding: `${2 * fs}px 0`, borderBottom: '1px solid #e8ddd0', display: 'flex', alignItems: 'baseline', gap: 6 }}>
            <span style={{ color: accent, fontSize: 8 * fs }}>◆</span> {ing}
          </li>
        ))}
      </ul>
    </div>
  )

  const Inst = recipe.instructions.length > 0 && (
    <div style={{ flex: single ? 'none' : recipe.ingredients.length ? 1.4 : 1, minWidth: 0 }}>
      <div style={{ fontSize: hfs, fontWeight: 700, color: accent, letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: 6 * fs, fontFamily: 'sans-serif' }}>Instructions</div>
      <ol style={{ margin: 0, padding: 0, listStyle: 'none' }}>
        {recipe.instructions.map((step, i) => (
          <li key={i} style={{ fontSize: lfs, padding: `${4 * fs}px 0`, borderBottom: '1px solid #e8ddd0', display: 'flex', gap: 8 * fs }}>
            <span style={{ color: '#fff', background: accent, borderRadius: '50%', width: 18 * fs, height: 18 * fs, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 9 * fs, fontFamily: 'sans-serif', fontWeight: 700, flexShrink: 0 }}>{i + 1}</span>
            <span style={{ flex: 1 }}>{step}</span>
          </li>
        ))}
      </ol>
    </div>
  )

  if (single || compact) return <div style={{ display: 'flex', flexDirection: 'column', gap: 12 * fs, width: '100%' }}>{Ing}{Inst}</div>
  return <>{Ing}{Inst}</>
}
