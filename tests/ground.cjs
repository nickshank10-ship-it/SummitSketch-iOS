const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const src=fs.readFileSync('App/index.html','utf8').split('<script>')[1].split('</script>')[0]
const status={},sent=[]
const ctx=vm.createContext({window:{webkit:{messageHandlers:{field:{postMessage:m=>sent.push(m)}}}},document:{getElementById:id=>id==='trace'?{width:1600,height:900}:status}})
const run=s=>vm.runInContext(s,ctx)
run(src.replace('\nstart()',''))
run("const originalRender=render;render=()=>{};photos={0:'data:image/jpeg;base64,front',4:'data:image/jpeg;base64,back'};reference=10")
function trace(slot,length){
 run('selected='+slot+';points=[[0,0],[100,0],[0,0],['+length*10+',0]];applyTrace()')
}
run("chooseReference(2)")
assert.equal(run("reference"),3)
assert.equal(run("referencePreset"),"Door slab · 36 in")
run("enterReference(10)")
assert.equal(run("referencePreset"),"")
trace(0,40)
trace(4,48)
assert.equal(run('job.w'),40)
assert.match(status.textContent,/unchanged/)
assert.match(run('groundPanel(job,photos)'),/Conflicting traces/)
run('exportIt(3)')
const report=JSON.parse(sent[0].text)
const result=report.groundComparison[0]
const {tracedAt,...traceEvidence}=report.job.straightTraces[1]
assert.equal(new Date(tracedAt).toISOString(),tracedAt)
assert.deepEqual(traceEvidence,{
 imagePixels:[1600,900],
 view:'Rear',target:'w',referenceFt:10,points:[[0,0],[100,0],[0,0],[480,0]],value:48
})
assert.equal(result.spreadPercent,20)
assert.equal(result.current,40)
assert.equal(result.readings.length,2)
trace(4,42)
assert.equal(run('job.w'),42)
assert.match(run('groundPanel(job,photos)'),/Within 5%/)
run("change('w',32)")
assert.match(run('groundPanel(job,photos)'),/Model differs/)
run("replacePhoto(4,'data:image/jpeg;base64,new')")
assert.equal(run('groundChecks(job,photos)[0].readings.length'),1)
trace(4,44)
assert.equal(run('job.w'),32)
run("replacePhoto(4,'data:image/jpeg;base64,front')")
trace(4,40)
assert.equal(run('groundChecks(job,photos)[0].readings.length'),1)
for(const key of ['w','d','h','p']){
 for(const delta of [0,.049,.05,.051,.2]){
  for(const reverse of [false,true]){
   const values=[10,10+10*delta]
   if(reverse)values.reverse()
   const model={[key]:10,ground:{[key]:{0:values[0],4:values[1],8:200}}}
   const c=ctx.groundChecks(model,{0:'data:image/jpeg;base64,a',4:'data:image/jpeg;base64,b',8:'data:image/jpeg;base64,satellite'})[0]
   assert.equal(c.conflict,delta>.05)
   assert.equal(c.readings.length,2)
  }
 }
}
console.log('40 cross-view cases plus conflict hold, retrace, manual edit, image replacement, duplicate exclusion and JSON passed')
const page={}
const nav={children:[],appendChild(button){this.children.push(button)}}
ctx.document={
 getElementById:id=>id==='page'?page:null,
 querySelector:()=>nav,
 createElement:()=>({classList:{toggle(){}},addEventListener(){},setAttribute(){},removeAttribute(){}})
}
run("render=originalRender")
run("tab=3;photos={0:'data:image/jpeg;base64,a',4:'data:image/jpeg;base64,b'};job.ground={w:{0:40,4:48}};render()")
assert.match(page.innerHTML,/Conflicting traces/)
assert.match(page.innerHTML,/Front 40 ft · Rear 48 ft/)

run("photos={0:'data:image/jpeg;base64,front',4:'data:image/jpeg;base64,rear',9:'data:image/jpeg;base64,extra'};render()")
assert.match(page.innerHTML,/Ground photo coverage · 2\/8 elevations/)
assert.match(page.innerHTML,/Still needed · Front right/)
assert.match(page.innerHTML,/Unique extra photos · 1/)

run("photos[4]={};render()")
assert.match(page.innerHTML,/One photo · trace another view/)
assert.doesNotMatch(page.innerHTML,/Conflicting traces/)
