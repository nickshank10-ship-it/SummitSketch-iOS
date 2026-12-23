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
assert.deepEqual([...sent[0].images],['0','1','2','3','4','5','6','7','extra'])
delete inputs[2]
inputs[6]=inputs[0]
vm.runInContext('mesh()',ctx)
assert.equal(sent.length,1)
assert.match(status.textContent,/Left repeats Front/)
assert.match(status.textContent,/Still needed · Right/)
assert.equal(ctx.coverage(inputs).count,6)
assert.equal(ctx.coverage({8:data('satellite')}).frames.length,0)
console.log('Ground coverage, duplicate removal and native bridge checks passed')
