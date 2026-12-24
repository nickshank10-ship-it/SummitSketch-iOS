const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm')
const source=fs.readFileSync('App/index.html','utf8').split('<script>')[1].split('</script>')[0]
const messages=[]
const ctx=vm.createContext({window:{webkit:{messageHandlers:{field:{postMessage:x=>messages.push(x)}}}}})
vm.runInContext(source.replace('\nstart()',''),ctx)
let cases=0
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-7*Math.max(1,b),a+' != '+b)
for(const hip of [false,true])for(const [w,d] of [[46,30],[30,30],[30.015,30],[11.25,7.875],[120,18],[94.12,47.63]])for(const p of [.5,4,6,12,24,36])for(const o of [0,.5,1.75]){
 const model={w,d,h:14,o,p,hip,open:0,waste:10}
 const {planes,edges}=ctx.roofSchedule(model),W=w+2*o,D=d+2*o,slant=Math.hypot(D/2,D*p/24)
 const {v,roof}=ctx.geometry(model)
 const pyramid=hip&&w===d
 assert.equal(planes.length,hip?4:2)
 assert.equal(edges.length,hip?(pyramid?8:9):7)
 assert.equal(edges.filter(e=>e.type==='ridge').length,pyramid?0:1)
 for(const face of roof){
  assert.equal(new Set(face.map(k=>v[k].join(','))).size,face.length)
  assert.ok(face.every(k=>v[k].length===3))
 }
 for(const e of edges){
  assert.ok(e.lengthFt>0)
  if(e.type==='hip')close(e.lengthFt,Math.hypot(D/2,slant))
  if(e.type==='rake')close(e.lengthFt,slant)
  if(e.type==='ridge')close(e.lengthFt,hip?w-d:W)
 }
 for(const f of planes){
  const basis=hip?(f.id>2?D/2:W-D/2):W
  close(f.areaSqFt,basis*slant)
  close(f.planSqFt,basis*D/2)
  close(f.squares,basis*slant/100)
 }
 const markup=ctx.roofPlan(model)
 assert.equal(markup.match(/<polygon/g).length,planes.length)
 assert.ok(!/undefined|NaN|Infinity/.test(markup))
 if(o===1.75&&p===6&&w===46&&process.env.SVG_DIR)
  fs.writeFileSync(process.env.SVG_DIR+'/'+(hip?'hip':'gable')+'.svg',markup.match(/<svg.*?<\/svg>/)[0].replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" '))
 cases++
}
assert.throws(()=>ctx.roofSchedule({w:0}),/Complete dimensions/)
vm.runInContext('job.w=job.d=32;job.hip=true;exportIt(3);exportIt(1)',ctx)
const data=JSON.parse(messages[0].text)
assert.equal(data.roofSchedule.planes.length,4)
assert.equal(data.mesh.v.length,13)
assert.equal(data.quantities.ridge,0)
assert.equal(messages[1].text.split('\n').filter(line=>line.startsWith('f ')&&line.split(' ').length===4).length,4)
console.log(cases+' roof cases passed with JSON and OBJ export checks')
