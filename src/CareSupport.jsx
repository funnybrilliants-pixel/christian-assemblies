import React, { useEffect, useRef, useState } from 'react'
import { api, isAdminRole } from './api'
import './care.css'

const topics=['Emotional wellbeing','Grief & loss','Anxiety & stress support','Recovery & healthy habits','Family & relationship support','Caregiver support','Loneliness & belonging']
const descriptions={
  'Emotional wellbeing':'A gentle space to share feelings, find encouragement and build supportive connections.',
  'Grief & loss':'Companionship through bereavement, with space to listen or share at your own pace.',
  'Anxiety & stress support':'Peer encouragement for everyday stress and difficult emotions, alongside professional care when needed.',
  'Recovery & healthy habits':'A supportive community for honest reflection, healthy routines and seeking appropriate recovery care.',
  'Family & relationship support':'Encouragement through relationship changes and family pressures. Participation never requires sharing private details.',
  'Caregiver support':'Connection and encouragement for people caring for relatives or loved ones.',
  'Loneliness & belonging':'A welcoming place to build connections and feel less alone.'
}

export function CareSupport({ user, onToast, onError }) {
  const admin=isAdminRole(user.role)
  const [groups,setGroups]=useState([]), [users,setUsers]=useState([])
  const [selectedId,setSelectedId]=useState(null), [editor,setEditor]=useState(null)
  const [loading,setLoading]=useState(true), [busy,setBusy]=useState(false)
  const [consent,setConsent]=useState(false), [adult,setAdult]=useState(false)
  const selected=groups.find(g=>g.id===selectedId)
  const load=async()=>{
    const result=await api('/care/groups');setGroups(result.groups)
    if(admin){const u=await api('/care/leaders');setUsers(u.users)}
  }
  useEffect(()=>{
    let alive=true
    const refresh=async()=>{try{const r=await api('/care/groups');if(alive)setGroups(r.groups)}catch(e){if(alive)onError(e.message)}finally{if(alive)setLoading(false)}}
    refresh()
    if(admin)api('/care/leaders').then(r=>{if(alive)setUsers(r.users)}).catch(e=>{if(alive)onError(e.message)})
    const timer=setInterval(refresh,10000)
    return()=>{alive=false;clearInterval(timer)}
  },[admin,onError])
  const action=async(fn,message)=>{
    setBusy(true)
    try{await fn();await load();if(message)onToast(message)}catch(e){onError(e.message)}finally{setBusy(false)}
  }
  const choose=g=>{setSelectedId(g.id);setConsent(false);setAdult(false)}
  return <div className="care-page">
    <header className="care-heading">
      <div><div className="eyebrow">A PLACE TO LISTEN · A COMMUNITY OF CARE</div><h1>Care &amp; Support</h1><p>You do not have to carry everything alone.</p></div>
      {admin&&<button className="primary-button" onClick={()=>setEditor({title:'',topic:topics[0],description:descriptions[topics[0]],schedule:'',status:'Active',leaderIds:[]})}>Create care group</button>}
    </header>
    <section className="care-notice" aria-label="Care privacy and safety">
      <strong>Share at your own pace, under a group pseudonym.</strong>
      <p>Approved participants, assigned facilitators, church administrators, and platform administrators can read messages, including earlier conversations. Chat hides your name and email, but messages remain linked to your account and lack end-to-end encryption. Avoid identifying details and keep other people’s messages private.</p>
      <p>Peer and spiritual support, not therapy or an emergency service. Replies are not monitored around the clock. If you are in immediate danger, contact local emergency services or seek urgent in-person help. Professional mental-health care can be part of your support.</p>
    </section>
    <details className="care-guidelines"><summary>Our group agreement</summary><ul><li>Listen without judgement. Share your own experience; do not diagnose or prescribe.</li><li>Sharing and prayer are optional. No pressure, blame, harassment or promises of a cure.</li><li>Respect privacy. Facilitators can remove messages and restrict access. Report concerns using the message menu.</li><li>Safety concerns may need help outside the group. Do not rely on a chat report for urgent assistance.</li><li>You may leave at any time. Earlier messages remain unless you remove them; backups and copies made by others may still exist.</li></ul></details>
    {admin&&<details className="care-guidelines"><summary>Plan your care ministry</summary><p>Choose one or two responsible members with logins for each group. Arrange training, supervision and a response schedule before opening it. Assigning a role does not certify clinical expertise.</p><p>Suggested focus areas: {topics.join(' · ')}.</p><p>Models researched: <a href="https://saddleback.com/sections/get-care/support-groups/" target="_blank" rel="noreferrer">Saddleback support groups</a>, <a href="https://help.griefshare.org/what-is-griefshare" target="_blank" rel="noreferrer">GriefShare</a>, and <a href="https://www.celebraterecoveryapp.com/cr-tools/i/14589375/small-group-guidelines" target="_blank" rel="noreferrer">Celebrate Recovery group guidelines</a>. This is an independent feature, not an official programme or copied curriculum.</p></details>}
    {editor&&<GroupEditor initial={editor} users={users} onClose={()=>setEditor(null)} onSave={async value=>{
      await api(editor.id?`/care/groups/${editor.id}`:'/care/groups',{method:editor.id?'PUT':'POST',body:JSON.stringify(value)})
      await load();setEditor(null);onToast('Care group saved')
    }} onError={onError}/>}
    {loading?<p role="status">Loading care groups…</p>:<div className={`care-layout ${selected?'has-chat':''}`}>
      <section className="care-groups" aria-label="Care groups">
        {!groups.length&&<div className="empty-card"><h3>No care groups yet</h3><p>{admin?'Click "Create care group" above to open your first support group.':'Your church has not opened a care group yet. You can ask your church team about support.'}</p></div>}
        {groups.map(g=><article key={g.id} className={`care-group panel ${g.id===selectedId?'selected':''}`}>
          <span className="eyebrow">{g.topic}</span><h2>{g.title}</h2><p>{g.description}</p>
          <div className="care-tags"><span>{g.status}</span><span>{g.leaderCount} facilitator{g.leaderCount===1?'':'s'}</span><span>{g.membership}</span></div>
          {g.schedule&&<p><strong>Response schedule:</strong> {g.schedule}</p>}
          {admin&&<p className="care-admin-only">Assigned members (admin only): {g.leaders.map(l=>l.name).join(', ')||'Reassign facilitators to open chat'}</p>}
          <div className="care-actions"><button className="secondary-button" onClick={()=>choose(g)}>{g.canRead?'Open group conversation':'View group'}</button>{admin&&<button className="text-button" onClick={()=>setEditor({...g,leaderIds:g.leaders.map(l=>l.id)})}>Manage group</button>}</div>
        </article>)}
      </section>
      {selected&&<div className="modal-backdrop"><div className="modal" style={{ width: 'min(760px, 95vw)', maxHeight: '90vh', overflowY: 'auto' }}><section className="panel care-room" aria-label="Selected care group" style={{ border: 0, padding: 0 }}>
        <div className="care-heading"><div><span className="eyebrow">{selected.topic}</span><h2>{selected.title}</h2></div><button className="secondary-button" onClick={()=>setSelectedId(null)}>Close conversation</button></div>
        {selected.canRead||admin?<CareChat key={selected.id} group={selected} onError={onError} onToast={onToast} onLeave={()=>action(()=>api(`/care/groups/${selected.id}/leave`,{method:'POST'}),'You left the group')}/>:<div className="care-join">
          {selected.membership==='Pending'?<p role="status">Your join request is waiting for a facilitator. You will appear under a pseudonym. This page checks for approval automatically.</p>:selected.membership==='Blocked'?<p>Your access to this group is restricted. Contact your care coordinator for support.</p>:admin?<p>Administrators manage group settings, but cannot read conversations just because they are admins. Assign responsible member facilitators using Manage group.</p>:selected.status!=='Active'||!selected.leaderCount?<p>This group is paused. Please check back or contact your care coordinator.</p>:<form onSubmit={e=>{e.preventDefault();action(()=>api(`/care/groups/${selected.id}/join`,{method:'POST',body:JSON.stringify({consent,adult:true})}),'Join request sent')}}>
            <h3>Request a place in this group</h3><p>A facilitator will approve your request. Only your group pseudonym appears in the participant list and chat.</p>
            <button className="primary-button" disabled={busy||!consent}>Request to join</button>
            <label className="care-check"><input type="checkbox" checked={consent} onChange={e=>setConsent(e.target.checked)} required/>I understand the privacy notice and agree to the group agreement.</label>
            <button className="primary-button" disabled={busy||!adult||!consent}>Request to join</button>
          </form>}
          {selected.membership==='Pending'&&<button className="secondary-button" disabled={busy} onClick={()=>action(()=>api(`/care/groups/${selected.id}/leave`,{method:'POST'}),'Request withdrawn')}>Withdraw request</button>}
        </div>}
      </section></div></div>}
    </div>}
  </div>
}

function GroupEditor({initial,users,onClose,onSave,onError}) {
  const [value,setValue]=useState(initial),[busy,setBusy]=useState(false)
  useEffect(()=>setValue(initial),[initial])
  const change=(key,v)=>setValue(old=>({...old,[key]:v}))
  const toggle=id=>change('leaderIds',value.leaderIds.includes(id)?value.leaderIds.filter(x=>x!==id):[...value.leaderIds,id])
  return <form className="panel care-editor" onSubmit={async e=>{e.preventDefault();setBusy(true);try{await onSave(value)}catch(e){onError(e.message)}finally{setBusy(false)}}}>
    <h2>{initial.id?'Manage care group':'Create care group'}</h2>
    <div className="care-fields"><label>Group name<input required maxLength={120} value={value.title} onChange={e=>change('title',e.target.value)}/></label>
    <label>Focus area<select value={topics.includes(value.topic)?value.topic:'Other'} onChange={e=>{const topic=e.target.value;if(topic==='Other'){setValue(v=>({...v,topic:''}))}else{setValue(v=>({...v,topic,description:descriptions[topic]||v.description}))}}}>{topics.map(t=><option key={t}>{t}</option>)}<option value="Other">Other (custom category)</option></select></label>{(!topics.includes(value.topic))&&<label>Custom focus area<input required maxLength={80} placeholder="Enter custom category..." value={value.topic} onChange={e=>setValue(v=>({...v,topic:e.target.value}))}/></label>}</div>
    <label>Description<textarea required maxLength={2000} rows={3} value={value.description} onChange={e=>change('description',e.target.value)}/></label>
    <label>Response schedule and time zone<input maxLength={300} placeholder="e.g. Mon–Fri, 6–8 PM IST; replies may take 24 hours" value={value.schedule} onChange={e=>change('schedule',e.target.value)}/></label>
    <label>Group status<select value={value.status} onChange={e=>change('status',e.target.value)}><option>Active</option><option>Paused</option></select></label>
    <fieldset><legend>Responsible member facilitators · choose one or two</legend>
      {!users.length&&<p>Create member logins first using the Members or Activities section.</p>}
      <div className="care-leader-picker">{users.map(u=><label className="care-check" key={u.id}><input type="checkbox" checked={value.leaderIds.includes(u.id)} disabled={!value.leaderIds.includes(u.id)&&value.leaderIds.length>=2} onChange={()=>toggle(u.id)}/>{u.name} <small>({u.email})</small></label>)}</div>
    </fieldset><p className="care-muted">Facilitators can read approved group conversations, approve pseudonymous join requests, review reports and restrict participants. Their chat names are pseudonyms too.</p>
    <div className="care-actions"><button className="secondary-button" type="button" onClick={onClose}>Cancel</button><button className="primary-button" disabled={busy||!value.leaderIds.length||value.leaderIds.length>2}>{busy?'Saving…':'Save care group'}</button></div>
  </form>
}

function CareChat({group,onError,onToast,onLeave}) {
  const [data,setData]=useState(null),[participants,setParticipants]=useState([]),[reports,setReports]=useState([])
  const [text,setText]=useState(''),[busy,setBusy]=useState(false),[cursor,setCursor]=useState(null),[report,setReport]=useState(null)
  const [reason,setReason]=useState('Privacy concern'),[accessError,setAccessError]=useState('')
  const pendingSend=useRef(null)
  const path=`/care/groups/${group.id}`
  const refresh=async()=>{
    const r=await api(`${path}/messages${cursor?`?before=${cursor}`:''}`);setData(r);setAccessError('')
    if(group.isLeader){const [p,q]=await Promise.all([api(`${path}/participants`),api(`${path}/reports`)]);setParticipants(p.participants);setReports(q.reports)}
  }
  useEffect(()=>{
    let alive=true,fetching=false
    setData(null)
    const poll=async()=>{
      if(fetching)return
      fetching=true
      try {
        const r=await api(`${path}/messages${cursor?`?before=${cursor}`:''}`)
        if(!alive)return
        setData(r);setAccessError('')
        if(group.isLeader){const [p,q]=await Promise.all([api(`${path}/participants`),api(`${path}/reports`)]);if(alive){setParticipants(p.participants);setReports(q.reports)}}
      }catch(e){if(alive){setAccessError(e.message);setData(null);setParticipants([]);setReports([])}}finally{fetching=false}
    }
    poll();const timer=setInterval(poll,5000)
    return()=>{alive=false;clearInterval(timer)}
  },[path,cursor,group.isLeader])
  const act=async(fn,message)=>{setBusy(true);try{await fn();await refresh();if(message)onToast(message)}catch(e){onError(e.message)}finally{setBusy(false)}}
  const send=async e=>{
    e.preventDefault()
    if(!text.trim()||busy)return
    const body=pendingSend.current?.message===text?pendingSend.current:{message:text,clientId:crypto.randomUUID()}
    pendingSend.current=body
    setBusy(true)
    try{await api(`${path}/messages`,{method:'POST',body:JSON.stringify(body)});setText('');pendingSend.current=null;if(cursor)setCursor(null);else await refresh()}catch(e){onError(e.message)}finally{setBusy(false)}
  }
  if(accessError)return <p role="alert">{accessError}</p>
  if(!data)return <p role="status">Loading conversation…</p>
  return <>
    <p className="care-identity">You are <strong>{data.alias}</strong>{data.isLeader?' · Assigned facilitator':''}. Messages refresh every 5 seconds.</p>
    {group.isLeader&&<details className="care-moderation"><summary>Facilitator tools · {participants.filter(p=>p.status==='Pending').length} requests · {reports.length} reports</summary>
      <h3>Join requests &amp; participants</h3>{!participants.length&&<p>No requests yet.</p>}
      {participants.map(p=><div className="care-moderation-row" key={p.alias}><span>{p.alias} · {p.status}</span><div className="care-actions">{['Pending','Blocked'].includes(p.status)&&<button disabled={busy} className="secondary-button" onClick={()=>act(()=>api(`${path}/participants`,{method:'PATCH',body:JSON.stringify({alias:p.alias,status:'Active'})}),'Participant approved')}>Approve {p.alias}</button>}{['Active','Pending'].includes(p.status)&&<button disabled={busy} className="secondary-button" onClick={()=>act(()=>api(`${path}/participants`,{method:'PATCH',body:JSON.stringify({alias:p.alias,status:'Blocked'})}),'Participant restricted')}>Restrict {p.alias}</button>}</div></div>)}
      <h3>Reported messages</h3>{!reports.length&&<p>No open reports.</p>}{reports.map(r=><article className="care-report" key={r.id}><strong>{r.reason} · {r.alias}</strong><p>{r.text}</p><div className="care-actions"><button className="secondary-button" disabled={busy} onClick={()=>act(()=>api(`${path}/messages/${r.message_id}`,{method:'DELETE'}),'Message removed')}>Remove reported message</button><button className="secondary-button" disabled={busy} onClick={()=>act(()=>api(`${path}/reports/${r.id}`,{method:'PATCH'}),'Report resolved')}>Mark reviewed</button></div></article>)}
    </details>}
    <div className="care-actions">{data.nextBefore&&<button className="text-button" onClick={()=>setCursor(data.nextBefore)}>Older messages</button>}{cursor&&<button className="text-button" onClick={()=>setCursor(null)}>Latest messages</button>}</div>
    <div className="care-messages" aria-label="Group messages" aria-live="polite">
      {!data.messages.length&&<p>No messages yet. You may listen quietly or share when you feel ready.</p>}
      {data.messages.map(m=><article className={`care-message ${m.isLeader?'facilitator':''}`} key={m.id}><header><strong>{m.alias}{m.mine?' (you)':''}</strong>{m.isLeader&&<span>Facilitator</span>}<time dateTime={m.created_at}>{new Date(m.created_at).toLocaleString()}</time></header><p>{m.text}</p>{!m.removed&&<div className="care-actions">{(m.mine||data.isLeader)&&<button className="text-button" disabled={busy} onClick={()=>act(()=>api(`${path}/messages/${m.id}`,{method:'DELETE'}),'Message removed')}>Remove message</button>}{!m.mine&&<button className="text-button" onClick={()=>{setReport(m.id);setReason('Privacy concern')}}>Report message</button>}</div>}</article>)}
    </div>
    {report&&<form className="care-report" onSubmit={e=>{e.preventDefault();act(async()=>{await api(`${path}/messages/${report}/report`,{method:'POST',body:JSON.stringify({reason})});setReport(null)},'Report sent to assigned facilitators')}}><label>Report reason<select value={reason} onChange={e=>setReason(e.target.value)}>{['Privacy concern','Harmful or unsafe content','Harassment','Other concern'].map(r=><option key={r}>{r}</option>)}</select></label><p>Reports are checked by this group's facilitators, not an emergency team.</p><div className="care-actions"><button type="button" className="secondary-button" onClick={()=>setReport(null)}>Cancel report</button><button className="primary-button" disabled={busy}>Send report</button></div></form>}
    {data.status==='Active'&&group.leaderCount>0?<form className="care-compose" onSubmit={send}><label>Your message<textarea rows={3} maxLength={2000} required placeholder="Share only what you feel comfortable sharing…" value={text} onChange={e=>setText(e.target.value)}/></label><div className="care-actions"><small>{text.length}/2000 · Text only; no attachments.</small><button className="primary-button" disabled={busy||!text.trim()}>{busy?'Please wait…':'Send message'}</button></div></form>:<p>This group is paused. Earlier messages remain available.</p>}
    {!data.isLeader&&<button className="text-button" onClick={onLeave}>Leave group</button>}
  </>
}
