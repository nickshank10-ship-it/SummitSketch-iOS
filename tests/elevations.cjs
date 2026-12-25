const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm')
const js=fs.readFileSync('App/index.html','utf8').split('<script>')[1].split('</script>')[0]
const output=[],status={},dropdown={value:''}
const ctx=vm.createContext({window:{webkit:{messageHandlers:{field:{postMessage:x=>output.push(x)}}}},document:{getElementById:id=>id==='deductWall'?dropdown:status}})
vm.runInContext(js.replace('\nstart()',''),ctx)
const close=(x,y)=>assert.ok(Math.abs(x-y)<1e-7,x+' vs '+y)
const base={w:46,d:30,h:10,p:6,o:1,waste:10,hip:false,open:135,log:[]}
const {elevationSchedule:measure,allocateOpening:move,setDeduction:set,calc}=ctx
const legacy=structuredClone(base)
assert.equal(measure(legacy).unassignedSqFt,135)
assert.ok(measure(legacy).walls.every(w=>w.netSqFt===null))
assert.equal(measure(legacy).netSqFt,1610)
assert.equal(move(legacy,2,136),false)
assert.equal(move(legacy,3,-1),false)
assert.equal(move(legacy,4,20),false)
assert.equal(move(legacy,0,50),true)
assert.equal(measure(legacy).unassignedSqFt,85)
assert.equal(move(legacy,1,85),true)
assert.equal(measure(legacy).walls[0].netSqFt,410)
assert.equal(measure(legacy).walls[1].netSqFt,327.5)
assert.equal(measure(legacy).netSqFt,1610)
assert.equal(legacy.open,135)
assert.equal(set(legacy,1,0),true)
assert.equal(set(legacy,3,85),true)
assert.equal(legacy.open,135)
assert.equal(set(legacy,1,413),true)
assert.equal(calc(legacy).valid,false)
assert.match(measure(legacy).error,/Right/)
assert.equal(set(legacy,1,NaN),false)
assert.equal(set(legacy,1,-3),false)
let count=0
for(const hip of [true,false])for(const d of [12,24,32.875,46])for(const p of [2,4,6,9,12,18])for(const o of [0,1,2]){
 const model={...base,hip,d,p,o,open:0}
 ;[11.24,5.65,0,22.37].forEach((v,i)=>set(model,i,v))
 const s=measure(model),m=calc(model)
 assert.equal(m.valid,true)
 assert.equal(s.unassignedSqFt,0)
 close(s.walls.reduce((sum,f)=>sum+f.netSqFt,0),m.net)
 close(m.net,2*(d+46)*10+(hip?0:d*d*p/24)-39.26)
 for(const f of s.walls){
  const area=f.profile.reduce((sum,[x,y],i,a)=>{
   const [u,v]=a[(i+1)%a.length];return sum+(x*v-y*u)/2
  },0)
  close(area,f.grossSqFt)
 }
 const report=ctx.wallReport(model)
 assert.equal(report.match(/<svg/g).length,4)
 assert.doesNotMatch(report,/NaN|undefined|Net pending/)
 count++
}
ctx.sample={...base,open:0}
vm.runInContext("job=sample;render=()=>{};tab=1;selected=1;target='open';reference=10;points=[[0,0],[100,0],[0,0],[30,0],[30,70]];applyTrace()",ctx)
assert.equal(ctx.sample.open,0)
assert.match(status.textContent,/Choose the elevation/)
dropdown.value='2'
vm.runInContext('applyTrace();exportIt(3)',ctx)
const data=JSON.parse(output[0].text)
assert.equal(data.elevations.walls[2].openingsSqFt,21)
assert.equal(data.elevations.netSqFt,1724)
assert.equal(data.elevations.walls[2].netSqFt,439)
console.log(count+' building cases passed plus legacy allocation, tracing, validation and JSON checks')
assert.deepEqual(data.job.openingItems,[{wall:'Rear',view:'Front right',edgesFt:[3,7],areaSqFt:21,corrected:false}])
const sample=ctx.sample
assert.equal(ctx.setManualArea(sample,2,4.25),true)
assert.equal(ctx.setManualArea(sample,2,-1),false)
assert.equal(ctx.setManualArea(sample,4,17),true)
assert.equal(move(sample,2,5),true)
vm.runInContext("plane=true;reference=10;refHeight=10;selected=4;points=[[0,0],[100,0],[100,100],[0,100],[10,10],[30,10],[30,50]];applyTrace()",ctx)
close(sample.open,50.25)
close(ctx.tracedArea(sample,2),29)
assert.match(ctx.openingEditor(sample),/Rear openings [^>]*value="9.25"/)
const printed=ctx.wallReport(sample)
assert.match(printed,/2.00 × 4.00 ft · 8.00 ft²/)
assert.match(printed,/Perspective corrected/)
assert.doesNotMatch(printed,/Remove deduction/)
const restored=JSON.parse(JSON.stringify(sample))
assert.equal(ctx.removeOpening(restored,0),true)
assert.equal(ctx.removeOpening(restored,1),false)
close(restored.open,29.25)
close(measure(restored).unassignedSqFt,12)
assert.doesNotMatch(ctx.wallReport(restored),/Front right/)
assert.equal(ctx.removeOpening(restored,0),true)
close(restored.open,21.25)
close(restored.byWall[2],9.25)
close(measure(restored).netSqFt,1723.75)
assert.equal(ctx.openingList(restored,true),'')
console.log('Opening itemization, manual edits, allocation, restore and removal passed')
ctx.sample=restored
dropdown.value='2'
const before=JSON.stringify(restored)
vm.runInContext("job=sample;plane=false;reference=100;points=[[0,0],[100,0],[0,0],[30,0],[30,70]];applyTrace()",ctx)
assert.match(status.textContent,/exceeds the remaining rear wall area/)
assert.equal(JSON.stringify(restored),before)
