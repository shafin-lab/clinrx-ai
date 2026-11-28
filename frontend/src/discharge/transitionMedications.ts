import {stable,type Evidence,type Ref} from '../api/rf2Client';
import type {Item} from '../api/microTypes';
import {record} from '../demo/evidencePresentation';
import {compareRespiratoryInstants as compare} from '../respiratory/exactTime';
import {therapyCourses} from '../antibioticWorkflow/therapyModel';
export interface MedicationSource {fact:Evidence['fact'];digest:string;superseded?:boolean}
export interface TransitionEvent {source:MedicationSource;time:string;dose:string;route:string;medicine:string;status:string;reason:string;reference?:Ref}
export interface TransitionMedication {key:string;source:MedicationSource;medicine:string;dose:string;route:string;frequency:string;status:string;history:TransitionEvent[];latest:string;decision:string;decisions:Evidence[];issues:string[];revisions:MedicationSource[]}
const exact=(e:MedicationSource):Ref=>({kind:e.fact.kind,id:e.fact.id,version:e.fact.revision});
const target=(e:MedicationSource)=>stable(e.fact.binding.target);
const family=(e:MedicationSource)=>stable([target(e),e.fact.kind,e.fact.id]);
const same=(a:Ref,b:Ref)=>a.kind===b.kind&&a.id===b.id&&a.version===b.version;
function reference(raw:unknown):Ref|undefined {const r=record(raw);return typeof r.kind==='string'&&typeof r.id==='string'&&typeof r.version==='string'?r as unknown as Ref:undefined;}
const usable=(e:MedicationSource)=>!e.superseded&&!['withdrawn','invalid','unknown'].includes(String(e.fact.record_status))&&e.fact.conflict!=='unresolved';
const display=(v:unknown,fallback:string)=>typeof v==='string'&&v.trim()?v:fallback;
function dose(raw:unknown){const d=record(raw),q=record(d.amount),unit=display(record(q.unit).raw,'Unit not recorded');return typeof q.value==='string'?q.value+' '+unit+(d.basis==='per_dose'||d.basis==='total_administered'?'':' · '+display(d.basis_detail,String(d.basis??'basis not recorded')).replaceAll('_',' ')):'Dose not recorded';}
function medication(e:Evidence){const m=record(e.fact.medication);return display(m.product_id,Array.isArray(m.ingredient_ids)?m.ingredient_ids.join(' + '):'Medicine identity not recorded');}
function time(e:Evidence){const f=e.fact,t=record(f.time),at=f.kind==='medication_administration'?f.administered_at:t.event;return typeof at==='string'&&compare(at,at)===0?at:'';}
function families(input:Evidence[]){
 const groups=new Map<string,Evidence[]>();for(const e of input){const k=family(e);groups.set(k,[...groups.get(k)??[],e]);}
 return [...groups.values()].map(entries=>{
  const versions=new Map<string,Evidence>();let conflict=false;
  for(const e of entries){const old=versions.get(e.fact.revision);if(old&&(old.digest!==e.digest||stable(old.fact)!==stable(e.fact)))conflict=true;else versions.set(e.fact.revision,e);}
  const all=[...versions.values()],superseded=new Set<string>();
  for(const e of all){const p=reference(e.fact.supersedes);if(!p)continue;if(p.kind!==e.fact.kind||p.id!==e.fact.id||p.version===e.fact.revision)conflict=true;else superseded.add(p.version);}
  const terminal=all.filter(e=>!superseded.has(e.fact.revision)),seen=new Set<string>();let cursor=terminal.length===1?terminal[0]:undefined;
  while(cursor&&!seen.has(cursor.fact.revision)){seen.add(cursor.fact.revision);const p=reference(cursor.fact.supersedes);cursor=p?versions.get(p.version):undefined;}
  return {source:terminal[0]??all[0],revisions:all,conflict:conflict||!!cursor||terminal.length!==1||seen.size!==all.length};
 });
}
function eventSummary(events:TransitionEvent[]){const known=events.filter(e=>e.time);if(!known.length)return events.length?'Event time not established':'No administration in supplied records';const latest=known[0],ties=known.filter(e=>compare(e.time,latest.time)===0);return (ties.length>1?`${ties.length} events at ${latest.time}`:`${latest.status} · ${latest.dose} · ${latest.time}`)+(known.length<events.length?' · undated events also present':'');}
export function antimicrobialEvidence(item:Item):MedicationSource {return {fact:item.fact as unknown as Evidence['fact'],digest:item.expected_digest};}
export function transitionMedications(sources:Evidence[],items:Item[],records:Evidence[]){
 const rows:TransitionMedication[]=[],unlinked:TransitionEvent[]=[],decisions=records.filter(e=>e.fact.category==='reconciliation'&&reference(e.fact.medication_reference)),used=new Set<Evidence>();
 const generic=sources.filter(e=>['medication_order','medication_administration'].includes(e.fact.kind));
 for(const f of families(generic.filter(e=>e.fact.kind==='medication_order'))){const e=f.source;rows.push({key:family(e),source:e,medicine:medication(e),dose:dose(e.fact.prescribed_dose),route:display(e.fact.route,'Route not recorded'),frequency:display(e.fact.schedule_text,'Frequency not recorded'),status:display(e.fact.order_status,'Status not recorded'),history:[],latest:'',decision:'Not recorded',decisions:[],issues:f.conflict?['Conflicting prescription revisions']:!usable(e)?['Prescription source is withdrawn, invalid or unresolved']:[],revisions:f.revisions});}
 for(const f of families(generic.filter(e=>e.fact.kind==='medication_administration'))){
  for(const e of f.conflict?f.revisions:[f.source]){const r=reference(e.fact.order),row=r&&rows.find(row=>target(row.source)===target(e)&&row.source.fact.kind===r.kind&&row.source.fact.id===r.id),at=time(e),bad=f.conflict||!usable(e),event:TransitionEvent={source:e,time:at,dose:dose(e.fact.administered_dose),route:display(e.fact.route,'Route not recorded'),medicine:medication(e),status:bad?'Source conflict':'Given',reason:bad?'Actual delivery requires source reconciliation':'Recorded administration',reference:r};
   if(row){const prescribed=row.revisions.find(p=>r&&same(exact(p),r));if(!prescribed)row.issues.push('Referenced prescription revision unavailable for an administration');else if(stable(prescribed.fact.medication)!==stable(e.fact.medication)||prescribed.fact.route!==e.fact.route)row.issues.push('Administration identity or route differs from its exact prescription');if(bad)row.issues.push('Conflicting administration sources');row.history.push(event);}else unlinked.push(event);
  }
 }
 for(const c of therapyCourses(items)){
  if(!c.order){unlinked.push(...c.history.map(h=>({source:antimicrobialEvidence(h.item),time:h.time,dose:h.dose,route:h.route,medicine:h.medicine,status:h.status,reason:h.reason,reference:h.orderReference})));continue;}
  const e=antimicrobialEvidence(c.order);rows.push({key:family(e),source:e,medicine:c.medicine,dose:c.dose,route:c.route,frequency:c.frequency,status:display(record(c.order.fact).order_status,'Status not recorded'),history:c.history.map(h=>({source:antimicrobialEvidence(h.item),time:h.time,dose:h.dose,route:h.route,medicine:h.medicine,status:h.status,reason:h.reason,reference:h.orderReference})),latest:'',decision:'Not recorded',decisions:[],issues:[...c.conflict?['Conflicting medication source revisions']:[],...c.history.some(h=>h.orderReference&&!h.prescription)?['Referenced prescription revision unavailable for an administration']:[]],revisions:(c.orderRevisions??[c.order]).map(antimicrobialEvidence)});
 }
 const labels:Record<string,string>={continue:'Continue',stop:'Stop',hold:'Hold',completed:'Course completed',review_required:'Review required'};
 for(const row of rows){
  row.history.sort((a,b)=>a.time&&b.time?compare(b.time,a.time)??0:a.time?-1:b.time?1:0);row.latest=eventSummary(row.history);
  row.decisions=decisions.filter(d=>{const r=reference(d.fact.medication_reference)!;return target(d)===target(row.source)&&r.kind===row.source.fact.kind&&r.id===row.source.fact.id;});row.decisions.forEach(d=>used.add(d));
  if(row.decisions.some(d=>!d.superseded&&d.fact.record_status!=='withdrawn'&&(!usable(d)||!['final','corrected'].includes(String(d.fact.report_status)))))row.issues.push('Unconfirmed concurrent transition medication decision');
  const active=row.decisions.filter(d=>usable(d)&&['final','corrected'].includes(String(d.fact.report_status)));
  const current=active.filter(d=>same(reference(d.fact.medication_reference)!,exact(row.source)));
  if(!active.length)row.issues.push('No confirmed transition medication decision');
  else if(current.length!==active.length)row.issues.push('Decision refers to an earlier or unavailable prescription revision');
  const unique=new Set(current.map(d=>String(d.fact.medication_decision)));
  if(unique.size>1)row.issues.push('Conflicting transition medication decisions');
  if(unique.size===1){const d=current[0],value=String(d.fact.medication_decision);row.decision=labels[value]??'Review required';if(current.some(source=>!['confirmed','accepted','completed'].includes(String(source.fact.state))))row.issues.push('Transition medication decision is pending confirmation');if(value==='review_required')row.issues.push('Source requests medication review');}
  if(row.decision==='Continue'&&['cancelled','completed','held','discontinued'].includes(row.status))row.issues.push('Continue decision conflicts with recorded prescription status');
  row.issues=[...new Set(row.issues)];
 }
 const orphanDecisions=decisions.filter(d=>!used.has(d)&&!d.superseded&&d.fact.record_status!=='withdrawn');
 return {rows,unlinked,orphanDecisions,unresolved:rows.filter(r=>r.issues.length).length+unlinked.length+orphanDecisions.length};
}
