const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const source=fs.readFileSync('App/index.html','utf8').split('<script>')[1].split('</script>')[0]
const out=[],status={},canvas={width:1920,height:1080}
const ctx=vm.createContext({window:{webkit:{messageHandlers:{field:{postMessage:x=>out.push(x)}}}},document:{getElementById:id=>id==='trace'?canvas:status}})
vm.runInContext(source.replace('\nstart()',''),ctx)
const {measureOutline:measure,compareOutline:check,rememberOutline:keep}=ctx
const base={w:46,d:30,h:10,p:6,o:1,waste:10,open:0,hip:false,log:[],source:'A <B> & Co'}
const rect=(w=48,d=32)=>[[0,0],[100,0],[0,0],[w*10,0],[w*10,d*10],[0,d*10]]
const compare=(w,d)=>{
 const m={...base}
 keep(m,rect(w,d),10,canvas)
 return check(m)
}
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' vs '+b)
let cases=0
for(let deg=0;deg<360;deg+=5)for(const flip of [-1,1])for(const scale of [.5,1,1.5]){
 const angle=deg*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle)
 const pts=rect().map(([x,y])=>[800+scale*(c*x-s*y),850+flip*scale*(s*x+c*y)])
 const m=measure(pts,10)
 close(m.widthFt,48);close(m.depthFt,32);close(m.areaSqFt,1536)
 const model={...base};keep(model,pts,10,canvas)
 assert.equal(check(model).status,'within')
 cases++
}
assert.equal(compare(48*1.05,32).status,'within')
assert.equal(compare(48*.95,32).status,'within')
assert.equal(compare(48*1.0501,32).status,'review')
const cumulative=compare(48*1.04,32*1.04)
assert.equal(cumulative.status,'review')
close(cumulative.planArea.percent,8.16)
assert.equal(compare(48*.96,32*.96).status,'review')
assert.equal(compare(48*.9,32/.9).status,'review')
assert.equal(compare(32,48).possibleAxisSwap,true)
const uneven=rect(51,32);uneven[4][0]=490
const model={...base};keep(model,uneven,10,canvas)
assert.ok(check(model).width.percent<5)
assert.equal(check(model).status,'review')
const unevenEdges=check(model).edges
assert.equal(unevenEdges[0].status,'review')
assert.equal(unevenEdges[2].status,'precision')
close(unevenEdges[0].percent,6.25)
assert.equal(unevenEdges[2].label,'Rear edge')
ctx.model=model
vm.runInContext('job=model',ctx)
assert.match(ctx.satellite(),/Front edge[^<]+<br><b>[^<]+Outside 5%/)
assert.match(ctx.satellite(),/Rear edge[^<]+<br><b>[^<]+Check tap precision/)
for(const bad of [rect().slice(0,5),rect(1,32),rect(48,2),rect(Infinity,32),[...rect().slice(0,4),[0,320],[480,320]], [...rect().slice(0,5),[140,320]], [...rect().slice(0,4),[540,320],[60,320]], [...rect().slice(0,5),[480,320]],[[0,0],[2,0],...rect().slice(2)]])
 assert.ok(measure(bad,10).error)
for(const bad of [0,-1,NaN,Infinity])assert.ok(measure(rect(),bad).error)
assert.equal(check(base).status,'pending')
assert.equal(check({...base,sat:[48,32]}).status,'retrace')
ctx.pts=rect();ctx.model={...base}
vm.runInContext("job=model;points=pts;tab=2;reference=10;render=()=>{};applyTrace();exportIt(3)",ctx)
const data=JSON.parse(out[0].text)
assert.equal(data.satelliteComparison.status,'within')
assert.equal(data.satelliteComparison.edges.length,4)
assert.equal(data.satelliteComparison.edges[1].field,32)
assert.equal(data.satelliteComparison.edges[2].field,48)
assert.deepEqual(data.satelliteComparison.edges[0].bounds,data.satelliteComparison.sensitivity.edgesFt[0])
assert.equal(data.job.satelliteTrace.points.length,6)
assert.deepEqual(data.job.satelliteTrace.imagePixels,[1920,1080])
close(data.satelliteComparison.planArea.aerial,1536)
assert.match(ctx.satellite(),/A &lt;B> &amp; Co/)
vm.runInContext("points.pop()",ctx)
assert.equal(ctx.model.satelliteTrace.points.length,6)
vm.runInContext("clearScale();loadSavedOutline();if(points.length!==6||reference!==10)throw Error('Restore failed')",ctx)
ctx.model.w=55
assert.equal(check(ctx.model).status,'review')
ctx.model.w=0
assert.equal(check(ctx.model).status,'incomplete')
for(const updates of [{p:0},{h:0},{open:999999},{hip:true,p:0,h:0}]){
 const plan={...base,...updates}
 keep(plan,rect(),10,canvas)
 assert.equal(ctx.calc(plan).valid,false)
 assert.equal(check(plan).status,'within')
 close(check(plan).planArea.field,1536)
}
for(const updates of [{w:0},{d:-1},{o:-1},{o:undefined},{d:Infinity},{w:'46'},{w:1e308,d:1e308}]){
 const invalid={...base,...updates}
 keep(invalid,rect(),10,canvas)
 assert.equal(check(invalid).status,'incomplete')
}
ctx.clearOutline(ctx.model)
assert.equal(check(ctx.model).status,'pending')
assert.equal(ctx.model.source,'')
console.log(cases+' rotated and scaled perimeter cases passed plus discrepancy, invalid trace, persistence and export checks')

assert.equal(data.satelliteComparison.sensitivity.allInside,false)
assert.equal(data.satelliteComparison.sensitivity.scaleBarPixels,100)
const detailed={...base}
const longer=rect()
longer[1]=[400,0]
keep(detailed,longer,40,canvas)
assert.equal(check(detailed).sensitivity.allInside,true)
ctx.model=detailed
vm.runInContext('job=model',ctx)
assert.match(ctx.satellite(),/All edge and area bounds stay within/)
keep(detailed,rect(),10,canvas)
assert.match(ctx.satellite(),/Review trace precision/)
let seed=27
const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
let tested=0
for(const original of [rect(),longer,uneven]){
 const ref=original===longer?40:10
 keep(detailed,original,ref,canvas)
 const bounds=check(detailed).sensitivity
 for(let n=0;n<500;n++){
  const perturbed=original.map(([x,y])=>{
   const angle=2*Math.PI*random()
   return [x+2*Math.cos(angle),y+2*Math.sin(angle)]
  })
  const m=measure(perturbed,ref)
  if(m.error)continue
  function inside(v,b){assert.ok(v>=b.min-1e-8&&v<=b.max+1e-8)}
  inside(m.areaSqFt,bounds.planSqFt)
  m.edgeFt.forEach((v,i)=>inside(v,bounds.edgesFt[i]))
  tested++
 }
}
assert.ok(tested>=1000)
console.log(tested+' accepted perturbed outlines stayed inside all five sensitivity bounds')
