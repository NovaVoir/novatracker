interface PageHeaderProps {
  title: string
  subtitle: string
}

export default function PageHeader({ title, subtitle }: PageHeaderProps) {
  return (
    <div style={{ marginBottom: 24 }}>
      <h1 style={{
        color: '#FF6B00',
        fontSize: 48,
        fontWeight: 800,
        textTransform: 'uppercase',
        margin: 0,
        lineHeight: 1,
        letterSpacing: -1,
      }}>
        {title}
      </h1>
      <p style={{ color: '#ffffff', fontSize: 16, margin: '10px 0 0', fontWeight: 400 }}>
        {subtitle}
      </p>
    </div>
  )
}
