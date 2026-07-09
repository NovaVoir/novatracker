import Sidebar from '@/components/Sidebar'
import { RefreshProvider } from '@/contexts/RefreshContext'

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <RefreshProvider>
      <div style={{ display: 'flex', minHeight: '100vh', background: '#0a0a0a' }}>
        <Sidebar />
        <main style={{
          marginLeft: 220,
          flex: 1,
          padding: '36px 40px',
          minWidth: 0,
          maxWidth: '100%',
        }}>
          {children}
        </main>
      </div>
    </RefreshProvider>
  )
}
