import {expect,it} from 'vitest';
import {transitionMedications} from '../src/discharge/transitionMedications';
import type {Evidence} from '../src/api/rf2Client';
const ref=(id:string,version='1',kind='medication_order')=>({kind,id,version});
function source(kind:string,id:string,extra:Record<string,unknown>={}):Evidence{return {repository:'repo',fact:{kind,id,revision:'1',binding:{target:{patient_id:'p',encounter_id:'e'}},medication:{product_id:'Paracetamol'},prescribed_dose:{amount:{value:'1',unit:{raw:'g'}},basis:'per_dose'},route:'Oral',schedule_text:'Every 8 hours',order_status:'active',...extra},canonical_fact:'{}',digest:'a'.repeat(64),ingestion:{repository_id:'repo',ingestion_sequence:1},cutoff:10,terminal_reference:ref(id,'1',kind),superseded:false,metadata:null};}
const order=(id='rx')=>source('medication_order',id);
const decision=(id='decision',extra:Record<string,unknown>={})=>source('discharge_record',id,{category:'reconciliation',record_status:'recorded',report_status:'final',state:'confirmed',medication_reference:ref('rx'),medication_decision:'continue',...extra});
it('joins an exact medication decision and actual administration without changing source values',()=>{
 const rx=order(),event=source('medication_administration','given',{order:ref('rx'),administered_at:'2026-10-08T09:00:00Z',administered_dose:{amount:{value:'500',unit:{raw:'mg'}},basis:'total_administered'}}),before=JSON.stringify([rx,event]);
 const model=transitionMedications([rx,event],[],[decision()]);expect(model.rows).toHaveLength(1);const row=model.rows[0];expect(row.decision).toBe('Continue');expect(row.issues).toEqual([]);expect(row.history[0].dose).toBe('500 mg');expect(row.dose).toBe('1 g');expect(JSON.stringify([rx,event])).toBe(before);
});
it('keeps missing, pending, stale and conflicting decisions unresolved and never links by medicine name',()=>{
 const a=order(),b=order('another');let m=transitionMedications([a,b],[],[decision()]);expect(m.unresolved).toBe(1);expect(m.rows.find(r=>r.source.fact.id==='another')!.issues.join(' ')).toMatch(/No.*decision/);
 for(const extra of [{state:'pending'},{medication_reference:ref('rx','old')},{record_status:'withdrawn'},{report_status:'preliminary'}]){m=transitionMedications([a],[],[decision('d',extra)]);expect(m.unresolved).toBeGreaterThan(0);expect(m.rows[0].issues.length).toBeGreaterThan(0);}
 m=transitionMedications([a],[],[decision(),decision('different',{medication_decision:'stop'})]);expect(m.rows[0].issues.join(' ')).toMatch(/Conflicting/);
});
it('shows a source hold decision and separates unlinked administrations and decision-only sources',()=>{
 const event=source('medication_administration','unlinked',{administered_at:'2026-10-08T08:00:00Z',administered_dose:{amount:{value:'1',unit:{raw:'g'}},basis:'total_administered'}});
 const m=transitionMedications([order(),event],[],[decision('held',{medication_decision:'hold'}),decision('missing',{medication_reference:ref('missing')})]);expect(m.rows.find(r=>r.source.fact.id==='rx')!.decision).toBe('Hold');expect(m.unlinked).toHaveLength(1);expect(m.orphanDecisions).toHaveLength(1);expect(m.unresolved).toBe(2);
});
it('keeps exact order correction history, rejects mismatches and ambiguous revision families',()=>{
 const old=order(),next=source('medication_order','rx',{revision:'2',supersedes:ref('rx'),prescribed_dose:{amount:{value:'500',unit:{raw:'mg'}},basis:'per_dose'}});
 const given=source('medication_administration','given',{order:ref('rx'),administered_at:'2026-10-08T08:00:00Z',administered_dose:{amount:{value:'1',unit:{raw:'g'}},basis:'total_administered'}});
 let m=transitionMedications([old,next,given],[],[decision('d',{medication_reference:ref('rx','2')})]);expect(m.rows).toHaveLength(1);expect(m.rows[0].dose).toBe('500 mg');expect(m.rows[0].history[0].dose).toBe('1 g');expect(m.rows[0].history[0].reference!.version).toBe('1');
 const mismatched={...given,fact:{...given.fact,medication:{product_id:'Different medicine'}}};expect(transitionMedications([old,next,mismatched],[],[decision()]).rows[0].issues.join(' ')).toMatch(/identity/);
 const fork={...next,fact:{...next.fact,revision:'fork'}};expect(transitionMedications([old,next,fork],[],[decision()]).rows[0].issues.join(' ')).toMatch(/Conflicting/);
});
it('treats multiple events at the same instant as simultaneous rather than picking by input order',()=>{
 const events=['2026-10-08T09:00:00Z','2026-10-08T14:30:00+05:30'].map((at,n)=>source('medication_administration','given'+n,{order:ref('rx'),administered_at:at,administered_dose:{amount:{value:'1',unit:{raw:'g'}},basis:'total_administered'}}));
 expect(transitionMedications([order(),...events],[],[decision()]).rows[0].latest).toMatch(/2 events/);
});

it('never hides a pending or unresolved concurrent decision behind a confirmed same-value decision',()=>{
 for(const alternate of [decision('pending',{state:'pending'}),decision('cancelled',{state:'cancelled'}),decision('preliminary',{report_status:'preliminary'}),decision('unresolved',{conflict:'unresolved'})])for(const ds of [[decision(),alternate],[alternate,decision()]])expect(transitionMedications([order()],[],ds).unresolved).toBeGreaterThan(0);
});
it('flags missing exact antimicrobial prescription revisions and a Continue against discontinued status',()=>{
 const rx={fact:{...order().fact,kind:'antimicrobial_order',revision:'2',supersedes:ref('rx','1','antimicrobial_order'),antimicrobial:{raw_display:'Meropenem'},route:{raw_display:'IV'},order_status:'active',domain_bindings:[]},expected_digest:'a'.repeat(64)} as any;
 const given={fact:{...rx.fact,kind:'antimicrobial_administration',id:'given',revision:'1',supersedes:null,administered:{status:'known',precision:'instant',value:'2026-10-08T09:00:00Z'},administered_dose:{amount:{value:'1',unit:{raw:'g'}},basis:'total_administered'},domain_bindings:[{role:'order',status:'resolved',exact:ref('rx','1','antimicrobial_order')}]},expected_digest:'b'.repeat(64)} as any;
 const d=decision('abx',{medication_reference:ref('rx','2','antimicrobial_order')});expect(transitionMedications([], [rx,given],[d]).rows[0].issues.join(' ')).toMatch(/Referenced prescription revision unavailable/);
 rx.fact.order_status='discontinued';expect(transitionMedications([],[rx],[d]).rows[0].issues.join(' ')).toMatch(/Continue decision conflicts/);
});
it('retains an unlinked conflicting decision as unresolved instead of silently dropping it',()=>{const m=transitionMedications([],[],[decision('orphan',{conflict:'unresolved',medication_reference:ref('absent')})]);expect(m.orphanDecisions).toHaveLength(1);expect(m.unresolved).toBe(1);});
