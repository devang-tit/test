'use client'
import { useEffect, useState, useRef, useSyncExternalStore } from 'react'
import { usePathname } from 'next/navigation'
import { QueryClient, QueryClientProvider, useQuery, useQueryClient } from '@tanstack/react-query'
import { MotionConfig, motion } from 'motion/react'
import {
  LayoutDashboard,
  ArrowLeftRight,
  ArrowUpRight,
  ArrowDownLeft,
  Wallet,
  Bell,
  Sun,
  Moon,
  Users,
  ReceiptText,
  ChartPie,
  PiggyBank,
  ShoppingCart,
  Split,
  ChartNoAxesCombined,
  Lightbulb,
  Mail,
  History,
  Settings,
  CircleHelp,
  LogOut,
  PanelLeft,
  Search,
  Plus,
  ChevronDown,
  ChevronsUpDown,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Menu,
  House,
  Ellipsis,
  X,
  type LucideIcon,
} from 'lucide-react'
import { enqueue, flush } from '@/lib/drafts'
import { toast } from 'sonner'
import {
  Context,
  viewModel,
  Link,
  Avatar,
  useUI,
  useApp,
  dateLabel,
  type Modal,
  type Cmd,
} from './common'
import { Button } from './ui/button'
import { Install } from './pwa'
import { translator } from '@/lib/i18n'
import { browser, demo, previewUsers } from '@/lib/config'
import type { Data } from '@/lib/money'
import { mutate, refresh } from '@/app/actions'
import { Dashboard } from './dashboard'
import { PersonalNav, PersonalHome, PersonalMenu, PersonalTitle, parentOf } from './personal'
import { Pages } from './pages'
import { Editor } from './forms'
type Props = { initial: Data; user: string; today: string; hour: number; phone?: boolean }
const narrow = '(max-width: 899px)'
const watchWidth = (listener: () => void) => {
  const query = matchMedia(narrow)
  query.addEventListener('change', listener)
  return () => query.removeEventListener('change', listener)
}
const groups: [string, [string, string, LucideIcon][]][] = [
  [
    'Main',
    [
      ['dashboard', 'Dashboard', LayoutDashboard],
      ['transactions', 'Transactions', ArrowLeftRight],
      ['expenses', 'Expenses', ArrowUpRight],
      ['income', 'Income', ArrowDownLeft],
      ['accounts', 'Accounts', Wallet],
    ],
  ],
  [
    'Planning',
    [
      ['budgets', 'Budgets', ChartPie],
      ['bills', 'Bills & Reminders', ReceiptText],
      ['savings', 'Savings Goals', PiggyBank],
      ['shopping-list', 'Shopping List', ShoppingCart],
      ['split-expenses', 'Split Expenses', Split],
    ],
  ],
  [
    'Analytics',
    [
      ['reports', 'Reports', ChartNoAxesCombined],
      ['insights', 'Financial Insights', Lightbulb],
    ],
  ],
  [
    'Family',
    [
      ['family', 'Family Members', Users],
      ['family/invitations', 'Invitations', Mail],
      ['activity', 'Activity History', History],
    ],
  ],
  [
    'System',
    [
      ['notifications', 'Notifications', Bell],
      ['settings', 'Settings', Settings],
      ['help', 'Help', CircleHelp],
    ],
  ],
]
const titleOf = (path: string) =>
  groups.flatMap((g) => g[1]).find((x) => x[0] === path)?.[1] ||
  ({ calendar: 'Calendar', profile: 'Profile' } as Record<string, string>)[path] ||
  'Details'
export function Workspace(props: Props) {
  const [client] = useState(() => new QueryClient())
  return (
    <QueryClientProvider client={client}>
      <MotionConfig reducedMotion="user">
        <Shell {...props} />
      </MotionConfig>
    </QueryClientProvider>
  )
}
function Shell({ initial, user, today, hour, phone: guess = false }: Props) {
  const phone = useSyncExternalStore(
    watchWidth,
    () => matchMedia(narrow).matches,
    () => guess,
  )
  const path = usePathname().slice(1) || 'dashboard'
  const { drawer, collapsed, show, toggle } = useUI()
  const [modal, setModal] = useState<Modal | null>(null),
    [period, setPeriod] = useState(0),
    [search, setSearch] = useState(''),
    [theme, setTheme] = useState(false),
    [pending, setPending] = useState(false),
    [online, setOnline] = useState<string[]>([]),
    [status, setStatus] = useState(demo ? 'Local demo' : 'Connecting')
  const { data, refetch, error } = useQuery<Data | null>({
    queryKey: ['family', initial.family.id, user],
    queryFn: () => refresh(),
    staleTime: 1500,
    initialData: initial,
    refetchInterval: demo ? 5000 : 30000,
    retry: 1,
  })
  const [profile, setProfile] = useState(false)
  useEffect(() => {
    if (!profile) return
    function dismiss(event: PointerEvent) {
      if (event.target instanceof Element && !event.target.closest('.popover,.user')) setProfile(false)
    }
    document.addEventListener('pointerdown', dismiss)
    return () => document.removeEventListener('pointerdown', dismiss)
  }, [profile])
  const [clock, setClock] = useState({ today, hour })
  useEffect(() => {
    const tick = setInterval(() => {
      const now = new Date()
      const zone = data?.family?.timezone || 'Asia/Kolkata'
      const day = now.toLocaleDateString('sv-SE', { timeZone: zone })
      const localHour = Number(now.toLocaleTimeString('en-GB', { timeZone: zone, hour: '2-digit' }))
      setClock((previous) =>
        previous.today === day && previous.hour === localHour
          ? previous
          : { today: day, hour: localHour },
      )
    }, 30000)
    return () => clearInterval(tick)
  }, [data?.family?.timezone])
  const [scrolled, setScrolled] = useState(false)
  const [compact, setCompact] = useState(false)
  useEffect(() => {
    if (!phone) return
    let last = window.scrollY
    const onScroll = () => {
      const y = Math.max(0, window.scrollY)
      setScrolled(y > 40)
      // The tab bar shrinks while reading down and returns on the way up, as in iOS.
      if (y < 60) setCompact(false)
      else if (Math.abs(y - last) > 8) setCompact(y > last)
      if (Math.abs(y - last) > 8) last = y
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [phone, path])
  useEffect(() => {
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', theme ? '#0b2a28' : '#d9f3e8')
  }, [theme])
  const field = useRef<HTMLInputElement>(null)
  const fid = initial.family.id
  const toggleTheme = () => {
    localStorage.setItem('theme', theme ? 'light' : 'dark')
    setTheme(!theme)
  }
  const translate = translator(data?.profile?.language || 'en')
  const go = (to: string) => {
    history.pushState(null, '', '/' + to)
    setProfile(false)
    show(false)
    setModal(null)
    if (to !== 'transactions') setSearch('')
    window.scrollTo(0, 0)
  }
  const open = (name: string, id?: string, duplicate?: boolean) => {
    setProfile(false)
    setModal({ name, id, duplicate })
  }
  useEffect(() => {
    const offline = () => setStatus('Offline')
    const reconnect = () => {
      setStatus(demo ? 'Local demo' : 'Connecting')
      void refetch()
    }
    const key = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        if (field.current) field.current.focus()
        else {
          history.pushState(null, '', '/transactions')
          requestAnimationFrame(() =>
            document.querySelector<HTMLInputElement>('[aria-label="Filter transactions"]')?.focus(),
          )
        }
      }
      if (e.key === 'Escape') {
        show(false)
        setProfile(false)
      }
    }
    const back = () => {
      show(false)
      setModal(null)
      setProfile(false)
    }
    window.addEventListener('keydown', key)
    window.addEventListener('popstate', back)
    window.addEventListener('offline', offline)
    window.addEventListener('online', reconnect)
    const id = requestAnimationFrame(() => {
      setTheme(localStorage.theme === 'dark')
      if (!navigator.onLine) offline()
    })
    return () => {
      cancelAnimationFrame(id)
      window.removeEventListener('keydown', key)
      window.removeEventListener('popstate', back)
      window.removeEventListener('offline', offline)
      window.removeEventListener('online', reconnect)
    }
  }, [refetch, show])
  useEffect(() => {
    if (
      !data?.family ||
      data.profile?.id !== user ||
      data.family.id !== fid ||
      !data.family_members.some((m) => m.user_id === user && m.active)
    ) {
      location.replace('/onboarding')
      return
    }
    document.documentElement.lang = data.profile?.language || 'en'
  }, [data, fid, user])
  useEffect(() => {
    if (demo) return
    const client = browser()
    const ch = client.channel('family:' + fid, { config: { private: true, presence: { key: user } } })
    let last = '',
      active = true
    ch.on('broadcast', { event: 'changed' }, ({ payload }) => {
      if (last !== payload.id) {
        last = payload.id
        void refetch()
      }
    }).on('presence', { event: 'sync' }, () => setOnline(Object.keys(ch.presenceState())))
    void client.realtime.setAuth().then(() => {
      if (active)
        ch.subscribe((s) => {
          setStatus(s === 'SUBSCRIBED' ? 'Live' : navigator.onLine ? 'Reconnecting' : 'Offline')
          if (s === 'SUBSCRIBED') {
            void ch.track({ online: true })
            void refetch()
          }
        })
    })
    const { data: listener } = client.auth.onAuthStateChange((event, session) => {
      if (!session || session.user.id !== user) location.replace('/login')
      else if (event === 'TOKEN_REFRESHED') void client.realtime.setAuth(session.access_token)
    })
    return () => {
      active = false
      listener.subscription.unsubscribe()
      void client.removeChannel(ch)
    }
  }, [user, fid, refetch])
  useEffect(() => {
    const drain = async () => {
      if (!navigator.onLine) return
      try {
        const count = await flush(user + fid, async (command) => {
          const result = await mutate(command)
          if (result.error) throw Error(result.error)
        })
        if (count) {
          toast.success('Synced ' + count + ' drafts')
          await refetch()
        }
      } catch {
        toast.error('Draft sync failed. Retry after reconnecting.')
      }
    }
    void drain()
    window.addEventListener('online', drain)
    return () => window.removeEventListener('online', drain)
  }, [user, fid, refetch])
  const cache = useQueryClient()
  const run = async (p: Cmd, silent = false) => {
    setPending(true)
    const queryKey = ['family', fid, user]
    let prior: Data | undefined
    try {
      const command = { key: crypto.randomUUID(), family_id: fid, ...p, actor: user }
      if (!navigator.onLine && p.op === 'transaction' && !p.id && !p.receipt && p.kind === 'expense') {
        await enqueue(user + fid, command)
        toast('Draft saved until this tab closes. Keep it open to sync.')
        return {}
      }
      if (p.op === 'purchase' || p.op === 'read') {
        await cache.cancelQueries({ queryKey })
        prior = cache.getQueryData<Data>(queryKey)
        cache.setQueryData<Data>(
          queryKey,
          (old) =>
            old &&
            (p.op === 'read'
              ? {
                  ...old,
                  profile: p.id
                    ? { ...old.profile, read_ids: [String(p.id), ...old.profile.read_ids] }
                    : { ...old.profile, read_at: new Date().toISOString() },
                }
              : {
                  ...old,
                  shopping_items: old.shopping_items.map((x) =>
                    x.id === p.id ? { ...x, actual: Number(p.amount) } : x,
                  ),
                }),
        )
      }
      const result = await mutate(command)
      if (result.error) throw Error(result.error)
      await refetch()
      if (!silent) toast.success(translate('Saved'))
      return result
    } catch (e) {
      if (prior) {
        cache.setQueryData(queryKey, prior)
        void refetch()
      }
      toast.error((e as Error).message)
      throw e
    } finally {
      setPending(false)
    }
  }
  if (
    !data?.family ||
    data.profile?.id !== user ||
    data.family.id !== fid ||
    !data.family_members.some((m) => m.user_id === user && m.active)
  )
    return null
  const role = data.family_members.find((m) => m.active && m.user_id === user)?.role
  // Every role shares the app-style shell on phones. Owners and admins get the sidebar on wide screens.
  const personal = phone || role === 'member' || role === 'viewer'
  return (
    <Context.Provider
      value={viewModel({
        data,
        user,
        ...clock,
        phone,
        online,
        period,
        go,
        open,
        run,
        pending,
        search,
        setSearch,
        theme,
        toggleTheme,
      })}
    >
      <div
        className={
          'app ' +
          (personal ? 'personal ' : '') +
          (phone ? 'phone ' : '') +
          (phone && scrolled ? 'scrolled ' : '') +
          (theme ? 'dark ' : '') +
          (collapsed ? 'collapsed ' : '') +
          (drawer ? 'drawer' : '')
        }
      >
        {drawer && !personal && (
          <button aria-label="Close menu" className="shade" onClick={() => show(false)} />
        )}
        {personal ? (
          drawer && (
            <PersonalMenu groups={groups}>
              <Install />
              {!demo && <Logout />}
            </PersonalMenu>
          )
        ) : (
          <Sidebar path={path} />
        )}
        <div className="content">
          <header aria-label={data.family.name}>
            {phone && path !== 'dashboard' ? (
              <div className="navbar">
                <Link to={parentOf(path)} className="glass-circle">
                  <ChevronLeft size={24} aria-label={translate('Back')} />
                </Link>
                <span className="navtitle" aria-hidden="true">
                  {translate(titleOf(path))}
                </span>
              </div>
            ) : personal ? (
              <>
                <Link to="dashboard" className="brand">
                  <span className="logo" />
                  <span>
                    Swar<em>nika</em>
                  </span>
                </Link>
                <PersonalNav path={path} desktop />
              </>
            ) : (
              <div className="inline">
                <button className="desktop" aria-label="Toggle sidebar" onClick={toggle}>
                  <PanelLeft size={20} />
                </button>
                <button className="mobile" aria-label="Menu" onClick={() => show(true)}>
                  <Menu />
                </button>
                <div className="search">
                  <Search size={18} />
                  <input
                    ref={field}
                    aria-label="Search transactions"
                    placeholder={translate('Search transactions...')}
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value)
                      if (path !== 'transactions') go('transactions')
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') go('transactions')
                    }}
                  />
                  <kbd>⌘ K</kbd>
                </div>
              </div>
            )}
            <div className="inline tools">
              {!personal && (
                <small className="desktop">{dateLabel(clock.today, 'EEE, dd MMM yyyy')}</small>
              )}
              <small
                title={error ? 'Retrying' : status}
                className={'status ' + (error || status === 'Offline' ? 'red' : '')}
              >
                <i />
                {error ? 'Retrying' : status}
              </small>
              <button aria-label="Toggle theme" onClick={toggleTheme}>
                {theme ? <Sun /> : <Moon />}
              </button>
              <Alerts />
              <button
                aria-expanded={profile}
                className="inline user"
                aria-label="Profile menu"
                onClick={() => setProfile(!profile)}
              >
                <Avatar size={36} name={data.profile.name} path={data.profile.avatar} />
                <ChevronDown size={16} />
              </button>
            </div>
            {profile && (
              <div className="popover stack">
                <strong>{data.profile.name}</strong>
                <small className="capitalize">
                  {data.family_members.find((m) => m.active && m.user_id === user)?.role}
                </small>
                {demo &&
                  (['owner', 'member', 'viewer'] as const)
                    .filter((key) => previewUsers[key] !== user)
                    .map((key) => (
                      <button
                        key={key}
                        className="textbutton"
                        onClick={() => location.replace('/demo/' + key)}
                      >
                        View as{' '}
                        {
                          { owner: 'Rajesh (owner)', member: 'Rahul (member)', viewer: 'Neha (viewer)' }[
                            key
                          ]
                        }
                      </button>
                    ))}
                <Link to="profile">Profile</Link>
                <Link to="settings">Settings</Link>
                {!demo && <Logout />}
              </div>
            )}
          </header>
          <main>
            <Heading path={path} setPeriod={setPeriod} />
            <motion.div
              key={path}
              initial={{ opacity: 1, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18 }}
            >
              {path === 'dashboard' ? (
                personal ? (
                  <PersonalHome />
                ) : (
                  <Dashboard />
                )
              ) : (
                <Pages path={path} />
              )}
            </motion.div>
          </main>
        </div>
        {personal ? <PersonalNav path={path} compact={compact} /> : <Bottom />}
        <Editor key={role} modal={modal} close={() => setModal(null)} />
      </div>
    </Context.Provider>
  )
}
function Logout() {
  const { t } = useApp()
  return (
    <button
      className="inline"
      onClick={async () => {
        const { error } = await browser().auth.signOut()
        if (error) toast.error(error.message)
        else {
          sessionStorage.clear()
          location.replace('/login')
        }
      }}
    >
      <LogOut size={18} />
      {t('Log out')}
    </button>
  )
}
function Alerts() {
  const { d } = useApp()
  const count = d.profile.alerts
    ? [...d.notifications, ...d.activity_logs].filter(
        (a) =>
          !d.profile.read_ids.includes(a.id) &&
          (!d.profile.read_at || Date.parse(a.created_at) > Date.parse(d.profile.read_at)),
      ).length
    : 0
  return (
    <Link to="notifications" className="bell">
      <Bell aria-label="Notifications" />
      {count > 0 && <b>{count > 99 ? '99+' : count}</b>}
    </Link>
  )
}
function Sidebar({ path }: { path: string }) {
  const { t, d, members, manager } = useApp(),
    { show } = useUI()
  return (
    <aside>
      <div className="brand">
        <span className="logo" />
        <span>
          Swar<em>nika</em>
        </span>
        <button aria-label="Close" className="mobile" onClick={() => show(false)}>
          <X />
        </button>
      </div>
      <Link to="family" className="household">
        {d.family.logo ? (
          <Avatar name={d.family.name} path={d.family.logo} />
        ) : (
          <span className="familyicon">
            <House size={19} />
          </span>
        )}
        <div>
          <strong>{d.family.name}</strong>
          <small>{members.length} members</small>
        </div>
        <ChevronsUpDown size={16} />
      </Link>
      <nav>
        {groups.map(([heading, items]) => (
          <div key={heading}>
            <h3>{t(heading)}</h3>
            {items
              .filter(([key]) => manager || key !== 'family/invitations')
              .map(([key, label, Icon]) => (
                <Link
                  key={key}
                  to={key}
                  className={
                    path === key || (path.startsWith(key + '/') && key !== 'family') ? 'active' : ''
                  }
                >
                  <Icon aria-label={label} />
                  <span>{t(label)}</span>
                </Link>
              ))}
          </div>
        ))}
        <Install />
        {!demo && <Logout />}
      </nav>
    </aside>
  )
}
function Heading({ path, setPeriod }: { path: string; setPeriod: (n: number) => void }) {
  const { period, current, hour, me, t, write, manager, phone, open } = useApp()
  const title = titleOf(path)
  const action: Record<string, string> = {
    expenses: 'Add Expense',
    income: 'Add Income',
    accounts: 'Add Account',
    bills: 'Add Bill',
    calendar: 'Add Bill',
    savings: 'Create Goal',
    budgets: 'Create Budget',
    'shopping-list': 'Create List',
    'split-expenses': 'Split Expenses',
    'family/invitations': 'Invite Member',
    family: 'Invite Member',
  }
  const month = [
    'dashboard',
    'reports',
    'insights',
    'transactions',
    'expenses',
    'income',
    'budgets',
    'calendar',
  ].includes(path)
  const label = action[path] || 'Add Transaction'
  if (!manager || phone) {
    const memberAction = manager
      ? path === 'dashboard' || ![...Object.keys(action), 'transactions'].includes(path)
        ? undefined
        : label
      : write && ['expenses', 'income', 'shopping-list', 'split-expenses', 'transactions'].includes(path)
        ? label
        : undefined
    return (
      <PersonalTitle
        path={path}
        title={title}
        monthly={month}
        setPeriod={setPeriod}
        action={memberAction}
      />
    )
  }
  return (
    <div className="heading row">
      <div>
        {path === 'dashboard' ? (
          <>
            <h1>
              {t(hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening')},{' '}
              {me.name.split(' ')[0]} <span className="wave">👋</span>
            </h1>
            <p>{t('Here’s your family’s financial overview.')}</p>
          </>
        ) : (
          <h1>{t(title)}</h1>
        )}
      </div>
      <div className="inline">
        {month && (
          <div className="month">
            <button aria-label="Previous month" onClick={() => setPeriod(period - 1)}>
              <ChevronLeft size={16} />
            </button>
            <button
              title={dateLabel(current.from) + ' – ' + dateLabel(current.to)}
              onClick={() => setPeriod(0)}
            >
              <CalendarDays size={16} />
              {dateLabel(current.from, 'MMMM yyyy')}
            </button>
            <button aria-label="Next month" onClick={() => setPeriod(period + 1)}>
              <ChevronRight size={16} />
            </button>
          </div>
        )}
        {write &&
          (manager ||
            ['Add Expense', 'Add Income', 'Add Transaction', 'Create List', 'Split Expenses'].includes(
              label,
            )) && (
            <Button className="add" onClick={() => open(label)}>
              <Plus size={19} />
              {t(label)}
            </Button>
          )}
      </div>
    </div>
  )
}
function Bottom() {
  const { t, write, open } = useApp(),
    { show } = useUI()
  return (
    <div className="bottom mobile">
      <Link to="dashboard">
        <LayoutDashboard />
        {t('Home')}
      </Link>
      <Link to="transactions">
        <ArrowLeftRight />
        {t('Transactions')}
      </Link>
      {write && (
        <button className="primary" aria-label="Quick actions" onClick={() => open('Quick actions')}>
          <Plus />
        </button>
      )}
      <Link to="reports">
        <ChartNoAxesCombined />
        {t('Reports')}
      </Link>
      <button onClick={() => show(true)}>
        <Ellipsis />
        {t('More')}
      </button>
    </div>
  )
}
