import { randomUUID, randomBytes } from 'node:crypto'

export const CARE_TOPICS = ['Emotional wellbeing', 'Grief & loss', 'Anxiety & stress support', 'Recovery & healthy habits', 'Family & relationship support', 'Caregiver support', 'Loneliness & belonging']

export function registerCare(app, { db, auth, activityAdmin, audit, now }) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS care_rooms (id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, title TEXT NOT NULL, topic TEXT NOT NULL, description TEXT NOT NULL, schedule TEXT NOT NULL DEFAULT '', status TEXT NOT NULL DEFAULT 'Active', created_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS care_facilitators (room_id TEXT NOT NULL, user_id TEXT NOT NULL, PRIMARY KEY(room_id,user_id));
    CREATE TABLE IF NOT EXISTS care_participants (room_id TEXT NOT NULL, user_id TEXT NOT NULL, alias TEXT NOT NULL, status TEXT NOT NULL, joined_at TEXT NOT NULL, PRIMARY KEY(room_id,user_id), UNIQUE(room_id,alias));
    CREATE TABLE IF NOT EXISTS care_messages (seq INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT NOT NULL UNIQUE, room_id TEXT NOT NULL, user_id TEXT NOT NULL, body TEXT NOT NULL, created_at TEXT NOT NULL, removed INTEGER NOT NULL DEFAULT 0, client_id TEXT NOT NULL, UNIQUE(room_id,user_id,client_id));
    CREATE TABLE IF NOT EXISTS care_reports (id TEXT PRIMARY KEY, room_id TEXT NOT NULL, message_id TEXT NOT NULL, reporter_id TEXT NOT NULL, reason TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'Open', created_at TEXT NOT NULL, UNIQUE(message_id,reporter_id));
    CREATE INDEX IF NOT EXISTS care_room_tenant ON care_rooms(tenant_id,created_at);
    CREATE INDEX IF NOT EXISTS care_message_room ON care_messages(room_id,seq);
  `)

  // Preserve prototype records privately; migrate only group settings, never identity-bearing chat.
  if (db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='care_groups'").get()) {
    for (const old of db.prepare('SELECT * FROM care_groups').all()) {
      if (db.prepare('SELECT id FROM care_rooms WHERE id=?').get(old.id)) continue
      const payload = JSON.parse(old.payload)
      const leaders = [...new Set((Array.isArray(payload.leaders) ? payload.leaders : []).map(l => {
        if (typeof l?.email !== 'string') return null
        return db.prepare("SELECT id FROM users WHERE tenant_id=? AND lower(email)=? AND role='Church Member'").get(old.tenant_id,l.email.toLowerCase())?.id
      }).filter(Boolean))].slice(0,2)
      db.exec('BEGIN')
      try {
        db.prepare('INSERT INTO care_rooms VALUES (?,?,?,?,?,?,?,?)').run(old.id,old.tenant_id,old.title,'Emotional wellbeing',typeof payload.description==='string'?payload.description:'','',leaders.length?'Active':'Paused',old.created_at)
        for (const id of leaders) db.prepare('INSERT INTO care_facilitators VALUES (?,?)').run(old.id,id)
        db.exec('COMMIT')
      } catch (e) { db.exec('ROLLBACK'); throw e }
    }
  }

  const roomFor = req => db.prepare('SELECT * FROM care_rooms WHERE id=? AND tenant_id=?').get(req.params.id,req.user.tenant_id)
  const isLeader = (room,user) => !!db.prepare('SELECT 1 FROM care_facilitators f JOIN users u ON u.id=f.user_id WHERE f.room_id=? AND f.user_id=? AND u.tenant_id=?').get(room.id,user.id,room.tenant_id)
  const participant = (room,user) => db.prepare('SELECT alias,status FROM care_participants WHERE room_id=? AND user_id=?').get(room.id,user.id)
  const ensureAlias = (room,user,status='Active') => {
    const p=participant(room,user)
    if (p) return p
    const alias='Member '+randomBytes(6).toString('hex').toUpperCase()
    db.prepare('INSERT INTO care_participants VALUES (?,?,?,?,?)').run(room.id,user.id,alias,status,now())
    return {alias,status}
  }
  const canRead = (room,user) => activityAdmin(user)||isLeader(room,user)||participant(room,user)?.status==='Active'
  const authorized = (req,res,next) => {
    if (!activityAdmin(req.user)&&req.user.role!=='Church Member') return res.status(403).json({error:'Care groups are available to church members and administrators.'})
    next()
  }
  const manage = (req,res,next) => activityAdmin(req.user)?next():res.status(403).json({error:'Only church administrators can manage groups.'})
  const roomAccess = (req,res,next) => {
    const room=roomFor(req)
    if(!room)return res.status(404).json({error:'Care group not found.'})
    if(!canRead(room,req.user))return res.status(403).json({error:'Join approval or a facilitator assignment is required to read this conversation.'})
    req.careRoom=room; next()
  }
  const leaderAccess = (req,res,next) => {
    const room=roomFor(req)
    if(!room)return res.status(404).json({error:'Care group not found.'})
    if(!isLeader(room,req.user))return res.status(403).json({error:'Only assigned facilitators can do this.'})
    req.careRoom=room;next()
  }
  const validGroup = (body,tenant) => {
    if(!body||typeof body.title!=='string'||!body.title.trim()||body.title.length>120||typeof body.topic!=='string'||!body.topic.trim()||body.topic.length>80||typeof body.description!=='string'||body.description.length>2000||typeof body.schedule!=='string'||body.schedule.length>300||!['Active','Paused'].includes(body.status))return false
    if(!Array.isArray(body.leaderIds)||body.leaderIds.length<1||body.leaderIds.length>2||new Set(body.leaderIds).size!==body.leaderIds.length)return false
    return body.leaderIds.every(id=>typeof id==='string'&&db.prepare("SELECT id FROM users WHERE id=? AND tenant_id=? AND role='Church Member'").get(id,tenant))
  }
  const roomView = (room,user) => {
    const leader=isLeader(room,user), p=participant(room,user)
    const count=db.prepare('SELECT COUNT(*) n FROM care_facilitators f JOIN users u ON u.id=f.user_id WHERE f.room_id=? AND u.tenant_id=?').get(room.id,room.tenant_id).n
    const result={id:room.id,title:room.title,topic:room.topic,description:room.description,schedule:room.schedule,status:room.status,leaderCount:count,isLeader:leader,membership:leader?'Facilitator':p?.status||'Not joined',canRead:canRead(room,user)}
    if(activityAdmin(user)) result.leaders=db.prepare('SELECT u.id,u.name FROM care_facilitators f JOIN users u ON u.id=f.user_id WHERE f.room_id=? AND u.tenant_id=?').all(room.id,room.tenant_id)
    return result
  }
  app.use('/api/care',auth,authorized)
  app.get('/api/care/leaders',manage,(req,res)=>res.json({users:db.prepare("SELECT id,name,email FROM users WHERE tenant_id=? AND role='Church Member' ORDER BY name").all(req.user.tenant_id)}))
  app.get('/api/care/groups',(req,res)=>res.json({groups:db.prepare('SELECT * FROM care_rooms WHERE tenant_id=? ORDER BY created_at DESC').all(req.user.tenant_id).map(r=>roomView(r,req.user)),topics:CARE_TOPICS}))
  app.post('/api/care/groups',manage,(req,res)=>{
    const b=req.body
    if(!validGroup(b,req.user.tenant_id))return res.status(400).json({error:'Enter a group name, focus area, description, schedule, status and one or two member facilitators from this church.'})
    const id=randomUUID()
    db.exec('BEGIN')
    try {
      db.prepare('INSERT INTO care_rooms VALUES (?,?,?,?,?,?,?,?)').run(id,req.user.tenant_id,b.title.trim(),b.topic.trim(),b.description.trim(),b.schedule.trim(),b.status,now())
      for(const userId of b.leaderIds)db.prepare('INSERT INTO care_facilitators VALUES (?,?)').run(id,userId)
      audit(req.user,'create','care_rooms',id);db.exec('COMMIT')
    }catch(e){db.exec('ROLLBACK');throw e}
    res.status(201).json({id})
  })
  app.put('/api/care/groups/:id',manage,(req,res)=>{
    const room=roomFor(req),b=req.body
    if(!room)return res.status(404).json({error:'Care group not found.'})
    if(!validGroup(b,req.user.tenant_id))return res.status(400).json({error:'Choose one or two valid member facilitators and complete the group fields.'})
    db.exec('BEGIN')
    try {
      const old=db.prepare('SELECT user_id FROM care_facilitators WHERE room_id=?').all(room.id)
      for(const leader of old)if(!b.leaderIds.includes(leader.user_id))db.prepare("UPDATE care_participants SET status='Left' WHERE room_id=? AND user_id=?").run(room.id,leader.user_id)
      db.prepare('DELETE FROM care_facilitators WHERE room_id=?').run(room.id)
      for(const id of b.leaderIds)db.prepare('INSERT INTO care_facilitators VALUES (?,?)').run(room.id,id)
      db.prepare('UPDATE care_rooms SET title=?,topic=?,description=?,schedule=?,status=? WHERE id=?').run(b.title.trim(),b.topic.trim(),b.description.trim(),b.schedule.trim(),b.status,room.id)
      audit(req.user,'update','care_rooms',room.id);db.exec('COMMIT')
    }catch(e){db.exec('ROLLBACK');throw e}
    res.json({ok:true})
  })
  app.post('/api/care/groups/:id/join',(req,res)=>{
    const room=roomFor(req)
    if(!room)return res.status(404).json({error:'Care group not found.'})
    if(room.status!=='Active'||!roomView(room,req.user).leaderCount)return res.status(409).json({error:'This group is paused or has no active facilitator.'})
    if(req.body?.consent!==true||req.body?.adult!==true)return res.status(400).json({error:'Confirm that you are 18 or older and agree to the group privacy and conduct rules.'})
    if(req.user.role!=='Church Member')return res.status(403).json({error:'Use a member account to request group access. Admin access alone does not grant chat access.'})
    const p=ensureAlias(room,req.user,'Pending')
    if(p.status==='Blocked')return res.status(403).json({error:'Your access to this group is restricted. Contact your care coordinator.'})
    if(p.status==='Left')db.prepare("UPDATE care_participants SET status='Pending',joined_at=? WHERE room_id=? AND user_id=?").run(now(),room.id,req.user.id)
    res.json({ok:true,membership:participant(room,req.user).status})
  })
  app.post('/api/care/groups/:id/leave',(req,res)=>{
    const room=roomFor(req)
    if(!room)return res.status(404).json({error:'Care group not found.'})
    if(isLeader(room,req.user))return res.status(409).json({error:'Ask an administrator to reassign your facilitator role before leaving.'})
    db.prepare("UPDATE care_participants SET status='Left' WHERE room_id=? AND user_id=?").run(room.id,req.user.id)
    res.json({ok:true})
  })
  app.get('/api/care/groups/:id/participants',leaderAccess,(req,res)=>{
    res.json({participants:db.prepare("SELECT p.alias,p.status FROM care_participants p JOIN users u ON u.id=p.user_id WHERE p.room_id=? AND u.tenant_id=? AND p.user_id NOT IN (SELECT user_id FROM care_facilitators WHERE room_id=?) ORDER BY p.joined_at").all(req.careRoom.id,req.user.tenant_id,req.careRoom.id)})
  })
  app.patch('/api/care/groups/:id/participants',leaderAccess,(req,res)=>{
    const {alias,status}=req.body||{}
    if(typeof alias!=='string'||!['Active','Blocked'].includes(status))return res.status(400).json({error:'Choose approve or restrict for a participant.'})
    const p=db.prepare('SELECT user_id FROM care_participants WHERE room_id=? AND alias=?').get(req.careRoom.id,alias)
    if(!p||isLeader(req.careRoom,{id:p.user_id}))return res.status(404).json({error:'Participant not found.'})
    db.prepare('UPDATE care_participants SET status=? WHERE room_id=? AND alias=?').run(status,req.careRoom.id,alias)
    audit(req.user,'moderate-participant','care_rooms',req.careRoom.id)
    res.json({ok:true})
  })
  app.get('/api/care/groups/:id/messages',roomAccess,(req,res)=>{
    const room=req.careRoom,p=ensureAlias(room,req.user)
    const before=req.query.before===undefined?Number.MAX_SAFE_INTEGER:Number(req.query.before)
    if(!Number.isSafeInteger(before)||before<1)return res.status(400).json({error:'Invalid message cursor.'})
    const rows=db.prepare('SELECT m.*,p.alias FROM care_messages m JOIN care_participants p ON p.room_id=m.room_id AND p.user_id=m.user_id WHERE m.room_id=? AND m.seq<? ORDER BY m.seq DESC LIMIT 51').all(room.id,before)
    const more=rows.length>50, page=rows.slice(0,50).reverse()
    res.json({alias:p.alias,isLeader:isLeader(room,req.user),status:room.status,nextBefore:more?page[0].seq:null,messages:page.map(m=>({id:m.id,seq:m.seq,alias:m.alias,text:m.removed?'Message removed':m.body,removed:!!m.removed,created_at:m.created_at,mine:m.user_id===req.user.id,isLeader:!!db.prepare('SELECT 1 FROM care_facilitators WHERE room_id=? AND user_id=?').get(room.id,m.user_id)}))})
  })
  app.post('/api/care/groups/:id/messages',roomAccess,(req,res)=>{
    const room=req.careRoom
    if(room.status!=='Active'||!roomView(room,req.user).leaderCount)return res.status(409).json({error:'This group is paused or has no active facilitator.'})
    const {message,clientId}=req.body||{}
    if(typeof message!=='string'||!message.trim()||message.length>2000||typeof clientId!=='string'||!/^[a-zA-Z0-9-]{16,80}$/.test(clientId))return res.status(400).json({error:'Enter a message of 1–2,000 characters.'})
    const duplicate=db.prepare('SELECT id FROM care_messages WHERE room_id=? AND user_id=? AND client_id=?').get(room.id,req.user.id,clientId)
    if(duplicate)return res.json({id:duplicate.id})
    const recent=db.prepare('SELECT COUNT(*) n FROM care_messages WHERE user_id=? AND created_at>?').get(req.user.id,new Date(Date.now()-60000).toISOString()).n
    if(recent>=20){res.setHeader('Retry-After','60');return res.status(429).json({error:'Please wait a minute before sending more messages.'})}
    ensureAlias(room,req.user)
    const id=randomUUID()
    db.prepare('INSERT INTO care_messages (id,room_id,user_id,body,created_at,client_id) VALUES (?,?,?,?,?,?)').run(id,room.id,req.user.id,message.trim(),now(),clientId)
    res.status(201).json({id})
  })
  app.delete('/api/care/groups/:id/messages/:messageId',roomAccess,(req,res)=>{
    const m=db.prepare('SELECT user_id FROM care_messages WHERE id=? AND room_id=?').get(req.params.messageId,req.careRoom.id)
    if(!m)return res.status(404).json({error:'Message not found.'})
    if(m.user_id!==req.user.id&&!isLeader(req.careRoom,req.user))return res.status(403).json({error:'Only the author or a facilitator can remove a message.'})
    db.prepare("UPDATE care_messages SET body='',removed=1 WHERE id=? AND room_id=?").run(req.params.messageId,req.careRoom.id)
    db.prepare("UPDATE care_reports SET status='Resolved' WHERE message_id=? AND room_id=?").run(req.params.messageId,req.careRoom.id)
    audit(req.user,'remove-message','care_rooms',req.careRoom.id)
    res.json({ok:true})
  })
  app.post('/api/care/groups/:id/messages/:messageId/report',roomAccess,(req,res)=>{
    const reason=req.body?.reason
    if(!['Privacy concern','Harmful or unsafe content','Harassment','Other concern'].includes(reason))return res.status(400).json({error:'Choose a report reason.'})
    if(!db.prepare('SELECT id FROM care_messages WHERE id=? AND room_id=? AND removed=0').get(req.params.messageId,req.careRoom.id))return res.status(404).json({error:'Message not found.'})
    db.prepare('INSERT OR IGNORE INTO care_reports (id,room_id,message_id,reporter_id,reason,created_at) VALUES (?,?,?,?,?,?)').run(randomUUID(),req.careRoom.id,req.params.messageId,req.user.id,reason,now())
    res.status(201).json({ok:true})
  })
  app.get('/api/care/groups/:id/reports',leaderAccess,(req,res)=>res.json({reports:db.prepare("SELECT r.id,r.message_id,r.reason,r.created_at,m.body AS text,p.alias FROM care_reports r JOIN care_messages m ON m.id=r.message_id JOIN care_participants p ON p.user_id=m.user_id AND p.room_id=m.room_id WHERE r.room_id=? AND r.status='Open' ORDER BY r.created_at").all(req.careRoom.id)}))
  app.patch('/api/care/groups/:id/reports/:reportId',leaderAccess,(req,res)=>{
    const result=db.prepare("UPDATE care_reports SET status='Resolved' WHERE id=? AND room_id=?").run(req.params.reportId,req.careRoom.id)
    if(!result.changes)return res.status(404).json({error:'Report not found.'})
    audit(req.user,'resolve-report','care_rooms',req.careRoom.id);res.json({ok:true})
  })
}
