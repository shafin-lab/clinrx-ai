import {act,fireEvent,render,screen,waitFor,within} from '@testing-library/react';
import {expect,test,vi} from 'vitest';
import {BedsideWorkspace,type BedsidePage} from '../src/bedside/BedsideWorkspace';
import {inputs,lab} from './bedsideFixtures';
import type {Inputs} from '../src/discharge/model';
import {useState} from 'react';
function Page({data,current=true}:{data:Inputs;current?:boolean}){
 const [page,setPage]=useState<BedsidePage>('overview');
 return <><nav aria-label="Bedside workflow">{(['overview','chart','results','medicines','review'] as const).map(p=><button key={p} onClick={()=>setPage(p)}>{p}</button>)}</nav><BedsideWorkspace {...data} page={page} current={current} guarded={false} onNavigate={setPage} onSystem={()=>{}} onRefresh={async()=>{}}/></>;
}
async function save(){
 fireEvent.click(screen.getByRole('button',{name:'review'}));
 await waitFor(()=>expect(screen.getByRole('button',{name:'Save review'})).toBeEnabled());
 fireEvent.change(screen.getByLabelText('Reviewer'),{target:{value:'Fictional bedside reviewer'}});
 fireEvent.change(screen.getByLabelText('Assessment & next steps'),{target:{value:'Check renal results and medication decisions before handover.'}});
 fireEvent.change(screen.getByLabelText('Next review'),{target:{value:'Before transfer'}});
 fireEvent.click(screen.getByRole('button',{name:'Save review'}));
 expect(await screen.findByText('Review saved in this browser.')).toBeVisible();
}
test('connects the overview, source results and review without duplicating entries',async()=>{
 const p=inputs();render(<Page data={p}/>);
 expect(await screen.findByRole('heading',{name:'At the bedside'})).toBeVisible();
 expect(within(screen.getByRole('region',{name:'Compact patient overview'})).getByText('Room air')).toBeVisible();
 fireEvent.click(screen.getByRole('button',{name:'Review changes →'}));
 expect(await screen.findByRole('heading',{name:'Results'})).toBeVisible();
 expect(within(screen.getByRole('table',{name:'Shared laboratory and observation results'})).getByText('1.4 mg/dL')).toBeVisible();
 fireEvent.click(screen.getByRole('button',{name:'Review medicines →'}));
 expect(await screen.findByRole('heading',{name:'Medicines & actual doses'})).toBeVisible();
 fireEvent.click(screen.getByRole('button',{name:'Complete review →'}));
 expect(await screen.findByLabelText('Assessment & next steps')).toBeVisible();
});
test('restores one bedside review after remount and marks it historical when a result changes',async()=>{
 const p=inputs();const first=render(<Page data={p}/>);await save();
 fireEvent.click(screen.getByRole('button',{name:'overview'}));
 expect(within(screen.getByRole('region',{name:'Compact patient overview'})).getByText('Check renal results and medication decisions before handover.')).toBeVisible();
 first.unmount();const second=render(<Page data={p}/>);
 await waitFor(()=>expect(within(screen.getByRole('region',{name:'Compact patient overview'})).getAllByText('Review saved · matches current evidence')[0]).toBeVisible());
 const changed=inputs();changed.catalog!.laboratory_reports=[lab('new','2.2','2026-10-08T09:55:00Z')];second.rerender(<Page data={changed}/>);
 await waitFor(()=>expect(within(screen.getByRole('region',{name:'Compact patient overview'})).getAllByText('Review needed · evidence changed')[0]).toBeVisible());
 expect(within(screen.getByRole('region',{name:'Compact patient overview'})).getByText('Check renal results and medication decisions before handover.')).toBeVisible();
 expect(Object.keys(localStorage).filter(k=>k.includes('/BEDSIDE/'))).toHaveLength(1);
 expect(Object.keys(localStorage).filter(k=>k.includes('/M21/'))).toHaveLength(0);
});
test('never enables a save against retained or unconfirmed feeds',async()=>{
 const p=inputs();render(<Page data={p} current={false}/>);fireEvent.click(screen.getByRole('button',{name:'review'}));
 expect(screen.getByRole('button',{name:'Save review'})).toBeDisabled();expect(screen.queryByText('Room air')).toBeNull();
});
test('refuses a queued save when evidence changes before the browser lock is acquired',async()=>{
 const p=inputs();const page=render(<Page data={p}/>);
 let release:()=>void=()=>{};const waiting=new Promise<void>(resolve=>{release=resolve;});
 vi.spyOn(navigator.locks,'request').mockImplementation(async(...args:unknown[])=>{await waiting;return (args[1] as (lock:Lock)=>unknown)({} as Lock);});
 fireEvent.click(screen.getByRole('button',{name:'review'}));
 await waitFor(()=>expect(screen.getByRole('button',{name:'Save review'})).toBeEnabled());
 for(const [label,value] of Object.entries({'Reviewer':'Fictional queued reviewer','Assessment & next steps':'Reviewed the source results.','Next review':'Before transfer'}))fireEvent.change(screen.getByLabelText(label),{target:{value}});
 fireEvent.click(screen.getByRole('button',{name:'Save review'}));
 const changed=inputs();changed.catalog!.laboratory_reports=[lab('new','2.2')];page.rerender(<Page data={changed}/>);
 await act(async()=>{release();});
 expect(await screen.findByText(/Evidence changed before the review could be saved/)).toBeVisible();
 expect(Object.keys(localStorage).filter(k=>k.includes('/BEDSIDE/'))).toHaveLength(0);
});
test('keeps other results one click away without crowding the initial review',()=>{
 const p=inputs();const alt=lab('liver','30');(alt.fact.components as any[])[0].mapped_concept='alt';(alt.fact.components as any[])[0].test_code.raw_display='ALT';p.catalog!.laboratory_reports.push(alt);
 render(<Page data={p}/>);fireEvent.click(screen.getByRole('button',{name:'results'}));
 const other=screen.getByText(/Other results · 1/);expect(screen.getByText('ALT')).not.toBeVisible();fireEvent.click(other);expect(screen.getByText('ALT')).toBeVisible();
});
