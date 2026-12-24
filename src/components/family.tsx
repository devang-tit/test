'use client'
import NextLink from 'next/link'
import { useState } from 'react'
import { toast } from 'sonner'
import { useApp, Card, Link, Empty, Badge, Avatar, dateLabel } from './common'
import { Importer } from './importer'
import { Spending } from './dashboard'
import { Button } from './ui/button'
import { browser, demo } from '@/lib/config'
import { Action, download } from './operations'

export function Family({ invitations }: { invitations: boolean }) {
  const { d, me, manager, online, members, run, t } = useApp()
  if (invitations && !manager) return <p>Access denied</p>
  if (invitations)
    return (
      <div className="stack">
        <Card title="Pending requests">
          {!d.family_join_requests.length && <Empty />}
          {d.family_join_requests.map((x) => (
            <div className="listrow" key={x.id}>
              <strong>{x.name}</strong>
              <Action cmd={{ op: 'approve', id: x.id }}>Approve</Action>
              <Action cmd={{ op: 'reject', id: x.id }}>Reject</Action>
            </div>
          ))}
        </Card>
        <Card title="Invitations">
          {!d.family_invitations.length && <Empty />}
          {d.family_invitations.map((x) => (
            <div key={x.id} className="listrow">
              <strong>{x.role}</strong>Expires {dateLabel(x.expires)}
              {x.revoked ? 'Closed' : <Action cmd={{ op: 'revoke', id: x.id }}>Revoke</Action>}
            </div>
          ))}
        </Card>
      </div>
    )
  return (
    <div className="stack">
      <Card
        title={d.family.name}
        action={manager && <Link to="family/invitations">{t('Invitations')}</Link>}
      >
        <p>{d.family.description}</p>
        {members.map((m) => (
          <div key={m.id} className="listrow">
            <Avatar name={m.name} path={m.avatar} size={42} />
            <div>
              <strong>{m.name}</strong>
              <small>
                {m.relationship && m.relationship + ' · '}
                {me.id === m.id || online.includes(m.user_id || '') ? 'Online' : 'Offline'}
              </small>
            </div>
            {me.role === 'owner' && m.id !== me.id ? (
              <div className="inline wrap rowactions">
                <select
                  className="mini"
                  aria-label="Role"
                  value={m.role}
                  onChange={(e) =>
                    void run({ op: 'role', id: m.id, role: e.target.value }).catch(() => {})
                  }
                >
                  <option>admin</option>
                  <option>member</option>
                  <option>viewer</option>
                </select>
                <Action ask cmd={{ op: 'transferOwner', id: m.id }}>
                  Make owner
                </Action>
                <Action ask cmd={{ op: 'remove', id: m.id }}>
                  Remove
                </Action>
              </div>
            ) : (
              <span className="role-tag capitalize">{m.role}</span>
            )}
          </div>
        ))}
      </Card>
      <Spending />
    </div>
  )
}

export function Activity({ notifications }: { notifications: boolean }) {
  const { d } = useApp()
  const list = [...d.activity_logs, ...(notifications ? d.notifications : [])].sort(
    (a, b) => Date.parse(b.created_at) - Date.parse(a.created_at),
  )
  return (
    <Card
      title={notifications ? 'Notifications' : 'Activity History'}
      action={notifications && <Action cmd={{ op: 'read' }}>Mark all read</Action>}
    >
      {list.map((x) => (
        <div className="listrow" key={x.id}>
          <Badge name="ReceiptText" />
          <div>
            <strong>
              {x.event} · {x.title}
            </strong>
            <small>
              {d.family_members.find((m) => m.user_id === x.created_by)?.name || 'Household'} ·{' '}
              {dateLabel(x.created_at, 'dd MMM yyyy HH:mm')}
            </small>
          </div>
          {notifications &&
            !d.profile.read_ids.includes(x.id) &&
            (!d.profile.read_at || Date.parse(x.created_at) > Date.parse(d.profile.read_at)) && (
              <Action cmd={{ op: 'read', id: x.id }}>Mark read</Action>
            )}
          {d.transactions.some((y) => y.id === x.record_id) ? (
            <Link to={'transactions/' + x.record_id}>View</Link>
          ) : null}
        </div>
      ))}
    </Card>
  )
}

export function Settings() {
  const { d, t, manager, open, me, run, theme, toggleTheme } = useApp()
  const [email, setEmail] = useState('')
  return (
    <div className="stack">
      <Card title="Profile">
        <div className="stack">
          <div className="inline">
            <Avatar name={me.name} path={me.avatar} size={45} />
            <strong>{me.name}</strong>
            <button className="textbutton" onClick={() => open('Edit Profile')}>
              Edit
            </button>
          </div>
          <label>
            {t('Language')}
            <select
              value={d.profile.language || 'en'}
              onChange={(e) => void run({ op: 'profile', language: e.target.value }).catch(() => {})}
            >
              <option value="en">English</option>
              <option value="hi">हिन्दी</option>
              <option value="gu">ગુજરાતી</option>
            </select>
          </label>
          <button role="switch" aria-checked={theme} className="switchrow" onClick={toggleTheme}>
            Dark theme
            <span className="switch" />
          </button>
          {!demo && (
            <>
              <NextLink href="/reset-password">Change password</NextLink>
              <form
                className="inline"
                onSubmit={async (e) => {
                  e.preventDefault()
                  const { error } = await browser().auth.updateUser({ email })
                  if (error) toast.error(error.message)
                  else toast.success('Check your email')
                }}
              >
                <input
                  required
                  type="email"
                  placeholder="New email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
                <Button>Update email</Button>
              </form>
            </>
          )}
        </div>
      </Card>
      <Card title={d.family.name}>
        <div className="buttons">
          {me.role === 'owner' && (
            <Button onClick={() => open('Family Settings')}>Family Settings</Button>
          )}
          {manager && (
            <>
              <Button variant="outline" onClick={() => open('Add Category')}>
                Add Category
              </Button>
              <Button variant="outline" onClick={() => open('Payment method')}>
                Add payment method
              </Button>
            </>
          )}
          <Link to="family">Members</Link>
        </div>
      </Card>
      {me.role !== 'viewer' && <Importer />}
      <Card title="Data">
        <div className="buttons">
          <Button
            variant="outline"
            onClick={() =>
              download(
                'personal.json',
                JSON.stringify({
                  profile: d.profile,
                  transactions: d.transactions.filter((x) => x.created_by === me.user_id),
                }),
                'application/json',
              )
            }
          >
            Export personal data
          </Button>
          {manager && (
            <Button
              variant="outline"
              onClick={() => download('household.json', JSON.stringify(d), 'application/json')}
            >
              Export family data
            </Button>
          )}
          {me.role === 'owner' ? (
            <Action ask cmd={{ op: 'deleteFamily' }}>
              Delete family
            </Action>
          ) : (
            <Action ask cmd={{ op: 'leave' }}>
              Leave family
            </Action>
          )}
        </div>
      </Card>
    </div>
  )
}
