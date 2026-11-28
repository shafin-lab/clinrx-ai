import type {Item} from '../api/microTypes';
import type {Fact,Ref} from '../api/rf2Client';
import {stable} from '../api/rf2Client';
import {record} from '../demo/evidencePresentation';
import {compareRespiratoryInstants as compare} from '../respiratory/exactTime';
import {antibioticMetadata} from '../api/antibioticClient';
import {antibioticLabel,microKey} from './patientModel';
export function ownedMetadata(item:Item){try{return antibioticMetadata(item.fact as unknown as Fact);}catch{return;}}
export function orderReference(item:Item):Ref|undefined{const bindings=(item.fact.domain_bindings??[]).filter(b=>b.role==='order');if(bindings.length!==1||bindings[0].status!=='resolved'||bindings[0].exact?.kind!=='antimicrobial_order')return;return bindings[0].exact;}
export function therapyTime(item:Item){const f=record(item.fact),time=record(f.kind==='antimicrobial_order'?f.created:f.kind==='antimicrobial_administration'?f.administered:f.occurred);return time.status==='known'&&time.precision==='instant'&&typeof time.value==='string'&&compare(time.value,time.value)===0?time.value:'';}
export function therapyDose(item:Item){const f=record(item.fact);if(f.kind==='antimicrobial_non_delivery')return '—';const dose=record(f.kind==='antimicrobial_order'?f.prescribed_dose:f.administered_dose),q=record(dose.amount),bases:Record<string,string>={per_day:' per day',per_kg_per_dose:'/kg per dose',per_kg_per_day:'/kg per day',per_m2_per_dose:'/m² per dose',unknown:' · basis unknown: '+String(dose.basis_detail??'not recorded')};return typeof q.value==='string'?q.value+' '+String(record(q.unit).raw??'unit not recorded')+(bases[String(dose.basis)]??''):'Not recorded';}
export function therapyDoseDetails(item:Item){const f=record(item.fact),dose=record(f.kind==='antimicrobial_order'?f.prescribed_dose:f.administered_dose);return ['basis_detail','concentration','volume','rate','duration'].flatMap(k=>{const value=dose[k];if(typeof value==='string')return [k.replaceAll('_',' ')+': '+value];const q=record(value);return typeof q.value==='string'?[k+': '+q.value+' '+String(record(q.unit).raw??'unit not recorded')]:[];});}
function identityKey(item:Item){const f=record(item.fact),a=record(f.antimicrobial);return stable([a.canonical_id,a.ingredient_ids,a.product,a.source_code,a.formulation,a.mapping_status,a.raw_display,record(f.route)]);}
function frequency(item:Item){const f=record(item.fact);if(typeof f.schedule==='string')return f.schedule;const frequency=record(f.frequency),interval=record(frequency.interval);return frequency.occurrences&&interval.value?`${frequency.occurrences} administrations per ${interval.value} ${record(interval.unit).raw??'unit not recorded'}`:'Not recorded';}
export function therapyIdentity(item:Item){const f=record(item.fact),m=ownedMetadata(item);return {medicine:antibioticLabel(item),product:String(record(f.antimicrobial).formulation??record(record(f.antimicrobial).product).raw_display??m?.product??'Product not recorded'),route:String(record(f.route).raw_display??m?.route??'Not recorded')};}
export interface TherapyHistory {item:Item;time:string;dose:string;status:string;reason:string;route:string;medicine:string;orderReference?:Ref;prescription?:Item;conflict?:boolean}
export interface TherapyCourse {key:string;medicine:string;product:string;route:string;dose:string;frequency:string;order?:Item;orderRevisions?:Item[];administrations:Item[];history:TherapyHistory[];conflict:boolean}
const targetKey=(item:Item)=>stable(item.fact.binding.target);
const familyKey=(item:Item)=>stable([targetKey(item),item.fact.kind,item.fact.id]);
/** Follow explicit predecessors only; revision labels and event times are not version ordering. */
function revisionFamily(items:Item[]){
 const superseded=new Set<string>();let invalid=false;
 for(const item of items){const prior=item.fact.supersedes;if(!prior)continue;if(prior.kind!==item.fact.kind||prior.id!==item.fact.id||prior.version===item.fact.revision){invalid=true;continue;}superseded.add(prior.version);}
 const terminal=items.filter(i=>!superseded.has(i.fact.revision));
 // Disconnected retained revisions, forks and cycles need source reconciliation.
 const seen=new Set<string>(),byVersion=new Map(items.map(i=>[i.fact.revision,i]));
 let cursor=terminal.length===1?terminal[0]:undefined;
 while(cursor&&!seen.has(cursor.fact.revision)){seen.add(cursor.fact.revision);cursor=cursor.fact.supersedes?byVersion.get(cursor.fact.supersedes.version):undefined;}
 invalid=invalid||cursor!==undefined;
 return {selected:terminal[0]??items[0],conflict:invalid||terminal.length!==1||seen.size!==items.length,revisions:items};
}
export function therapyCourses(input:Item[]):TherapyCourse[]{
 const items=new Map<string,Item>(),conflicts=new Set<string>();
 for(const i of input){if(!['antimicrobial_order','antimicrobial_administration','antimicrobial_non_delivery'].includes(String(i.fact.kind)))continue;const id=stable([targetKey(i),microKey(i)]),old=items.get(id);if(old&&(old.expected_digest!==i.expected_digest||stable(old.fact)!==stable(i.fact)))conflicts.add(familyKey(i));else if(!old)items.set(id,i);}
 const families=new Map<string,Item[]>();for(const item of items.values()){const k=familyKey(item);if(!families.has(k))families.set(k,[]);families.get(k)!.push(item);}
 const rows:TherapyCourse[]=[],byOrder=new Map<string,TherapyCourse>(),unlinked=new Map<string,TherapyCourse>(),eventConflicts=new Set<string>();
 for(const [id,versions] of families){if(versions[0].fact.kind!=='antimicrobial_order')continue;
  const family=revisionFamily(versions),i=family.selected,identity=therapyIdentity(i),conflict=family.conflict||conflicts.has(id);
  const row:TherapyCourse={key:microKey(i),...identity,dose:conflict?'Conflicting prescription revisions':therapyDose(i),frequency:conflict?'Source reconciliation required':frequency(i),order:i,orderRevisions:versions,administrations:[],history:[],conflict};
  byOrder.set(stable([targetKey(i),i.fact.kind,i.fact.id]),row);rows.push(row);
 }
 for(const [id,versions] of families){if(versions[0].fact.kind==='antimicrobial_order')continue;
  const family=revisionFamily(versions),bad=family.conflict||conflicts.has(id);
  for(const i of bad?versions:[family.selected]){
   const ref=orderReference(i),identity=therapyIdentity(i);let course=ref?byOrder.get(stable([targetKey(i),ref.kind,ref.id])):undefined;
   if(!course){const k=ref?stable(['unavailable-order',targetKey(i),ref.kind,ref.id]):stable(['unlinked',targetKey(i),identityKey(i)]);course=unlinked.get(k);if(!course){course={key:k,...identity,dose:'No linked prescription',frequency:'Not established',administrations:[],history:[],conflict:false};unlinked.set(k,course);rows.push(course);}}
   course.administrations.push(i);if(bad){course.conflict=true;eventConflicts.add(microKey(i));}
   // Retain the exact referenced revision even if the current prescription changed.
   // If that revision is present, a mismatched medicine is an explicit conflict.
   const exact=ref&&course.orderRevisions?.find(p=>p.fact.revision===ref.version);
   if(exact){const original=therapyIdentity(exact);if(original.medicine!==identity.medicine||original.product!=='Product not recorded'&&identity.product!=='Product not recorded'&&original.product!==identity.product){course.conflict=true;eventConflicts.add(microKey(i));}}
  }
 }
 const statuses:Record<string,string>={held:'Held',missed:'Missed',refused:'Refused',cancelled:'Cancelled',not_given:'Not given'};
 for(const row of rows){row.history=row.administrations.map(item=>{const f=record(item.fact),reference=orderReference(item),identity=therapyIdentity(item);return {item,time:therapyTime(item),dose:therapyDose(item),medicine:identity.medicine,status:eventConflicts.has(microKey(item))?'Source conflict':item.fact.kind==='antimicrobial_administration'?'Given':f.status==='other'?String(f.other_status):statuses[String(f.status)]??'Status not recorded',reason:String(f.recorded_reason??ownedMetadata(item)?.indication??'Not recorded'),route:item.fact.kind==='antimicrobial_non_delivery'?'Not administered':identity.route,orderReference:reference,prescription:reference?row.orderRevisions?.find(p=>p.fact.revision===reference.version):undefined,conflict:eventConflicts.has(microKey(item))};}).sort((a,b)=>a.time&&b.time?compare(b.time,a.time)??0:a.time?-1:b.time?1:0);}
 return rows;
}
