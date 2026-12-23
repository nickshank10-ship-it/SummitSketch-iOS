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
 photos[0]='image';plane=true
 if(!tracePanel(false).includes('Reference height'))throw Error('No calibration control')
 if(tracePanel(true).includes('Reference height'))throw Error('Satellite mode leaked calibration')
`,context)
console.log(checks+' projection checks and 2 interface checks passed')
