import React from 'react'
import { ArrowRight, ArrowUpRight, BookOpen, CalendarDays, Church, HandHeart, Plus } from 'lucide-react'
import { Brand, ThemeToggle } from './Brand'
import { PwaInstallButton } from './PwaInstallButton'

export function VisitorHome({ name, hp, onJoin, onSignIn, theme, onToggleTheme }) {
  const visitorButton = (
    <button type="button" className="primary-button" onClick={onJoin}>
      {hp.visitorButton?.replace(/\s*→$/, '') || 'Join as a visitor'} <ArrowRight size={18} />
    </button>
  )
  const services = Array.isArray(hp.serviceTimes) ? hp.serviceTimes : []
  return (
    <div className="visitor-home">
      <header>
        <Brand name={name} />
        <nav>
          {services.length > 0 && <a href="#services">Service times</a>}
          <a href="#fellowship">Church life</a>
          <a href="#plan-visit">Plan a visit</a>
        </nav>
        <button className="secondary-button" onClick={onSignIn}>{hp.memberButton || 'Member sign in'} <ArrowUpRight size={16} /></button>
        <ThemeToggle theme={theme} onToggle={onToggleTheme} />
      </header>
      <div className="pwa-install-row"><PwaInstallButton /></div>
      <main>
        <section className="church-hero">
          <div>
            <span className="eyebrow">{hp.badge}</span>
            <h1>{hp.headline || <>Join {name},<br /><em>join our fellowship.</em></>}</h1>
            <p>{hp.subtitle}</p>
            {visitorButton}
            {hp.verse && <blockquote>{hp.verse}</blockquote>}
          </div>
          <img src={hp.heroBgUrl || '/art/chapel.webp'} alt="" onError={event => {
            if (event.currentTarget.getAttribute('src') !== '/art/chapel.webp') event.currentTarget.src = '/art/chapel.webp'
          }} />
        </section>
        {services.length > 0 && (
          <section className="service-times" id="services" aria-label="Service times">
            {services.map(({ label, time }, index) => (
              <div key={index}>
                <CalendarDays size={23} />
                <div><span className="eyebrow">{label}</span><strong>{time}</strong></div>
              </div>
            ))}
          </section>
        )}
        <section className="visitor-topics" id="fellowship">
          {[Church, BookOpen, HandHeart].map((Icon, i) => (
            <article key={i}>
              <Icon size={30} />
              <span className="eyebrow">{hp[`card${i + 1}Eyebrow`]}</span>
              <h2>{hp[`card${i + 1}Title`]}</h2>
              <p>{hp[`card${i + 1}Text`]}</p>
            </article>
          ))}
        </section>
        {hp.notes?.length > 0 && (
          <section className="visitor-notes">
            {hp.notes.map(({ title, content }, i) => (
              <details key={i}><summary>{title}<Plus size={19}/></summary><p>{content}</p></details>
            ))}
          </section>
        )}
        <section id="plan-visit" className="visit-prompt">
          <span className="eyebrow">Plan your visit</span>
          <h2>We’d love to welcome you.</h2>
          <p>Let us know you’re coming so we can greet you and answer your questions.</p>
          {visitorButton}
        </section>
      </main>
      <footer>{name} · <a href="mailto:support@chirstianassemblies.com">support@chirstianassemblies.com</a><a href="/">Christian Assemblies <ArrowUpRight size={15}/></a></footer>
    </div>
  )
}
