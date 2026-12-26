const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict')
const script=fs.readFileSync('App/index.html','utf8').split('<script>')[1].split('</script>')[0].replace('\nstart()','')
const photo=n=>'data:image/jpeg;base64,'+n
const frames=Object.fromEntries(Array.from({length:60},(_,i)=>[i,photo(i)]))
let disk=new Map([[1,{job:{w:10},photos:frames}]]),pending=[],writes=[]
const db={transaction(){
 const next=new Map(disk),tx={objectStore:()=>({
  put(value,key){writes.push(key);next.set(key,structuredClone(value))},
  delete(key){next.delete(key)}
 })}
 pending.push(ok=>{if(ok){disk=next;tx.oncomplete()}else tx.onabort()})
 return tx
}}
const ui={storage:{},retry:{}},document={body:{dataset:{}},getElementById:k=>ui[k]}
function boot(success=true){
 const ctx=vm.createContext({window:{},document,handle:db})
 vm.runInContext(script+';db=handle',ctx)
 let result
 const reads=[]
 ctx.restoreDraft({get(k){
  const req={result:structuredClone(disk.get(k))}
  reads.push(()=>req.onsuccess())
  return req
 }},()=>result=true,()=>result=false)
 while(reads.length)reads.pop()()
 assert.equal(result,success)
 return code=>vm.runInContext(code,ctx)
}
let run=boot()
run('job.w=12;save()')
pending.shift()(false)
assert.equal(disk.get(1).photos[8],photo(8))
assert.equal(ui.retry.hidden,false)
run('save()')
pending.shift()(true)
assert.equal(disk.size,61)
assert.equal(disk.get(1).format,2)
assert.equal(disk.get(1).job.w,12)
run=boot()
assert.equal(run('photos[59]'),photo(59))
writes=[]
run('job.w=22;save();job.w=24;save();job.w=26;save()')
assert.equal(pending.length,1)
pending.shift()(true)
assert.equal(document.body.dataset.saved,'pending')
pending.shift()(true)
assert.deepEqual(writes,[1,1])
assert.equal(disk.get(1).job.w,26)
writes=[]
run("photos[4]='data:image/jpeg;base64,new';save();job.w=28;save()")
pending.shift()(false)
assert.equal(disk.get('photo:4'),photo(4))
pending.shift()(true)
assert.deepEqual(writes,['photo:4',1,'photo:4',1])
assert.equal(disk.get('photo:4'),photo('new'))
assert.equal(document.body.dataset.saved,'yes')
run('photos={};save()')
pending.shift()(false)
assert.equal(disk.size,61)
assert.equal(document.body.dataset.saved,'failed')
run('save()')
pending.shift()(true)
assert.equal(disk.size,1)
assert.deepEqual(disk.get(1).keys,[])
disk.get(1).keys=['3']
boot(false)
console.log('60-photo draft migration, write isolation, abort, retry, reset and missing image checks passed')
for(const mode of ['timeout','blocked','success','damaged']){
 const main={},storage={},req={}
 let timeout,closed=0,draws=0,aborts=0
 const ctx=vm.createContext({window:{},document:{querySelector:()=>main,getElementById:()=>storage,body:{dataset:{}}},
  indexedDB:{open:()=>req},setTimeout(fn,ms){assert.equal(ms,30000);timeout=fn;return 1},
  clearTimeout(){timeout=null},recordRender(){draws++}})
 vm.runInContext(script+';render=recordRender;start()',ctx)
 assert.equal(main.inert,true)
 const read={}
 req.result={close(){closed++},transaction(){return {objectStore:()=>({get:()=>read})}}}
 if(mode==='success'||mode==='damaged'){
  req.onsuccess()
  assert.equal(timeout,null)
  if(mode==='damaged')read.result={format:2}
  read.onsuccess()
  assert.equal(vm.runInContext('!!db',ctx),mode==='success')
  assert.equal(closed,mode==='damaged'?1:0)
 }else{
  if(mode==='timeout')timeout()
  else req.onblocked()
  assert.match(storage.textContent,/Session only/)
  req.transaction={abort(){aborts++}}
  req.onupgradeneeded()
  assert.equal(aborts,1)
  req.onsuccess()
  assert.equal(closed,1)
  assert.equal(vm.runInContext('db',ctx),null)
 }
 req.onerror()
 assert.equal(draws,1)
 assert.equal(main.inert,false)
}
console.log('Blocked and stalled startup, late database events and normal launch passed')
