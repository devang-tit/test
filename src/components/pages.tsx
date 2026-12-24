'use client'
import { Card, Link } from './common'
import { demo } from '@/lib/config'
import { Ledger, Details, Accounts } from './ledger'
import { Budgets, Goals, Bills, Insights } from './planning'
import { Shopping, Splits } from './sharing'
import { Family, Activity, Settings } from './family'

export function Pages({ path }: { path: string }) {
  const [page, id] = path.split('/')
  switch (page) {
    case 'transactions':
    case 'income':
    case 'expenses':
    case 'reports':
      return id ? <Details id={id} /> : <Ledger page={page} />
    case 'accounts':
      return <Accounts id={id} />
    case 'budgets':
      return <Budgets />
    case 'savings':
      return <Goals />
    case 'bills':
    case 'calendar':
      return <Bills calendar={page === 'calendar'} />
    case 'shopping-list':
      return <Shopping />
    case 'split-expenses':
      return <Splits />
    case 'family':
      return <Family invitations={!!id} />
    case 'activity':
    case 'notifications':
      return <Activity notifications={page === 'notifications'} />
    case 'insights':
      return <Insights />
    case 'profile':
    case 'settings':
      return <Settings />
    case 'help':
      return (
        <Card title="Ghar Kharch · घर खर्च">
          <div className="stack">
            <p>
              Choose Add Transaction to record a purchase. Amounts are in rupees. Use an account for each
              balance and a payment method for each app or card.
            </p>
            <p>
              Transfers move money between accounts. Savings contributions track progress separately. To
              move cash to savings, record a transfer too.
            </p>
            <p>
              Open a transaction to edit, duplicate or delete it. Use the Deleted filter to restore it.
              Bill and shopping payments are linked records.
            </p>
            <p>Install from your browser menu or use Share → Add to Home Screen on iOS.</p>
            {demo && (
              <p>
                Local development preview. Sample records are shared in memory until the development
                server restarts. Do not enter personal data.
              </p>
            )}
          </div>
        </Card>
      )
    default:
      return (
        <Card title={page === 'offline' ? 'Offline' : 'Access denied'}>
          <Link to="dashboard">Back home</Link>
        </Card>
      )
  }
}
