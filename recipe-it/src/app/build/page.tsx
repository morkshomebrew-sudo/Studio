'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import type { RecipePage } from '@/lib/db'
import { generateSlug } from '@/lib/db'
import { parseMarkdownToRecipes } from '@/lib/parser'
import { TEMPLATES, PAGE_SIZES, ACCENT_COLORS } from '@/lib/constants'
import RecipePageRenderer from '@/components/RecipePageRenderer'

// ─── Types ────────────────────────────────────────────────────────────────────

type Section = {
  id: string
  name: string
  recipes: RecipePage[]
}

type Step = 'book' | 'sections' | 'recipes' | 'preview'

// ─── Helpers ──────────────────────────────────────────────────────────────────

function uid() {
  return Math.random().toString(36).slice(2)
}

const SUGGESTED_SECTIONS = [
  'Appetizers', 'Soups & Salads', 'Sandwiches', 'Mains',
  'Sides', 'Roasts', 'Pasta', 'Seafood',
  'Drinks', 'Dips & Spreads', 'Desserts', 'Breakfast', 'Snacks'
]

// ─── Main Component ───────────────────────────────────────────────────────────

export default function BuildPage() {
  const router = useRouter()

  // Book metadata
  const [bookTitle, setBookTitle] = useState('')
  const [authorName, setAuthorName] = useState('')
  const [bookDesc, setBookDesc] = useState('')
  const [pageSize, setPageSize] = useState('letter')
  const [accent, setAccent] = useState(ACCENT_COLORS[0])

  // Structure
  const [sections, setSections] = useState<Section[]>([])
  const [newSectionName, setNewSectionName] = useState('')

  // Recipe editor
  const [activeSectionId, setActiveSectionId] = useState<string | null>(null)
  const [recipeMarkdown, setRecipeMarkdown] = useState('')
  const [recipeError, setRecipeError] = useState('')

  // Preview
  const [previewRecipe, setPreviewRecipe] = useState<RecipePage | null>(null)

  // Publishing
  const [publishing, setPublishing] = useState(false)
  const [publishError, setPublishError] = useState('')

  // Step
  const [step, setStep] = useState<Step>('book')

  const ps = PAGE_SIZES.find(p => p.id === pageSize) ?? PAGE_SIZES[0]
  const previewScale = Math.min(0.55, 540 / ps.w)

  const allRecipes = sections.flatMap(s => s.recipes)

  // ── Section management ──────────────────────────────────────────────────────

  const addSection = (name: string) => {
    const trimmed = name.trim()
    if (!trimmed) return
    setSections(prev => [...prev, { id: uid(), name: trimmed, recipes: [] }])
    setNewSectionName('')
  }

  const removeSection = (id: string) => {
    setSections(prev => prev.filter(s => s.id !== id))
    if (activeSectionId === id) setActiveSectionId(null)
  }

  const renameSection = (id: string, name: string) => {
    setSections(prev => prev.map(s => s.id === id ? { ...s, name } : s))
  }

  // ── Recipe management ───────────────────────────────────────────────────────

  const addRecipe = () => {
    setRecipeError('')
    if (!recipeMarkdown.trim()) {
      setRecipeError('Paste your recipe Markdown above.')
      return
    }
    if (!activeSectionId) {
      setRecipeError('Select a section first.')
      return
    }

    // Ensure it has a # title
    const md = recipeMarkdown.trim().startsWith('#')
      ? recipeMarkdown.trim()
      : `# Untitled Recipe\n\n${recipeMarkdown.trim()}`

    const parsed = parseMarkdownToRecipes(md)
    if (!parsed.length) {
      setRecipeError('Could not parse recipe. Make sure it starts with # Title.')
      return
    }

    const recipe = parsed[0]
    setSections(prev => prev.map(s =>
      s.id === activeSectionId
        ? { ...s, recipes: [...s.recipes, { ...recipe, id: uid(), order: s.recipes.length }] }
        : s
    ))
    setRecipeMarkdown('')
    setPreviewRecipe(recipe)
  }

  const removeRecipe = (sectionId: string, recipeId: string) => {
    setSections(prev => prev.map(s =>
      s.id === sectionId
        ? { ...s, recipes: s.recipes.filter(r => r.id !== recipeId) }
        : s
    ))
    if (previewRecipe?.id === recipeId) setPreviewRecipe(null)
  }

  const updateRecipeTemplate = (sectionId: string, recipeId: string, templateId: string) => {
    setSections(prev => prev.map(s =>
      s.id === sectionId
        ? { ...s, recipes: s.recipes.map(r => r.id === recipeId ? { ...r, templateId } : r) }
        : s
    ))
  }

  // ── Publish ─────────────────────────────────────────────────────────────────

  const handlePublish = async () => {
    setPublishing(true)
    setPublishError('')
    try {
      const res = await fetch('/api/books', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: bookTitle,
          description: bookDesc || undefined,
          authorName: authorName || undefined,
          pageSize,
          accentColor: accent,
          recipes: allRecipes,
        }),
      })
      if (!res.ok) {
        const data = await res.json()
        throw new Error(data.error ?? `Server error ${res.status}`)
      }
      const { slug } = await res.json()
      router.push(`/book/${slug}`)
    } catch (err) {
      setPublishError(err instanceof Error ? err.message : 'Publish failed.')
    } finally {
      setPublishing(false)
    }
  }

  // ── Styles ──────────────────────────────────────────────────────────────────

  const s = {
    page: { minHeight: '100vh', background: '#fdf7f0', fontFamily: '"Crimson Text", Georgia, serif' } as React.CSSProperties,
    header: { background: '#2a1f14', padding: '0 32px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', height: 56 } as React.CSSProperties,
    container: { maxWidth: 900, margin: '0 auto', padding: '48px 32px' } as React.CSSProperties,
    card: { background: '#fff', border: '1px solid #e0d0bf', borderRadius: 12, padding: '32px' } as React.CSSProperties,
    h1: { fontFamily: '"Playfair Display", serif', fontSize: 36, color: '#2a1f14', margin: '0 0 8px' } as React.CSSProperties,
    label: { display: 'block', fontSize: 11, letterSpacing: '0.14em', textTransform: 'uppercase' as const, color: '#8a7060', marginBottom: 6, fontFamily: 'sans-serif' },
    input: { width: '100%', border: '1px solid #d4b896', borderRadius: 6, padding: '10px 12px', fontSize: 16, fontFamily: '"Crimson Text", serif', background: '#fffef9', color: '#2a1f14', outline: 'none' } as React.CSSProperties,
    btnPrimary: { background: '#c17b3f', border: 'none', color: '#fff', padding: '12px 32px', borderRadius: 8, fontSize: 18, fontFamily: '"Crimson Text", serif', cursor: 'pointer' } as React.CSSProperties,
    btnGhost: { background: 'transparent', border: '2px solid #c17b3f', color: '#c17b3f', padding: '10px 24px', borderRadius: 8, fontSize: 16, fontFamily: '"Crimson Text", serif', cursor: 'pointer' } as React.CSSProperties,
    btnSmall: { background: 'transparent', border: '1px solid #d4b896', color: '#6b5c4c', padding: '5px 12px', borderRadius: 6, fontSize: 13, fontFamily: '"Crimson Text", serif', cursor: 'pointer' } as React.CSSProperties,
  }

  // ── Step indicator ──────────────────────────────────────────────────────────

  const steps: { key: Step; label: string }[] = [
    { key: 'book', label: '1. Book Details' },
    { key: 'sections', label: '2. Sections' },
    { key: 'recipes', label: '3. Add Recipes' },
    { key: 'preview', label: '4. Preview & Publish' },
  ]

  const StepBar = () => (
    <div style={{ display: 'flex', gap: 0, marginBottom: 40, borderRadius: 10, overflow: 'hidden', border: '1px solid #e0d0bf' }}>
      {steps.map((s, i) => (
        <button key={s.key} onClick={() => setStep(s.key)}
          style={{ flex: 1, padding: '12px 8px', border: 'none', borderRight: i < steps.length - 1 ? '1px solid #e0d0bf' : 'none', background: step === s.key ? '#2a1f14' : '#fff', color: step === s.key ? '#f0e0cc' : '#6b5c4c', fontSize: 14, fontFamily: '"Crimson Text", serif', cursor: 'pointer', fontWeight: step === s.key ? 600 : 400 }}>
          {s.label}
        </button>
      ))}
    </div>
  )

  // ────────────────────────────────────────────────────────────────────────────
  // STEP 1 — Book Details
  // ────────────────────────────────────────────────────────────────────────────

  if (step === 'book') return (
    <div style={s.page}>
      <header style={s.header}>
        <Link href="/" style={{ textDecoration: 'none' }}>
          <span style={{ fontFamily: '"Playfair Display", serif', fontSize: 22, color: '#f0e0cc', fontWeight: 900 }}>Recipe<span style={{ color: '#c17b3f' }}>·</span>It</span>
        </Link>
      </header>
      <div style={s.container}>
        <StepBar />
        <div style={s.card}>
          <h1 style={s.h1}>Name your recipe book</h1>
          <p style={{ color: '#8a7060', marginBottom: 32, fontSize: 16 }}>You can change these details any time before publishing.</p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            <div>
              <label style={s.label}>Book Title *</label>
              <input style={s.input} type="text" value={bookTitle} onChange={e => setBookTitle(e.target.value)}
                placeholder="e.g. The Family Recipe Collection" />
            </div>
            <div>
              <label style={s.label}>Your Name</label>
              <input style={s.input} type="text" value={authorName} onChange={e => setAuthorName(e.target.value)}
                placeholder="Optional" />
            </div>
            <div>
              <label style={s.label}>Description</label>
              <textarea value={bookDesc} onChange={e => setBookDesc(e.target.value)}
                placeholder="A short description of this recipe book (optional)"
                style={{ ...s.input, minHeight: 80, resize: 'vertical' }} />
            </div>

            <div>
              <label style={s.label}>Page Size</label>
              <select value={pageSize} onChange={e => setPageSize(e.target.value)}
                style={{ ...s.input, cursor: 'pointer' }}>
                {PAGE_SIZES.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>

            <div>
              <label style={s.label}>Accent Color</label>
              <div style={{ display: 'flex', gap: 10 }}>
                {ACCENT_COLORS.map(c => (
                  <div key={c} onClick={() => setAccent(c)}
                    style={{ width: 28, height: 28, borderRadius: '50%', background: c, cursor: 'pointer', border: accent === c ? '3px solid #2a1f14' : '2px solid transparent', transform: accent === c ? 'scale(1.15)' : 'none', transition: 'all 0.15s' }} />
                ))}
              </div>
            </div>
          </div>

          <div style={{ marginTop: 32, textAlign: 'right' }}>
            <button style={{ ...s.btnPrimary, opacity: !bookTitle.trim() ? 0.5 : 1 }}
              disabled={!bookTitle.trim()} onClick={() => setStep('sections')}>
              Next: Add Sections →
            </button>
          </div>
        </div>
      </div>
    </div>
  )

  // ────────────────────────────────────────────────────────────────────────────
  // STEP 2 — Sections
  // ────────────────────────────────────────────────────────────────────────────

  if (step === 'sections') return (
    <div style={s.page}>
      <header style={s.header}>
        <Link href="/" style={{ textDecoration: 'none' }}>
          <span style={{ fontFamily: '"Playfair Display", serif', fontSize: 22, color: '#f0e0cc', fontWeight: 900 }}>Recipe<span style={{ color: '#c17b3f' }}>·</span>It</span>
        </Link>
        <span style={{ color: '#c4a882', fontSize: 15 }}>{bookTitle}</span>
      </header>
      <div style={s.container}>
        <StepBar />
        <div style={s.card}>
          <h1 style={s.h1}>Organise your sections</h1>
          <p style={{ color: '#8a7060', marginBottom: 32, fontSize: 16 }}>Sections group your recipes — like chapters in a book.</p>

          {/* Quick-add suggestions */}
          <div style={{ marginBottom: 24 }}>
            <label style={s.label}>Quick add</label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {SUGGESTED_SECTIONS.filter(name => !sections.find(s => s.name === name)).map(name => (
                <button key={name} onClick={() => addSection(name)}
                  style={{ background: '#f5ede3', border: '1px solid #e0d0bf', borderRadius: 100, padding: '6px 16px', fontSize: 14, color: '#4a3728', cursor: 'pointer', fontFamily: '"Crimson Text", serif' }}>
                  + {name}
                </button>
              ))}
            </div>
          </div>

          {/* Custom section */}
          <div style={{ display: 'flex', gap: 10, marginBottom: 32 }}>
            <input style={{ ...s.input, flex: 1 }} type="text" value={newSectionName}
              onChange={e => setNewSectionName(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && addSection(newSectionName)}
              placeholder="Custom section name..." />
            <button style={s.btnGhost} onClick={() => addSection(newSectionName)}>Add</button>
          </div>

          {/* Section list */}
          {sections.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '40px 0', color: '#8a7060' }}>
              <div style={{ fontSize: 36, marginBottom: 8 }}>📂</div>
              <div>No sections yet — add one above</div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {sections.map((section, i) => (
                <div key={section.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '12px 16px', background: '#fdf7f0', borderRadius: 8, border: '1px solid #e0d0bf' }}>
                  <span style={{ color: '#c17b3f', fontSize: 18, fontWeight: 600, minWidth: 24 }}>{i + 1}</span>
                  <input value={section.name} onChange={e => renameSection(section.id, e.target.value)}
                    style={{ flex: 1, border: 'none', background: 'transparent', fontSize: 16, fontFamily: '"Crimson Text", serif', color: '#2a1f14', outline: 'none' }} />
                  <span style={{ color: '#8a7060', fontSize: 13, fontFamily: 'sans-serif' }}>{section.recipes.length} recipes</span>
                  <button onClick={() => removeSection(section.id)}
                    style={{ background: 'none', border: 'none', color: '#c0392b', cursor: 'pointer', fontSize: 18, lineHeight: 1 }}>×</button>
                </div>
              ))}
            </div>
          )}

          <div style={{ marginTop: 32, display: 'flex', justifyContent: 'space-between' }}>
            <button style={s.btnSmall} onClick={() => setStep('book')}>← Back</button>
            <button style={{ ...s.btnPrimary, opacity: sections.length === 0 ? 0.5 : 1 }}
              disabled={sections.length === 0} onClick={() => { setActiveSectionId(sections[0].id); setStep('recipes') }}>
              Next: Add Recipes →
            </button>
          </div>
        </div>
      </div>
    </div>
  )

  // ────────────────────────────────────────────────────────────────────────────
  // STEP 3 — Add Recipes
  // ────────────────────────────────────────────────────────────────────────────

  if (step === 'recipes') return (
    <div style={s.page}>
      <header style={s.header}>
        <Link href="/" style={{ textDecoration: 'none' }}>
          <span style={{ fontFamily: '"Playfair Display", serif', fontSize: 22, color: '#f0e0cc', fontWeight: 900 }}>Recipe<span style={{ color: '#c17b3f' }}>·</span>It</span>
        </Link>
        <span style={{ color: '#c4a882', fontSize: 15 }}>{bookTitle}</span>
      </header>

      <div style={{ maxWidth: 1100, margin: '0 auto', padding: '32px 32px', display: 'flex', gap: 32 }}>

        {/* Left — section list + recipe list */}
        <div style={{ width: 240, flexShrink: 0 }}>
          <div style={{ background: '#fff', border: '1px solid #e0d0bf', borderRadius: 10, overflow: 'hidden' }}>
            <div style={{ background: '#2a1f14', padding: '12px 14px' }}>
              <div style={{ color: '#f0e0cc', fontSize: 13, fontFamily: 'sans-serif', letterSpacing: '0.1em', textTransform: 'uppercase' }}>Sections</div>
            </div>
            {sections.map(section => (
              <div key={section.id}>
                <button onClick={() => setActiveSectionId(section.id)}
                  style={{ width: '100%', textAlign: 'left', padding: '10px 14px', border: 'none', borderBottom: '1px solid #e8ddd0', background: activeSectionId === section.id ? '#fef5ec' : '#fff', cursor: 'pointer', fontFamily: '"Crimson Text", serif', fontSize: 15, color: activeSectionId === section.id ? '#c17b3f' : '#2a1f14', fontWeight: activeSectionId === section.id ? 600 : 400 }}>
                  {section.name}
                  <span style={{ float: 'right', fontSize: 12, color: '#8a7060', fontFamily: 'sans-serif' }}>{section.recipes.length}</span>
                </button>
                {activeSectionId === section.id && section.recipes.map(recipe => (
                  <div key={recipe.id} onClick={() => setPreviewRecipe(recipe)}
                    style={{ padding: '7px 14px 7px 24px', borderBottom: '1px solid #f0e8df', background: previewRecipe?.id === recipe.id ? '#fdf0e4' : '#fffcf9', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span style={{ fontSize: 13, color: '#4a3728', fontFamily: '"Crimson Text", serif' }}>{recipe.title}</span>
                    <button onClick={e => { e.stopPropagation(); removeRecipe(section.id, recipe.id) }}
                      style={{ background: 'none', border: 'none', color: '#c0392b', cursor: 'pointer', fontSize: 16, lineHeight: 1, padding: 0 }}>×</button>
                  </div>
                ))}
              </div>
            ))}
          </div>
          <div style={{ marginTop: 12, fontSize: 13, color: '#8a7060', fontFamily: 'sans-serif', textAlign: 'center' }}>
            {allRecipes.length} recipe{allRecipes.length !== 1 ? 's' : ''} total
          </div>
        </div>

        {/* Center — recipe editor */}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ background: '#fff', border: '1px solid #e0d0bf', borderRadius: 10, padding: '24px' }}>
            <div style={{ marginBottom: 16 }}>
              <label style={s.label}>Adding to section</label>
              <select value={activeSectionId ?? ''} onChange={e => setActiveSectionId(e.target.value)}
                style={{ ...s.input, cursor: 'pointer' }}>
                {sections.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>

            <div style={{ marginBottom: 16 }}>
              <label style={s.label}>Recipe Markdown</label>
              <textarea value={recipeMarkdown} onChange={e => setRecipeMarkdown(e.target.value)}
                placeholder={`# Grandma's Chili\n\n![photo](https://example.com/photo.jpg)\n\nA warming family favourite.\n\n## Ingredients\n- 1 lb ground beef\n- 2 cans kidney beans\n\n## Instructions\n1. Brown the beef.\n2. Add beans and simmer.`}
                style={{ ...s.input, minHeight: 280, resize: 'vertical', fontFamily: '"Courier New", monospace', fontSize: 13, lineHeight: 1.6 }} />
            </div>

            {recipeError && <div style={{ color: '#c0392b', fontSize: 14, marginBottom: 12 }}>{recipeError}</div>}

            <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
              <button style={s.btnPrimary} onClick={addRecipe}>+ Add Recipe</button>
              <span style={{ color: '#8a7060', fontSize: 14 }}>
                Recipe starts with <code style={{ background: '#f0e8df', padding: '1px 5px', borderRadius: 3 }}># Title</code>
              </span>
            </div>

            <div style={{ marginTop: 16, padding: '12px 16px', background: '#f5ede3', borderRadius: 8, fontSize: 13, color: '#6b5c4c', lineHeight: 1.7 }}>
              <strong>Format:</strong> Start with <code style={{ background: '#e8d9c8', padding: '1px 4px', borderRadius: 3 }}># Recipe Name</code>, then use{' '}
              <code style={{ background: '#e8d9c8', padding: '1px 4px', borderRadius: 3 }}>## Ingredients</code> with <code style={{ background: '#e8d9c8', padding: '1px 4px', borderRadius: 3 }}>- item</code> lines,
              and <code style={{ background: '#e8d9c8', padding: '1px 4px', borderRadius: 3 }}>## Instructions</code> with <code style={{ background: '#e8d9c8', padding: '1px 4px', borderRadius: 3 }}>1. step</code> lines.
              Add an image with <code style={{ background: '#e8d9c8', padding: '1px 4px', borderRadius: 3 }}>![alt](url)</code>.
            </div>
          </div>

          <div style={{ marginTop: 24, display: 'flex', justifyContent: 'space-between' }}>
            <button style={s.btnSmall} onClick={() => setStep('sections')}>← Back to Sections</button>
            <button style={{ ...s.btnPrimary, opacity: allRecipes.length === 0 ? 0.5 : 1 }}
              disabled={allRecipes.length === 0} onClick={() => setStep('preview')}>
              Preview & Publish →
            </button>
          </div>
        </div>

        {/* Right — live preview */}
        <div style={{ width: 320, flexShrink: 0 }}>
          <div style={{ position: 'sticky', top: 24 }}>
            <div style={{ fontSize: 11, letterSpacing: '0.14em', textTransform: 'uppercase', color: '#8a7060', marginBottom: 10, fontFamily: 'sans-serif' }}>
              {previewRecipe ? 'Preview' : 'Add a recipe to preview'}
            </div>
            {previewRecipe && (
              <>
                <div style={{ boxShadow: '0 4px 24px rgba(0,0,0,0.12)', marginBottom: 12 }}>
                  <RecipePageRenderer recipe={previewRecipe} accent={accent} scale={previewScale} pageSize={pageSize} />
                </div>
                <div>
                  <div style={{ fontSize: 11, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#8a7060', marginBottom: 6, fontFamily: 'sans-serif' }}>Template</div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                    {Object.entries(TEMPLATES).map(([id, tpl]) => (
                      <button key={id} onClick={() => {
                        setPreviewRecipe(r => r ? { ...r, templateId: id } : r)
                        const sec = sections.find(s => s.recipes.find(r => r.id === previewRecipe.id))
                        if (sec) updateRecipeTemplate(sec.id, previewRecipe.id, id)
                      }}
                        style={{ padding: '4px 10px', borderRadius: 6, border: '1px solid', borderColor: previewRecipe.templateId === id ? '#c17b3f' : '#e0d0bf', background: previewRecipe.templateId === id ? '#fef5ec' : '#fff', fontSize: 12, cursor: 'pointer', fontFamily: 'sans-serif', color: previewRecipe.templateId === id ? '#c17b3f' : '#6b5c4c' }}>
                        {tpl.icon} {tpl.name}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  )

  // ────────────────────────────────────────────────────────────────────────────
  // STEP 4 — Preview & Publish
  // ────────────────────────────────────────────────────────────────────────────

  return (
    <div style={s.page}>
      <header style={s.header}>
        <Link href="/" style={{ textDecoration: 'none' }}>
          <span style={{ fontFamily: '"Playfair Display", serif', fontSize: 22, color: '#f0e0cc', fontWeight: 900 }}>Recipe<span style={{ color: '#c17b3f' }}>·</span>It</span>
        </Link>
        <span style={{ color: '#c4a882', fontSize: 15 }}>{bookTitle}</span>
      </header>

      <div style={{ maxWidth: 1100, margin: '0 auto', padding: '32px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 32 }}>
          <div>
            <h1 style={{ ...s.h1, marginBottom: 4 }}>{bookTitle}</h1>
            <div style={{ color: '#8a7060', fontSize: 15 }}>{allRecipes.length} recipes across {sections.length} sections</div>
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <button style={s.btnSmall} onClick={() => setStep('recipes')}>← Edit Recipes</button>
            <button onClick={handlePublish} disabled={publishing}
              style={{ ...s.btnPrimary, opacity: publishing ? 0.6 : 1, fontSize: 16 }}>
              {publishing ? 'Publishing…' : '🌐 Publish Book'}
            </button>
          </div>
        </div>

        {publishError && (
          <div style={{ background: '#fde8e8', border: '1px solid #f5c0c0', borderRadius: 8, padding: '12px 16px', marginBottom: 24, color: '#c0392b', fontSize: 14 }}>
            {publishError}
          </div>
        )}

        {sections.map(section => (
          <div key={section.id} style={{ marginBottom: 48 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 20 }}>
              <h2 style={{ fontFamily: '"Playfair Display", serif', fontSize: 28, color: '#2a1f14', margin: 0 }}>{section.name}</h2>
              <div style={{ flex: 1, height: 1, background: '#e0d0bf' }} />
              <span style={{ color: '#8a7060', fontSize: 14 }}>{section.recipes.length} recipe{section.recipes.length !== 1 ? 's' : ''}</span>
            </div>

            {section.recipes.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '32px', color: '#8a7060', background: '#fff', borderRadius: 10, border: '1px dashed #e0d0bf' }}>
                No recipes in this section yet
              </div>
            ) : (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 24, justifyContent: 'center' }}>
                {section.recipes.map(recipe => (
                  <div key={recipe.id} style={{ boxShadow: '0 4px 20px rgba(0,0,0,0.1)' }}>
                    <RecipePageRenderer recipe={recipe} accent={accent} scale={0.35} pageSize={pageSize} />
                    <div style={{ background: '#fff', padding: '8px 10px', borderTop: '1px solid #e8ddd0', display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      {Object.entries(TEMPLATES).map(([id, tpl]) => (
                        <button key={id} onClick={() => updateRecipeTemplate(section.id, recipe.id, id)}
                          style={{ padding: '2px 7px', borderRadius: 4, border: '1px solid', borderColor: recipe.templateId === id ? '#c17b3f' : '#e0d0bf', background: recipe.templateId === id ? '#fef5ec' : '#fff', fontSize: 11, cursor: 'pointer', fontFamily: 'sans-serif', color: recipe.templateId === id ? '#c17b3f' : '#8a7060' }}>
                          {tpl.icon}
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
