import {act,renderHook,waitFor} from '@testing-library/react';
import {it,expect,vi} from 'vitest';
import {AntibioticClient,type AntibioticBundle} from '../src/api/antibioticClient';
import {useTransitionMedicationHistory} from '../src/discharge/useTransitionMedicationHistory';
const bundle=(watermark:number)=>({micro:{assembly:{request:{scope:{repository_cutoff:{repository_id:'r',fact_watermark:watermark},patient_id:'p',encounter_id:'e',review_start:'s',review_end:'e'}},snapshot:{items:[{fact:{kind:'antimicrobial_order',id:'rx',revision:'1'}}]}}}} as unknown as AntibioticBundle);
it('ignores a delayed history response after changing the patient snapshot',async()=>{
 let release!:(v:Awaited<ReturnType<AntibioticClient['courseHistory']>>)=>void;const old=bundle(1),next=bundle(2),spy=vi.spyOn(AntibioticClient.prototype,'courseHistory').mockImplementationOnce(()=>new Promise(resolve=>{release=resolve;})).mockResolvedValueOnce({assembly:{snapshot:{items:[]}}} as any);
 const view=renderHook(({b})=>useTransitionMedicationHistory(b,true),{initialProps:{b:old}});await waitFor(()=>expect(spy).toHaveBeenCalledTimes(1));view.rerender({b:next});await waitFor(()=>expect(view.result.current?.confirmed).toBe(true));const identity=view.result.current?.identity;
 await act(async()=>release({assembly:{snapshot:{items:[{fact:{id:'stale'}}]}}} as any));expect(view.result.current?.identity).toBe(identity);expect(view.result.current?.items).toEqual([]);
});
it('keeps history failures explicit instead of claiming complete history',async()=>{vi.spyOn(AntibioticClient.prototype,'courseHistory').mockRejectedValue(Error('offline'));const view=renderHook(()=>useTransitionMedicationHistory(bundle(1),true));await waitFor(()=>expect(view.result.current?.error).toMatch(/could not be confirmed/));expect(view.result.current?.confirmed).toBe(false);});

it('does not label absent selected-period antimicrobial sources as an empty confirmed seven-day history',async()=>{const b=bundle(1);(b.micro.assembly.snapshot as any).items=[];const spy=vi.spyOn(AntibioticClient.prototype,'courseHistory');const view=renderHook(()=>useTransitionMedicationHistory(b,true));await waitFor(()=>expect(view.result.current?.coverage).toBe('selected-period'));expect(spy).not.toHaveBeenCalled();});
