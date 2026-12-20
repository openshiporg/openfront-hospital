// From repo root: node --test tests/location-return.test.cjs
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const ts = require('typescript')
const jsx = (type, props) => ({type,props})
const nodes = n => Array.isArray(n) ? n.flatMap(nodes) : n?.props ? [n,...nodes(n.props.children)] : []
const text = n => Array.isArray(n) ? n.map(text).join('') : n?.props ? text(n.props.children) : String(n ?? '')
const location = id => ({id, name:'Central', departments:[], timeZone:'UTC'})
const north = location('north'), south = location('south'), other = location('other')
function directory(listed = [north,south,other], served = [north,south]) {
  const provider = {id:'p',displayName:'Provider',facilities:served,appointmentTypes:[]}
  const ports = {
    'react/jsx-runtime':{jsx,jsxs:jsx},'next/link':{default:'link'},'next/navigation':{notFound:()=>{throw Error('not found')}},'lucide-react':{},
    '@/features/storefront/components/StorefrontShell':{},'@/features/storefront/components/Photo':{},
    '@/features/storefront/lib/facilityTime':{formatTimeZoneLabel:()=> 'UTC'},'@/features/lib/publicPhone':{},
    '@/features/storefront/lib/data/branding':{getHospitalBranding:async()=>({})},
    '@/features/storefront/lib/data/providers':{getBookableProviders:async()=>[provider]},
    '@/features/storefront/lib/data/booking':{getBookableAppointmentTypes:async()=>[{providers:[provider]}]},
    '@/features/storefront/lib/data/directory':{getPublicCareDirectory:async()=>({facilities:listed}),facilityAddress:()=>[],facilityKind:()=>''},
  }
  function load(fileName) {
    const result = ts.transpileModule(fs.readFileSync('features/storefront/screens/'+fileName,'utf8'),{fileName,reportDiagnostics:true,
      compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}})
    assert.deepEqual(result.diagnostics,[])
    const out = {}
    Function('exports','require',result.outputText)(out, name=>{assert.ok(Object.hasOwn(ports,name),name);return ports[name]})
    return out
  }
  const {LocationsPage} = load('locations/LocationsPage.tsx')
  const {ProviderDetailPage} = load('providers/ProviderDetailPage.tsx')
  return {
    cards:async()=>nodes(await LocationsPage()).filter(n=>n.props.className==='sf-site'),
    back:async fromLocation=>{
      const tree = await ProviderDetailPage({params:Promise.resolve({id:'p'}),searchParams:Promise.resolve({fromLocation})})
      const link = nodes(tree).find(n=>n.props.className==='sf-back')
      return {href:link.props.href,label:text(link).trim()}
    },
  }
}
const profileLink = card => nodes(card).find(n=>n.props.href?.startsWith('/providers/')).props.href
for (const [index,id] of ['north','south'].entries()) {
  test('same provider returns to the originating location: '+id,async()=>{
    const view = directory(), cards = await view.cards()
    const href = new URL(profileLink(cards[index]),'https://example.org')
    assert.equal(href.pathname,'/providers/p')
    assert.equal(href.searchParams.get('fromLocation'),id)
    const result = await view.back(href.searchParams.get('fromLocation'))
    assert.equal(result.label,'← Locations')
    assert.equal(result.href,'/locations#location-'+id)
    assert.equal(cards[index].props.id,'location-'+id)
    assert.equal(cards.filter(card=>card.props.id===cards[index].props.id).length,1)
  })
}
test('reordering the list does not change the destination',async()=>{
  const view = directory([south,north])
  assert.equal((await view.back('south')).href,'/locations#location-south')
  assert.equal((await view.cards())[0].props.id,'location-south')
})
for (const [label,value] of [['direct',undefined],['empty',''],['unrelated','other'],['unknown','missing'],['repeated',['north','south']],['external','https://example.org']]) {
  test(label+' origin uses the care team link',async()=>{
    assert.deepEqual(await directory().back(value),{href:'/providers',label:'← Care team'})
  })
}
test('removed facility cannot remain a return target',async()=>{
  assert.equal((await directory([north]).back('south')).href,'/providers')
})
test('removed provider association cannot remain a return target',async()=>{
  assert.equal((await directory([north,south],[north]).back('south')).href,'/providers')
})
