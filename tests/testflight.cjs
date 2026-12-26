const {inspect,teamToken,verifyAccess,verifyAudience,checkUnusedBuild}=require('../testflight.cjs')
const assert=require('node:assert/strict')
const crypto=require('node:crypto')
const {privateKey,publicKey}=crypto.generateKeyPairSync('ec',{namedCurve:'prime256v1'})
const jwt=teamToken({ID:'SYNTHETIC',ISSUER:'fixture',KEY:privateKey.export({format:'pem',type:'pkcs8'})})
const [header,claims,sig]=jwt.split('.')
assert.ok(crypto.verify('sha256',Buffer.from(header+'.'+claims),{key:publicKey,dsaEncoding:'ieee-p1363'},Buffer.from(sig,'base64url')))
const payload=JSON.parse(Buffer.from(claims,'base64url'))
assert.equal(payload.exp-payload.iat,300)
assert.equal(payload.aud,'appstoreconnect-v1')
const make=(type,id,attributes)=>({type,id,attributes})
const links=[make('apps','6851378373',{bundleId:'com.nickshank.summitsketch'}),
 make('preReleaseVersions','pr',{platform:'IOS',version:'0.1.0'}),
 make('buildBetaDetails','detail',{internalBuildState:'IN_BETA_TESTING'}),
 make('betaGroups','5de65d4f-51b0-4266-9534-505a8180b3f9',{isInternalGroup:true})]
const attributes={version:'42',expired:false,expirationDate:'2027-01-20T00:00:00Z',processingState:'VALID',buildAudienceType:'INTERNAL_ONLY'}
const relationships={}
;['app','preReleaseVersion','buildBetaDetail','betaGroups'].forEach((key,i)=>{
 const {type,id}=links[i]
 relationships[key]={data:i===3?[{type,id}]:{type,id}}
})
const sample={data:[{type:'builds',id:'build',attributes,relationships}],included:links}
let checks=0
async function check(expected,mutate=()=>{},testers=[{type:'betaTesters',id:'tester'}]){
 const response=structuredClone(sample)
 mutate(response,response.data[0].attributes,response.included[2].attributes)
 let calls=0
 const get=async(path,params)=>{
  if(!calls++){
   assert.equal(path,'builds')
   assert.equal(params['filter[app]'],'6851378373')
   assert.equal(params['filter[version]'],'42')
   return response
  }
  assert.equal(path,'betaGroups/5de65d4f-51b0-4266-9534-505a8180b3f9/relationships/betaTesters')
  assert.equal(params.limit,'1')
  return {data:testers}
 }
 assert.equal(await inspect('42',get,Date.parse('2026-12-24T00:00:00Z')),expected)
 assert.equal(calls,['ASSIGNED','EMPTY'].includes(expected)?2:1)
 checks++
}
async function test(){
 await checkUnusedBuild('42',async(path,params)=>{
  assert.equal(path,'builds')
  assert.deepEqual(params,{'filter[app]':'6851378373','filter[version]':'42',limit:'1','fields[builds]':'version'})
  return {data:[]}
 })
 for(const response of [null,{}, {data:null},{data:[{type:'builds'}]},{data:[],links:{next:'page'}}])
  await assert.rejects(checkUnusedBuild('42',async()=>response),/occupied or uncertain/)
 await assert.rejects(checkUnusedBuild('0',()=>assert.fail()),/number/)
 console.log('Unused, duplicate, ambiguous and invalid build checks passed')
 await verifyAccess(async(path,params)=>{assert.equal(path,"apps/6851378373");assert.deepEqual(params,{"fields[apps]":"bundleId"});return {data:links[0]}})
 for(const data of [null,[],{...links[0],id:"other"},{...links[0],type:"other"},{...links[0],attributes:{bundleId:"other"}}])await assert.rejects(verifyAccess(async()=>({data})),/app mismatch/)
 console.log("App lookup and five mismatched responses tested")
 const manual={...links[3],attributes:{isInternalGroup:true,hasAccessToAllBuilds:false}}
 const auto={...manual,id:'another',attributes:{isInternalGroup:true,hasAccessToAllBuilds:true}}
 const audience=(groups,testers)=>verifyAudience(async(path,params)=>{
  if(path==='apps/6851378373/betaGroups'){
   assert.deepEqual(params,{'fields[betaGroups]':'isInternalGroup,hasAccessToAllBuilds',limit:'200'})
   return groups
  }
  assert.equal(path,'betaGroups/'+manual.id+'/relationships/betaTesters')
  assert.deepEqual(params,{limit:'1'})
  return testers
 })
 await audience({data:[{...auto,attributes:{isInternalGroup:false}},manual]},{data:[{type:'betaTesters',id:'synthetic'}]})
 for(const response of [null,{data:[manual,manual]},{data:[manual],links:{next:'more'}},{data:[null]}])
  await assert.rejects(audience(response),/group list/)
 for(const data of [[],[{...manual,id:'other'}],[{...manual,attributes:{isInternalGroup:false}}]])
  await assert.rejects(audience({data}),/missing internal group/)
 for(const data of [[manual,auto],[links[3]],[{...auto,id:manual.id}]])
  await assert.rejects(audience({data}),/automatic distribution/)
 for(const data of [null,[],[{type:'apps',id:'other'}],[{type:'betaTesters',id:''}]])
  await assert.rejects(audience({data:[manual]},{data}),/missing tester/)
 console.log('Internal audience preflight passed including 14 unsafe or incomplete cases')
 await check('ASSIGNED')
 await check('NO_GROUP',r=>{
  r.included[3].id='other-internal'
  r.data[0].relationships.betaGroups.data[0].id='other-internal'
 })
 await check('ASSIGNED',r=>{
  r.included.push(make('betaGroups','other-internal',{isInternalGroup:true}))
  r.data[0].relationships.betaGroups.data.unshift({type:'betaGroups',id:'other-internal'})
 })
 await check('EMPTY',()=>{},[])
 await check('WAITING',r=>r.data=[])
 await check('UNKNOWN',r=>r.data.push(r.data[0]))
 await check('WRONG_BUILD',(r,a)=>a.version='43')
 await check('WRONG_BUILD',r=>r.included[0].attributes.bundleId='other')
 await check('WRONG_BUILD',r=>r.included[1].attributes.platform='MAC_OS')
 await check('WRONG_BUILD',r=>r.included[1].attributes.version='0.2.0')
 await check('WRONG_AUDIENCE',(r,a)=>a.buildAudienceType='APP_STORE_ELIGIBLE')
 await check('EXPIRED',(r,a)=>a.expired=true)
 await check('EXPIRED',(r,a)=>a.expirationDate='2026-12-01T00:00:00Z')
 await check('UNKNOWN',(r,a)=>delete a.expirationDate)
 await check('NO_GROUP',r=>r.included[3].attributes.isInternalGroup=false)
 await check('NO_GROUP',r=>r.data[0].relationships.betaGroups.data=[])
 await check('UNKNOWN',r=>r.data[0].relationships.betaGroups.data[0].id='../other')
 await check('PROCESSING',(r,a)=>a.processingState='PROCESSING')
 await check('INVALID',(r,a)=>a.processingState='FAILED')
 for(const [state,result] of Object.entries({MISSING_EXPORT_COMPLIANCE:'COMPLIANCE',IN_EXPORT_COMPLIANCE_REVIEW:'COMPLIANCE',READY_FOR_BETA_TESTING:'READY',EXPIRED:'EXPIRED',PROCESSING_EXCEPTION:'INVALID',NEW_STATE:'UNKNOWN'}))
  await check(result,(r,a,b)=>b.internalBuildState=state)
 await assert.rejects(inspect('42&filter[app]=1',()=>assert.fail()),/invalid build/)
 console.log(checks+' simulated TestFlight states passed. Local disposable signature verified.')
}
test().catch(err=>{console.error(err.message);process.exitCode=1})

const {pollBuild}=require('../testflight.cjs')
async function testPolling(){
 const flags=[429,503,'PROCESSING','ASSIGNED']
 const pauses=[]
 assert.equal(await pollBuild('42',5,async number=>{
  assert.equal(number,'42')
  const response=flags.shift()
  if(typeof response==='number')throw Object.assign(Error('fixture'),{status:response})
  return response
 },async ms=>pauses.push(ms),()=>{}),true)
 assert.deepEqual(pauses,[30000,30000,30000])
 for(const code of [401,403,503]){
  await assert.rejects(pollBuild('42',code===503?1:5,async()=>{
   throw Object.assign(Error('fixture'),{status:code})
  },()=>assert.fail('Unexpected retry'),()=>{}),/fixture/)
 }
 console.log('Read-only polling retries transient Apple responses and stops on auth failures')
}
testPolling().catch(error=>{console.error(error);process.exitCode=1})
