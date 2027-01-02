const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const src=fs.readFileSync('App/index.html','utf8').split('<script>')[1].split('</script>')[0]
const sent=[],status={}
const ctx=vm.createContext({window:{webkit:{messageHandlers:{field:{postMessage:m=>sent.push(m)}}}},document:{getElementById:()=>status}})
vm.runInContext(src.replace('\nstart()',''),ctx)
const data=n=>'data:image/jpeg;base64,'+n
const inputs=Object.fromEntries(Array.from({length:8},(_,i)=>[i,data(i)]))
inputs[8]=data('satellite')
inputs[9]=inputs[2]
inputs[10]=data('extra')
inputs[11]=inputs[10]
const c=ctx.coverage(inputs)
assert.equal(c.count,8)
assert.equal(c.skipped,2)
assert.equal(c.extras,1)
assert.equal(c.frames.length,9)
ctx.input=inputs
vm.runInContext('photos=input;mesh()',ctx)
assert.equal(sent.length,0)
assert.match(status.textContent,/Add 7 more unique overlapping photos/)
for(let i=0;i<7;i++)inputs[13+i]=data('overlap'+i)
ctx.mesh()
const {token,count}=sent[0]
assert.equal(count,16)
assert.deepEqual(Object.keys(sent[0]).sort(),['action','count','token'])
assert.equal(ctx.meshFrame('stale',0),null)
assert.equal(ctx.meshFrame(token,1),null)
ctx.meshFinished('stale')
ctx.resetJob()
assert.match(status.textContent,/Wait for reconstruction/)
ctx.mesh()
assert.equal(sent.length,1)
assert.deepEqual(Array.from({length:count},(_,i)=>ctx.meshFrame(token,String(i))),['0','1','2','3','4','5','6','7','extra',...Array.from({length:7},(_,i)=>'overlap'+i)])
assert.equal(ctx.meshFrame(token,16),null)
ctx.meshFinished(token)
delete inputs[2]
inputs[6]=inputs[0]
vm.runInContext('mesh()',ctx)
assert.equal(sent.length,1)
assert.match(status.textContent,/Left repeats Front/)
assert.match(status.textContent,/Still needed · Right/)
assert.equal(ctx.coverage(inputs).count,6)
assert.equal(ctx.coverage({8:data('satellite')}).frames.length,0)
const large=Object.fromEntries(Array.from({length:121},(_,i)=>[i,data(i+'_'+'A'.repeat(256*1024))]))
ctx.large=large
vm.runInContext('photos=large;mesh()',ctx)
const second=sent[1]
assert.equal(second.count,120)
assert.ok(JSON.stringify(second).length<100)
large[3]=data('replacement')
for(let i=0;i<120;i++){
 const frame=ctx.meshFrame(second.token,i)
 assert.equal(frame.split('_')[0],String(i<8?i:i+1))
 assert.equal(ctx.meshFrame(second.token,i),null)
}
assert.ok(vm.runInContext('scan.frames.every(x=>x===null)',ctx))
ctx.meshFinished(second.token)
ctx.mesh()
const third=sent[2]
assert.notEqual(second.token,third.token)
assert.equal(ctx.meshFrame(third.token,0).length,256*1024+2)
ctx.meshFinished(third.token)
assert.equal(ctx.meshFrame(third.token,1),null)
ctx.window.webkit.messageHandlers.field.postMessage=()=>{throw Error('disconnected')}
ctx.mesh()
assert.equal(vm.runInContext('scan',ctx),null)
assert.match(status.textContent,/retry/)
const native=fs.readFileSync('App/Summit.swift','utf8')
assert.ok(native.includes('evaluateJavaScript("meshFrame('))
assert.ok(native.includes('await stageFrame(token,index,dir)'))
assert.ok(!native.includes('input["images"]'))
console.log('120-frame simulated transfer, snapshot isolation, duplicates, out-of-order, interrupted and failed starts passed')

const damaged=ctx.coverage({...inputs,0:data(''),2:data(2),4:{},6:data(6),12:'data:image/png;base64,invalid'})
assert.equal(damaged.count,6)
assert.deepEqual(Array.from(damaged.missing),['Front','Rear'])
assert.ok(damaged.frames.every(frame=>typeof frame==='string'&&frame.length>data('').length))

vm.runInContext("photos={0:'data:image/jpeg;base64,',4:{}};selected=0",ctx)
assert.doesNotMatch(ctx.pick(0,'Front'),/<img/)

ctx.window.webkit.messageHandlers.field.postMessage=m=>sent.push(m)
vm.runInContext("photos[1]='data:image/jpeg;base64,fixture';exportIt(3)",ctx)
const report=sent.at(-1)
assert.equal(report.action,'json')
const coverageReport=JSON.parse(report.text).photoCoverage
assert.equal(coverageReport.count,1)
assert.equal(coverageReport.extras,0)
assert.equal(coverageReport.missing.length,7)
assert.ok(!report.text.includes('data:image/jpeg;base64,'))

vm.runInContext("selected=0;reference=8;points=[[0,0]];photos[8]={}",ctx)
const trace=ctx.tracePanel(false)
assert.match(trace,/<option value="1" selected>/)
assert.doesNotMatch(trace,/<option value="(?:0|4)" [^>]*>/)
assert.equal(vm.runInContext("selected",ctx),1)
assert.equal(vm.runInContext("reference",ctx),0)
assert.equal(vm.runInContext("points.length",ctx),0)
assert.equal(ctx.tracePanel(true),'')

const traceNodes={trace:{isConnected:true,onclick:()=>{}},applyTraceButton:{},step:{}}
ctx.document.getElementById=id=>traceNodes[id]
ctx.Image=class {set src(value){this.onerror()}}
ctx.setupTrace()
assert.equal(traceNodes.applyTraceButton.disabled,true)
assert.equal(traceNodes.trace.onclick,null)
assert.match(traceNodes.step.textContent,/Replace the photo/)

async function checkPhotoReplacement(){
 ctx.URL={createObjectURL:()=> 'blob:fixture',revokeObjectURL:()=>{}}
 ctx.Image=class {async decode(){throw Error('Unreadable photo')}}
 vm.runInContext("selected=1;reference=8;points=[[0,0]];render=()=>{};save=()=>{}",ctx)
 traceNodes.status={}
 await ctx.upload(1,[{}])
 assert.match(traceNodes.status.textContent,/Unreadable photos/)
 assert.equal(vm.runInContext("reference",ctx),8)
 assert.equal(vm.runInContext("points.length",ctx),1)

 ctx.Image=class {width=10;height=10;async decode(){}}
 ctx.document.createElement=()=>({getContext:()=>({drawImage(){}}),toDataURL:()=>data('replacement')})
 await ctx.upload(1,[{}])
 assert.equal(vm.runInContext("photos[1]",ctx),data('replacement'))
 assert.equal(vm.runInContext("reference",ctx),0)
 assert.equal(vm.runInContext("points.length",ctx),0)

 const pending=new Map(),revoked=[]
 ctx.URL={createObjectURL:file=>file.name,revokeObjectURL:url=>revoked.push(url)}
 ctx.Image=class {
  width=10;height=10
  decode(){return new Promise(resolve=>pending.set(this.src,resolve))}
 }
 let jpeg
 ctx.document.createElement=()=>({getContext:()=>({drawImage(image){jpeg=data(image.src)}}),toDataURL:()=>jpeg})
 const earlier=ctx.upload(1,[{name:'earlier'}])
 const latest=ctx.upload(1,[{name:'latest'}])
 pending.get('latest')()
 await latest
 pending.get('earlier')()
 await earlier
 assert.equal(vm.runInContext("photos[1]",ctx),data('latest'))
 assert.deepEqual(revoked,['latest','earlier'])


 vm.runInContext("photos.metadata='legacy';photos['09']=photos[1]",ctx)
 const extra=ctx.upload(9,[{name:'overlap'}])
 pending.get('overlap')()
 await extra
 assert.equal(vm.runInContext("photos[9]",ctx),data('overlap'))
 assert.equal(vm.runInContext("coverage(photos).extras",ctx),1)

}
checkPhotoReplacement().catch(error=>{console.error(error);process.exitCode=1})
