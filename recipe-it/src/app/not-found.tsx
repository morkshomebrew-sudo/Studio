import Link from 'next/link'

export default function NotFound() {
  return (
    <div style={{ minHeight: '100vh', background: '#fdf7f0', fontFamily: '"Crimson Text", Georgia, serif', display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center' }}>
      <div>
        <div style={{ fontSize: 64, marginBottom: 16 }}>📖</div>
        <h1 style={{ fontFamily: '"Playfair Display", serif', fontSize: 48, color: '#2a1f14', margin: '0 0 12px' }}>Page Not Found</h1>
        <p style={{ color: '#6b5c4c', fontSize: 18, marginBottom: 32 }}>This recipe book doesn't exist or has been removed.</p>
        <Link href="/" style={{ background: '#c17b3f', color: '#fff', padding: '12px 32px', borderRadius: 8, textDecoration: 'none', fontSize: 18 }}>
          Back to Library
        </Link>
      </div>
    </div>
  )
}
