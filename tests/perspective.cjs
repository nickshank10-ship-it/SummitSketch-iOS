const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm')
const source=fs.readFileSync('App/index.html','utf8').split('<script>')[1].split('</script>')[0]
const context=vm.createContext({window:{}})
vm.runInContext(source.replace('\nstart()',''),context)
const {wallTrace}=context
const rect=[[0,0],[8,0],[8,6],[0,6]]
let checks=0
function close(actual,expected){
 assert.ok(Math.abs(actual-expected)<1e-7,actual+' vs '+expected);checks++
}
for(let i=-10;i<=10;i++){
 const camera=([x,y])=>{
  const z=1+i*.002*x+.006*y
  return [800+(37*x+2*y)/z,480+(1.5*x+36*y)/z]
 }
 const test=(pts,mode)=>wallTrace([...rect,...pts].map(camera),8,6,mode)
 close(test([[-6,1],[18,1]],'w'),24)
 close(test([[6,-3],[6,9]],'h'),12)
 close(test([[2,2],[5,2],[5,7]],'open'),15)
 close(test([[-6,0],[18,0],[6,-6]],'p'),6)
 for(const [pts,mode] of [
  [[[2,2],[5,2],[8,7]],'open'],
  [[[-6,0],[18,0],[2,-6]],'p'],
  [[[-6,0],[18,0],[6,6]],'p'],
  [[[0,0],[100,0]],'w'],
  [[[1,1],[1,1]],'h']
 ]){assert.equal(test(pts,mode),undefined);checks++}
}
const pts=[[0,0],[100,0],[100,100],[0,100],[0,0],[50,0]]
for(const bad of [pts.slice(0,5),pts.map(([x,y])=>[x*.1,y*.1]),[pts[0],pts[2],pts[1],...pts.slice(3)],[[NaN,1],...pts.slice(1)]]){
 assert.equal(wallTrace(bad,8,6,'w'),undefined);checks++
}
assert.equal(wallTrace(pts,0,6,'w'),undefined);checks++
vm.runInContext(`
 photos[0]='data:image/jpeg;base64,fixture'; photos[8]=photos[0]; plane=true
 if(!tracePanel(false).includes('Reference height'))throw Error('No calibration control')
 selected=8
 if(!tracePanel(true).includes('scale bar')||tracePanel(true).includes('Reference height'))throw Error('Satellite mode leaked calibration')
`,context)
console.log(checks+' projection checks and 2 interface checks passed')
const pitch=pts=>context.readTrace(pts,0,'p')
let pitches=0
for(const deg of [-5,-2,0,2,5])for(const span of [240,480,960])for(const rise of [1,3,6,9,12,18,36]){
 const rad=deg*Math.PI/180
 const image=(x,y)=>[1200+Math.cos(rad)*x-Math.sin(rad)*y,1800+Math.sin(rad)*x+Math.cos(rad)*y]
 const a=image(0,0),b=image(span,0),top=image(span/2,-rise*span/24)
 for(const pts of [[a,b,top],[b,a,top]]){
  // A low gable can appear lower than one eave under camera roll.
  if(top[1]>=Math.min(a[1],b[1]))assert.equal(pitch(pts),undefined)
  else close(pitch(pts),rise)
  pitches++
 }
}
for(const bad of [
 [[0,0],[40,0],[20,10]],[[0,100],[200,100],[50,50]],
 [[0,0],[100,30],[50,-20]],[[0,100],[30,100],[15,80]],
 [[0,100],[200,100],[100,94]],[[0,200],[100,200],[50,0]],
 [[0,100],[100,100],[50,NaN]],[[0,100],[100,100]]
])assert.equal(pitch(bad),undefined)
context.document={getElementById:()=>({})}
vm.runInContext(`
 render=()=>{};tab=1;plane=false;target='p';selected=0
 points=[[0,100],[200,100],[100,25]];applyTrace()
 if(job.p!==9||job.pitchTraces.length!==1)throw Error('Valid pitch lost')
 points=[[0,100],[200,100],[100,150]];applyTrace()
 if(job.p!==9||job.pitchTraces.length!==1)throw Error('Invalid pitch accepted')
 change('hip',true)
 if(job.p!==0||job.ground.p||tracePanel(false).includes('Pitch from gable end'))throw Error('Stale hip pitch')
 target='p';points=[[0,100],[200,100],[100,25]];applyTrace()
 if(job.p!==0)throw Error('Gable pitch applied to hip')
`,context)
console.log(pitches+' gable rotation and order cases plus 8 invalid traces and roof change passed')
vm.runInContext(`
 change('hip',false);target='p';points=[[0,100],[200,100],[100,25]];applyTrace()
 change('p',7);change('hip',true)
 if(job.p!==7||job.ground.p)throw Error('Manual pitch lost')
`,context)
