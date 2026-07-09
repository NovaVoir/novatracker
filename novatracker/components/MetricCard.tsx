interface MetricCardProps {
  label: string
  value: string | number
  sub?: string
  color?: string
  icon?: React.ReactNode
}

export default function MetricCard({ label, value, sub, color, icon }: MetricCardProps) {
  return (
    <div style={{
      background: '#111111',
      border: '1px solid #222222',
      borderRadius: 12,
      padding: '18px 20px',
      flex: 1,
      minWidth: 0,
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
        {icon && <span style={{ color: color || '#888888' }}>{icon}</span>}
        <span style={{ color: '#888888', fontSize: 12, textTransform: 'uppercase', letterSpacing: 0.8 }}>
          {label}
        </span>
      </div>
      <div style={{ color: color || '#ffffff', fontSize: 24, fontWeight: 700 }}>{value}</div>
      {sub && <div style={{ color: '#666666', fontSize: 12, marginTop: 4 }}>{sub}</div>}
    </div>
  )
}
