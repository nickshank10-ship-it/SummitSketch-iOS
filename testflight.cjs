// Read-only Apple status probe. Never print response bodies, tokens or tester identifiers.
'use strict'
const {sign,createPrivateKey}=require('node:crypto')
const {setTimeout:wait}=require('node:timers/promises')
const APP='6851378373', BUNDLE='com.nickshank.summitsketch'
const INTERNAL_GROUP='5de65d4f-51b0-4266-9534-505a8180b3f9'
const endpoint='https://api.appstoreconnect.apple.com/v1/'
const validNumber=x=>typeof x==='string'&&/^[1-9][0-9]{0,11}$/.test(x)
const safeId=x=>typeof x==='string'&&/^[a-zA-Z0-9-]{1,100}$/.test(x)
const encode=obj=>Buffer.from(JSON.stringify(obj)).toString('base64url')
function teamToken(env){
 const {ID,ISSUER,KEY}=env
 if(!safeId(ID)||!safeId(ISSUER)||!KEY)throw Error('credentials')
 const key=createPrivateKey(KEY)
 if(key.asymmetricKeyDetails?.namedCurve!=='prime256v1')throw Error('key type')
 const now=Math.floor(Date.now()/1000)
 const input=encode({alg:'ES256',kid:ID,typ:'JWT'})+'.'+encode({iss:ISSUER,iat:now,exp:now+300,aud:'appstoreconnect-v1'})
 return input+'.'+sign('sha256',Buffer.from(input),{key,dsaEncoding:'ieee-p1363'}).toString('base64url')
}
async function apple(path,params){
 const url=new URL(path,endpoint)
 if(!url.href.startsWith(endpoint))throw Error('endpoint')
 url.search=new URLSearchParams(params)
 const res=await fetch(url,{method:'GET',redirect:'error',signal:AbortSignal.timeout(20000),
  headers:{Authorization:'Bearer '+teamToken(process.env),Accept:'application/json'}})
 if(!res.ok){
  const error=new Error('Apple request failed')
  error.status=res.status
  throw error
 }
 return res.json()
}
const messages={
 WAITING:'The requested build is not visible yet.',
 PROCESSING:'Apple is processing this build.',
 INVALID:'Apple rejected the build or processing failed.',
 WRONG_BUILD:'The build or app identity did not match. Verification stopped.',
 WRONG_AUDIENCE:'Internal-only distribution was not confirmed.',
 EXPIRED:'The build has expired.',
 UNKNOWN:'Apple returned incomplete or ambiguous build data.',
 COMPLIANCE:'Apple needs export compliance review or information.',
 READY:'The build is ready for internal testing but is not in testing.',
 NO_GROUP:'This build is not confirmed in SummitSketch Internal. Check manual build assignment.',
 EMPTY:'No tester was found in the linked internal groups.',
 ASSIGNED:'Apple reports internal testing and a tester in the linked SummitSketch Internal group. A device installation has not been verified.'
}
async function inspect(number,get=apple,now=Date.now()){
 if(!validNumber(number))throw Error('invalid build')
 const result=await get('builds',{
  'filter[app]':APP,'filter[version]':number,'limit':'2',
  include:'app,preReleaseVersion,buildBetaDetail,betaGroups',
  'fields[apps]':'bundleId','fields[preReleaseVersions]':'platform,version',
  'fields[buildBetaDetails]':'internalBuildState','fields[betaGroups]':'isInternalGroup',
  'fields[builds]':'version,processingState,expired,expirationDate,buildAudienceType,app,preReleaseVersion,buildBetaDetail,betaGroups'
 })
 if(!Array.isArray(result.data)||result.data.length>1||result.links?.next)return 'UNKNOWN'
 if(!result.data.length)return 'WAITING'
 const build=result.data[0],a=build.attributes
 const linked=(rel,type)=>{
  const ref=build.relationships?.[rel]?.data
  if(!ref||ref.type!==type||!safeId(ref.id))return null
  return result.included?.find(x=>x.type===type&&x.id===ref.id)
 }
 const app=linked('app','apps')
 if(build.type!=='builds'||a?.version!==number||app?.id!==APP||app.attributes?.bundleId!==BUNDLE)return 'WRONG_BUILD'
 if(['FAILED','INVALID'].includes(a.processingState))return 'INVALID'
 if(a.expired===true||Date.parse(a.expirationDate)<=now)return 'EXPIRED'
 if(a.processingState==='PROCESSING')return 'PROCESSING'
 if(a.processingState!=='VALID'||a.expired!==false||!Number.isFinite(Date.parse(a.expirationDate)))return 'UNKNOWN'
 const release=linked('preReleaseVersion','preReleaseVersions')?.attributes
 if(release?.platform!=='IOS'||release.version!=='0.1.0')return 'WRONG_BUILD'
 if(a.buildAudienceType!=='INTERNAL_ONLY')return 'WRONG_AUDIENCE'
 const state=linked('buildBetaDetail','buildBetaDetails')?.attributes?.internalBuildState
 if(state==='PROCESSING_EXCEPTION')return 'INVALID'
 if(state==='PROCESSING')return 'PROCESSING'
 if(state==='EXPIRED')return 'EXPIRED'
 if(['MISSING_EXPORT_COMPLIANCE','IN_EXPORT_COMPLIANCE_REVIEW'].includes(state))return 'COMPLIANCE'
 if(state==='READY_FOR_BETA_TESTING')return 'READY'
 if(state!=='IN_BETA_TESTING')return 'UNKNOWN'
 const rel=build.relationships?.betaGroups
 if(!Array.isArray(rel?.data))return 'NO_GROUP'
 let count=0,partial=!!rel.links?.next
 for(const ref of rel.data){
  if(ref.type!=='betaGroups'||!safeId(ref.id))return 'UNKNOWN'
  if(ref.id.toLowerCase()!==INTERNAL_GROUP)continue
  const group=result.included?.find(x=>x.type==='betaGroups'&&x.id===ref.id)
  if(!group||typeof group.attributes?.isInternalGroup!=='boolean'){partial=true;continue}
  if(!group.attributes.isInternalGroup)continue
  if(++count>10)return 'UNKNOWN'
  const testers=await get('betaGroups/'+ref.id+'/relationships/betaTesters',{limit:'1'})
  if(!Array.isArray(testers.data))return 'UNKNOWN'
  if(testers.data.some(t=>t.type==='betaTesters'&&safeId(t.id)))return 'ASSIGNED'
  if(testers.data.length||testers.links?.next)partial=true
 }
 return partial?'UNKNOWN':count?'EMPTY':'NO_GROUP'
}
async function verifyAccess(get=apple){
 const result=await get('apps/'+APP,{'fields[apps]':'bundleId'})
 const app=result?.data
 if(app?.type!=='apps'||app.id!==APP||app.attributes?.bundleId!==BUNDLE)
  throw Error('app mismatch')
}
async function verifyAudience(get=apple){
 const groups=await get('apps/'+APP+'/betaGroups',{
  'fields[betaGroups]':'isInternalGroup,hasAccessToAllBuilds',limit:'200'
 })
 if(!Array.isArray(groups?.data)||groups.links?.next)throw Error('group list')
 let target
 for(const group of groups.data){
  const attrs=group?.attributes
  if(group?.type!=='betaGroups'||!safeId(group.id)||typeof attrs?.isInternalGroup!=='boolean')
   throw Error('group list')
  if(!attrs.isInternalGroup)continue
  if(attrs.hasAccessToAllBuilds!==false)throw Error('automatic distribution')
  if(group.id.toLowerCase()!==INTERNAL_GROUP)continue
  if(target)throw Error('group list')
  target=group.id
 }
 if(!target)throw Error('missing internal group')
 const testers=await get('betaGroups/'+target+'/relationships/betaTesters',{limit:'1'})
 const first=testers?.data?.[0]
 if(!Array.isArray(testers?.data)||first?.type!=='betaTesters'||!safeId(first.id))
  throw Error('missing tester')
}
async function checkUnusedBuild(number,get=apple){
 if(!validNumber(number))throw Error('number')
 const result=await get('builds',{'filter[app]':APP,'filter[version]':number,limit:'1','fields[builds]':'version'})
 if(!Array.isArray(result?.data)||result.links?.next||result.data.length){
  throw Error('occupied or uncertain')
 }
}
async function main(){
 const env=process.env
 if(env.GITHUB_REPOSITORY!=='nickshank10-ship-it/SummitSketch-iOS'||env.GITHUB_REF!=='refs/heads/main'||env.GITHUB_EVENT_NAME!=='workflow_dispatch')throw Error('dispatch')
 if(process.argv[2]==='access'||env.OPERATION==='access'){
  await verifyAccess()
  await verifyAudience()
  if(env.OPERATION==='upload'){
   if(env.GITHUB_RUN_ATTEMPT!=='1')throw Error('retry')
   await checkUnusedBuild(env.GITHUB_RUN_NUMBER)
  }
  console.log('SummitSketch app, manual internal group and tester membership confirmed. Signing and upload permissions remain untested.')
  return
 }
 const number=env.STATUS_BUILD
 if(!validNumber(number))throw Error('number')
 if(!await pollBuild(number,env.AFTER_UPLOAD==='true'?5:1))process.exitCode=2
}
async function pollBuild(number,attempts,probe=inspect,pause=wait,log=console.log){
 for(let i=0;i<attempts;i++){
  let status
  try{status=await probe(number)}
  catch(error){
   const temporary=error.status===429||[500,502,503,504].includes(error.status)
   if(!temporary||i===attempts-1)throw error
   log('Apple status check temporarily unavailable. Retrying the read-only check.')
   await pause(30000)
   continue
  }
  log('SummitSketch build '+number+' — '+messages[status])
  if(status==='ASSIGNED')return true
  if(!['WAITING','PROCESSING'].includes(status)||i===attempts-1)return false
  await pause(30000)
 }
 return false
}
module.exports={inspect,teamToken,verifyAccess,verifyAudience,checkUnusedBuild,pollBuild}
if(require.main===module)main().catch(e=>{
 if(['occupied or uncertain','retry'].includes(e.message)){
  console.error('Upload stopped. Check the existing build with status. Use a fresh upload dispatch only if needed.')
  process.exitCode=1
  return
 }
 const problems={
  'group list':'The SummitSketch group list was incomplete or ambiguous.',
  'automatic distribution':'Check automatic access to all builds for SummitSketch internal groups before uploading.',
  'missing internal group':'SummitSketch Internal was not confirmed for this app.',
  'missing tester':'No tester membership confirmed in SummitSketch Internal.'
 }
 if(Object.hasOwn(problems,e.message)){
  console.error(problems[e.message])
  process.exitCode=1
  return
 }
 const code=Number.isInteger(e.status)?' HTTP '+e.status:''
 console.error('Unable to confirm SummitSketch Apple access or TestFlight status.'+code+' Check the build number, authorized team credentials and API availability.')
 process.exitCode=1
})
