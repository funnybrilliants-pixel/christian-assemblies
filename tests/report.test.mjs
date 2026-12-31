import {test} from 'node:test'
import assert from 'node:assert/strict'
import {exportLearningJournalHtml, exportRowsHtml} from '../src/report.js'

test('report exports escape record text and document titles',()=>{
 const html=exportRowsHtml('<script>bad</script>',[{title:'<img src=x onerror=alert(1)>',status:'<b>Active</b>',description:'A & B',members:[{title:'<iframe>'}]}],'<svg onload=alert(1)>')
 assert.ok(!html.includes('<script>'));assert.ok(!html.includes('<img'));assert.ok(!html.includes('<svg'));assert.ok(!html.includes('<iframe>'))
 assert.ok(html.includes('&lt;script&gt;'));assert.ok(html.includes('A &amp; B'))
 assert.doesNotThrow(()=>exportRowsHtml('Members',[{title:'Example',members:'unexpected shape'}]))
})

test('learning journal export includes review dates and feedback safely',()=>{
 const html=exportLearningJournalHtml('Kids','Ava',[{
  activity_title:'The Good Shepherd',submitted_date:'Dec 31, 2026',reviewed_date:'Jan 1, 2027',
  status_label:'Reply received',questions:[{question:'What did you learn?',answer:'To <help> others.'}],
  teacher_reply:'Wonderful work!'
 }],'Grace Church')
 assert.ok(html.includes('The Good Shepherd'))
 assert.ok(html.includes('Dec 31, 2026'))
 assert.ok(html.includes('Jan 1, 2027'))
 assert.ok(html.includes('Wonderful work!'))
 assert.ok(html.includes('&lt;help&gt;'))
 assert.ok(!html.includes('<help>'))
})
