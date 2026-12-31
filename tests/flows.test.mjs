import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { randomUUID } from 'node:crypto'

const data=mkdtempSync(path.join(os.tmpdir(),'church-os-test-'))
const port=14329, base=`http://127.0.0.1:${port}`, password='Test-only-password-123'
let child, owner, member, other, platform, sermon, activity, submission
const request=async(url,{token,body,method='GET',type}={})=>{
 const res=await fetch(base+'/api'+url,{method,headers:{...(token?{Authorization:`Bearer ${token}`} : {}),...(body!==undefined?{'Content-Type':type||'application/json'}:{})},body:body===undefined?undefined:type?body:JSON.stringify(body)})
 const value=res.headers.get('content-type')?.includes('application/json')?await res.json():await res.text()
 return {status:res.status,value,headers:res.headers}
}
const ok=async(url,options)=>{const r=await request(url,options);assert.ok(r.status<300,JSON.stringify(r));return r.value}
before(async()=>{
 child=spawn(process.execPath,['server/index.js'],{env:{...process.env,PORT:String(port),DATA_DIR:data,NODE_ENV:'production',JWT_SECRET:'test-only-secret-at-least-32-characters',PLATFORM_ADMIN_EMAIL:'platform@example.test',PLATFORM_ADMIN_NAME:'Platform Admin',PLATFORM_ADMIN_PASSWORD:'Platform-test-password-123'},stdio:['ignore','pipe','pipe']})
 let logs='';child.stderr.on('data',v=>logs+=v)
 for(let i=0;i<100;i++){try{await ok('/health');return}catch{}await new Promise(r=>setTimeout(r,100))}
 throw Error('Server failed: '+logs)
})
after(async()=>{if(child?.exitCode===null){child.kill();await new Promise(r=>child.once('exit',r))}rmSync(data,{recursive:true,force:true})})

test('admin: register, login, duplicate rollback and malformed inputs',async()=>{
 owner=await ok('/auth/register',{method:'POST',body:{church:'Grace & Hope Church',name:'Admin',email:'admin@example.test',password}})
 assert.equal(owner.user.role,'Church Owner')
 assert.equal((await ok('/auth/login',{method:'POST',body:{email:'admin@example.test',password}})).user.id,owner.user.id)
 assert.equal((await request('/auth/register',{method:'POST',body:{church:'Other',name:'Admin',email:'admin@example.test',password}})).status,409)
 const db=new DatabaseSync(path.join(data,'church-os.sqlite'));assert.equal(db.prepare('SELECT COUNT(*) n FROM tenants').get().n,1);db.close()
 assert.equal((await request('/auth/register',{method:'POST',body:{church:4,name:[],email:'x',password:{}}})).status,400)
 assert.equal((await request('/auth/login',{method:'POST',body:{email:'admin@example.test'}})).status,401)
 assert.equal((await request('/auth/login',{method:'POST',body:'{',type:'application/json'})).status,400)
})
test('visitor: public church, signup, invalid church and ambiguous root',async()=>{
 assert.equal((await ok('/public/church/grace-hope-church')).church.name,'Grace & Hope Church')
 await ok('/auth/visitor-register',{method:'POST',body:{name:'Visitor',email:'visitor@example.test',churchSlug:'grace-hope-church'}})
 let visitors=await ok('/records/visitors',{token:owner.token});assert.equal(visitors.records.length,1)
 const visitorDb=new DatabaseSync(path.join(data,'church-os.sqlite'))
 assert.equal(visitorDb.prepare("SELECT COUNT(*) AS n FROM users WHERE email='visitor@example.test'").get().n,0)
 visitorDb.close()
 assert.equal((await request('/auth/visitor-register',{method:'POST',body:{name:'Wrong',email:'v@example.test',churchSlug:'missing'}})).status,404)
 assert.equal((await request('/auth/visitor-register',{method:'POST',body:{name:'Wrong',email:'v@example.test'}})).status,400)
 other=await ok('/auth/register',{method:'POST',body:{church:'Other Church',name:'Other',email:'other@example.test',password}})
 assert.equal((await request('/records/visitors')).status,401)
 await ok(`/visitors/${visitors.records[0].id}/convert`,{token:owner.token,method:'POST',body:{}})
 assert.equal((await request(`/visitors/${visitors.records[0].id}/convert`,{token:owner.token,method:'POST',body:{}})).status,409)
})
test('admin: member creation and homepage management',async()=>{
 await ok('/activity-members',{token:owner.token,method:'POST',body:{name:'Casey Example',email:'visitor@example.test',password}})
 member=await ok('/auth/login',{method:'POST',body:{email:'visitor@example.test',password}})
 assert.equal(typeof (await ok('/dashboard',{token:owner.token})).stats.members,'number')
 const memberDashboard=await ok('/dashboard',{token:member.token})
 assert.equal(memberDashboard.stats,undefined)
 await ok('/homepage',{token:owner.token,method:'PUT',body:{headline:'Welcome to Grace'}})
 assert.equal((await ok('/public/church/grace-hope-church')).church.homepage.headline,'Welcome to Grace')
 assert.equal((await request('/homepage',{token:member.token,method:'PUT',body:{headline:'Changed'}})).status,403)
 assert.equal((await request('/homepage',{token:owner.token,method:'PUT',body:{notes:{invalid:true}}})).status,400)
 assert.equal((await request('/homepage',{token:owner.token,method:'PUT',body:{heroBgUrl:'javascript:alert(1)'}})).status,400)
 assert.equal((await request('/records/members',{token:member.token})).status,403)
 assert.equal((await ok('/members/me',{token:member.token})).profile.title,'Visitor')
 await ok('/members/me',{token:member.token,method:'PUT',body:{phone:'123',category:'Senior',email:'stolen@example.test'}})
 assert.equal((await ok('/members/me',{token:member.token})).profile.email,'visitor@example.test')
 assert.equal((await ok('/members/me',{token:member.token})).profile.category,'Senior')
 await ok('/records/announcements',{token:owner.token,method:'POST',body:{title:'Draft announcement',status:'Draft'}})
 assert.equal((await ok('/dashboard',{token:member.token})).recent.length,0)
 const record=await ok('/records/members',{token:owner.token,method:'POST',body:{title:'Credential stripping',login_password:'never-store-this',password:'never-store-this',password_hash:'never-store-this'}})
 for(const key of ['login_password','password','password_hash'])assert.ok(!(key in record.record))
 await ok('/activity-members',{token:owner.token,method:'POST',body:{name:'Phone Member',email:'+15555550123',phone:'+15555550123',password}})
 const phoneMember=(await ok('/records/members',{token:owner.token})).records.find(r=>r.email==='+15555550123')
 assert.ok(phoneMember)
 await ok(`/records/members/${phoneMember.id}`,{token:owner.token,method:'PUT',body:{...phoneMember,login_password:'Changed-password-987'}})
 assert.equal((await request('/auth/login',{method:'POST',body:{email:'+15555550123',password}})).status,401)
 const phoneLogin=await ok('/auth/login',{method:'POST',body:{email:'+15555550123',password:'Changed-password-987'}})
 const phoneProfile=await ok('/members/me',{token:phoneLogin.token});assert.equal(phoneProfile.profile.phone,'+15555550123')
 assert.equal((await request('/activity-members',{token:owner.token,method:'POST',body:{name:'Invalid',email:'not a phone or email',password}})).status,400)
})
test('sermons: draft privacy, upload, publish, tenant isolation, notes and cleanup',async()=>{
 assert.equal((await request('/records/sermons',{token:owner.token,method:'POST',body:{title:'Bad',status:'Published',pdfPath:'/etc/passwd'}})).status,400)
 sermon=(await ok('/records/sermons',{token:owner.token,method:'POST',body:{title:'Teaching',status:'Draft'}})).record
 assert.equal((await request(`/sermons/${sermon.id}/pdf`,{token:member.token})).status,404)
 assert.equal((await request(`/sermons/${sermon.id}/pdf`,{token:owner.token,method:'POST',type:'application/pdf',body:'not a pdf'})).status,400)
 await ok(`/sermons/${sermon.id}/pdf`,{token:owner.token,method:'POST',type:'application/pdf',body:'%PDF-1.4\n%%EOF'})
 await ok(`/records/sermons/${sermon.id}`,{token:owner.token,method:'PUT',body:{status:'Published',pdfPath:'/etc/passwd'}})
 assert.equal((await request(`/sermons/${sermon.id}/pdf`,{token:other.token})).status,404)
 assert.equal((await request(`/sermons/${sermon.id}/pdf`,{token:member.token})).status,200)
 await ok(`/sermons/${sermon.id}/my-learning`,{token:member.token,method:'PUT',body:{bookmarked:true,note:'Personal note'}})
 const learning=await ok('/my-learning',{token:member.token});assert.equal(learning.records[0].note,'Personal note');assert.ok(!('pdfPath' in learning.records[0]))
 assert.equal((await ok('/my-learning',{token:owner.token})).records.length,0)
 assert.equal((await request(`/records/sermons/${sermon.id}`,{token:member.token,method:'DELETE'})).status,403)
 await ok(`/records/sermons/${sermon.id}`,{token:owner.token,method:'DELETE'})
 assert.equal((await request(`/sermons/${sermon.id}/pdf`,{token:member.token})).status,404)
 assert.equal((await ok('/my-learning',{token:member.token})).records.length,0)
})
test('activities: submit, review zero points, private default, duplicate and cleanup',async()=>{
 assert.equal((await request('/records/activities',{token:owner.token,method:'POST',body:{title:'Empty activity',status:'Published'}})).status,400)
 assert.equal((await request('/records/activities',{token:owner.token,method:'POST',body:{title:'Blank question',status:'Published',questions:[{id:'q1',question:'  ',required:true}]}})).status,400)
 const draft=(await ok('/records/activities',{token:owner.token,method:'POST',body:{title:'Draft activity',status:'Draft'}})).record
 assert.equal((await request(`/records/activities/${draft.id}`,{token:owner.token,method:'PUT',body:{status:'Published'}})).status,400)
 activity=(await ok('/records/activities',{token:owner.token,method:'POST',body:{title:'Serve',status:'Published',points:10,questions:[{id:'q1',question:'What happened?',required:true}]}})).record
 assert.equal((await request(`/activities/${activity.id}/submissions`,{token:member.token,method:'POST',body:{answers:{}}})).status,400)
 await ok(`/activities/${activity.id}/submissions`,{token:member.token,method:'POST',body:{answers:{q1:'Helped'}}})
 assert.equal((await request(`/activities/${activity.id}/submissions`,{token:member.token,method:'POST',body:{answers:{q1:'Again'}}})).status,409)
 submission=(await ok('/activity-review',{token:owner.token})).submissions[0]
 assert.equal((await request(`/activity-submissions/${submission.id}/review`,{token:member.token,method:'PATCH',body:{status:'Approved'}})).status,403)
 await ok(`/activity-submissions/${submission.id}/review`,{token:owner.token,method:'PATCH',body:{status:'Approved',points:0}})
 assert.equal((await ok('/activity-history',{token:member.token})).history[0].points,0)
 assert.equal((await ok('/community-feed',{token:member.token})).items.length,0)
 await ok(`/records/activities/${activity.id}`,{token:owner.token,method:'DELETE'})
 assert.equal((await request(`/activity-submissions/${submission.id}/review`,{token:owner.token,method:'PATCH',body:{status:'Approved'}})).status,404)
})
test('kids and youth: family visibility, assigned teacher replies and 10-panel stories',async()=>{
 let nextgenAdmin=owner
 if(!nextgenAdmin)nextgenAdmin=await ok('/auth/register',{method:'POST',body:{church:'NextGen Church',name:'NextGen Admin',email:'nextgen-admin@example.test',password}})
 const createAccount=async(name,email,category)=>ok('/activity-members',{token:nextgenAdmin.token,method:'POST',body:{name,email,password,category}})
 await createAccount('Kid One','kid-one@example.test','Kid')
 await createAccount('Kid Two','kid-two@example.test','Kid')
 await createAccount('Other Kid','other-kid@example.test','Young Person')
 await createAccount('Parent One','parent-one@example.test','Adult')
 await createAccount('Parent Two','parent-two@example.test','Adult')
 await createAccount('Sunday Teacher','teacher-one@example.test','Adult')
 await createAccount('Other Teacher','teacher-two@example.test','Adult')
 const login=async email=>ok('/auth/login',{method:'POST',body:{email,password}})
 const [kidOne,kidTwo,otherKid,parentOne,parentTwo,teacherOne,teacherTwo]=await Promise.all([
  login('kid-one@example.test'),login('kid-two@example.test'),login('other-kid@example.test'),
  login('parent-one@example.test'),login('parent-two@example.test'),login('teacher-one@example.test'),login('teacher-two@example.test')
 ])
 const profiles=(await ok('/records/members',{token:nextgenAdmin.token})).records
 const profile=email=>profiles.find(row=>row.email===email)
 const familyOne=(await ok('/records/families',{token:nextgenAdmin.token,method:'POST',body:{title:'Family One',members:[
  {id:profile('kid-one@example.test').id,title:'Kid One'},
  {id:profile('kid-two@example.test').id,title:'Kid Two'},
  {id:profile('parent-one@example.test').id,title:'Parent One'}
 ]}})).record
 const familyTwo=(await ok('/records/families',{token:nextgenAdmin.token,method:'POST',body:{title:'Family Two',members:[
  {id:profile('other-kid@example.test').id,title:'Other Kid'},
  {id:profile('parent-two@example.test').id,title:'Parent Two'}
 ]}})).record
 const addChild=(name,email,family,teacher,group='Children')=>ok('/records/children',{token:nextgenAdmin.token,method:'POST',body:{
  title:name,group_type:group,student_member_id:profile(email).id,family_id:family.id,teacher_user_id:teacher.user.id,status:'Active'
 }})
 assert.equal((await request('/records/children',{token:nextgenAdmin.token,method:'POST',body:{
  title:'Invalid teacher assignment',group_type:'Children',student_member_id:profile('kid-two@example.test').id,
  family_id:familyOne.id,teacher_user_id:kidOne.user.id
 }})).status,400)
 const childOne=await addChild('Kid One','kid-one@example.test',familyOne,teacherOne)
 await addChild('Kid Two','kid-two@example.test',familyOne,teacherOne)
 await addChild('Other Kid','other-kid@example.test',familyTwo,teacherTwo,'Youth')
 assert.equal((await request('/nextgen/options',{token:parentOne.token})).status,403)
 assert.equal((await request('/records/children',{token:nextgenAdmin.token,method:'POST',body:{title:'Unlinked',group_type:'Children'}})).status,400)
 assert.equal((await ok('/nextgen/children?group=Children',{token:parentOne.token})).children.length,2)
 assert.equal((await ok('/nextgen/children?group=Youth',{token:parentOne.token})).children.length,0)
 assert.equal((await ok('/nextgen/children?group=Youth',{token:parentTwo.token})).children[0].title,'Other Kid')
 const invalidStory=await request('/records/activities',{token:nextgenAdmin.token,method:'POST',body:{
  title:'Short story',status:'Published',nextgen_group:'Children',story_points:Array(9).fill('Panel'),
  questions:[{id:'response',question:'What did you learn?',required:true}]
 }})
 assert.equal(invalidStory.status,400)
 const story=(await ok('/records/activities',{token:nextgenAdmin.token,method:'POST',body:{
  title:'Ten panel story',status:'Published',category:'Children',nextgen_group:'Children',
  story_points:Array.from({length:10},(_,i)=>`Story panel ${i+1}`),
  questions:[{id:'response',question:'What did you learn?',required:true}]
 }})).record
 assert.equal((await request(`/activities/${story.id}/submissions`,{token:kidOne.token,method:'POST',body:{answers:{response:'I learned to be brave.'}}})).status,403)
 assert.equal((await request(`/nextgen/activities/${story.id}/complete`,{token:parentOne.token,method:'POST',body:{}})).status,403)
 assert.deepEqual((await ok('/nextgen/progress?group=Children',{token:kidOne.token})).completed_activity_ids,[])
 assert.deepEqual((await ok('/nextgen/progress?group=Children',{token:parentOne.token})).completed_activity_ids,[])
 assert.equal((await request(`/nextgen/activities/${story.id}/complete`,{token:otherKid.token,method:'POST',body:{}})).status,403)
 await ok(`/nextgen/activities/${story.id}/complete`,{token:kidOne.token,method:'POST',body:{}})
 await ok(`/nextgen/activities/${story.id}/complete`,{token:kidOne.token,method:'POST',body:{}})
 assert.deepEqual((await ok('/nextgen/progress?group=Children',{token:kidOne.token})).completed_activity_ids,[story.id])
 const submission=(await ok(`/activities/${story.id}/submissions`,{token:kidOne.token,method:'POST',body:{answers:{response:'I learned to be brave.'}}})).submission
 const parentView=await ok('/nextgen/submissions?group=Children',{token:parentOne.token})
 assert.equal(parentView.submissions.length,1)
 assert.equal(parentView.submissions[0].child_id,childOne.record.id)
 assert.deepEqual((await ok('/nextgen/submissions?group=Children',{token:parentTwo.token})).submissions,[])
 assert.equal((await ok('/nextgen/submissions?group=Children',{token:teacherOne.token})).submissions[0].canReply,true)
 assert.equal((await request(`/nextgen/submissions/${submission.id}/reply`,{token:teacherTwo.token,method:'POST',body:{reply:'Keep going!'}})).status,404)
 await ok(`/nextgen/submissions/${submission.id}/reply`,{token:teacherOne.token,method:'POST',body:{reply:'Wonderful work!'}})
 const reviewedSubmission=(await ok('/nextgen/submissions?group=Children',{token:parentOne.token})).submissions[0]
 assert.equal(reviewedSubmission.teacher_reply,'Wonderful work!')
 assert.ok(reviewedSubmission.reviewed_at)
 assert.deepEqual(reviewedSubmission.questions,[{question:'What did you learn?',answer:'I learned to be brave.'}])
 assert.equal((await request(`/activities/${story.id}/submissions`,{token:parentOne.token,method:'POST',body:{answers:{response:'Parent response'}}})).status,403)
})
test('member: private prayers cannot be edited by another member',async()=>{
 const prayer=(await ok('/records/prayer_requests',{token:member.token,method:'POST',body:{title:'Private',description:'Private request'}})).record
 await ok(`/records/prayer_requests/${prayer.id}`,{token:member.token,method:'PUT',body:{status:'Approved',description:'Edited'}})
 assert.equal((await ok('/records/prayer_requests',{token:member.token})).records[0].status,'Pending')
 assert.equal((await ok('/records/prayer_requests',{token:other.token})).records.length,0)
 await ok('/activity-members',{token:owner.token,method:'POST',body:{name:'Second Member',email:'second@example.test',password}})
 const second=await ok('/auth/login',{method:'POST',body:{email:'second@example.test',password}})
 const sharedPrayer=(await ok('/records/prayer_requests',{token:member.token,method:'POST',body:{title:'Shared request',visibility:'Church members'}})).record
 const secondPrayers=(await ok('/records/prayer_requests',{token:second.token})).records
 assert.equal(secondPrayers.length,1)
 assert.equal(secondPrayers[0].id,sharedPrayer.id)
 assert.equal((await request(`/records/prayer_requests/${prayer.id}`,{token:second.token,method:'PUT',body:{title:'Changed'}})).status,404)
 assert.equal((await request(`/records/prayer_requests/${prayer.id}`,{token:second.token,method:'DELETE'})).status,404)
 const db=new DatabaseSync(path.join(data,'church-os.sqlite'));db.prepare('DELETE FROM users WHERE id=?').run(second.user.id);db.close()
 assert.equal((await request('/auth/me',{token:second.token})).status,401)
})
test('accountant: attendance works without exposing member records',async()=>{
 const db=new DatabaseSync(path.join(data,'church-os.sqlite'))
 const ownerHash=db.prepare('SELECT password_hash FROM users WHERE id=?').get(owner.user.id).password_hash
 db.prepare('INSERT INTO users VALUES (?,?,?,?,?,?,?)').run(randomUUID(),owner.user.tenant_id,'Accountant','accountant@example.test',ownerHash,'Accountant',new Date().toISOString())
 db.close()
 const accountant=await ok('/auth/login',{method:'POST',body:{email:'accountant@example.test',password}})
 await ok('/records/attendance',{token:owner.token,method:'POST',body:{title:'Service count',status:'12 Present',presentCount:12,absentCount:0}})
 assert.equal((await ok('/records/attendance',{token:accountant.token})).records.length,1)
 assert.equal((await request('/records/members',{token:accountant.token})).status,403)
 assert.equal((await request('/platform/tenants',{token:accountant.token})).status,403)
})
let care, leaderA, leaderB, careMessage, memberAlias
test('care: admin setup, two facilitators and metadata isolation',async()=>{
 for(const [name,email] of [['Facilitator A','facilitator-a@example.test'],['Facilitator B','facilitator-b@example.test']])await ok('/activity-members',{token:owner.token,method:'POST',body:{name,email,password}})
 leaderA=await ok('/auth/login',{method:'POST',body:{email:'facilitator-a@example.test',password}})
 leaderB=await ok('/auth/login',{method:'POST',body:{email:'facilitator-b@example.test',password}})
 const body={title:'Emotional support',topic:'Emotional wellbeing',description:'A supportive group',schedule:'Mon 6 PM UTC',status:'Active',leaderIds:[leaderA.user.id,leaderB.user.id]}
 assert.equal((await request('/care/groups',{token:member.token,method:'POST',body})).status,403)
 assert.equal((await request('/care/groups',{token:owner.token,method:'POST',body:{...body,leaderIds:[]}})).status,400)
 assert.equal((await request('/care/groups',{token:owner.token,method:'POST',body:{...body,leaderIds:[other.user.id]}})).status,400)
 care=(await ok('/care/groups',{token:owner.token,method:'POST',body})).id
 const memberList=await ok('/care/groups',{token:member.token})
 assert.equal(memberList.groups[0].leaderCount,2)
 assert.ok(!JSON.stringify(memberList).includes(leaderA.user.name));assert.ok(!JSON.stringify(memberList).includes(leaderA.user.id));assert.ok(!('leaders' in memberList.groups[0]))
 const customTopic='Parent support'
 const customGroup=await ok('/care/groups',{token:owner.token,method:'POST',body:{...body,title:'Parent group',topic:customTopic}})
 assert.equal((await ok('/care/groups',{token:member.token})).groups.find(g=>g.id===customGroup.id).topic,customTopic)
 assert.equal((await request('/care/leaders',{token:member.token})).status,403)
 assert.equal((await request('/records/care_groups',{token:member.token})).status,404)
 assert.equal((await request(`/care/${care}/messages`,{token:member.token,method:'POST',body:{message:'legacy'}})).status,404)
 assert.equal((await request(`/care/groups/${care}/messages`,{token:owner.token})).status,403)
 assert.equal((await request(`/care/groups/${care}/messages`,{token:owner.token,method:'POST',body:{message:'Not assigned',clientId:randomUUID()}})).status,403)
 assert.equal((await request(`/care/groups/${care}/messages`,{token:other.token})).status,404)
})
test('care: consent, pseudonymous join approval and private chat',async()=>{
 const route=`/care/groups/${care}`
 assert.equal((await request(route+'/join',{token:member.token,method:'POST',body:{consent:true}})).status,400)
 await ok(route+'/join',{token:member.token,method:'POST',body:{consent:true,adult:true}})
 assert.equal((await request(route+'/messages',{token:member.token})).status,403)
 assert.equal((await request(route+'/messages',{token:member.token,method:'POST',body:{message:'Not approved',clientId:randomUUID()}})).status,403)
 const people=await ok(route+'/participants',{token:leaderA.token});memberAlias=people.participants[0].alias
 assert.ok(!JSON.stringify(people).includes(member.user.id));assert.ok(!JSON.stringify(people).includes(member.user.name));assert.ok(!JSON.stringify(people).includes(member.user.email))
 assert.equal((await request(route+'/participants',{token:member.token,method:'PATCH',body:{alias:memberAlias,status:'Active'}})).status,403)
 await ok(route+'/participants',{token:leaderA.token,method:'PATCH',body:{alias:memberAlias,status:'Active'}})
 const body={message:'I would appreciate someone listening.',clientId:randomUUID()}
 careMessage=(await ok(route+'/messages',{token:member.token,method:'POST',body})).id
 assert.equal((await ok(route+'/messages',{token:member.token,method:'POST',body})).id,careMessage)
 const view=await ok(route+'/messages',{token:leaderB.token})
 assert.equal(view.messages.length,1);assert.equal(view.messages[0].alias,memberAlias)
 for(const secret of [member.user.id,member.user.name,member.user.email])assert.ok(!JSON.stringify(view).includes(secret))
 await ok(route+'/messages',{token:leaderA.token,method:'POST',body:{message:'Thank you for sharing. We can listen.',clientId:randomUUID()}})
 const chat=await ok(route+'/messages',{token:member.token});assert.equal(chat.messages[1].isLeader,true);assert.ok(!JSON.stringify(chat).includes('Facilitator A'))
 assert.equal((await request(route+'/messages',{token:member.token,method:'POST',body:{message:'x'.repeat(2001),clientId:randomUUID()}})).status,400)
 const concurrent=await Promise.all(Array.from({length:6},(_,i)=>ok(route+'/messages',{token:member.token,method:'POST',body:{message:`Note ${i}`,clientId:randomUUID()}})))
 assert.equal(new Set(concurrent.map(m=>m.id)).size,6)
 assert.equal((await ok(route+'/messages',{token:leaderA.token})).messages.length,8)
})
test('care: reporting, moderation, revocation and per-group aliases',async()=>{
 const route=`/care/groups/${care}`
 await ok(`${route}/messages/${careMessage}/report`,{token:leaderB.token,method:'POST',body:{reason:'Privacy concern'}})
 const reports=await ok(route+'/reports',{token:leaderA.token});assert.equal(reports.reports.length,1)
 assert.ok(!JSON.stringify(reports).includes(leaderB.user.id));assert.ok(!JSON.stringify(reports).includes(member.user.id))
 assert.equal((await request(route+'/reports',{token:member.token})).status,403)
 await ok(`${route}/messages/${careMessage}`,{token:leaderA.token,method:'DELETE'})
 assert.equal((await ok(route+'/reports',{token:leaderA.token})).reports.length,0)
 assert.equal((await ok(route+'/messages',{token:member.token})).messages[0].text,'Message removed')
 await ok(route+'/participants',{token:leaderA.token,method:'PATCH',body:{alias:memberAlias,status:'Blocked'}})
 assert.equal((await request(route+'/messages',{token:member.token})).status,403)
 assert.equal((await request(route+'/join',{token:member.token,method:'POST',body:{adult:true,consent:true}})).status,403)
 await ok(route+'/participants',{token:leaderA.token,method:'PATCH',body:{alias:memberAlias,status:'Active'}})
 const second=(await ok('/care/groups',{token:owner.token,method:'POST',body:{title:'Grief support',topic:'Grief & loss',description:'Support',schedule:'',status:'Active',leaderIds:[leaderA.user.id]}})).id
 const alias1=(await ok(route+'/messages',{token:leaderA.token})).alias
 const alias2=(await ok(`/care/groups/${second}/messages`,{token:leaderA.token})).alias
 assert.notEqual(alias1,alias2)
 await ok(`/care/groups/${care}`,{token:owner.token,method:'PUT',body:{title:'Emotional support',topic:'Emotional wellbeing',description:'Support',schedule:'',status:'Paused',leaderIds:[leaderB.user.id]}})
 assert.equal((await request(route+'/messages',{token:leaderA.token})).status,403)
 assert.equal((await request(route+'/messages',{token:member.token,method:'POST',body:{message:'Paused',clientId:randomUUID()}})).status,409)
 await ok(route+'/leave',{token:member.token,method:'POST'})
 assert.equal((await request(route+'/messages',{token:member.token})).status,403)
})
test('platform administrator: cross-church read-only access, pagination and audit trail',async()=>{
 platform=await ok('/auth/login',{method:'POST',body:{email:'PLATFORM@example.test',password:'Platform-test-password-123'}})
 assert.equal(platform.user.role,'Platform Administrator')
 assert.equal((await ok('/auth/me',{token:platform.token})).user.tenant_id,null)
 assert.equal((await request('/auth/login',{method:'POST',body:{email:'platform@example.test',password:'wrong-password'}})).status,401)
 assert.equal((await request('/auth/register',{method:'POST',body:{church:'Platform Copy',name:'Duplicate',email:'platform@example.test',password}})).status,409)

 const db=new DatabaseSync(path.join(data,'church-os.sqlite'))
 const timestamp=new Date().toISOString()
 db.prepare('INSERT INTO members VALUES (?,?,?,?,?,?,?)').run(randomUUID(),other.user.tenant_id,'Platform private member','Active',JSON.stringify({email:'private-member@example.test',emergency_contact:'Sensitive contact'}),timestamp,timestamp)
 const insertVisitor=db.prepare('INSERT INTO visitors VALUES (?,?,?,?,?,?,?)')
 for(let i=0;i<51;i++)insertVisitor.run(randomUUID(),other.user.tenant_id,`Platform visitor ${i}`,'New Visitor','{}',timestamp,timestamp)
 db.close()

 const directory=await ok('/platform/tenants',{token:platform.token})
 assert.equal(directory.churches.length,2)
 assert.ok(directory.sources.some(source=>source.id==='care_messages'))
 for(const source of directory.sources){
  const page=await ok(`/platform/tenants/${other.user.tenant_id}/data/${source.id}`,{token:platform.token})
  assert.equal(page.source,source.id)
 }
 const memberData=await ok(`/platform/tenants/${other.user.tenant_id}/data/members`,{token:platform.token})
 assert.equal(memberData.records[0].emergency_contact,'Sensitive contact')
 assert.ok(!JSON.stringify(memberData).includes('password_hash'))
 const firstPage=await ok(`/platform/tenants/${other.user.tenant_id}/data/visitors?page=1`,{token:platform.token})
 const secondPage=await ok(`/platform/tenants/${other.user.tenant_id}/data/visitors?page=2`,{token:platform.token})
 assert.equal(firstPage.total,51)
 assert.equal(firstPage.records.length,50)
 assert.equal(secondPage.records.length,1)

 assert.equal((await request('/platform/tenants',{token:owner.token})).status,403)
 assert.equal((await request('/platform/tenants',{token:member.token})).status,403)
 assert.equal((await request('/records/members',{token:platform.token})).status,403)
 assert.equal((await request('/records/members',{token:platform.token,method:'POST',body:{title:'No writes'}})).status,403)
 assert.equal((await request(`/platform/tenants/${randomUUID()}/data/members`,{token:platform.token})).status,404)
 const auditDb=new DatabaseSync(path.join(data,'church-os.sqlite'))
 assert.ok(auditDb.prepare('SELECT COUNT(*) AS n FROM platform_audit_logs WHERE platform_admin_id=? AND tenant_id=?').get(platform.user.id,other.user.tenant_id).n>=3)
 auditDb.close()
})
test('platform administrator: private care data is visible only through audited read view',async()=>{
 const response=await ok(`/platform/tenants/${owner.user.tenant_id}/data/care_messages`,{token:platform.token})
 assert.ok(response.records.some(row=>row.message==='Thank you for sharing. We can listen.'))
 assert.ok(response.records.every(row=>!('email' in row)&&!('user_id' in row)))
 const db=new DatabaseSync(path.join(data,'church-os.sqlite'))
 assert.ok(db.prepare("SELECT 1 FROM platform_audit_logs WHERE platform_admin_id=? AND tenant_id=? AND source='care_messages'").get(platform.user.id,owner.user.tenant_id))
 db.close()
})
test('production: static entry, deep link, security headers, JSON 404 and rate limit',async()=>{
 for(const route of ['/','/admin','/platform-admin','/c/grace-hope-church']){const r=await fetch(base+route);assert.equal(r.status,200);assert.match(await r.text(),/<div id="root">/);const csp=r.headers.get('content-security-policy');assert.ok(csp);assert.ok(csp.includes('https://fonts.googleapis.com'));assert.ok(csp.includes('https://fonts.gstatic.com'))}
 assert.equal((await request('/missing')).status,404)
 assert.equal((await fetch(base+'/missing.js')).status,404)
 await ok('/auth/logout',{token:other.token,method:'POST'})
 assert.equal((await request('/auth/me',{token:other.token})).status,401)
 let status;for(let i=0;i<65;i++)status=(await request('/auth/login',{method:'POST',body:{email:'nobody@example.test',password}})).status
 assert.equal(status,429)
})
test('PWA: manifest and service worker are served',async()=>{
 const manifest=await fetch(base+'/manifest.webmanifest');assert.equal(manifest.status,200)
 const body=await manifest.json();assert.equal(body.start_url,'/');assert.deepEqual(body.icons.map(icon=>icon.sizes),['192x192','512x512'])
 for(const icon of body.icons)assert.equal((await fetch(base+icon.src)).status,200)
 assert.equal((await fetch(base+'/sw.js')).status,200)
})
