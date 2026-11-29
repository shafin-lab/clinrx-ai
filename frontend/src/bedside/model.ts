import {key,pin,stable,type Evidence} from '../api/rf2Client';
import {dischargeModel,type Inputs} from '../discharge/model';
import {asObject,measurementText,respiratoryModel,respiratoryTime,type RespiratorySample} from '../respiratory/respiratoryModel';
import {compareRespiratoryInstants as compare} from '../respiratory/exactTime';
import {laboratoryResultText,laboratoryQualifications} from '../gastrointestinal/laboratoryPresentation';
import {laboratoryCollection} from '../clinicalEvidence/laboratoryDisplay';
import type {RespiratoryRecord} from '../respiratory/respiratoryTypes';

export interface Reading {source:Evidence;value:string;time:string|null;eligible:boolean;qualifications:string[]}
export interface ResultGroup {id:string;label:string;concept:string;origin:'laboratory'|'observation'|'vital';specimen:string;readings:Reading[];latest?:Reading;ambiguous:boolean}
const collections=['items','laboratory_reports','respiratory_records','gastrointestinal_records','reproductive_records','neurological_records','medication_administrations','medication_orders','endocrine_records','wound_records','musculoskeletal_records','nutrition_records','precaution_records','discharge_records'] as const;
const labels:Record<string,string>={'synthetic-serum-creatinine':'Creatinine observation','body-weight':'Measured weight',heart_rate:'Heart rate',systemic_systolic:'Systolic BP',systemic_diastolic:'Diastolic BP',systemic_mean:'MAP',spo2:'SpO₂',respiratory_rate:'Respiratory rate'};
export const words=(v:unknown)=>typeof v==='string'?v.replaceAll('_',' '):'';
export function timeLabel(at:string|null){return at?new Date(at).toLocaleString('en-GB',{timeZone:'UTC',day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit',hour12:false})+' UTC':'Time not established';}
export function observationTime(e:Evidence):string|null{
 const f=e.fact,times=asObject(f.times),primary=asObject(times[f.category==='blood_gas'?'collected':'occurred']);
 if(Object.keys(primary).length)return primary.status==='known'&&primary.precision==='instant'&&typeof primary.value==='string'?primary.value:null;
 const event=asObject(f.time);
 if(f.kind==='observation'&&event.precision==='instant'&&typeof event.event==='string')return event.event;
 const source=asObject(f.occurred??f.collected),recorded=asObject(source.recorded);
 if(recorded.status&&!(recorded.status==='known'&&recorded.precision==='instant'))return null;
 return typeof source.source_timestamp==='string'?source.source_timestamp:typeof recorded.value==='string'?recorded.value:null;
}
const terminal=(e:Evidence)=>!e.superseded&&e.fact.record_status!=='withdrawn'&&e.fact.record_status!=='invalid'&&e.fact.change_state!=='superseded';
const usable=(e:Evidence)=>terminal(e)&&(e.fact.record_status==='recorded'||e.fact.kind==='observation'&&asObject(e.fact.value).status==='known')&&e.fact.conflict!=='unresolved'&&(!e.fact.report_status||['final','corrected','preliminary','interim'].includes(String(e.fact.report_status)));
function inPeriod(at:string|null,start:string,end:string){return !!at&&compare(at,start)!==null&&compare(at,start)!==-1&&compare(at,end)!==1;}
export function knownBy(e:Evidence,end:string){const recorded=asObject(e.fact.time).recorded;if(typeof recorded==='string'&&compare(recorded,end)===1)return false;return ['reported','available'].every(field=>{const t=asObject(asObject(e.fact.times)[field]);const at=t.upper??t.value;return typeof at!=='string'||compare(at,end)!==1;});}
function selectLatest(readings:Reading[],requested:Inputs['requested']){
 const contenders=readings.filter(r=>!r.source.superseded&&r.source.fact.change_state!=='superseded');
 const undated=contenders.some(r=>!r.time);
 const ordered=contenders.filter(r=>inPeriod(r.time,requested.start,requested.end)).sort((a,b)=>compare(b.time!,a.time!)??0);
 const latest=ordered[0],simultaneous=latest?ordered.filter(r=>compare(r.time!,latest.time!)===0):[];
 return {latest:!undated&&simultaneous.length===1&&latest.eligible?latest:undefined,ambiguous:undated||simultaneous.length>1||!!latest&&!latest.eligible};
}
export function supportText(e:Evidence){
 const f=e.fact as RespiratoryRecord,device=f.context?.oxygen_device;
 return [device?words(device):f.title,f.context?.ventilator_mode,...(f.measurements??[]).map(m=>m.label+': '+measurementText(m))].filter(Boolean).join(' · ')||f.title;
}
/** A read-only projection. Specimens, source records and medication decisions stay with their original owners. */
export function bedsideModel(inputs:Inputs){
 const transition=dischargeModel(inputs,new URLSearchParams(globalThis.location?.search??'').get('transition')??'');
 const catalog=inputs.catalog,requested=inputs.requested;
 const all=catalog?collections.flatMap(name=>catalog[name]??[]):[];
 const valid=transition.valid&&all.every(e=>e.repository===catalog!.repository&&e.ingestion.repository_id===catalog!.repository&&e.ingestion.ingestion_sequence<=e.cutoff&&e.cutoff<=catalog!.cutoff.fact_watermark&&e.fact.binding.target.patient_id===requested.patient&&e.fact.binding.target.encounter_id===requested.encounter);
 const sources=valid?[...new Map(all.map(e=>[key(pin(e)),e])).values()]:[];
 const groups=new Map<string,Omit<ResultGroup,'latest'|'ambiguous'>>();
 function add(id:string,label:string,concept:string,origin:ResultGroup['origin'],specimen:string,reading:Reading){const group=groups.get(id)??{id,label,concept,origin,specimen,readings:[]};group.readings.push(reading);groups.set(id,group);}
 for(const e of sources){
  const f=e.fact;
  if(f.kind==='laboratory_report'){
   const specimen=asObject(asObject(f.specimen).specimen_type),sample=String(specimen.raw_display??specimen.code??'Specimen not recorded');
   const collection=laboratoryCollection(f),time=collection.instant;
   for(const raw of Array.isArray(f.components)?f.components:[]){const c=asObject(raw),code=asObject(c.test_code),concept=String(c.mapped_concept??code.code??c.component_id),label=String(code.raw_display??c.mapped_concept??'Result');
    const id=stable(['lab',concept,specimen.namespace??'',specimen.code??sample,asObject(asObject(c.result).unit).raw_display??'']);
    add(id,label,concept,'laboratory',sample,{source:e,value:laboratoryResultText(c),time,eligible:usable(e)&&knownBy(e,requested.end)&&asObject(c.result).kind!=='unavailable',qualifications:laboratoryQualifications(e,c,false)});
   }
  }else if(f.kind==='observation'){
   const q=asObject(f.value),quantity=asObject(q.quantity??(q.value&&typeof q.value==='object'?q.value:q)),unit=asObject(quantity.unit),concept=String(f.concept_id??'Observation');
   add(stable(['observation',concept]),labels[concept]??words(concept),concept,'observation','Recorded observation',{source:e,value:[quantity.value,unit.raw??unit.raw_display].filter(x=>x!==undefined&&x!==null).map(String).join(' ')||'Not recorded',time:observationTime(e),eligible:usable(e)&&knownBy(e,requested.end),qualifications:[]});
  }else if(Object.hasOwn(labels,String(f.concept))&&f.kind.startsWith('circulatory_')){
   const r=asObject(f.result),q=asObject(r.quantity),concept=String(f.concept),quality=asObject(asObject(f.acquisition).quality).status;
   add(stable(['vital',concept]),labels[concept],concept,'vital','Recorded observation',{source:e,value:[q.value,asObject(q.unit).raw].filter(Boolean).map(String).join(' ')||'Not recorded',time:observationTime(e),eligible:usable(e)&&quality!=='suspect'&&quality!=='invalid'&&r.result_type!=='unavailable',qualifications:quality==='unknown'?['Measurement quality unknown']:[]});
  }
 }
 const results:ResultGroup[]=[...groups.values()].map(group=>({...group,readings:[...group.readings].sort((a,b)=>a.time&&b.time?compare(b.time,a.time)??0:a.time?-1:b.time?1:0),...selectLatest(group.readings,requested)}));
 const respiratory=valid?respiratoryModel(catalog,requested):undefined;
 const support=(respiratory?.valid?respiratory.items:[]).filter(e=>e.fact.kind==='respiratory_record'&&e.fact.category==='support'&&terminal(e)).sort((a,b)=>compare(respiratoryTime(a)!,respiratoryTime(b)!)??0);
 const selected=selectLatest(support.map(e=>({source:e,value:supportText(e),time:observationTime(e),eligible:usable(e)&&knownBy(e,requested.end),qualifications:[]})),requested);
 const gases:RespiratorySample[]=(respiratory?.samples??[]).filter(s=>s.record.category==='blood_gas'&&s.evidence.every(terminal)).sort((a,b)=>compare(b.record.times.collected.value??'',a.record.times.collected.value??'')??0);
 const complete=valid&&transition.microConfirmed&&transition.devicesConfirmed&&transition.bloodConfirmed&&transition.historyConfirmed;
 return {valid,sources,results,support,latestSupport:selected.latest?.source,supportAmbiguous:selected.ambiguous,gases,transition,complete,identity:stable(['bedside/v1',transition.identity,sources.map(e=>[pin(e),e.superseded,e.fact.record_status]).map(stable).sort()])};
}
export type BedsideModel=ReturnType<typeof bedsideModel>;
