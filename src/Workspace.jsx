import React, { useEffect, useRef, useState } from 'react'
import {
  ArrowRight, ArrowUpRight, AudioLines, Baby, BookOpen, CalendarCheck, CalendarDays,
  ChartNoAxesCombined, ChevronRight, ChevronsUpDown, Church, CircleUserRound, ClipboardList,
  ContactRound, GraduationCap, HandHeart, Heart, HeartHandshake, House, Images, KeyRound,
  Landmark, LayoutDashboard, LibraryBig, LogOut, Megaphone, Menu, MessagesSquare,
  PanelLeft, Plus, Search, Settings, Sprout, UserPlus, UsersRound, X
} from 'lucide-react'
import { Brand, ThemeToggle } from './Brand'
import { isAdminRole, isPlatformAdminRole } from './api'

const sections = {
  Workspace: [
    ['dashboard', 'Overview', LayoutDashboard],
    ['analytics', 'Analytics', ChartNoAxesCombined],
    ['announcements', 'Announcements', Megaphone],
    ['museum', 'Museum', Images],
    ['platform', 'All Churches', Landmark]
  ],
  People: [
    ['members', 'Members', UsersRound],
    ['families', 'Families', House],
    ['visitors', 'Visitors', UserPlus],
    ['attendance', 'Attendance', CalendarCheck],
    ['volunteers', 'Volunteers', HandHeart],
    ['children', 'Children & Youth', Baby],
    ['kids', 'Kids', Baby],
    ['youth', 'Youth', GraduationCap]
  ],
  Community: [
    ['activities', 'Activities', ClipboardList],
    ['ministries', 'Ministries', Church],
    ['groups', 'Groups', MessagesSquare],
    ['prayer_requests', 'Prayer Requests', Heart],
    ['pastoral_care', 'Pastoral Care', ContactRound],
    ['care_groups', 'Care & Support', HeartHandshake]
  ],
  Learning: [
    ['sermons', 'Sermon Library', AudioLines],
    ['courses', 'Bible Courses', BookOpen],
    ['resources', 'Digital Library', LibraryBig],
    ['learning', 'My Learning Journey', Sprout],
    ['sunday_school_teachers', 'Sunday School Teachers', GraduationCap]
  ],
  Account: [
    ['profile', 'My Profile', CircleUserRound],
    ['settings', 'Settings', Settings]
  ]
}
const access = {
  'Platform Administrator': ['platform'],
  'Church Member': ['dashboard', 'profile', 'activities', 'sermons', 'learning', 'care_groups', 'sunday_school_teachers', 'prayer_requests', 'announcements', 'resources', 'courses', 'kids', 'youth', 'settings'],
  Accountant: ['dashboard', 'attendance'],
  'Ministry Leader': ['dashboard', 'activities', 'ministries', 'groups', 'volunteers', 'attendance'],
  Volunteer: ['dashboard', 'activities', 'attendance']
}
const pages = Object.entries(sections).flatMap(([section, links]) =>
  links.map(([key, label, Icon]) => ({ section, key, label, Icon }))
)
export const pageInfo = Object.fromEntries(pages.map(page => [page.key, page]))
const pagesFor = role => pages.filter(({ key }) =>
  isAdminRole(role) ? key !== 'platform' && !['kids', 'youth'].includes(key) : access[role]?.includes(key)
)

export function Initials({ name }) {
  const initials = name?.trim().split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase()
  return <span className="initials" aria-hidden="true">{initials}</span>
}

function PageSearch({ links, navigate }) {
  const dialog = useRef(null)
  const search = useRef(null)
  const [query, setQuery] = useState('')
  const results = links.filter(({ label, section }) => (label + ' ' + section).toLowerCase().includes(query.trim().toLowerCase()))
  function open() {
    setQuery('')
    dialog.current.showModal()
    search.current.focus()
  }
  useEffect(() => {
    const listener = event => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        if (!document.querySelector('dialog[open], .modal-backdrop')) open()
      }
    }
    document.addEventListener('keydown', listener)
    return () => document.removeEventListener('keydown', listener)
  }, [])
  function select(key) {
    dialog.current.close()
    navigate(key)
  }
  return (
    <>
      <button className="search-trigger" onClick={open} aria-label="Search workspace">
        <Search size={17}/><span>Search pages</span><kbd>{/Mac/.test(navigator.platform) ? '⌘' : 'Ctrl'} K</kbd>
      </button>
      <dialog className="modal page-search" aria-label="Search workspace" ref={dialog}>
        <div className="search-line">
          <Search size={20} />
          <input ref={search} placeholder="Find a page…" aria-label="Find a page" value={query} onChange={event => setQuery(event.target.value)}
            onKeyDown={event => {
              if (event.key === 'Enter' && results.length) {
                event.preventDefault()
                select(results[0].key)
              }
            }} />
          <button className="icon-button" aria-label="Close" onClick={() => dialog.current.close()}><X size={18} /></button>
        </div>
        <div className="search-results">
          {results.map(({ key, label, Icon, section }) => (
            <button key={key} onClick={() => select(key)}><Icon size={17}/>{label}<small>{section}</small></button>
          ))}
          {!results.length && <p>No pages match your search.</p>}
        </div>
      </dialog>
    </>
  )
}

export function Workspace({ user, churches, onSwitch, onSignOut, theme, onToggleTheme, active, navigate, verse, category, children }) {
  const [collapsed, setCollapsed] = useState(false)
  const drawer = useRef(null)
  const platform = isPlatformAdminRole(user.role)
  const links = pagesFor(user.role)
  const current = pageInfo[active]
  const slug = user.church?.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  const showSettings = links.some(link => link.key === 'settings')
  const showProfile = links.some(link => link.key === 'profile')
  function go(key, nextCategory) {
    drawer.current.close()
    navigate(key, nextCategory)
  }
  function sidebar(mobile) {
    return (
      <div className="sidebar-content">
        <div className="sidebar-brand">
          <Brand />
          {mobile && <button className="icon-button" onClick={() => drawer.current.close()} aria-label="Close navigation"><X size={18} /></button>}
        </div>
        <div className="church-switch">
          <Church size={18}/>
          <strong title={user.church}>{user.church}</strong>
          {!platform && churches.length > 1 && <>
            <ChevronsUpDown size={16}/>
            <select aria-label="Switch church" value={user.tenant_id} onChange={event => {
              drawer.current.close()
              onSwitch(event.target.value)
            }}>
              {churches.map(church => <option key={church.id} value={church.id}>{church.name}</option>)}
            </select>
          </>}
        </div>
        <nav aria-label="Main navigation">
          {Object.keys(sections).map(section => {
            const group = links.filter(link => link.section === section && section !== 'Account')
            if (!group.length) return null
            return (
              <div className="nav-section" key={section}>
                <div className="nav-label">{section}</div>
                {group.map(({ key, label, Icon }) => (
                  <React.Fragment key={key}>
                    <button className="nav-item" aria-current={active === key ? 'page' : undefined} onClick={() => go(key)}>
                      <Icon size={18}/>{key === 'sunday_school_teachers' && !isAdminRole(user.role) ? 'Become a Teacher' : label}
                    </button>
                    {active === 'activities' && key === active && <div className="activity-links">
                      {['All', 'Children', 'Youth', 'Adults', 'Families'].map(cat => (
                        <button className="nav-item" key={cat} aria-pressed={category === cat} onClick={() => go(key, cat)}>{cat}</button>
                      ))}
                    </div>}
                  </React.Fragment>
                ))}
              </div>
            )
          })}
        </nav>
        {showSettings && <button className="nav-item settings-link" aria-current={active === 'settings' ? 'page' : undefined} onClick={() => go('settings')}><Settings size={18}/> Settings</button>}
        <div className="sidebar-footer">
          <button className="account" disabled={!showProfile} title={showProfile ? 'My Profile' : user.name} onClick={() => go('profile')}>
            <Initials name={user.name}/><span><strong>{user.name}</strong><small>{user.role}</small></span>
          </button>
          <button className="signout" onClick={onSignOut} aria-label="Sign out" title="Sign out"><LogOut size={17}/></button>
        </div>
      </div>
    )
  }
  return (
    <div className={`app-shell${collapsed ? ' collapsed' : ''}`}>
      <aside className="sidebar">{sidebar(false)}</aside>
      <dialog className="nav-drawer" ref={drawer} aria-label="Navigation"
        onClick={event => { if (event.target === drawer.current) drawer.current.close() }}>{sidebar(true)}</dialog>
      <main className="main-content">
        <header className="topbar">
          <button className="rail-toggle" aria-label="Toggle sidebar" aria-expanded={!collapsed} onClick={() => setCollapsed(!collapsed)}><PanelLeft size={19} /></button>
          <button className="drawer-toggle" aria-label="Open navigation" onClick={() => drawer.current.showModal()}><Menu size={22}/></button>
          <div className="breadcrumb">
            <span>{current?.section}</span><ChevronRight size={14}/><strong>{current?.label}</strong>
          </div>
          <div className="top-actions">
            {links.length > 1 && <PageSearch links={links} navigate={go} />}
            {!platform && <a className="visitor-link" href={'/c/' + slug} target="_blank" rel="noopener noreferrer" aria-label="Open Visitor Homepage">
              <span>Visitor page</span><ArrowUpRight size={17}/>
            </a>}
            <ThemeToggle theme={theme} onToggle={onToggleTheme} />
          </div>
        </header>
        <div className="page-wrap">
          {active !== 'dashboard' && verse && (
            <div className="tab-verse"><BookOpen size={17}/><span>{verse}</span></div>
          )}
          {children}
        </div>
      </main>
    </div>
  )
}

const metrics = [
  ['members', 'Members', UsersRound, 'rose'],
  ['visitors', 'Visitors', UserPlus, 'sage'],
  ['attendance', 'Attendance', CalendarCheck, 'amber'],
  ['sermons', 'Sermons', BookOpen, 'lavender']
]
const actions = [
  ['members', 'Add member', UserPlus],
  ['visitors', 'Add visitor', HandHeart],
  ['sermons', 'Upload sermon', AudioLines],
  ['activities', 'New activity', ClipboardList],
  ['announcements', 'Announce', Megaphone],
  ['login', 'Member login', KeyRound]
]
const explore = [
  ['sermons', 'Sermon Library', 'scripture'],
  ['courses', 'Bible Courses', 'valley'],
  ['museum', 'Church Museum', 'chapel'],
  ['learning', 'My Learning Journey', 'chapel']
]

export function Overview({ user, stats, announcements, verse, navigate, onQuickAdd }) {
  const admin = isAdminRole(user.role)
  const links = pagesFor(user.role)
  const [quote, reference] = verse.split(' — ')
  const shortcuts = admin ? actions : links
    .filter(({ key }) => !['dashboard','settings','announcements','sermons','learning','courses'].includes(key))
    .map(({ key, label, Icon }) => [key, key === 'sunday_school_teachers' ? 'Become a Teacher' : label, Icon])
  const showFeed = links.some(({ key }) => key === 'announcements')
  return (
    <div className="overview">
      <section className="greeting">
        <span className="eyebrow"><CalendarDays size={15} />{new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</span>
        <h1>Welcome, <em>{user.name.trim().split(/\s+/)[0] === 'Visitor' ? 'Believer' : user.name.trim().split(/\s+/)[0]}</em></h1>
        <blockquote>{quote}<cite>{reference}</cite></blockquote>
      </section>
      {admin && (
        <section className="metrics" aria-label="Church statistics">
          {metrics.map(([key, label, Icon, color]) => (
            <button key={key} className="metric" title={key === 'attendance' ? 'Attendance sessions' : label} onClick={() => navigate(key)}>
              <span className={'metric-icon ' + color}><Icon size={21}/></span>
              <div><span>{label}</span><strong>{stats ? stats[key].toLocaleString() : '—'}</strong></div>
              <ArrowUpRight size={16} />
            </button>
          ))}
        </section>
      )}
      <section className="shortcuts">
        <h2>{admin ? 'Quick actions' : 'My workspace'}</h2>
        <div>
          {shortcuts.map(([key, label, Icon]) => (
            <button key={key} onClick={() => admin ? onQuickAdd(key) : navigate(key)}><Icon size={21}/>{label}</button>
          ))}
        </div>
      </section>
      {showFeed && <div className="overview-panels">
        <section className="panel announcements">
          <div className="panel-heading">
            <h2>Announcements</h2>
            <button className="text-button" onClick={() => navigate('announcements')}>View all <ArrowRight size={15}/></button>
          </div>
          {announcements.length === 0 ? (
            <div className="no-news">
              <Megaphone size={28}/>
              <strong>No announcements yet</strong>
              {admin && <button className="text-button" onClick={() => onQuickAdd('announcements')}><Plus size={15}/> Add announcement</button>}
            </div>
          ) : (
            announcements.map(item => (
              <button className="news-row" key={item.id} onClick={() => navigate('announcements')}>
                <span><strong>{item.title}</strong><small>{new Date(item.created_at).toLocaleDateString(undefined, { day:'numeric', month:'short', year:'numeric' })}</small></span>
                <span className="record-status">{item.status}</span>
              </button>
            ))
          )}
        </section>
        <section className="panel explore">
          <h2>Explore</h2>
          {explore.filter(([key]) => links.some(link => link.key === key)).slice(0, 3).map(([key, label, art]) => (
            <button key={key} onClick={() => navigate(key)}>
              <img src={`/art/${art}.webp`} alt="" />{label}<ChevronRight size={17}/>
            </button>
          ))}
        </section>
      </div>}
    </div>
  )
}
