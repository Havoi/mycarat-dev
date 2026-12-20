import {hasDiamonds, products as catalogue} from './pricing.js'
import {validBudget} from './budget.js'

const fields = {size:'Size', measurement:'Measurement', engraving:'Engraving', script:'Lettering', manual:'Custom grade', purity:'Gold purity', stone:'Stone colour', shape:'Stone shape', grade:'Diamond grade', budget:'Budget'}
const storageKey = 'my-carat:private-options:v1'
const budgetKey = 'my-carat:budget-specs:v1'
let saved = []
try {
  const entries = JSON.parse(sessionStorage.getItem(storageKey) || '[]')
  if (Array.isArray(entries)) saved = entries.filter(entry => entry && typeof entry.id === 'string').slice(-150)
} catch {}

export function clearDiamondChoices(prefs) {
  delete prefs.shape
  delete prefs.grade
  delete prefs.manual
}

export function normalisePreferences(value) {
  const cleaned = {}
  for (const key of Object.keys(fields)) {
    const text = typeof value?.[key] === 'string' ? value[key].trim() : ''
    if (key === 'budget') {
      if (/^[1-9]\d*$/.test(text) && validBudget(Number(text))) cleaned.budget = text
    } else if (text) cleaned[key] = text.slice(0, key === 'engraving' ? 20 : 80)
  }
  if (!cleaned.engraving) delete cleaned.script
  if (cleaned.stone === 'None') clearDiamondChoices(cleaned)
  return cleaned
}

export function preferenceSummary(value) {
  return Object.entries(normalisePreferences(value)).map(([key,text]) => {
    if (key==='stone' && text==='None') return 'No stones'
    if (key==='budget') return 'Budget · ₹'+Number(text).toLocaleString('en-IN')
    return fields[key] + ' · ' + text
  }).join(' / ')
}

// Only specifications with an applied budget can reopen in a later browser
// session. Keep ordinary edits tab-local and keep all values out of the URL.
function budgetSpecs() {
  const entries = readSavedValue(budgetKey)
  return Array.isArray(entries) ? entries.filter(entry => typeof entry?.id === 'string').slice(-150) : []
}

export function rememberPreferences(value) {
  const prefs = normalisePreferences(value)
  if (!Object.keys(prefs).length) return ''
  const json = JSON.stringify(prefs)
  const previous = saved.find(entry => JSON.stringify(entry.prefs) === json)
  if (previous) return previous.id
  const id = Array.from(crypto.getRandomValues(new Uint8Array(10)), byte => byte.toString(16).padStart(2,'0')).join('')
  const entry = {id,prefs}
  saved.push(entry)
  saved = saved.slice(-150)
  try { sessionStorage.setItem(storageKey, JSON.stringify(saved)) } catch {}
  if (prefs.budget) {
    try { localStorage.setItem(budgetKey, JSON.stringify([...budgetSpecs(),entry].slice(-150))) } catch {}
  }
  return id
}

export function recallPreferences(id) {
  if (!id) return {}
  const entry = saved.find(item => item.id === id)
  if (entry) return normalisePreferences(entry.prefs)
  const prefs = normalisePreferences(budgetSpecs().find(item => item.id === id)?.prefs)
  if (!prefs.budget) return {}
  // Reuse the same reference if a later visit keeps the original choices.
  saved = [...saved,{id,prefs:{...prefs}}].slice(-150)
  return prefs
}

const legacyShortlist = 'my-carat:shortlist:v1'
const shortlistPrefix = 'my-carat:shortlist:piece:'
const inMemory = new Map()

function readSavedValue(key) {
  try {
    const value = localStorage.getItem(key)
    return value === null ? undefined : JSON.parse(value)
  } catch {
    return undefined
  }
}

export function savedPieces(onlyPiece) {
  const previous = readSavedValue(legacyShortlist)
  const legacy = Array.isArray(previous) ? previous : []
  return (onlyPiece ? [onlyPiece] : catalogue).flatMap((piece) => {
    const saved = inMemory.has(piece.id) ? inMemory.get(piece.id) : readSavedValue(shortlistPrefix + piece.id)
    const legacyIndex = legacy.findIndex((entry) => entry?.id === piece.id)
    const entry = saved === undefined ? legacy[legacyIndex] : saved
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return []
    const metal = piece.finishes.find(({id}) => id === entry.metal) ?? piece.finishes[0]
    const preferences = normalisePreferences(entry.preferences)
    const origin = hasDiamonds(piece,preferences) && ['natural', 'lab'].includes(entry.origin) ? entry.origin : ''
    return [{id: piece.id, metal: metal.id, origin, preferences, time: Number.isFinite(entry.time) ? entry.time : -legacyIndex}]
  }).sort((a, b) => b.time - a.time)
}

export function storePiece(id, entry) {
  if (entry?.preferences) {
    const preferences = normalisePreferences(entry.preferences)
    entry = {...entry,preferences,origin:preferences.stone==='None'?'':entry.origin}
  }
  try {
    // Each piece has its own key so tabs can save different pieces independently.
    // A null entry also suppresses a piece from the earlier array format.
    localStorage.setItem(shortlistPrefix + id, JSON.stringify(entry))
    inMemory.delete(id)
  } catch {
    inMemory.set(id, entry)
  }
}

export function watchShortlist(refresh) {
  const onStorage = ({key}) => {
    if (key === null || key === legacyShortlist || key.startsWith(shortlistPrefix)) refresh()
  }
  window.addEventListener('storage', onStorage)
  return () => window.removeEventListener('storage', onStorage)
}

// Keep a short, tab-local history. Never put sizes, engravings or contact data here.
const recentKey = 'my-carat:recent:v1'
let recent = []
try {
  const items = JSON.parse(sessionStorage.getItem(recentKey) || '[]')
  if (Array.isArray(items)) recent = items.slice(0, 4)
} catch {}

export function recentPieces() {
  return recent.flatMap(item => {
    const product = catalogue.find(piece => piece.id === item?.id)
    const finish = product?.finishes.find(choice => choice.id === item.metal)
    return finish ? [{product, finish}] : []
  })
}

export function rememberPiece(id, metal) {
  if (recent[0]?.id === id && recent[0]?.metal === metal) return
  recent = [{id, metal}, ...recent.filter(item => item?.id !== id)].slice(0, 4)
  try { sessionStorage.setItem(recentKey, JSON.stringify(recent)) } catch {}
}

export function clearRecentPieces() {
  recent = []
  try { sessionStorage.removeItem(recentKey) } catch {}
}


const quoteKey = 'my-carat:estimates:v1'
let localQuotes
export function readEstimates() {
  let values=localQuotes
  try {values ??= JSON.parse(localStorage.getItem(quoteKey) || '[]')} catch {}
  return (Array.isArray(values)?values:[]).slice(0,30).flatMap(item=>{
    const piece=catalogue.find(p=>p.id===item?.id)
    if(!piece || !Number.isSafeInteger(item.time) || !piece.finishes.some(f=>f.id===item.metal))return []
    const preferences=normalisePreferences(item.preferences)
    const redesign=preferences.stone==='None' && piece.material!=='gold'
    if(!redesign && !Number.isFinite(item.total))return []
    const origin=hasDiamonds(piece,preferences) ? (item.origin==='natural'?'natural':'lab') : ''
    return [{id:piece.id, time:item.time, metal:item.metal, origin, preferences, total:redesign?null:item.total}]
  })
}
function writeEstimates(values) {
  try { localStorage.setItem(quoteKey,JSON.stringify(values));localQuotes=undefined;return true }
  catch { localQuotes=values;return false }
}
export const removeEstimate = time => writeEstimates(readEstimates().filter(q=>q.time!==time))
export function keepEstimate(product,selection,total) {
  const preferences=normalisePreferences(selection.preferences)
  if (preferences.stone==='None' && product.material!=='gold') return false
  const entry={id:product.id,metal:selection.metal,origin:product.material==='gold'?'':selection.origin||'lab',preferences}
  const different=q=>entry.id!==q.id || entry.metal!==q.metal || entry.origin!==q.origin || JSON.stringify(entry.preferences)!==JSON.stringify(q.preferences)
  const existing=readEstimates()
  // A saved quote's timestamp also identifies its View, Add and Remove controls.
  const matched=existing.find(q=>!different(q))
  if(matched) {
    matched.total=total
    return writeEstimates(existing)
  }
  let time=Date.now()
  while(existing.some(q=>q.time===time))time++
  return writeEstimates([{...entry,total,time},...existing].slice(0,30))
}

export const profileKey='my-carat:shopping-profile:v1'
export function profile(){
  try{
    const p=JSON.parse(sessionStorage.getItem(profileKey)||'{}')
    return typeof p?.name==='string'?{name:p.name.trim().slice(0,45),metal:['white','yellow','rose'].includes(p.metal)?p.metal:'',origin:['natural','lab'].includes(p.origin)?p.origin:'',size:/^([1-9]|[12][0-9]|30)$/.test(p.size)?String(p.size):''}:{}
  }catch{return {}}
}
