import fixture from './fixtures/rf2-api.json';
import respiratory from './fixtures/respiratory-linked-catalog.json';
import type {Catalog,Evidence} from '../src/api/rf2Client';
import type {AntibioticBundle} from '../src/api/antibioticClient';
import type {Inputs} from '../src/discharge/model';
export const requested={patient:'synthetic-p1',encounter:'synthetic-e1',start:'2026-10-08T08:00:00Z',end:'2026-10-08T10:00:00Z'};
export function evidence(id:string,kind:string,extra:Record<string,unknown>={}):Evidence {
 return {...structuredClone(fixture.weight),metadata:null,fact:{...structuredClone(fixture.weight.fact),kind,id,revision:'1',record_status:'recorded',report_status:'final',conflict:'unknown',...extra},terminal_reference:{kind,id,version:'1'}} as Evidence;
}
export const at=(value:string)=>({status:'known',precision:'instant',value,lower:null,upper:null});
export function lab(id:string,creatinine:string,time='2026-10-08T09:10:00Z'):Evidence {
 return evidence(id,'laboratory_report',{source_panel:{raw_display:'Chemistry'},times:{collected:at(time),reported:at(time),available:at(time)},specimen:{specimen_type:{raw_display:'Serum',code:'serum'}},components:[{component_id:'cr',mapped_concept:'creatinine',test_code:{raw_display:'Creatinine',code:'CR',namespace:'test'},result:{kind:'numeric',raw_value:creatinine,comparator:'=',unit:{raw_display:'mg/dL'}}}]});
}
export function inputs():Inputs {
 const catalog=structuredClone(fixture.catalog) as unknown as Catalog;
 catalog.items=[];catalog.laboratory_reports=[lab('chem','1.4')];
 const template=structuredClone(respiratory.respiratory_records[0]) as unknown as Evidence;
 catalog.respiratory_records=[{...template,repository:catalog.repository,cutoff:catalog.cutoff.fact_watermark,ingestion:{...template.ingestion,repository_id:catalog.repository,ingestion_sequence:1},fact:{...template.fact,id:'support',binding:{target:{patient_id:requested.patient,encounter_id:requested.encounter}},title:'Room air',times:{occurred:at('2026-10-08T09:45:00Z')},context:{oxygen_device:'room_air'},measurements:[]},terminal_reference:{kind:'respiratory_record',id:'support',version:'1'}}];
 const plan=evidence('transfer','discharge_record',{transition_id:'transfer',transition:'icu_to_ward',category:'handover',destination:'Ward 3',state:'pending',narrative:'Handover pending.'});catalog.discharge_records=[plan];
 return {catalog,requested,devices:{status:'ready',history:{episodes:[],procedures:[],outputs:[]}},m10:{loading:false,snapshot:{repository:catalog.repository,cutoff:catalog.cutoff.fact_watermark,patient_id:requested.patient,encounter_id:requested.encounter,review_start:requested.start,review_end:requested.end,items:[],totals:{},evidence:{},execution_enabled:false}},bundle:{renal:catalog,execution_enabled:false,micro:{assembly:{request:{scope:catalog.combined.context.scope},snapshot:{items:[]}}}} as unknown as AntibioticBundle};
}
