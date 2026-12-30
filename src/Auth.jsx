import React, { useRef, useState } from 'react'
import {
  ArrowLeft, ArrowRight, ArrowUpRight, Check, ChevronLeft, ChevronRight,
  Church, CircleHelp, Eye, EyeOff, HandHeart, LockKeyhole, Mail, Phone, UserRound, X
} from 'lucide-react'
import { isPlatformAdminRole } from './api'
import { Brand, Sunrise, ThemeToggle } from './Brand'

const stories = [
  {
    image: 'chapel', title: 'One home for', emphasis: 'your church.',
    text: 'Bring your congregation, ministries, and teaching together in one place.'
  },
  {
    image: 'scripture', title: 'Grow together', emphasis: 'in the Word.',
    text: 'Revisit a sermon, explore a Bible course, and keep track of what you learn.'
  },
  {
    image: 'valley', title: 'Walk together', emphasis: 'in faith.',
    text: 'Share prayer requests, find a group, and stay connected throughout the week.'
  }
]

function WelcomeArt() {
  const [index, setIndex] = useState(0)
  const story = stories[index]
  return (
    <aside className="welcome-art" aria-label="About Christian Assemblies" aria-roledescription="carousel">
      <img key={story.image} className={`story-art ${story.image}`} fetchPriority="high" src={`/art/${story.image}.webp`} alt="" />
      <Brand />
      <div className="story-caption" aria-live="polite">
        <h2>{story.title}<br /><em>{story.emphasis}</em></h2>
        <p>{story.text}</p>
      </div>
      <div className="story-controls">
        <div className="story-positions">
          {stories.map(({ title, emphasis }, i) => (
            <button type="button" key={title} aria-label={`${title} ${emphasis}`} aria-current={i === index}
              onClick={() => setIndex(i)} />
          ))}
        </div>
        <button type="button" className="icon-button" aria-label="Previous slide"
          onClick={() => setIndex((index + stories.length - 1) % stories.length)}><ChevronLeft size={20} /></button>
        <button type="button" className="icon-button" aria-label="Next slide"
          onClick={() => setIndex((index + 1) % stories.length)}><ChevronRight size={20} /></button>
      </div>
    </aside>
  )
}

function SignInHelp({ platformPortal }) {
  const dialog = useRef(null)
  return (
    <>
      <button className="auth-help" type="button" onClick={() => dialog.current.showModal()}>
        <CircleHelp size={17} /> <span>Need help?</span>
      </button>
      <dialog className="modal help-dialog" ref={dialog} aria-labelledby="help-title">
        <div className="modal-top">
          <h2 id="help-title">Getting started</h2>
          <button type="button" aria-label="Close" className="icon-button" onClick={() => dialog.current.close()}><X size={18}/></button>
        </div>
        {platformPortal ? (
          <p>Sign in here with a platform administrator account. For your own church, use <a href="/admin">workspace sign in</a>.</p>
        ) : (
          <>
            <h3>Church members</h3>
            <p>Use the email address or phone number your church registered for you. Ask your church administrator if you need a login or a new password.</p>
            <h3>Church administrators</h3>
            <p>Sign in with your email, or choose Create workspace to register a new church.</p>
            <h3>First-time visitors</h3>
            <p>Use your church’s visitor page to share your details with the welcome team. You don’t need a password.</p>
          </>
        )}
      </dialog>
    </>
  )
}

export function Auth({ adminPortal, platformPortal, initialVisitorMode, churchSlug, churchName, onBackHome, onSuccess, theme, onToggleTheme }) {
  const [mode, setMode] = useState(initialVisitorMode ? 'visitor' : 'signin')
  const [v, setV] = useState({})
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [reveal, setReveal] = useState(false)
  const register = mode === 'register'
  const visitor = mode === 'visitor'
  const signIn = mode === 'signin'
  const allowPhone = signIn && !platformPortal
  const visitorPage = !adminPortal && !platformPortal && Boolean(churchSlug)
  const [heading, intro, action] = {
    signin: platformPortal
      ? ['Platform sign in', 'Access the Christian Assemblies administration console.', 'Sign in']
      : ['Welcome back', `Sign in to your ${churchName || 'Christian Assemblies'} workspace.`, 'Sign in'],
    register: ['Create workspace', 'Set up Christian Assemblies for your church.', 'Create workspace'],
    visitor: ['Join as a visitor', churchName ? `Introduce yourself to the team at ${churchName}.` : 'Share your details with the church welcome team.', 'Join our fellowship'],
    recovery: ['Reset your password', 'Enter your church admin email to receive a 6-digit verification code.'],
    success: ['You’re on the list', `Thank you, ${v.name}. Your details have been shared with ${churchName || 'the church team'}.`]
  }[mode]

  function changeMode(next) {
    setError('')
    setReveal(false)
    setV({ email: v.email })
    setMode(next)
  }

  async function submit(event) {
    event.preventDefault()
    if (!action || busy) return
    setBusy(true)
    setError('')
    try {
      const visitorSlug = churchSlug || v.church?.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
      if (visitor && v.church?.trim() && !visitorSlug) throw Error('Check the church name or open your church’s visitor page.')
      const endpoint = visitor ? 'visitor-register' : register ? 'register' : 'login'
      const response = await fetch('/api/auth/' + endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(visitor ? { name: v.name, email: v.email, phone: v.phone, churchSlug: visitorSlug } : v)
      })
      const data = await response.json()
      if (!response.ok) throw Error(data.error || 'Please try again.')
      if (visitor) {
        setMode('success')
        return
      }
      const isPlatform = isPlatformAdminRole(data.user?.role)
      if (platformPortal !== isPlatform) {
        throw Error(isPlatform ? 'Platform administrators must sign in at /platform-admin.' : 'Church accounts must sign in at /admin.')
      }
      onSuccess(data)
    } catch (e) {
      setError(e.message)
    } finally {
      setBusy(false)
    }
  }

  function field(key, label, Icon, placeholder, type, autoComplete) {
    const password = key === 'password'
    return (
      <div className="auth-field">
        <div className="field-heading">
          <label htmlFor={key}>{label}</label>
          {password && allowPhone && (
            <button type="button" className="text-button" disabled={busy} onClick={() => changeMode('recovery')}>Forgot password?</button>
          )}
        </div>
        <div className="auth-input">
          <Icon size={19} />
          <input id={key} name={key} required={key !== 'phone' && !(visitor && key === 'church')} autoComplete={autoComplete}
            type={password && reveal ? 'text' : type} minLength={password && register ? 8 : undefined}
            placeholder={placeholder} value={v[key] || ''} onChange={(e) => setV({ ...v, [key]: e.target.value })} />
          {password && (
            <button type="button" aria-label={reveal ? 'Hide password' : 'Show password'} onClick={() => setReveal(!reveal)}>
              {reveal ? <EyeOff size={19} /> : <Eye size={19} />}
            </button>
          )}
        </div>
      </div>
    )
  }

  return (
    <main className="auth-page">
      <WelcomeArt />
      <section className="auth-main">
        <header className="auth-toolbar">
          {onBackHome && <button type="button" className="text-button" onClick={onBackHome}><ArrowLeft size={16}/> Church home</button>}
          <SignInHelp platformPortal={platformPortal} />
          <ThemeToggle theme={theme} onToggle={onToggleTheme} />
        </header>
        <form className={`auth-card ${mode}`} onSubmit={submit}>
          <div className="auth-heading" aria-live="polite">
            {mode === 'success' ? <Check className="sunrise" size={40} /> : <Sunrise />}
            <h1>{heading}</h1>
            <p>{intro}</p>
          </div>
          {visitor && !churchSlug && field('church', 'Church name (optional)', Church, 'Enter the church you’re visiting', 'text', 'organization')}
          {register && field('church', 'Church name', Church, 'Your church name', 'text', 'organization')}
          {(register || visitor) && field('name', 'Your name', UserRound, 'Full name', 'text', 'name')}
          {visitor && field('phone', 'Phone number (optional)', Phone, 'Enter your phone number', 'tel', 'tel')}
          {action && field('email', allowPhone ? 'Email or phone number' : 'Email address', Mail,
            allowPhone ? 'Enter email or phone number' : 'Enter your email', allowPhone ? 'text' : 'email', signIn ? 'username' : 'email')}
          {(signIn || register) && field('password', 'Password', LockKeyhole, register ? 'At least 8 characters' : 'Enter your password',
            'password', register ? 'new-password' : 'current-password')}
          {mode === 'recovery' && (
            <>
              {field('email', 'Admin email address', Mail, 'Enter your admin email', 'email', 'email')}
              <button
                type="button"
                className="primary-button auth-submit"
                disabled={busy}
                onClick={async () => {
                  setError('')
                  setBusy(true)
                  try {
                    const r = await fetch('/api/auth/forgot-password', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ email: values.email })
                    })
                    const d = await r.json()
                    if (!r.ok) throw Error(d.error || 'Could not send code')
                    const enteredCode = window.prompt(`Verification code: ${d.code}\n\nEnter the 6-digit code to reset your password:`)
                    if (!enteredCode) return
                    const nextPass = window.prompt('Enter your new password (min 8 characters):')
                    if (!nextPass) return
                    const r2 = await fetch('/api/auth/reset-password', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ email: values.email, code: enteredCode, newPassword: nextPass })
                    })
                    const d2 = await r2.json()
                    if (!r2.ok) throw Error(d2.error || 'Could not reset password')
                    setNotice('Password updated! You can now sign in.')
                    changeMode('signin')
                  } catch (err) {
                    setError(err.message)
                  } finally {
                    setBusy(false)
                  }
                }}
              >
                {busy ? 'Please wait…' : 'Send verification code →'}
              </button>
            </>
          )}
          {error && <p className="inline-error" role="alert">{error}</p>}
          {action && (
            <button className="primary-button auth-submit" disabled={busy}>
              {busy ? 'Please wait…' : <>{action} <ArrowRight size={19} /></>}
            </button>
          )}
          {signIn && visitorPage && (
            <>
              <div className="auth-divider">or</div>
              <button type="button" className="secondary-button visitor-button" disabled={busy} onClick={() => changeMode('visitor')}>
                <HandHeart size={20} /> Join as a visitor
              </button>
            </>
          )}
          <div className="auth-switch">
            {platformPortal ? (
              <a href="/admin"><ArrowLeft size={16}/> Church workspace sign in</a>
            ) : signIn || register ? (
              <>
                {register ? 'Already have an account?' : 'New to Christian Assemblies?'}{' '}
                <button type="button" className="text-button" disabled={busy} onClick={() => changeMode(register ? 'signin' : 'register')}>
                  {register ? 'Sign in' : 'Create workspace'}{!register && <ArrowUpRight size={15} />}
                </button>
              </>
            ) : (
              <button type="button" className="text-button" disabled={busy} onClick={() => changeMode('signin')}>
                <ArrowLeft size={16}/> Back to sign in
              </button>
            )}
          </div>
        </form>
        <footer className="auth-footer">
          {adminPortal && signIn && <a href="/platform-admin">Platform administrator sign in <ArrowUpRight size={14} /></a>}
        </footer>
      </section>
    </main>
  )
}
