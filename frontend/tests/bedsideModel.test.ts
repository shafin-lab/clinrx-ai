import {expect,test} from 'vitest';
import {bedsideModel} from '../src/bedside/model';
import {inputs,lab,at,evidence} from './bedsideFixtures';
test('rejects wrong-patient and unconfirmed-cutoff evidence instead of displaying it as the patient latest',()=>{
 const p=inputs();p.catalog!.laboratory_reports[0].fact.binding.target.patient_id='another-patient';expect(bedsideModel(p).valid).toBe(false);
 const p2=inputs();p2.catalog!.cutoff.fact_watermark++;expect(bedsideModel(p2).valid).toBe(false);
});
test('keeps observations separate from serum reports and excludes superseded corrections from the latest result',()=>{
 const p=inputs();const old=lab('chem','1.0');old.superseded=true;p.catalog!.laboratory_reports=[old,lab('chem','2.0','2026-10-08T09:50:00Z')];
 p.catalog!.items=[evidence('core','observation',{concept_id:'synthetic-serum-creatinine',value:{value:'3.0',unit:{raw:'mg/dL'}},occurred:{source_timestamp:'2026-10-08T10:00:00Z'}})];
 const m=bedsideModel(p);expect(m.valid).toBe(true);expect(m.results.find(r=>r.origin==='laboratory')!.latest?.value).toBe('2.0 mg/dL');expect(m.results.find(r=>r.origin==='observation')!.latest?.value).toBe('3.0 mg/dL');
});
test('does not arbitrarily choose simultaneous or untimed results and never presents future results as current',()=>{
 const p=inputs();p.catalog!.laboratory_reports=[lab('a','1.0'),lab('b','2.0')];let m=bedsideModel(p);expect(m.results[0].latest).toBeUndefined();expect(m.results[0].ambiguous).toBe(true);
 p.catalog!.laboratory_reports=[lab('future','4.0','2026-10-08T11:00:00Z')];expect(bedsideModel(p).results[0].latest).toBeUndefined();
 const unknown=lab('unknown','5');unknown.fact.times={collected:{status:'unknown'}};p.catalog!.laboratory_reports=[unknown];expect(bedsideModel(p).results[0].latest).toBeUndefined();
});
test('flags a conflicted latest result without silently presenting an earlier value as current',()=>{
 const p=inputs();const next=lab('new','2.0','2026-10-08T09:55:00Z');next.fact.conflict='unresolved';p.catalog!.laboratory_reports.push(next);const m=bedsideModel(p);expect(m.results[0].latest).toBeUndefined();expect(m.results[0].ambiguous).toBe(true);
});
test('orders the support course by actual observation time and keeps ABG values inside their own report',()=>{
 const p=inputs();const first=structuredClone(p.catalog!.respiratory_records![0]);first.fact.id='early';first.fact.title='HFNC';first.fact.times={occurred:at('2026-10-08T08:00:00Z')};first.terminal_reference.id='early';
 const gas=structuredClone(first);gas.fact.id='gas';gas.terminal_reference.id='gas';gas.fact.category='blood_gas';gas.fact.times={collected:at('2026-10-08T08:50:00Z')};gas.fact.context={sample_type:'arterial',specimen_id:'ABG-0850',oxygen_device:'HFNC'};gas.fact.measurements=[{concept:'ph',label:'pH',quality:'usable',role:'measured',result:{kind:'numeric',raw_value:'7.38',comparator:'=',unit:null}}];p.catalog!.respiratory_records!.push(first,gas);
 const m=bedsideModel(p);expect(m.support.map(e=>e.fact.title)).toEqual(['HFNC','Room air']);expect(m.latestSupport?.fact.title).toBe('Room air');expect(m.gases[0].record.context.specimen_id).toBe('ABG-0850');expect(m.gases[0].record.measurements[0].result).toMatchObject({raw_value:'7.38'});
});
test('does not declare a unique latest when another terminal report has unknown collection time',()=>{
 const p=inputs(),unknown=lab('untimed','5.0');unknown.fact.times={collected:{status:'unknown'},reported:at('2026-10-08T09:30:00Z')};p.catalog!.laboratory_reports.push(unknown);
 expect(bedsideModel(p).results[0].latest).toBeUndefined();expect(bedsideModel(p).results[0].ambiguous).toBe(true);
});
test('does not select support reported after the review cutoff as the latest available support',()=>{
 const p=inputs();p.catalog!.respiratory_records![0].fact.times={occurred:at('2026-10-08T09:45:00Z'),reported:at('2026-10-08T11:00:00Z'),available:at('2026-10-08T11:00:00Z')};
 expect(bedsideModel(p).latestSupport).toBeUndefined();
});
test('retains the predecessor in earlier result history while selecting the corrected terminal report',()=>{
 const p=inputs(),old=lab('chem','1.0');old.superseded=true;old.terminal_reference.version='2';const next=lab('chem','2.0');next.fact.revision='2';next.terminal_reference.version='2';next.fact.change_state='corrected';p.catalog!.laboratory_reports=[old,next];
 const group=bedsideModel(p).results[0];expect(group.readings.map(r=>r.value)).toEqual(['1.0 mg/dL','2.0 mg/dL']);expect(group.latest!.value).toBe('2.0 mg/dL');
});
test('reads the real ClinicalObservation quantity and event time without inventing a report-status requirement',()=>{
 const p=inputs();const core=evidence('core','observation',{concept_id:'synthetic-serum-creatinine',value:{status:'known',value:{value:'2.000',unit:{raw:'mg/dL'}}},time:{event:'2026-10-08T10:00:00Z',recorded:'2026-10-08T10:00:00Z',precision:'instant'}});delete core.fact.record_status;delete core.fact.report_status;p.catalog!.items=[core];
 const group=bedsideModel(p).results.find(r=>r.origin==='observation')!;expect(group.latest!.value).toBe('2.000 mg/dL');expect(group.latest!.time).toBe('2026-10-08T10:00:00Z');
});
