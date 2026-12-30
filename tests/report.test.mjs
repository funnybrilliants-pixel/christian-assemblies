import {test} from 'node:test'
import assert from 'node:assert/strict'
import {exportRowsHtml} from '../src/report.js'

test('report exports escape record text and document titles',()=>{
 const html=exportRowsHtml('<script>bad</script>',[{title:'<img src=x onerror=alert(1)>',status:'<b>Active</b>',description:'A & B',members:[{title:'<iframe>'}]}],'<svg onload=alert(1)>')
 assert.ok(!html.includes('<script>'));assert.ok(!html.includes('<img'));assert.ok(!html.includes('<svg'));assert.ok(!html.includes('<iframe>'))
 assert.ok(html.includes('&lt;script&gt;'));assert.ok(html.includes('A &amp; B'))
 assert.doesNotThrow(()=>exportRowsHtml('Members',[{title:'Example',members:'unexpected shape'}]))
})
