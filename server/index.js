import express from 'express'
import { registerCare } from './care.js'
import { DatabaseSync } from 'node:sqlite'
import { randomUUID, randomBytes, scryptSync, timingSafeEqual, createHmac, createHash } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { existsSync, unlinkSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const here = path.dirname(fileURLToPath(import.meta.url))
const dataDir = path.resolve(process.env.DATA_DIR || path.join(here, 'data'))
const uploadDir = path.join(dataDir, 'sermon-pdfs')
const coverDir = path.join(dataDir, 'sermon-covers')
const audioDir = path.join(dataDir, 'sermon-audio')
mkdirSync(uploadDir, { recursive: true })
mkdirSync(coverDir, { recursive: true })
mkdirSync(audioDir, { recursive: true })
const db = new DatabaseSync(path.join(dataDir, 'church-os.sqlite'))
db.exec('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;')
db.exec(`CREATE TABLE IF NOT EXISTS tenants (id TEXT PRIMARY KEY, name TEXT NOT NULL, created_at TEXT NOT NULL); CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL REFERENCES tenants(id), name TEXT NOT NULL, email TEXT NOT NULL UNIQUE, password_hash TEXT NOT NULL, role TEXT NOT NULL, created_at TEXT NOT NULL); CREATE TABLE IF NOT EXISTS audit_logs (id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, user_id TEXT NOT NULL, action TEXT NOT NULL, collection TEXT, record_id TEXT, created_at TEXT NOT NULL); CREATE TABLE IF NOT EXISTS platform_admins (id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE COLLATE NOCASE, password_hash TEXT NOT NULL, created_at TEXT NOT NULL); CREATE TABLE IF NOT EXISTS platform_audit_logs (id TEXT PRIMARY KEY, platform_admin_id TEXT NOT NULL REFERENCES platform_admins(id), tenant_id TEXT REFERENCES tenants(id), action TEXT NOT NULL, source TEXT NOT NULL, created_at TEXT NOT NULL); CREATE INDEX IF NOT EXISTS idx_platform_audit_tenant ON platform_audit_logs(tenant_id,created_at DESC);`)
try { db.exec('ALTER TABLE tenants ADD COLUMN homepage TEXT') } catch {}
const collections=['members','visitors','activities','ministries','children','prayer_requests','sermons','resources','announcements','courses','volunteers','families','pastoral_care','attendance','groups','automations','branches']
const validActivityQuestions=questions=>Array.isArray(questions)&&questions.length>0&&questions.length<=50&&questions.every(q=>q&&typeof q.id==='string'&&q.id.trim().length>0&&q.id.length<=100&&typeof q.question==='string'&&q.question.trim().length>0&&q.question.length<=1000&&(q.required===undefined||typeof q.required==='boolean'))
const validNextGenStory=input=>!['Children','Youth'].includes(input?.nextgen_group)||(Array.isArray(input.story_points)&&input.story_points.length===10&&input.story_points.every(point=>typeof point==='string'&&point.trim())&&validActivityQuestions(input.questions))
for(const name of collections){db.exec(`CREATE TABLE IF NOT EXISTS ${name} (id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL REFERENCES tenants(id), title TEXT NOT NULL, status TEXT NOT NULL DEFAULT 'Active', payload TEXT NOT NULL DEFAULT '{}', created_at TEXT NOT NULL, updated_at TEXT NOT NULL)`);db.exec(`CREATE INDEX IF NOT EXISTS idx_${name}_tenant ON ${name}(tenant_id,created_at DESC)`)}

// Remove obsolete plaintext credentials from generic records; authentication uses users.password_hash only.
for(const table of collections)db.prepare(`UPDATE ${table} SET payload=json_remove(payload,'$.login_password','$.password','$.password_hash') WHERE json_type(payload,'$.login_password') IS NOT NULL OR json_type(payload,'$.password') IS NOT NULL OR json_type(payload,'$.password_hash') IS NOT NULL`).run();
if(process.env.NODE_ENV==='production'&&(process.env.JWT_SECRET || '').length < 32)throw new Error('JWT_SECRET must contain at least 32 characters in production.')
const app=express(), secret=process.env.JWT_SECRET||'local-development-secret-change-before-deploy', now=()=>new Date().toISOString()
db.exec('CREATE TABLE IF NOT EXISTS revoked_sessions (token_hash TEXT PRIMARY KEY, expires_at INTEGER NOT NULL)')
const tokenHash=token=>createHash('sha256').update(token).digest('hex')
setInterval(()=>db.prepare('DELETE FROM revoked_sessions WHERE expires_at < ?').run(Math.floor(Date.now()/1000)),60000).unref()
app.use('/api',(req,res,next)=>{
 const token=(req.headers.authorization||'').replace(/^Bearer\s+/i,'')
 if(token&&db.prepare('SELECT 1 FROM revoked_sessions WHERE token_hash=?').get(tokenHash(token)))return res.status(401).json({error:'Your session has ended. Please sign in again.'})
 next()
})
app.disable('x-powered-by');
if(process.env.TRUST_PROXY) app.set('trust proxy', Number(process.env.TRUST_PROXY));
app.use((req,res,next)=>{
 res.setHeader('X-Frame-Options','SAMEORIGIN');
 res.setHeader('Permissions-Policy','camera=(), microphone=(), geolocation=()');
 res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' https: data: blob:; media-src 'self' blob:; frame-src 'self' blob:; object-src 'none'; base-uri 'self'; frame-ancestors 'self'; form-action 'self'");
 if(process.env.NODE_ENV==='production')res.setHeader('Strict-Transport-Security','max-age=31536000');
 if(req.path.startsWith('/api/'))res.setHeader('Cache-Control','no-store');
 next();
});
const attempts=new Map();
setInterval(()=>{for(const [key,value] of attempts)if(value.until<Date.now())attempts.delete(key)},60000).unref();
app.use('/api/auth',(req,res,next)=>{
 if(req.method!=='POST')return next();
 const key=req.ip, value=attempts.get(key), current=value&&value.until>Date.now()?value:{count:0,until:Date.now()+600000};
 current.count++;attempts.set(key,current);
 if(current.count>60){res.setHeader('Retry-After',String(Math.ceil((current.until-Date.now())/1000)));return res.status(429).json({error:'Too many attempts. Please try again later.'})}
 next();
});app.use(express.json({limit:'1mb'}));app.use((_req,res,next)=>{res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Referrer-Policy','same-origin');next()})
const hashPassword=password=>{const salt=randomBytes(16).toString('hex');return `${salt}:${scryptSync(password,salt,64).toString('hex')}`}
const verifyPassword=(password,stored)=>{const [salt,hash]=(stored||'').split(':');if(!salt||!hash)return false;const actual=scryptSync(password,salt,64),expected=Buffer.from(hash,'hex');return actual.length===expected.length&&timingSafeEqual(actual,expected)}
const platformBootstrap={email:process.env.PLATFORM_ADMIN_EMAIL,name:process.env.PLATFORM_ADMIN_NAME,password:process.env.PLATFORM_ADMIN_PASSWORD}
if(Object.values(platformBootstrap).some(Boolean)){
 if(!platformBootstrap.email||!platformBootstrap.name||!platformBootstrap.password||!/^\S+@\S+\.\S+$/.test(platformBootstrap.email)||platformBootstrap.name.length>500||platformBootstrap.password.length<8||platformBootstrap.password.length>1024)throw new Error('Set a valid PLATFORM_ADMIN_EMAIL, PLATFORM_ADMIN_NAME, and PLATFORM_ADMIN_PASSWORD (8–1,024 characters).')
 const email=platformBootstrap.email.trim().toLowerCase()
 if(!db.prepare('SELECT id FROM platform_admins WHERE email=?').get(email)){
  if(db.prepare('SELECT id FROM users WHERE lower(email)=?').get(email))throw new Error('The platform administrator email already belongs to a church account.')
  db.prepare('INSERT INTO platform_admins VALUES (?,?,?,?,?)').run(randomUUID(),platformBootstrap.name.trim(),email,hashPassword(platformBootstrap.password),now())
 }
}
const sign=payload=>{const body=Buffer.from(JSON.stringify({...payload,exp:Math.floor(Date.now()/1000)+43200})).toString('base64url');return `${body}.${createHmac('sha256',secret).update(body).digest('base64url')}`}
const auth=(req,res,next)=>{try{
 const token=(req.headers.authorization||'').replace(/^Bearer\s+/i,''),[body,sig]=token.split('.')
 if(!body||!sig)throw Error()
 const expected=Buffer.from(createHmac('sha256',secret).update(body).digest('base64url')),actual=Buffer.from(sig)
 if(expected.length!==actual.length||!timingSafeEqual(expected,actual))throw Error()
 const user=JSON.parse(Buffer.from(body,'base64url').toString())
 if(!Number.isFinite(user.exp)||user.exp<Date.now()/1000)throw Error()
 if(user.scope==='platform'){
  const current=db.prepare('SELECT id,name,email FROM platform_admins WHERE id=?').get(user.id)
  if(!current)throw Error()
  req.user={...current,tenant_id:null,role:'Platform Administrator',church:'Christian Assemblies Platform'}
 }else{
  const current=db.prepare('SELECT u.id,u.tenant_id,u.name,u.email,u.role,t.name AS church FROM users u JOIN tenants t ON t.id=u.tenant_id WHERE u.id=? AND u.tenant_id=?').get(user.id,user.tenant_id)
  if(!current)throw Error()
  req.user=current
 }
 next()
}catch{res.status(401).json({error:'Your session has expired. Please sign in again.'})}}
const roleCan=(role,c)=>{if(['Church Owner','Senior Pastor','Church Administrator'].includes(role))return true;if(role==='Accountant')return ['attendance'].includes(c);if(role==='Ministry Leader')return ['activities','ministries','groups','volunteers','attendance'].includes(c);if(role==='Volunteer')return ['activities','attendance'].includes(c);if(role==='Church Member')return ['sermons','resources','announcements','courses','activities','prayer_requests'].includes(c);return false}
const canManage=(u,c)=>u.role==='Church Member'?c==='prayer_requests':roleCan(u.role,c)&&(!['sermons','activities'].includes(c)||activityAdmin(u))
const audit=(u,a,c,id)=>db.prepare('INSERT INTO audit_logs VALUES (?,?,?,?,?,?,?)').run(randomUUID(),u.tenant_id,u.id,a,c,id,now())
const platformOnly=(req,res,next)=>req.user.role==='Platform Administrator'?next():res.status(403).json({error:'Only platform administrators can view cross-church data.'})
const platformAudit=(user,tenantId,action,source)=>db.prepare('INSERT INTO platform_audit_logs VALUES (?,?,?,?,?,?)').run(randomUUID(),user.id,tenantId,action,source,now())
const platformSources=[
 ...collections.map(id=>({id,label:id.split('_').map(part=>part[0].toUpperCase()+part.slice(1)).join(' ')})),
 {id:'accounts',label:'Church accounts'},
 {id:'activity_categories',label:'Activity categories'},
 {id:'activity_submissions',label:'Activity submissions'},
 {id:'care_groups',label:'Care groups'},
 {id:'care_facilitators',label:'Care facilitators'},
 {id:'care_participants',label:'Care participants'},
 {id:'care_messages',label:'Care chat messages'},
 {id:'care_reports',label:'Care reports'},
 {id:'sermon_notes',label:'Sermon notes'},
 {id:'sermon_bookmarks',label:'Sermon bookmarks'},
 {id:'audit_logs',label:'Church audit log'}
]
const platformData=(source,tenantId,limit,offset)=>{
 if(collections.includes(source)){
  const rows=db.prepare(`SELECT id,title,status,payload,created_at,updated_at FROM ${source} WHERE tenant_id=? ORDER BY created_at DESC LIMIT ? OFFSET ?`).all(tenantId,limit,offset)
  return rows.map(row=>{
   const payload=JSON.parse(row.payload)
   for(const key of ['login_password','password','password_hash','tenant_id','pdfPath','coverPath','audioPath','createdBy'])delete payload[key]
   if(source==='sermons'){payload.hasPdf=!!JSON.parse(row.payload).pdfPath;payload.hasCover=!!JSON.parse(row.payload).coverPath;payload.hasAudio=!!JSON.parse(row.payload).audioPath}
   return {...payload,id:row.id,title:row.title,status:row.status,created_at:row.created_at,updated_at:row.updated_at}
  })
 }
 if(source==='accounts')return db.prepare('SELECT id,name AS title,email,role AS status,created_at FROM users WHERE tenant_id=? ORDER BY created_at DESC LIMIT ? OFFSET ?').all(tenantId,limit,offset)
 if(source==='activity_categories')return db.prepare('SELECT id,name AS title,created_at FROM activity_categories WHERE tenant_id=? ORDER BY name LIMIT ? OFFSET ?').all(tenantId,limit,offset)
 if(source==='activity_submissions')return db.prepare(`SELECT s.id,a.title AS activity_title,u.name AS member_name,s.answers,s.status,s.points,s.review_note,s.submitted_at,s.reviewed_at FROM activity_submissions s JOIN activities a ON a.id=s.activity_id AND a.tenant_id=s.tenant_id JOIN users u ON u.id=s.user_id AND u.tenant_id=s.tenant_id WHERE s.tenant_id=? ORDER BY s.submitted_at DESC LIMIT ? OFFSET ?`).all(tenantId,limit,offset).map(row=>({...row,title:`${row.activity_title} — ${row.member_name}`,answers:JSON.parse(row.answers)}))
 if(source==='care_groups')return db.prepare(`SELECT r.id,r.title,r.topic,r.description,r.schedule,r.status,r.created_at,(SELECT COUNT(*) FROM care_facilitators f WHERE f.room_id=r.id) AS facilitator_count,(SELECT COUNT(*) FROM care_participants p WHERE p.room_id=r.id) AS participant_count FROM care_rooms r WHERE r.tenant_id=? ORDER BY r.created_at DESC LIMIT ? OFFSET ?`).all(tenantId,limit,offset)
 if(source==='care_facilitators')return db.prepare(`SELECT r.title AS group_title,u.name AS facilitator,u.email,f.user_id AS account_id FROM care_facilitators f JOIN care_rooms r ON r.id=f.room_id JOIN users u ON u.id=f.user_id AND u.tenant_id=r.tenant_id WHERE r.tenant_id=? ORDER BY r.title,u.name LIMIT ? OFFSET ?`).all(tenantId,limit,offset).map(row=>({...row,title:`${row.group_title} — ${row.facilitator}`}))
 if(source==='care_participants')return db.prepare(`SELECT r.title AS group_title,p.alias,p.status,p.joined_at FROM care_participants p JOIN care_rooms r ON r.id=p.room_id WHERE r.tenant_id=? ORDER BY p.joined_at DESC LIMIT ? OFFSET ?`).all(tenantId,limit,offset).map(row=>({...row,title:`${row.group_title} — ${row.alias}`}))
 if(source==='care_messages')return db.prepare(`SELECT m.id,r.title AS group_title,p.alias,CASE WHEN m.removed=1 THEN 'Message removed' ELSE m.body END AS message,m.removed,m.created_at FROM care_messages m JOIN care_rooms r ON r.id=m.room_id JOIN care_participants p ON p.room_id=m.room_id AND p.user_id=m.user_id WHERE r.tenant_id=? ORDER BY m.created_at DESC LIMIT ? OFFSET ?`).all(tenantId,limit,offset).map(row=>({...row,title:`${row.group_title} — ${row.alias}`}))
 if(source==='care_reports')return db.prepare(`SELECT cr.id,r.title AS group_title,cr.reason,cr.status,cr.created_at FROM care_reports cr JOIN care_rooms r ON r.id=cr.room_id WHERE r.tenant_id=? ORDER BY cr.created_at DESC LIMIT ? OFFSET ?`).all(tenantId,limit,offset).map(row=>({...row,title:`${row.group_title} — ${row.reason}`}))
 if(source==='sermon_notes')return db.prepare(`SELECT n.id,s.title AS sermon_title,u.name AS member_name,n.note,n.updated_at FROM sermon_notes n JOIN sermons s ON s.id=n.sermon_id AND s.tenant_id=n.tenant_id JOIN users u ON u.id=n.user_id AND u.tenant_id=n.tenant_id WHERE n.tenant_id=? ORDER BY n.updated_at DESC LIMIT ? OFFSET ?`).all(tenantId,limit,offset).map(row=>({...row,title:`${row.sermon_title} — ${row.member_name}`}))
 if(source==='sermon_bookmarks')return db.prepare(`SELECT b.id,s.title AS sermon_title,u.name AS member_name,b.created_at FROM sermon_bookmarks b JOIN sermons s ON s.id=b.sermon_id AND s.tenant_id=b.tenant_id JOIN users u ON u.id=b.user_id AND u.tenant_id=b.tenant_id WHERE b.tenant_id=? ORDER BY b.created_at DESC LIMIT ? OFFSET ?`).all(tenantId,limit,offset).map(row=>({...row,title:`${row.sermon_title} — ${row.member_name}`}))
 if(source==='audit_logs')return db.prepare('SELECT id,action,collection,record_id AS title,created_at FROM audit_logs WHERE tenant_id=? ORDER BY created_at DESC LIMIT ? OFFSET ?').all(tenantId,limit,offset)
 return null
}
const platformCount=(source,tenantId)=>{
 if(collections.includes(source))return db.prepare(`SELECT COUNT(*) AS n FROM ${source} WHERE tenant_id=?`).get(tenantId).n
 if(source==='accounts'||source==='activity_categories'||source==='activity_submissions'||source==='audit_logs')return db.prepare(`SELECT COUNT(*) AS n FROM ${source==='accounts'?'users':source} WHERE tenant_id=?`).get(tenantId).n
 if(source==='care_groups')return db.prepare('SELECT COUNT(*) AS n FROM care_rooms WHERE tenant_id=?').get(tenantId).n
 if(['care_facilitators','care_participants','care_messages','care_reports'].includes(source))return db.prepare(`SELECT COUNT(*) AS n FROM ${source} x JOIN care_rooms r ON r.id=x.room_id WHERE r.tenant_id=?`).get(tenantId).n
 if(source==='sermon_notes'||source==='sermon_bookmarks')return db.prepare(`SELECT COUNT(*) AS n FROM ${source} WHERE tenant_id=?`).get(tenantId).n
 return 0
}
db.exec(`CREATE TABLE IF NOT EXISTS sermon_bookmarks (id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, user_id TEXT NOT NULL, sermon_id TEXT NOT NULL, created_at TEXT NOT NULL, UNIQUE(user_id,sermon_id)); CREATE TABLE IF NOT EXISTS sermon_notes (id TEXT PRIMARY KEY, tenant_id TEXT NOT NULL, user_id TEXT NOT NULL, sermon_id TEXT NOT NULL, note TEXT NOT NULL, updated_at TEXT NOT NULL, UNIQUE(user_id,sermon_id));`)
db.exec(`CREATE TABLE IF NOT EXISTS activity_categories (id TEXT PRIMARY KEY,tenant_id TEXT NOT NULL,name TEXT NOT NULL,created_at TEXT NOT NULL,UNIQUE(tenant_id,name)); CREATE TABLE IF NOT EXISTS activity_submissions (id TEXT PRIMARY KEY,tenant_id TEXT NOT NULL,activity_id TEXT NOT NULL,user_id TEXT NOT NULL,answers TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'Pending',share_public INTEGER NOT NULL DEFAULT 1,points INTEGER NOT NULL DEFAULT 0,review_note TEXT NOT NULL DEFAULT '',submitted_at TEXT NOT NULL,reviewed_at TEXT,UNIQUE(activity_id,user_id));`)
db.exec('CREATE TABLE IF NOT EXISTS nextgen_story_completions (tenant_id TEXT NOT NULL,activity_id TEXT NOT NULL,user_id TEXT NOT NULL,completed_at TEXT NOT NULL,PRIMARY KEY(tenant_id,activity_id,user_id))')

const slugify=name=>name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const findChurch=slug=>db.prepare('SELECT id,name,homepage FROM tenants').all().find(t=>slugify(t.name)===String(slug).toLowerCase());
app.use('/api',(req,res,next)=>{
 if(req.is('application/json')&&req.body!==undefined){
  if(!req.body||Array.isArray(req.body)||typeof req.body!=='object')return res.status(400).json({error:'Expected a JSON object.'});
  for(const key of ['name','church','email','password','title','status','churchSlug'])if(key in req.body&&(typeof req.body[key]!=='string'||req.body[key].length>(key==='password'?1024:500)))return res.status(400).json({error:'Invalid '+key+'.'});
  if(req.body.questions!==undefined&&(!Array.isArray(req.body.questions)||req.body.questions.length>50||req.body.questions.some(q=>!q||typeof q.id!=='string'||q.id.length>100||typeof q.question!=='string'||q.question.length>1000||(q.required!==undefined&&typeof q.required!=='boolean'))))return res.status(400).json({error:'Invalid activity questions.'});
  if(req.body.answers!==undefined&&(!req.body.answers||Array.isArray(req.body.answers)||typeof req.body.answers!=='object'||Object.values(req.body.answers).some(v=>typeof v!=='string'||v.length>10000)))return res.status(400).json({error:'Invalid activity answers.'});
  if(req.path.startsWith('/records/'))delete req.body.password;
  if(req.method!=='PUT'||!/^\/records\/members\/[^/]+$/.test(req.path))delete req.body.login_password;
  for(const key of ['pdfPath','coverPath','audioPath','createdBy','tenant_id','password_hash','__proto__','constructor','prototype'])delete req.body[key];
  if('login_password' in req.body&&(typeof req.body.login_password!=='string'||req.body.login_password.length<8||req.body.login_password.length>1024))return res.status(400).json({error:'A member login password must be between 8 and 1,024 characters.'});
 }
 next();
});
app.get('/api/health',(_req,res)=>res.json({ok:true,service:'church-os-api',database:'sqlite'}))
app.post('/api/auth/register',(req,res)=>{const {church,name,email,password}=req.body||{};if(!church?.trim()||!name?.trim()||!/^\S+@\S+\.\S+$/.test(email||'')||(password||'').length<8)return res.status(400).json({error:'Enter your church, name, valid email, and a password with at least 8 characters.'});if(!slugify(church))return res.status(400).json({error:'Church name must include letters or numbers for its public URL.'});if(findChurch(slugify(church)))return res.status(409).json({error:'That church web address is already in use. Choose a distinct church name.'});if(db.prepare('SELECT id FROM platform_admins WHERE email=?').get(email.trim().toLowerCase()))return res.status(409).json({error:'An account with that email already exists.'});const tenantId=randomUUID(),userId=randomUUID(),created=now();try{db.exec('BEGIN');db.prepare('INSERT INTO tenants (id,name,created_at) VALUES (?,?,?)').run(tenantId,church.trim(),created);db.prepare('INSERT INTO users VALUES (?,?,?,?,?,?,?)').run(userId,tenantId,name.trim(),email.trim().toLowerCase(),hashPassword(password),'Church Owner',created);db.exec('COMMIT');const user={id:userId,tenant_id:tenantId,name:name.trim(),email:email.trim().toLowerCase(),role:'Church Owner',church:church.trim()};res.status(201).json({token:sign(user),user,church:church.trim()})}catch{if(db.isTransaction)db.exec('ROLLBACK');res.status(409).json({error:'An account with that email already exists.'})}})
app.get('/api/public/church/:slug',(req,res)=>{const s=req.params.slug.toLowerCase();const t=findChurch(s);if(!t)return res.status(404).json({error:'Church not found'});res.json({church:{id:t.id,name:t.name,slug:t.name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,''),homepage:t.homepage?JSON.parse(t.homepage):{}}})})
app.post('/api/control-logins',auth,(req,res)=>{if(!['Church Owner','Senior Pastor','Church Administrator'].includes(req.user.role))return res.status(403).json({error:'Only church admins can create control logins.'});const {name,email,password,role}=req.body||{};if(!['Controller 1','Controller 2','Attendance Taker'].includes(role))return res.status(400).json({error:'Role must be Controller 1, Controller 2, or Attendance Taker.'});if(!name?.trim()||!(email||'').trim()||(password||'').length<8)return res.status(400).json({error:'Enter name, email/phone, and password (min 8 chars).'});const count=db.prepare("SELECT COUNT(*) n FROM users WHERE tenant_id=? AND role IN ('Controller 1','Controller 2','Attendance Taker')").get(req.user.tenant_id).n;if(count>=3)return res.status(400).json({error:'Maximum 3 control logins allowed per church.'});try{db.prepare('INSERT INTO users VALUES (?,?,?,?,?,?,?)').run(randomUUID(),req.user.tenant_id,name.trim(),email.trim().toLowerCase(),hashPassword(password),role,now());res.status(201).json({ok:true})}catch{res.status(409).json({error:'That email or phone already has an account.'})}})
app.post('/api/prayer-requests/:id/replies',auth,(req,res)=>{const text=String(req.body?.reply||'').trim();if(!text)return res.status(400).json({error:'Reply cannot be empty.'});const row=db.prepare('SELECT payload FROM prayer_requests WHERE id=? AND tenant_id=?').get(req.params.id,req.user.tenant_id);if(!row)return res.status(404).json({error:'Prayer request not found.'});const payload=JSON.parse(row.payload);const replies=Array.isArray(payload.replies)?payload.replies:[];replies.push({id:randomUUID(),sender:req.user.name,text,created_at:now()});payload.replies=replies;db.prepare('UPDATE prayer_requests SET payload=?,updated_at=? WHERE id=? AND tenant_id=?').run(JSON.stringify(payload),now(),req.params.id,req.user.tenant_id);res.status(201).json({replies})})
app.post('/api/groups/:id/messages',auth,(req,res)=>{const text=String(req.body?.message||'').trim();if(!text)return res.status(400).json({error:'Message cannot be empty.'});const row=db.prepare('SELECT payload FROM groups WHERE id=? AND tenant_id=?').get(req.params.id,req.user.tenant_id);if(!row)return res.status(404).json({error:'Group not found'});const payload=JSON.parse(row.payload);const messages=Array.isArray(payload.messages)?payload.messages:[];messages.push({id:randomUUID(),sender:req.user.name,role:req.user.role,text,created_at:now()});payload.messages=messages;db.prepare('UPDATE groups SET payload=?,updated_at=? WHERE id=? AND tenant_id=?').run(JSON.stringify(payload),now(),req.params.id,req.user.tenant_id);res.status(201).json({messages})})
app.get('/api/my-churches',auth,(req,res)=>{const id=String(req.user.email||'').trim().toLowerCase();const rows=db.prepare("SELECT DISTINCT t.id,t.name FROM tenants t LEFT JOIN users u ON u.tenant_id=t.id AND lower(u.email)=? LEFT JOIN members m ON m.tenant_id=t.id AND (lower(json_extract(m.payload,'$.email'))=? OR lower(json_extract(m.payload,'$.phone'))=?) WHERE u.id IS NOT NULL OR m.id IS NOT NULL").all(id,id,id);res.json({churches:rows})})
app.post('/api/auth/switch-church',auth,(req,res)=>{const {tenantId}=req.body||{};const id=String(req.user.email||'').trim().toLowerCase();const t=db.prepare('SELECT id,name FROM tenants WHERE id=?').get(tenantId);if(!t)return res.status(404).json({error:'Church not found'});const u=db.prepare('SELECT id,name,email,role FROM users WHERE tenant_id=? AND lower(email)=?').get(tenantId,id);const m=db.prepare("SELECT id,title FROM members WHERE tenant_id=? AND (lower(json_extract(payload,'$.email'))=? OR lower(json_extract(payload,'$.phone'))=?)").get(tenantId,id,id);if(!u&&!m)return res.status(403).json({error:'You do not have access to this church.'});const nextUser={id:u?.id||req.user.id,tenant_id:t.id,name:u?.name||m?.title||req.user.name,email:req.user.email,role:u?.role||'Church Member',church:t.name};res.json({token:sign(nextUser),user:nextUser})})
app.get('/api/homepage',auth,(req,res)=>{const t=db.prepare('SELECT homepage FROM tenants WHERE id=?').get(req.user.tenant_id);res.json({homepage:t?.homepage?JSON.parse(t.homepage):{}})})
app.put('/api/homepage',auth,(req,res)=>{if(!activityAdmin(req.user))return res.status(403).json({error:'Only church administrators can edit the homepage.'});const hp=req.body||{};
for(const [key,value] of Object.entries(hp)){
 if(key==='serviceTimes'){if(!Array.isArray(value)||value.length>20||value.some(v=>!v||typeof v.label!=='string'||typeof v.time!=='string'))return res.status(400).json({error:'Invalid service times.'})}
 else if(key==='notes'){if(!Array.isArray(value)||value.length>30||value.some(v=>!v||typeof v.title!=='string'||typeof v.content!=='string'))return res.status(400).json({error:'Invalid homepage notes.'})}
 else if(typeof value!=='string'||value.length>10000)return res.status(400).json({error:'Invalid homepage field.'});
}
if(hp.heroBgUrl&&!hp.heroBgUrl.toLowerCase().startsWith('https://'))return res.status(400).json({error:'Background image must use an HTTPS URL.'});db.prepare('UPDATE tenants SET homepage=? WHERE id=?').run(JSON.stringify(hp),req.user.tenant_id);audit(req.user,'update','homepage',req.user.tenant_id);res.json({homepage:hp})})
app.post('/api/auth/visitor-register',(req,res)=>{const {name,email,phone,churchSlug}=req.body||{};if(!churchSlug)return res.status(400).json({error:'Please use your church website to register.'});if(!name?.trim()||!/^\S+@\S+\.\S+$/.test(email||''))return res.status(400).json({error:'Enter your name and a valid email address.'});const tenant=findChurch(String(churchSlug).toLowerCase());if(!tenant)return res.status(404).json({error:"Church not found"});const id=randomUUID(),ts=now(),payload=JSON.stringify({email:email.trim().toLowerCase(),phone:String(phone||'').trim(),description:'Joined via website fellowship sign-up'});db.prepare('INSERT INTO visitors (id,tenant_id,title,status,payload,created_at,updated_at) VALUES (?,?,?,?,?,?,?)').run(id,tenant.id,name.trim(),'New Visitor',payload,ts,ts);res.status(201).json({ok:true})})
app.post('/api/auth/login',(req,res)=>{
 const email=(typeof req.body?.email==='string'?req.body.email:'').trim().toLowerCase(),password=typeof req.body?.password==='string'?req.body.password:''
 const platform=db.prepare('SELECT id,name,email,password_hash FROM platform_admins WHERE email=?').get(email)
 if(platform){
  if(!verifyPassword(password,platform.password_hash))return res.status(401).json({error:'Email or password is incorrect.'})
  const user={id:platform.id,name:platform.name,email:platform.email,role:'Platform Administrator',church:'Christian Assemblies Platform',scope:'platform'}
  return res.json({token:sign(user),user})
 }
 const row=db.prepare('SELECT u.*,t.name AS church FROM users u JOIN tenants t ON t.id=u.tenant_id WHERE lower(u.email)=?').get(email)
 if(!row||!verifyPassword(password,row.password_hash))return res.status(401).json({error:'Email or password is incorrect.'})
 const user={id:row.id,tenant_id:row.tenant_id,name:row.name,email:row.email,role:row.role,church:row.church}
 res.json({token:sign(user),user,church:row.church})
})
app.post('/api/auth/logout',auth,(req,res)=>{const token=req.headers.authorization.replace(/^Bearer\s+/i,'');const body=JSON.parse(Buffer.from(token.split('.')[0],'base64url').toString());db.prepare('INSERT OR IGNORE INTO revoked_sessions VALUES (?,?)').run(tokenHash(token),body.exp);res.json({ok:true})})
import nodemailer from 'nodemailer'
const resetCodes=new Map()
app.post('/api/auth/forgot-password',async(req,res)=>{const email=String(req.body?.email||'').trim().toLowerCase();if(!email)return res.status(400).json({error:'Enter your email address.'});const u=db.prepare('SELECT id FROM users WHERE lower(email)=?').get(email)||db.prepare('SELECT id FROM platform_admins WHERE email=?').get(email);if(!u)return res.json({ok:true,message:'If an account exists for that email, a verification code has been sent.'});const code=String(Math.floor(100000+Math.random()*900000));resetCodes.set(email,{code,expires:Date.now()+15*60*1000});if(!process.env.SMTP_USER||!process.env.SMTP_PASS)return res.status(503).json({error:'Email delivery is not configured. Contact support@chirstianassemblies.com.'});try{const t=nodemailer.createTransport({host:process.env.SMTP_HOST||'smtp.hostinger.com',port:Number(process.env.SMTP_PORT||465),secure:Number(process.env.SMTP_PORT||465)===465,auth:{user:process.env.SMTP_USER,pass:process.env.SMTP_PASS}});await t.sendMail({from:process.env.SMTP_FROM||process.env.SMTP_USER,to:email,subject:'Christian Assemblies — Password Reset Code',text:`Your 6-digit password reset code is: ${code}\n\nThis code expires in 15 minutes.`});res.json({ok:true,message:`Verification code sent to ${email}`})}catch{res.status(500).json({error:'Could not send verification email. Contact support@chirstianassemblies.com.'})}})
app.post('/api/auth/reset-password',(req,res)=>{const email=String(req.body?.email||'').trim().toLowerCase(),code=String(req.body?.code||'').trim(),newPassword=String(req.body?.newPassword||'');const entry=resetCodes.get(email);if(!entry||entry.expires<Date.now()||entry.code!==code)return res.status(400).json({error:'Invalid or expired verification code.'});if(newPassword.length<8||newPassword.length>1024)return res.status(400).json({error:'Password must be 8–1,024 characters.'});const hash=hashPassword(newPassword);db.prepare('UPDATE users SET password_hash=? WHERE lower(email)=?').run(hash,email);db.prepare('UPDATE platform_admins SET password_hash=? WHERE email=?').run(hash,email);resetCodes.delete(email);res.json({ok:true})})
app.get('/api/auth/me',auth,(req,res)=>{if(req.user.role==='Platform Administrator')return res.json({user:{id:req.user.id,name:req.user.name,email:req.user.email,role:req.user.role,tenant_id:null,church:req.user.church}});const u=db.prepare('SELECT u.id,u.name,u.email,u.role,t.id AS tenant_id,t.name AS church FROM users u JOIN tenants t ON t.id=u.tenant_id WHERE u.id=?').get(req.user.id);if(!u)return res.status(401).json({error:'Account not found'});res.json({user:u})})
app.get('/api/dashboard',auth,(req,res)=>{const tenant=req.user.tenant_id,admin=activityAdmin(req.user),result={church:req.user.church,role:req.user.role,recent:db.prepare("SELECT id,title,status,created_at FROM announcements WHERE tenant_id=? AND (status='Published' OR ?=1) ORDER BY created_at DESC LIMIT 5").all(tenant,admin?1:0)};if(admin){const count=n=>db.prepare(`SELECT COUNT(*) AS n FROM ${n} WHERE tenant_id=?`).get(tenant).n;result.stats={members:count('members'),visitors:count('visitors'),attendance:count('attendance'),sermons:count('sermons'),volunteers:count('volunteers'),activities:count('activities')}}res.json(result)})
app.get('/api/platform/tenants',auth,platformOnly,(req,res)=>{
 const tenants=db.prepare('SELECT id,name,created_at FROM tenants ORDER BY name COLLATE NOCASE').all()
 const counts=Object.fromEntries(collections.map(collection=>[collection,new Map(db.prepare(`SELECT tenant_id,COUNT(*) AS n FROM ${collection} GROUP BY tenant_id`).all().map(row=>[row.tenant_id,row.n]))]))
 platformAudit(req.user,null,'list-churches','church-directory')
 res.json({churches:tenants.map(tenant=>({...tenant,counts:Object.fromEntries(collections.map(collection=>[collection,counts[collection].get(tenant.id)||0]))})),sources:platformSources})
})
app.get('/api/platform/tenants/:tenantId/data/:source',auth,platformOnly,(req,res)=>{
 const {tenantId,source}=req.params,page=Number(req.query.page||1),pageSize=50
 const tenant=db.prepare('SELECT id,name FROM tenants WHERE id=?').get(tenantId)
 if(!tenant)return res.status(404).json({error:'Church not found.'})
 if(!platformSources.some(item=>item.id===source))return res.status(404).json({error:'Unknown church data source.'})
 if(!Number.isSafeInteger(page)||page<1||page>100000)return res.status(400).json({error:'Invalid page.'})
 const total=platformCount(source,tenantId),records=platformData(source,tenantId,pageSize,(page-1)*pageSize)
 if(!records)return res.status(404).json({error:'Unknown church data source.'})
 platformAudit(req.user,tenantId,'view-data',source)
 res.json({tenant,source,page,pageSize,total,records})
})
app.post('/api/sermons/:id/pdf',auth,express.raw({type:'application/pdf',limit:process.env.MAX_SERMON_PDF_SIZE||'25mb'}),(req,res)=>{
 const id=req.params.id
 if(!['Church Owner','Senior Pastor','Church Administrator'].includes(req.user.role))return res.status(403).json({error:'Only church administrators and pastors can upload sermon PDFs.'})
 if(!Buffer.isBuffer(req.body)||req.body.subarray(0,5).toString()!=='%PDF-')return res.status(400).json({error:'Please upload a valid PDF document.'})
 const row=db.prepare('SELECT payload FROM sermons WHERE id=? AND tenant_id=?').get(id,req.user.tenant_id);if(!row)return res.status(404).json({error:'Sermon not found'})
 const file=path.join(uploadDir,`${id}.pdf`);writeFileSync(file,req.body)
 const payload=JSON.parse(row.payload);payload.pdfPath=file;payload.pdfSize=req.body.length;payload.createdBy=req.user.id
 db.prepare('UPDATE sermons SET payload=?,updated_at=? WHERE id=? AND tenant_id=?').run(JSON.stringify(payload),now(),id,req.user.tenant_id);audit(req.user,'upload-pdf','sermons',id);res.json({ok:true,size:req.body.length})
})
app.get('/api/sermons/:id/pdf',auth,(req,res)=>{
 const row=db.prepare('SELECT title,status,payload FROM sermons WHERE id=? AND tenant_id=?').get(req.params.id,req.user.tenant_id)
 if(!row)return res.status(404).json({error:'Sermon not found'})
 if(!activityAdmin(req.user)&&row.status!=='Published')return res.status(404).json({error:'Sermon not found'})
 const file=JSON.parse(row.payload).pdfPath;if(!file||!safeUpload(file)||!existsSync(file))return res.status(404).json({error:'No PDF has been uploaded for this sermon yet.'})
 res.setHeader('Content-Type','application/pdf');res.setHeader('Content-Disposition',`${req.query.download==='1'?'attachment':'inline'}; filename="${path.basename(file)}"`);res.setHeader('Cache-Control','private, no-store');res.sendFile(file)
})
app.post('/api/sermons/:id/cover',auth,express.raw({type:req=>/^image\/(png|jpeg|webp)$/.test(req.headers['content-type']||''),limit:process.env.MAX_SERMON_COVER_SIZE||'5mb'}),(req,res)=>{if(!activityAdmin(req.user))return res.status(403).json({error:'Only church administrators can upload cover images.'});const row=db.prepare('SELECT payload FROM sermons WHERE id=? AND tenant_id=?').get(req.params.id,req.user.tenant_id);if(!row)return res.status(404).json({error:'Sermon not found'});const type=req.headers['content-type'],bytes=req.body;if(!Buffer.isBuffer(bytes)||!(type==='image/png'&&bytes.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))||type==='image/jpeg'&&bytes[0]===255&&bytes[1]===216||type==='image/webp'&&bytes.subarray(0,4).toString()==='RIFF'&&bytes.subarray(8,12).toString()==='WEBP'))return res.status(400).json({error:'Upload a valid PNG, JPEG, or WebP image.'});const ext=type==='image/png'?'png':type==='image/jpeg'?'jpg':'webp',file=path.join(coverDir,`${req.params.id}.${ext}`);for(const old of ['png','jpg','webp']){const p=path.join(coverDir,`${req.params.id}.${old}`);if(p!==file&&existsSync(p))unlinkSync(p)}writeFileSync(file,bytes);const payload=JSON.parse(row.payload);payload.coverPath=file;db.prepare('UPDATE sermons SET payload=?,updated_at=? WHERE id=? AND tenant_id=?').run(JSON.stringify(payload),now(),req.params.id,req.user.tenant_id);audit(req.user,'upload-cover','sermons',req.params.id);res.json({ok:true})})
app.get('/api/sermons/:id/cover',auth,(req,res)=>{const row=db.prepare('SELECT status,payload FROM sermons WHERE id=? AND tenant_id=?').get(req.params.id,req.user.tenant_id);if(!row||!activityAdmin(req.user)&&row.status!=='Published')return res.status(404).json({error:'Sermon not found'});const file=JSON.parse(row.payload).coverPath;if(!file||!safeUpload(file)||!existsSync(file))return res.status(404).end();res.setHeader('Cache-Control','private, no-store');res.sendFile(file)})
app.post('/api/sermons/:id/audio',auth,express.raw({type:req=>/^audio\//.test(req.headers['content-type']||''),limit:process.env.MAX_SERMON_AUDIO_SIZE||'50mb'}),(req,res)=>{if(!activityAdmin(req.user))return res.status(403).json({error:'Only church administrators can upload audio.'});const row=db.prepare('SELECT payload FROM sermons WHERE id=? AND tenant_id=?').get(req.params.id,req.user.tenant_id);if(!row)return res.status(404).json({error:'Sermon not found'});const type=req.headers['content-type']||'audio/mpeg',bytes=req.body;if(!Buffer.isBuffer(bytes)||!bytes.length)return res.status(400).json({error:'Upload a valid audio file.'});const ext=type.includes('wav')?'wav':type.includes('ogg')?'ogg':type.includes('mp4')||type.includes('m4a')?'m4a':'mp3',file=path.join(audioDir,`${req.params.id}.${ext}`);for(const old of ['mp3','wav','ogg','m4a']){const p=path.join(audioDir,`${req.params.id}.${old}`);if(p!==file&&existsSync(p))unlinkSync(p)}writeFileSync(file,bytes);const payload=JSON.parse(row.payload);payload.audioPath=file;db.prepare('UPDATE sermons SET payload=?,updated_at=? WHERE id=? AND tenant_id=?').run(JSON.stringify(payload),now(),req.params.id,req.user.tenant_id);audit(req.user,'upload-audio','sermons',req.params.id);res.json({ok:true})})
app.get('/api/sermons/:id/audio',auth,(req,res)=>{const row=db.prepare('SELECT status,payload FROM sermons WHERE id=? AND tenant_id=?').get(req.params.id,req.user.tenant_id);if(!row||!activityAdmin(req.user)&&row.status!=='Published')return res.status(404).json({error:'Sermon not found'});const file=JSON.parse(row.payload).audioPath;if(!file||!safeUpload(file)||!existsSync(file))return res.status(404).end();res.setHeader('Cache-Control','private, no-store');if(req.query.download==='1')res.download(file);else res.sendFile(file)})
app.get('/api/sermons/:id/my-learning',auth,(req,res)=>{const id=req.params.id;const owned=db.prepare("SELECT id FROM sermons WHERE id=? AND tenant_id=? AND (status='Published' OR ?!='Church Member')").get(id,req.user.tenant_id,req.user.role);if(!owned)return res.status(404).json({error:'Sermon not found'});const bookmark=db.prepare('SELECT id FROM sermon_bookmarks WHERE tenant_id=? AND user_id=? AND sermon_id=?').get(req.user.tenant_id,req.user.id,id);const note=db.prepare('SELECT note FROM sermon_notes WHERE tenant_id=? AND user_id=? AND sermon_id=?').get(req.user.tenant_id,req.user.id,id);res.json({bookmarked:!!bookmark,note:note?.note||''})})
app.put('/api/sermons/:id/my-learning',auth,(req,res)=>{const {id}=req.params;const owned=db.prepare("SELECT id FROM sermons WHERE id=? AND tenant_id=? AND status='Published'").get(id,req.user.tenant_id);if(!owned)return res.status(404).json({error:'Published sermon not found'});if(typeof req.body?.note==='string'){db.prepare('INSERT INTO sermon_notes VALUES (?,?,?,?,?,?) ON CONFLICT(user_id,sermon_id) DO UPDATE SET note=excluded.note,updated_at=excluded.updated_at').run(randomUUID(),req.user.tenant_id,req.user.id,id,req.body.note,now())}if(typeof req.body?.bookmarked==='boolean'){if(req.body.bookmarked)db.prepare('INSERT OR IGNORE INTO sermon_bookmarks VALUES (?,?,?,?,?)').run(randomUUID(),req.user.tenant_id,req.user.id,id,now());else db.prepare('DELETE FROM sermon_bookmarks WHERE tenant_id=? AND user_id=? AND sermon_id=?').run(req.user.tenant_id,req.user.id,id)}res.json({ok:true})})
app.get('/api/my-learning',auth,(req,res)=>{const rows=db.prepare(`SELECT s.id,s.title,s.status,s.payload,s.created_at,s.updated_at,n.note,b.created_at AS bookmarked_at FROM sermon_bookmarks b JOIN sermons s ON s.id=b.sermon_id AND s.tenant_id=b.tenant_id LEFT JOIN sermon_notes n ON n.sermon_id=s.id AND n.user_id=b.user_id WHERE b.tenant_id=? AND b.user_id=? AND s.status='Published' ORDER BY b.created_at DESC`).all(req.user.tenant_id,req.user.id);res.json({records:rows.map(r=>{const p=JSON.parse(r.payload);p.hasPdf=!!p.pdfPath;p.hasCover=!!p.coverPath;p.hasAudio=!!p.audioPath;delete p.pdfPath;delete p.coverPath;delete p.audioPath;delete p.createdBy;return {...p,id:r.id,title:r.title,status:r.status,note:r.note||'',created_at:r.created_at}})})})
const safeUpload=file=>typeof file==='string'&&[uploadDir,coverDir,audioDir].some(dir=>path.resolve(file).startsWith(path.resolve(dir)+path.sep));
const activityAdmin=u=>['Church Owner','Senior Pastor','Church Administrator','Controller 1','Controller 2'].includes(u.role)
const nextGenMember=user=>db.prepare("SELECT id,title,payload FROM members WHERE tenant_id=? AND lower(json_extract(payload,'$.email'))=lower(?) LIMIT 1").get(user.tenant_id,user.email)
const nextGenVisibleChildren=user=>{
 const member=nextGenMember(user)
 if(!member)return []
 const familyIds=new Set(db.prepare('SELECT id,payload FROM families WHERE tenant_id=?').all(user.tenant_id).filter(row=>(JSON.parse(row.payload).members||[]).some(person=>person.id===member.id)).map(row=>row.id))
 return db.prepare('SELECT id,title,status,payload FROM children WHERE tenant_id=? ORDER BY created_at DESC').all(user.tenant_id).map(row=>({...row,data:JSON.parse(row.payload)})).filter(row=>row.data.student_member_id===member.id||row.data.teacher_user_id===user.id||familyIds.has(row.data.family_id)).map(row=>({...row,member_id:member.id,familyIds}))
}
const nextGenStudentUser=(tenantId,memberId)=>{
 const member=db.prepare('SELECT payload FROM members WHERE id=? AND tenant_id=?').get(memberId,tenantId)
 if(!member)return null
 const email=JSON.parse(member.payload).email
 return email?db.prepare("SELECT id,name FROM users WHERE tenant_id=? AND lower(email)=lower(?) AND role='Church Member'").get(tenantId,email):null
}
const nextGenAssignmentError=(tenantId,payload)=>{
 if(!['Children','Youth'].includes(payload.group_type))return 'Choose Kids or Youth for this child.'
 if(!payload.student_member_id||!nextGenStudentUser(tenantId,payload.student_member_id))return 'Choose a child with an active Christian Assemblies login.'
 const family=db.prepare('SELECT payload FROM families WHERE id=? AND tenant_id=?').get(payload.family_id,tenantId)
 if(!family||!(JSON.parse(family.payload).members||[]).some(member=>member.id===payload.student_member_id))return 'Choose a family that includes this child.'
 const teacher=db.prepare("SELECT email FROM users WHERE id=? AND tenant_id=? AND role='Church Member'").get(payload.teacher_user_id,tenantId)
 if(!teacher)return 'Choose a teacher with an active Christian Assemblies login.'
 const teacherProfile=db.prepare("SELECT payload FROM members WHERE tenant_id=? AND lower(json_extract(payload,'$.email'))=lower(?) LIMIT 1").get(tenantId,teacher.email)
 if(!teacherProfile||JSON.parse(teacherProfile.payload).category==='Kid')return 'Choose an adult or youth leader account as the teacher.'
 return ''
}
app.get('/api/activity-categories',auth,(req,res)=>res.json({categories:db.prepare('SELECT id,name FROM activity_categories WHERE tenant_id=? ORDER BY name').all(req.user.tenant_id)}))
app.post('/api/activity-categories',auth,(req,res)=>{if(!activityAdmin(req.user))return res.status(403).json({error:'Only church administrators can manage activity categories.'});const name=String(req.body?.name||'').trim();if(!name)return res.status(400).json({error:'Category name is required.'});try{const id=randomUUID();db.prepare('INSERT INTO activity_categories VALUES (?,?,?,?)').run(id,req.user.tenant_id,name,now());res.status(201).json({category:{id,name}})}catch{res.status(409).json({error:'That category already exists.'})}})
app.delete('/api/activity-categories/:id',auth,(req,res)=>{if(!activityAdmin(req.user))return res.status(403).json({error:'Only church administrators can manage activity categories.'});db.prepare('DELETE FROM activity_categories WHERE id=? AND tenant_id=?').run(req.params.id,req.user.tenant_id);res.json({ok:true})})
app.post('/api/activity-members',auth,(req,res)=>{
 if(!activityAdmin(req.user))return res.status(403).json({error:'Only church administrators can create member access.'});
 const {name,email,password,category='Adult'}=req.body||{};
 if(!name?.trim()||!(/^\S+@\S+\.\S+$/.test(email||'')||/^\+?[0-9][0-9 ()-]{5,24}$/.test(email||''))||(password||'').length<8||!['Kid','Young Person','Adult','Senior'].includes(category))return res.status(400).json({error:'Enter a name, phone number, category and password with at least 8 characters.'});
 const id=randomUUID(),ts=now(),normalizedEmail=email.trim().toLowerCase(),phone=typeof req.body.phone==='string'?req.body.phone.trim().slice(0,40):'';
 try{
  db.exec('BEGIN');
  db.prepare('INSERT INTO users VALUES (?,?,?,?,?,?,?)').run(id,req.user.tenant_id,name.trim(),normalizedEmail,hashPassword(password),'Church Member',ts);
  const profile=db.prepare("SELECT id FROM members WHERE tenant_id=? AND lower(json_extract(payload,'$.email'))=?").get(req.user.tenant_id,normalizedEmail);
  if(!profile)db.prepare('INSERT INTO members VALUES (?,?,?,?,?,?,?)').run(randomUUID(),req.user.tenant_id,name.trim(),'Active',JSON.stringify({email:normalizedEmail,phone,category,description:'Member login account'}),ts,ts);
  audit(req.user,'create','users',id);db.exec('COMMIT');
  res.status(201).json({user:{id,name:name.trim(),email:normalizedEmail,role:'Church Member'}});
 }catch(err){if(db.isTransaction)db.exec('ROLLBACK');if(err.message.includes('UNIQUE'))return res.status(409).json({error:'That email already has a Christian Assemblies account.'});throw err}
})
app.get('/api/nextgen/options',auth,(req,res)=>{
 if(!activityAdmin(req.user))return res.status(403).json({error:'Only church administrators can assign children and teachers.'})
 const members=db.prepare('SELECT id,title,payload FROM members WHERE tenant_id=? ORDER BY title').all(req.user.tenant_id).flatMap(row=>{
  const profile=JSON.parse(row.payload),email=String(profile.email||'').trim()
  if(!email)return []
  const account=db.prepare("SELECT id FROM users WHERE tenant_id=? AND lower(email)=lower(?) AND role='Church Member'").get(req.user.tenant_id,email)
  return account?[{id:row.id,title:row.title,email,category:profile.category||'Adult',user_id:account.id}]:[]
 })
 const families=db.prepare('SELECT id,title,payload FROM families WHERE tenant_id=? ORDER BY title').all(req.user.tenant_id).map(row=>({id:row.id,title:row.title,members:JSON.parse(row.payload).members||[]}))
 res.json({members,families})
})
app.get('/api/nextgen/children',auth,(req,res)=>{
 if(req.user.role!=='Church Member')return res.status(403).json({error:'Only church members can view assigned children.'})
 const group=req.query.group
 if(group&&!['Children','Youth'].includes(group))return res.status(400).json({error:'Choose Kids or Youth.'})
 const children=nextGenVisibleChildren(req.user).filter(row=>!group||row.data.group_type===group).map(row=>({
  id:row.id,title:row.title,group_type:row.data.group_type||'Children',grade:row.data.grade||'',
  canSubmit:row.data.student_member_id===row.member_id,canReply:row.data.teacher_user_id===req.user.id,
  isParent:row.familyIds.has(row.data.family_id)&&row.data.student_member_id!==row.member_id
 }))
 res.json({children})
})
app.get('/api/nextgen/progress',auth,(req,res)=>{
 if(req.user.role!=='Church Member')return res.status(403).json({error:'Only church members can view story progress.'})
 const group=req.query.group
 if(!['Children','Youth'].includes(group))return res.status(400).json({error:'Choose Kids or Youth.'})
 const member=nextGenMember(req.user)
 if(!member)return res.json({completed_activity_ids:[]})
 const completed=db.prepare(`SELECT sc.activity_id FROM nextgen_story_completions sc JOIN activities a ON a.id=sc.activity_id AND a.tenant_id=sc.tenant_id JOIN children c ON c.tenant_id=sc.tenant_id AND json_extract(c.payload,'$.student_member_id')=? AND json_extract(c.payload,'$.group_type')=? WHERE sc.tenant_id=? AND sc.user_id=? AND json_extract(a.payload,'$.nextgen_group')=? AND a.status='Published'`).all(member.id,group,req.user.tenant_id,req.user.id,group)
 res.json({completed_activity_ids:completed.map(row=>row.activity_id)})
})
app.post('/api/nextgen/activities/:id/complete',auth,(req,res)=>{
 if(req.user.role!=='Church Member')return res.status(403).json({error:'Only child member accounts can complete a story.'})
 const activity=db.prepare("SELECT payload FROM activities WHERE id=? AND tenant_id=? AND status='Published'").get(req.params.id,req.user.tenant_id)
 if(!activity)return res.status(404).json({error:'Story is not available.'})
 const payload=JSON.parse(activity.payload),member=nextGenMember(req.user)
 if(!['Children','Youth'].includes(payload.nextgen_group)||!Array.isArray(payload.story_points)||payload.story_points.length!==10)return res.status(400).json({error:'This activity does not have a complete 10-panel story.'})
 const assigned=member&&db.prepare("SELECT id FROM children WHERE tenant_id=? AND json_extract(payload,'$.student_member_id')=? AND json_extract(payload,'$.group_type')=?").get(req.user.tenant_id,member.id,payload.nextgen_group)
 if(!assigned)return res.status(403).json({error:'Only the assigned child can complete this story.'})
 db.prepare('INSERT OR IGNORE INTO nextgen_story_completions VALUES (?,?,?,?)').run(req.user.tenant_id,req.params.id,req.user.id,now())
 res.json({ok:true})
})
app.get('/api/nextgen/submissions',auth,(req,res)=>{
 if(req.user.role!=='Church Member')return res.status(403).json({error:'Only church members can view assigned submissions.'})
 const group=req.query.group
 if(!['Children','Youth'].includes(group))return res.status(400).json({error:'Choose Kids or Youth.'})
 const children=nextGenVisibleChildren(req.user).filter(row=>row.data.group_type===group).flatMap(row=>{
  const student=nextGenStudentUser(req.user.tenant_id,row.data.student_member_id)
  return student?[{...row,student}]:[]
 })
 const submissions=db.prepare(`SELECT s.id,s.activity_id,s.user_id,s.answers,s.status,s.review_note,s.submitted_at,s.reviewed_at,a.title AS activity_title,a.payload AS activity_payload FROM activity_submissions s JOIN activities a ON a.id=s.activity_id AND a.tenant_id=s.tenant_id WHERE s.tenant_id=? ORDER BY s.submitted_at DESC LIMIT 1000`).all(req.user.tenant_id)
 const records=submissions.flatMap(row=>{
  const child=children.find(item=>item.student.id===row.user_id)
  if(!child)return []
  const activity=JSON.parse(row.activity_payload)
  if(activity.nextgen_group!==group)return []
  const answers=JSON.parse(row.answers)
  return [{
   id:row.id,activity_id:row.activity_id,activity_title:row.activity_title,child_id:child.id,child_title:child.title,
   answers,questions:(activity.questions||[]).map(question=>({question:question.question,answer:answers[question.id]||''})),
   status:row.status,teacher_reply:row.review_note,submitted_at:row.submitted_at,reviewed_at:row.reviewed_at,
   canReply:child.data.teacher_user_id===req.user.id,canSubmit:child.data.student_member_id===child.member_id
  }]
 })
 res.json({submissions:records})
})
app.post('/api/nextgen/submissions/:id/reply',auth,(req,res)=>{
 if(req.user.role!=='Church Member')return res.status(403).json({error:'Only assigned church members can reply to child submissions.'})
 const reply=String(req.body?.reply||'').trim()
 if(!reply||reply.length>2000)return res.status(400).json({error:'Enter a reply of no more than 2,000 characters.'})
 const submission=db.prepare('SELECT s.user_id,a.payload AS activity_payload FROM activity_submissions s JOIN activities a ON a.id=s.activity_id AND a.tenant_id=s.tenant_id WHERE s.id=? AND s.tenant_id=?').get(req.params.id,req.user.tenant_id)
 if(!submission)return res.status(404).json({error:'Submission not found.'})
 const activity=JSON.parse(submission.activity_payload)
 const student=db.prepare('SELECT email FROM users WHERE id=? AND tenant_id=? AND role=?').get(submission.user_id,req.user.tenant_id,'Church Member')
 if(!student)return res.status(404).json({error:'Submission not found.'})
 const member=db.prepare("SELECT id FROM members WHERE tenant_id=? AND lower(json_extract(payload,'$.email'))=lower(?) LIMIT 1").get(req.user.tenant_id,student.email)
 if(!member||!db.prepare("SELECT id FROM children WHERE tenant_id=? AND json_extract(payload,'$.student_member_id')=? AND json_extract(payload,'$.teacher_user_id')=? AND json_extract(payload,'$.group_type')=?").get(req.user.tenant_id,member.id,req.user.id,activity.nextgen_group))return res.status(404).json({error:'Submission not found.'})
 db.prepare("UPDATE activity_submissions SET status='Approved',review_note=?,reviewed_at=? WHERE id=? AND tenant_id=?").run(reply,now(),req.params.id,req.user.tenant_id)
 audit(req.user,'nextgen-reply','activity_submissions',req.params.id)
 res.json({ok:true})
})
app.get('/api/activities/:id/submissions',auth,(req,res)=>{if(!activityAdmin(req.user))return res.status(403).json({error:'Only church administrators can review submissions.'});const rows=db.prepare(`SELECT s.id,s.user_id,u.name AS member_name,s.answers,s.status,s.points,s.review_note,s.submitted_at,s.reviewed_at FROM activity_submissions s JOIN users u ON u.id=s.user_id WHERE s.tenant_id=? AND s.activity_id=? ORDER BY s.submitted_at DESC`).all(req.user.tenant_id,req.params.id);res.json({submissions:rows.map(r=>({...r,answers:JSON.parse(r.answers)}))})})
app.post('/api/activities/:id/submissions',auth,(req,res)=>{
 if(req.user.role!=='Church Member')return res.status(403).json({error:'Member accounts can submit activity responses.'})
 const activity=db.prepare("SELECT payload FROM activities WHERE id=? AND tenant_id=? AND status='Published'").get(req.params.id,req.user.tenant_id)
 if(!activity)return res.status(404).json({error:'Activity is not available.'})
 const payload=JSON.parse(activity.payload),questions=payload.questions||[],answers=req.body?.answers||{}
 if(['Children','Youth'].includes(payload.nextgen_group)){
  const member=nextGenMember(req.user)
  const assigned=member&&db.prepare("SELECT id FROM children WHERE tenant_id=? AND json_extract(payload,'$.student_member_id')=? AND json_extract(payload,'$.group_type')=?").get(req.user.tenant_id,member.id,payload.nextgen_group)
  if(!assigned)return res.status(403).json({error:'Only the assigned child can submit this story activity.'})
  if(!db.prepare('SELECT 1 FROM nextgen_story_completions WHERE tenant_id=? AND activity_id=? AND user_id=?').get(req.user.tenant_id,req.params.id,req.user.id))return res.status(403).json({error:'Complete the story before submitting its activity.'})
 }
 for(const question of questions)if(question.required&&!String(answers[question.id]||'').trim())return res.status(400).json({error:`Please answer “${question.question}”.`})
 const old=db.prepare('SELECT id,status FROM activity_submissions WHERE tenant_id=? AND activity_id=? AND user_id=?').get(req.user.tenant_id,req.params.id,req.user.id)
 const sharePublic=['Children','Youth'].includes(payload.nextgen_group)?0:req.body?.share_public===true?1:0
 if(old&&old.status!=='Rejected')return res.status(409).json({error:'You have already submitted this activity.'})
 if(old){
  db.prepare("UPDATE activity_submissions SET answers=?,status='Pending',share_public=?,points=0,review_note='',submitted_at=?,reviewed_at=NULL WHERE id=? AND tenant_id=?").run(JSON.stringify(answers),sharePublic,now(),old.id,req.user.tenant_id)
  return res.status(201).json({submission:{id:old.id,status:'Pending'}})
 }
 const id=randomUUID()
 db.prepare('INSERT INTO activity_submissions (id,tenant_id,activity_id,user_id,answers,status,share_public,points,review_note,submitted_at,reviewed_at) VALUES (?,?,?,?,?,?,?,?,?,?,?)').run(id,req.user.tenant_id,req.params.id,req.user.id,JSON.stringify(answers),'Pending',sharePublic,0,'',now(),null)
 res.status(201).json({submission:{id,status:'Pending'}})
})
app.patch('/api/activity-submissions/:id/review',auth,(req,res)=>{if(!activityAdmin(req.user))return res.status(403).json({error:'Only church administrators can review submissions.'});const status=req.body?.status;if(!['Approved','Rejected'].includes(status))return res.status(400).json({error:'Choose approve or reject.'});const submission=db.prepare('SELECT activity_id FROM activity_submissions WHERE id=? AND tenant_id=?').get(req.params.id,req.user.tenant_id);if(!submission)return res.status(404).json({error:'Submission not found.'});const activity=JSON.parse(db.prepare('SELECT payload FROM activities WHERE id=? AND tenant_id=?').get(submission.activity_id,req.user.tenant_id).payload);const pts=status==='Approved'?Math.max(0,Math.min(1000,Number(req.body?.points??activity.points??0)||0)):0;db.prepare('UPDATE activity_submissions SET status=?,points=?,review_note=?,reviewed_at=? WHERE id=? AND tenant_id=?').run(status,pts,String(req.body?.review_note||'').slice(0,1000),now(),req.params.id,req.user.tenant_id);res.json({ok:true,status,points:pts})})
app.get('/api/activity-review',auth,(req,res)=>{if(!activityAdmin(req.user))return res.status(403).json({error:'Only church administrators can review submissions.'});const rows=db.prepare(`SELECT s.id,s.activity_id,a.title AS activity_title,a.payload AS activity_payload,u.name AS member_name,s.answers,s.status,s.points,s.review_note,s.submitted_at FROM activity_submissions s JOIN activities a ON a.id=s.activity_id AND a.tenant_id=s.tenant_id JOIN users u ON u.id=s.user_id WHERE s.tenant_id=? ORDER BY CASE s.status WHEN 'Pending' THEN 0 ELSE 1 END,s.submitted_at DESC LIMIT 300`).all(req.user.tenant_id);res.json({submissions:rows.map(r=>{const qs=JSON.parse(r.activity_payload).questions||[];const answers=JSON.parse(r.answers);return {...r,questions:qs.map(q=>({question:q.question,answer:answers[q.id]||''})),answers}})})})
app.get('/api/activity-history',auth,(req,res)=>{const rows=db.prepare(`SELECT s.id,s.activity_id,a.title AS activity_title,s.status,s.points,s.review_note,s.submitted_at FROM activity_submissions s JOIN activities a ON a.id=s.activity_id AND a.tenant_id=s.tenant_id WHERE s.tenant_id=? AND s.user_id=? ORDER BY s.submitted_at DESC`).all(req.user.tenant_id,req.user.id);res.json({history:rows})})
app.post('/api/visitors/:id/convert',auth,(req,res)=>{if(!activityAdmin(req.user))return res.status(403).json({error:'Only church administrators can convert visitors.'});const v=db.prepare('SELECT title,status,payload FROM visitors WHERE id=? AND tenant_id=?').get(req.params.id,req.user.tenant_id);if(!v)return res.status(404).json({error:'Visitor not found.'});const vp=JSON.parse(v.payload);if(vp.converted_member_id)return res.status(409).json({error:'Visitor already converted.'});const email=String(vp.email||'').toLowerCase();if(email&&db.prepare("SELECT id FROM members WHERE tenant_id=? AND lower(json_extract(payload,'$.email'))=? LIMIT 1").get(req.user.tenant_id,email))return res.status(409).json({error:'A member with this email already exists.'});const memberId=randomUUID(),ts=now(),profile={...vp,converted_from_visitor:req.params.id,joining_date:ts.slice(0,10),membership_status:'Active'};db.prepare('INSERT INTO members VALUES (?,?,?,?,?,?,?)').run(memberId,req.user.tenant_id,v.title,'Active',JSON.stringify(profile),ts,ts);db.prepare('UPDATE visitors SET status=?,payload=?,updated_at=? WHERE id=? AND tenant_id=?').run('Converted Member',JSON.stringify({...vp,converted_member_id:memberId}),ts,req.params.id,req.user.tenant_id);audit(req.user,'convert','visitors',req.params.id);audit(req.user,'create','members',memberId);res.status(201).json({member:{id:memberId,title:v.title,status:'Active'}})})
app.get('/api/community-feed',auth,(req,res)=>{const rows=db.prepare(`SELECT s.id,s.activity_id,a.title AS activity_title,u.name AS member_name,s.answers,s.points,s.reviewed_at FROM activity_submissions s JOIN activities a ON a.id=s.activity_id AND a.tenant_id=s.tenant_id JOIN users u ON u.id=s.user_id WHERE s.tenant_id=? AND s.status='Approved' AND s.share_public=1 AND a.status='Published' ORDER BY s.reviewed_at DESC LIMIT 100`).all(req.user.tenant_id);res.json({items:rows.map(r=>({...r,answers:JSON.parse(r.answers)}))})})
app.post('/api/records/activities',auth,(req,res,next)=>{
 if(req.body?.status==='Published'&&!validActivityQuestions(req.body.questions))return res.status(400).json({error:'Published activities need at least one complete question.'})
 if(!validNextGenStory(req.body))return res.status(400).json({error:'Kids and youth stories need exactly 10 story panels and an activity question.'})
 next()
})
app.put('/api/records/activities/:id',auth,(req,res,next)=>{
 const current=db.prepare('SELECT status,payload FROM activities WHERE id=? AND tenant_id=?').get(req.params.id,req.user.tenant_id)
 if(!current)return next()
 const payload={...JSON.parse(current.payload),...(req.body||{})},status=String(req.body?.status??current.status)
 if(status==='Published'&&!validActivityQuestions(payload.questions))return res.status(400).json({error:'Published activities need at least one complete question.'})
 if(!validNextGenStory(payload))return res.status(400).json({error:'Kids and youth stories need exactly 10 story panels and an activity question.'})
 next()
})
app.post('/api/records/children',auth,(req,res,next)=>{
 if(!activityAdmin(req.user))return next()
 const error=nextGenAssignmentError(req.user.tenant_id,req.body||{})
 if(error)return res.status(400).json({error})
 next()
})
app.put('/api/records/children/:id',auth,(req,res,next)=>{
 if(!activityAdmin(req.user))return next()
 const current=db.prepare('SELECT payload FROM children WHERE id=? AND tenant_id=?').get(req.params.id,req.user.tenant_id)
 if(!current)return next()
 const payload={...JSON.parse(current.payload),...(req.body||{})}
 if(['student_member_id','family_id','teacher_user_id','group_type'].some(key=>key in payload)){
  const error=nextGenAssignmentError(req.user.tenant_id,payload)
  if(error)return res.status(400).json({error})
 }
 next()
})
app.get('/api/records/:collection',auth,(req,res)=>{const c=req.params.collection;if(!collections.includes(c))return res.status(404).json({error:'Unknown module'});if(!roleCan(req.user.role,c))return res.status(403).json({error:'Your role cannot access this module.'});let visibility='';if(req.user.role==='Church Member'){if(['sermons','activities','announcements','resources','courses'].includes(c))visibility=" AND status='Published'";if(c==='prayer_requests')visibility=" AND (json_extract(payload,'$.requester_id')=? OR json_extract(payload,'$.visibility')='Church members')"}const sql=`SELECT id,title,status,payload,created_at,updated_at FROM ${c} WHERE tenant_id=?${visibility} ORDER BY created_at DESC LIMIT 500`;const rows=c==='prayer_requests'&&req.user.role==='Church Member'?db.prepare(sql).all(req.user.tenant_id,req.user.id):db.prepare(sql).all(req.user.tenant_id);res.json({records:rows.map(r=>{const p=JSON.parse(r.payload);if(c==='sermons'){p.hasPdf=!!p.pdfPath;p.hasCover=!!p.coverPath;p.hasAudio=!!p.audioPath;delete p.pdfPath;delete p.coverPath;delete p.audioPath;delete p.createdBy}if(c==='activities')p.participation_count=db.prepare("SELECT COUNT(*) AS n FROM activity_submissions WHERE tenant_id=? AND activity_id=? AND status='Approved'").get(req.user.tenant_id,r.id).n;return {...p,id:r.id,title:r.title,status:r.status,created_at:r.created_at,updated_at:r.updated_at}})})})
app.post('/api/records/:collection',auth,(req,res)=>{const c=req.params.collection,input=req.body||{};if(!collections.includes(c))return res.status(404).json({error:'Unknown module'});if(!canManage(req.user,c))return res.status(403).json({error:'Your role cannot change this module.'});if(!String(input.title||input.name||'').trim())return res.status(400).json({error:'A name or title is required.'});const id=randomUUID(),ts=now(),title=String(input.title||input.name).trim(),status=req.user.role==='Church Member'&&c==='prayer_requests'?'Pending':String(input.status||'Active'),payload={...input};if(c==='sermons'&&status==='Published')return res.status(400).json({error:'Save a draft and upload media before publishing.'});delete payload.id;delete payload.title;delete payload.status;if(req.user.role==='Church Member'&&c==='prayer_requests'){payload.requester_id=req.user.id;payload.visibility=payload.visibility||'Pastoral team only'}db.prepare(`INSERT INTO ${c} VALUES (?,?,?,?,?,?,?)`).run(id,req.user.tenant_id,title,status,JSON.stringify(payload),ts,ts);audit(req.user,'create',c,id);res.status(201).json({record:{...payload,id,title,status,created_at:ts,updated_at:ts}})})
app.put('/api/records/:collection/:id',auth,(req,res)=>{const {collection:c,id}=req.params,input=req.body||{};if(!collections.includes(c))return res.status(404).json({error:'Unknown module'});if(!canManage(req.user,c))return res.status(403).json({error:'Your role cannot change this module.'});const current=db.prepare(`SELECT * FROM ${c} WHERE id=? AND tenant_id=?`).get(id,req.user.tenant_id);if(!current)return res.status(404).json({error:'Record not found'});const old=JSON.parse(current.payload);if(req.user.role==='Church Member'&&c==='prayer_requests'&&old.requester_id!==req.user.id)return res.status(404).json({error:'Record not found'});const title=String(input.title??input.name??current.title).trim(),status=req.user.role==='Church Member'&&c==='prayer_requests'?current.status:String(input.status??current.status),payload={...old,...input};if(!title)return res.status(400).json({error:'A name or title is required.'});delete payload.id;delete payload.title;delete payload.status;delete payload.login_password;if(c==='sermons'&&status==='Published'&&!payload.pdfPath&&!payload.audioPath)return res.status(400).json({error:'Upload a PDF or audio file before publishing this sermon.'});if(c==='members'&&input.login_password!==undefined){const loginId=String(input.email||old.email||input.phone||old.phone||'').trim().toLowerCase();if(!loginId)return res.status(400).json({error:'Add an email or phone number before setting a password.'});const account=db.prepare("SELECT id FROM users WHERE tenant_id=? AND lower(email)=? AND role='Church Member'").get(req.user.tenant_id,loginId);if(account){db.prepare('UPDATE users SET password_hash=? WHERE id=? AND tenant_id=?').run(hashPassword(input.login_password),account.id,req.user.tenant_id)}else{try{db.prepare('INSERT INTO users VALUES (?,?,?,?,?,?,?)').run(randomUUID(),req.user.tenant_id,title,loginId,hashPassword(input.login_password),'Church Member',now())}catch{return res.status(409).json({error:'That email or phone already has a Christian Assemblies account.'})}}}if(req.user.role==='Church Member'&&c==='prayer_requests'){payload.requester_id=req.user.id;payload.visibility=old.visibility;const safe={description:typeof payload.description==='string'?payload.description:'',requester_id:req.user.id,visibility:payload.visibility};for(const key of Object.keys(payload))delete payload[key];Object.assign(payload,safe)}const ts=now();db.prepare(`UPDATE ${c} SET title=?,status=?,payload=?,updated_at=? WHERE id=? AND tenant_id=?`).run(title,status,JSON.stringify(payload),ts,id,req.user.tenant_id);audit(req.user,'update',c,id);const response={...payload,id,title,status,created_at:current.created_at,updated_at:ts};if(c==='sermons'){response.hasPdf=!!response.pdfPath;response.hasCover=!!response.coverPath;response.hasAudio=!!response.audioPath;delete response.pdfPath;delete response.coverPath;delete response.audioPath;delete response.createdBy}res.json({record:response})})
app.delete('/api/records/:collection/:id',auth,(req,res)=>{const {collection:c,id}=req.params;if(!collections.includes(c))return res.status(404).json({error:'Unknown module'});if(!canManage(req.user,c)||req.user.role==='Church Member'&&c!=='prayer_requests')return res.status(403).json({error:'Your role cannot delete records.'});const row=db.prepare(`SELECT payload FROM ${c} WHERE id=? AND tenant_id=?`).get(id,req.user.tenant_id);if(!row)return res.status(404).json({error:'Record not found'});const payload=JSON.parse(row.payload);if(req.user.role==='Church Member'&&payload.requester_id!==req.user.id)return res.status(404).json({error:'Record not found'});db.prepare(`DELETE FROM ${c} WHERE id=? AND tenant_id=?`).run(id,req.user.tenant_id);if(c==='members'&&payload.email){db.prepare("DELETE FROM users WHERE tenant_id=? AND lower(email)=? AND role='Church Member'").run(req.user.tenant_id,String(payload.email).toLowerCase())}for(const file of [payload.pdfPath,payload.coverPath,payload.audioPath].filter(Boolean)){const target=path.resolve(file);if((target.startsWith(path.resolve(uploadDir)+path.sep)||target.startsWith(path.resolve(coverDir)+path.sep)||target.startsWith(path.resolve(audioDir)+path.sep))&&existsSync(target))unlinkSync(target)}if(c==='sermons'){for(const table of ['sermon_notes','sermon_bookmarks'])db.prepare(`DELETE FROM ${table} WHERE tenant_id=? AND sermon_id=?`).run(req.user.tenant_id,id)}if(c==='activities')db.prepare('DELETE FROM activity_submissions WHERE tenant_id=? AND activity_id=?').run(req.user.tenant_id,id);audit(req.user,'delete',c,id);res.json({ok:true})})
app.get('/api/members/me',auth,(req,res)=>{const r=db.prepare("SELECT id,title,status,payload FROM members WHERE tenant_id=? AND lower(json_extract(payload,'$.email'))=lower(?) LIMIT 1").get(req.user.tenant_id,req.user.email);res.json({profile:r?{...JSON.parse(r.payload),id:r.id,title:r.title,status:r.status}:null})})
app.put('/api/members/me',auth,(req,res)=>{if(req.user.role!=='Church Member')return res.status(403).json({error:'Only member accounts can update this profile.'});const r=db.prepare("SELECT id,title,status,payload FROM members WHERE tenant_id=? AND lower(json_extract(payload,'$.email'))=lower(?) LIMIT 1").get(req.user.tenant_id,req.user.email);if(!r)return res.status(404).json({error:'No member profile is linked to this account yet.'});const payload=JSON.parse(r.payload);if(req.body?.category!==undefined){if(!['Kid','Young Person','Adult','Senior'].includes(req.body.category))return res.status(400).json({error:'Invalid category.'});payload.category=req.body.category}for(const key of ['phone','address','emergency_contact'])if(typeof req.body?.[key]==='string')payload[key]=req.body[key].slice(0,500);const ts=now();db.prepare('UPDATE members SET payload=?,updated_at=? WHERE id=? AND tenant_id=?').run(JSON.stringify(payload),ts,r.id,req.user.tenant_id);audit(req.user,'update','members',r.id);res.json({profile:{...payload,id:r.id,title:r.title,status:r.status}})})
registerCare(app,{db,auth,activityAdmin,audit,now});
app.use('/api',(_req,res)=>res.status(404).json({error:'API route not found.'}));
const dist=path.join(here,'..','dist');
app.use(express.static(dist));
app.get('/{*path}',(req,res,next)=>{if(!req.accepts('html')||path.extname(req.path))return res.status(404).end();res.sendFile(path.join(dist,'index.html'),err=>{if(err)next(err)})});
app.use((err,req,res,next)=>{if(res.headersSent)return next(err);const status=err.status>=400&&err.status<500?err.status:500;if(status===500)console.error('Request failed:',err.message);res.status(status).json({error:status===413?'Upload or request is too large.':status===400?'Invalid request.':status===404?'Not found.':'An unexpected server error occurred.'})});
const port=process.env.PORT||4000;const server=app.listen(port,process.env.HOST||'0.0.0.0',()=>console.log(`Christian Assemblies listening on port ${port}`));
for(const signal of ['SIGTERM','SIGINT'])process.on(signal,()=>server.close(()=>{db.close();process.exit(0)}));
