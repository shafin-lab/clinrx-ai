import type {Evidence} from '../api/rf2Client';
import type {M10Item,M10Snapshot} from '../transfusion/types';
import {decimal,times,type Fraction} from './chartArithmetic';
import {record} from '../demo/evidencePresentation';

export type FluidSource=Evidence|M10Item;
export const isTransfusionSource=(source:FluidSource):source is M10Item=>'data' in source.fact;
export const fluidSourceKey=(source:FluidSource)=>JSON.stringify([source.fact.kind,source.fact.id,source.fact.revision]);
const refKey=(ref:Record<string,unknown>)=>JSON.stringify([ref.kind,ref.id,ref.version]);
const exact=(t:unknown)=>{const p=record(t);if(p.status!=='known'||p.precision!=='instant'||typeof p.value!=='string'||!/^(\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d)(?:\.\d{1,3})?(?:Z|[+-]\d\d:\d\d)$/.test(p.value))return undefined;const n=Date.parse(p.value);return Number.isFinite(n)?n:undefined;};
export function transfusionVolume(source:M10Item):Fraction|undefined{
 const amounts=source.fact.data.amounts;if(!Array.isArray(amounts))return undefined;
 const volumes=amounts.filter(a=>a.dimension==='volume');if(volumes.length!==1)return undefined;
 const q=volumes[0];if(!['mL','L'].includes(q.unit)||typeof q.value!=='string')return undefined;
 try{const n=decimal(q.value);return n.n<0n?undefined:q.unit==='L'?times(n,decimal('1000')):n;}catch{return undefined;}
}
/** Read-only projection: one retained delivery source, never a second stored chart entry. */
export function transfusionFluidProjection(snapshot:M10Snapshot,fluids:Evidence[],start:number,end:number){
 const entries:{source:M10Item;amount:Fraction;start:number;end?:number}[]=[],issues:{source:FluidSource;reason:string}[]=[],blocked=new Set<string>();
 const byRef=new Map(snapshot.items.map(s=>[fluidSourceKey(s),s]));
 const eligible=new Set((snapshot.totals.groups??[]).filter((g:Record<string,unknown>)=>g.dimension==='volume').flatMap((g:{records:Record<string,unknown>[]})=>g.records.map(refKey)));
 const suppress=new Set<string>();const linked=new Set<string>();
 for(const link of snapshot.items){
  if(link.fact.kind!=='fluid_administration_link'||link.fact.data.record_status!=='recorded')continue;
  const d=link.fact.data,ar=record(record(d.administration).reference),fr=record(record(d.fluid).reference),ak=refKey(ar),fk=refKey(fr);
  const administration=byRef.get(ak),fluid=fluids.find(f=>fluidSourceKey(f)===fk);
  const affected=snapshot.items.filter(s=>s.fact.kind===ar.kind&&s.fact.id===ar.id);
  const affectedFluid=fluids.filter(s=>s.fact.kind===fr.kind&&s.fact.id===fr.id);
  const valid=d.relationship==='same_delivery'&&administration&&fluid&&administration.digest===record(d.administration).digest&&fluid.digest===record(d.fluid).digest&&!linked.has(ak)&&!linked.has(fk);
  if(valid){
   suppress.add(ak);linked.add(ak);linked.add(fk);
   // The transfusion coverage owner may be an aggregate or its constituents.
   // A covered/uncertain delivery must not reappear through a linked fluid record.
   if(!eligible.has(ak)||administration.fact.data.record_status!=='recorded'||!['completed','stopped'].includes(administration.fact.data.status)){
    blocked.add(fk);issues.push({source:fluid,reason:'Linked blood volume is covered by another transfusion source or delivery is unresolved; not added again'});
   }
  }
  else{for(const s of [...affected,...affectedFluid]){blocked.add(fluidSourceKey(s));issues.push({source:s,reason:'Blood/fluid reconciliation changed or overlap unresolved; excluded until reviewed'});}}
 }
 for(const source of snapshot.items){
  if(source.fact.kind!=='transfusion_administration')continue;
  const d=source.fact.data,k=fluidSourceKey(source);if(suppress.has(k)||blocked.has(k))continue;
  if(d.record_status!=='recorded'||!['completed','stopped'].includes(d.status))continue;
  const amount=transfusionVolume(source);if(!amount){issues.push({source,reason:'Actual administered volume missing or unsupported; units are not converted to volume'});continue;}
  if(!eligible.has(k)){issues.push({source,reason:'Transfusion coverage or delivered amount unresolved; excluded from fluid totals'});continue;}
  const begin=exact(d.started),finish=exact(d.ended),occurred=exact(d.occurred),at=begin!==undefined&&finish!==undefined?begin:occurred??finish;
  if(at===undefined||begin!==undefined&&finish!==undefined&&finish<=begin){issues.push({source,reason:'Transfusion time unresolved; no volume placement inferred'});continue;}
  const last=begin!==undefined&&finish!==undefined?finish:undefined;
  if(last!==undefined?last<=start||at>=end:at<start||at>=end)continue;
  if(at<start||last!==undefined&&last>end){issues.push({source,reason:'Transfusion crosses the selected day boundary; no volume prorating'});continue;}
  entries.push({source,amount,start:at,end:last});
 }
 return {entries,issues,blocked};
}
