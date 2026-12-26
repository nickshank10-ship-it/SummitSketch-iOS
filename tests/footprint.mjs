import fs from 'node:fs'
import vm from 'node:vm'
import assert from 'node:assert/strict'
import {nativeSketch} from './converter-reader.mts'
const sent=[]
const ctx=vm.createContext({window:{webkit:{messageHandlers:{field:{postMessage:m=>sent.push(m)}}}}})
const source=fs.readFileSync('App/index.html','utf8').split('<script>')[1].split('</script>')[0]
vm.runInContext(source.replace('\nstart()',''),ctx)
const close=(a,b,tolerance=.005001)=>assert.ok(Math.abs(a-b)<=tolerance,a+' vs '+b)
let count=0
for(const w of [1,13.75,21.3333,46,100.987])for(const d of [1,12.54,30,62.8125])for(const h of [1,8.3,10,15.125,25.3125]){
 const xml=ctx.sketch({w,d,h})
 const result=nativeSketch(xml)
 assert.equal(result.units.status,'verified')
 assert.equal(result.rooms.length,1)
 assert.equal(result.wallSegs.length,4)
 assert.equal(result.roofs,0)
 assert.equal(result.openings.length,0)
 const room=result.rooms[0]
 assert.equal(room.key,'GRP1')
 assert.equal(room.closed,true)
 assert.deepEqual(room.problems,[])
 assert.equal(room.ceilingFt,h)
 assert.equal(room.points.length,4)
 close(room.centerlineSf,w*d,.00501+(w+d+1)/3048)
 const pf=2*(w+d)
 for(const [key,expected] of Object.entries({F:w*d,C:w*d,PF:pf,PC:pf,W:pf*h,V:w*d*h}))close(room.dims[key],expected)
 count++
}
const xml=ctx.sketch({w:46,d:30,h:10})
assert.ok(nativeSketch(xml.replace(/<GROUP .*<\/GROUP>/,'')).rooms[0].problems.includes('linked group GRP1 not found'))
assert.ok(nativeSketch(xml.replace('wallIDs="7 8 9 10"','wallIDs="7 8 9 11"')).rooms[0].problems.length)
assert.equal(nativeSketch(xml.replace('wallHeight="15240"','wallHeight="100"')).units.status,'unsupported')
for(const n of [NaN,Infinity,0,-1,'x',null])assert.throws(()=>ctx.sketch({w:n,d:30,h:10}))
vm.runInContext('exportIt(2)',ctx)
assert.equal(sent[0].action,'xml')
assert.equal(sent[0].text,xml)
console.log(count+' synthetic footprints read successfully by the converter reader. Invalid group, units and wall links detected.')

// A tiny width may pass the area check while rounding its wall length by 25%.
for(const pair of [[.8/1524,30],[30,.8/1524]])
 assert.throws(()=>ctx.sketch({w:pair[0],d:pair[1],h:10}),/width or depth/)

const exportStatus={}
ctx.document={getElementById:id=>id==='exportStatus'?exportStatus:null}
vm.runInContext('job.w=.8/1524;exportIt(2)',ctx)
assert.match(exportStatus.textContent,/width or depth/)
assert.equal(sent.length,1)
vm.runInContext('job.w=46;exportIt(2)',ctx)
assert.equal(exportStatus.textContent,'')
assert.equal(sent.length,2)
