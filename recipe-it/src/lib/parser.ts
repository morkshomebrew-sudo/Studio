import type { RecipePage } from './db'

export function parseMarkdownToRecipes(md: string): RecipePage[] {
  const lines = md.split('\n')
  const blocks: { title: string; lines: string[] }[] = []
  let current: { title: string; lines: string[] } | null = null

  for (const line of lines) {
    if (line.startsWith('# ')) {
      if (current) blocks.push(current)
      current = { title: line.slice(2).trim(), lines: [] }
    } else if (current) {
      current.lines.push(line)
    }
  }
  if (current) blocks.push(current)

  return blocks.map((block, i) => parseBlock(block, i))
}

type SectionType = 'ingredients' | 'instructions' | 'notes' | 'generic'

function classifySection(heading: string): SectionType {
  const lc = heading.toLowerCase()
  if (/ingredient/.test(lc)) return 'ingredients'
  if (/instruction|direction|method|step/.test(lc)) return 'instructions'
  if (/note|tip/.test(lc)) return 'notes'
  return 'generic'
}

type Item = { type: 'bullet' | 'ordered' | 'text' | 'subheading'; text: string }
type Section = { heading: string; type: SectionType; items: Item[] }

function parseBlock(raw: { title: string; lines: string[] }, order: number): RecipePage {
  const text = raw.lines.join('\n')

  const imgMatch = text.match(/!\[([^\]]*)\]\(([^)]+)\)/)
  const imageUrl = imgMatch?.[2] ?? undefined

  const sections: Section[] = []
  let currentSection: Section | null = null
  const descLines: string[] = []
  let inSection = false

  for (const line of text.replace(/!\[[^\]]*\]\([^)]+\)/g, '').split('\n')) {
    if (line.startsWith('## ')) {
      if (currentSection) sections.push(currentSection)
      const heading = line.slice(3).trim()
      currentSection = { heading, type: classifySection(heading), items: [] }
      inSection = true
    } else if (line.startsWith('### ') && currentSection) {
      currentSection.items.push({ type: 'subheading', text: line.slice(4).trim() })
    } else if (/^[-*] /.test(line) && currentSection) {
      currentSection.items.push({ type: 'bullet', text: line.slice(2).trim() })
    } else if (/^\d+\. /.test(line) && currentSection) {
      currentSection.items.push({ type: 'ordered', text: line.replace(/^\d+\. /, '').trim() })
    } else if (line.trim() && !inSection) {
      descLines.push(line.trim())
    } else if (line.trim() && currentSection) {
      currentSection.items.push({ type: 'text', text: line.trim() })
    }
  }
  if (currentSection) sections.push(currentSection)

  const ingredients = sections.find(s => s.type === 'ingredients')?.items.filter(i => i.type === 'bullet').map(i => i.text) ?? []
  const instructions = sections.find(s => s.type === 'instructions')?.items.filter(i => i.type === 'ordered').map(i => i.text) ?? []
  const notes = sections.find(s => s.type === 'notes')?.items.map(i => i.text).join(' ') ?? undefined

  return {
    id: crypto.randomUUID(),
    title: raw.title,
    description: descLines.join(' ') || undefined,
    ingredients,
    instructions,
    notes,
    imageUrl,
    templateId: 'classic',
    order,
  }
}
