import {useEffect,useState} from 'react';
import {hash,key,pin} from '../api/rf2Client';
import type {Inputs} from '../discharge/model';
import type {ReviewScope} from '../clinical/savedReviewStore';
import {useSavedReviews} from '../clinical/useSavedReviews';
import {useTransitionMedicationHistory} from '../discharge/useTransitionMedicationHistory';
import {asObject,respiratoryTime} from '../respiratory/respiratoryModel';
import {bedsideModel,supportText,timeLabel,knownBy} from './model';
import {BedsideReview,type BedsideDraft} from './BedsideReview';
import {BedsideMedicines} from './BedsideMedicines';
import {BedsideSource as Source} from './BedsideEvidence';
import {BedsideResults} from './BedsideResults';
import './bedside.css';
export type BedsidePage='overview'|'chart'|'results'|'medicines'|'review';
export const bedsidePages:Record<BedsidePage,string>={overview:'Overview',chart:'Chart',results:'Results',medicines:'Medicines',review:'Review & handover'};
type Props=Inputs&{page:BedsidePage;current:boolean;guarded:boolean;onNavigate:(page:BedsidePage)=>void;onSystem:(page:'respiratory'|'antibiotics'|'discharge'|'recorded-overview'|'entry')=>void;onRefresh:()=>Promise<void>};
export function BedsideWorkspace(props:Props){
 const history=useTransitionMedicationHistory(props.bundle,props.current&&!props.guarded);
 const model=bedsideModel({...props,medicationHistory:history});
 const confirmed=props.current&&model.valid&&!props.guarded;
 const [hashed,setHashed]=useState({identity:'',signature:''});
 useEffect(()=>{let active=true;void hash(model.identity).then(signature=>{if(active)setHashed({identity:model.identity,signature});}).catch(()=>{if(active)setHashed({identity:'',signature:''});});return()=>{active=false;};},[model.identity]);
 const signature=hashed.identity===model.identity?hashed.signature:'';
 const scope:ReviewScope|undefined=model.valid&&props.catalog?{domain:'BEDSIDE',patient:props.requested.patient,encounter:props.requested.encounter,repository:props.catalog.repository}:undefined;
 const saved=useSavedReviews<BedsideDraft>(scope),latest=saved.reviews[0];
 const matches=confirmed&&model.complete&&!!signature&&latest?.snapshot.signature===signature;
 const reviewLabel=!confirmed||!model.complete||!signature?'Review evidence unconfirmed':!latest?'No bedside review saved':matches?'Review saved · matches current evidence':'Review needed · evidence changed';
 const relevant=['synthetic-serum-creatinine','creatinine','glucose'].flatMap(concept=>model.results.filter(g=>g.latest&&g.concept===concept));
 const vitals=model.results.filter(g=>g.origin==='vital');
 const vitalTimes=[...new Set(vitals.map(g=>g.latest?.time??null))];
 const vitalNames:Record<string,string>={heart_rate:'HR',respiratory_rate:'RR',systemic_systolic:'SBP',systemic_diastolic:'DBP',spo2:'SpO₂',systemic_mean:'MAP'};
 const changed=model.results.filter(g=>g.latest&&g.readings.filter(r=>r.eligible&&r.time).length>1&&g.readings.some(r=>r.eligible&&r.time!==g.latest!.time&&r.value!==g.latest!.value));
 const next=(page:BedsidePage)=>props.onNavigate(page);
 return <div className="bedside-content">
  {!confirmed&&<div role="status" className="bedside-notice">Shared patient evidence is loading or unconfirmed. Values are withheld until refresh confirms the patient and sources.</div>}
  {history?.error&&<p role="alert">{history.error}</p>}
  <section hidden={props.page!=='overview'} aria-label="Compact patient overview"><div className="bedside-section-head"><h2>At the bedside</h2><span>Latest recorded information</span></div>
   {confirmed&&<><div className="bedside-metrics"><div><small>Breathing · {timeLabel(model.latestSupport?respiratoryTime(model.latestSupport):null)}</small><strong>{model.latestSupport?String(asObject(model.latestSupport.fact.context).oxygen_device??model.latestSupport.fact.title).replaceAll('_',' ').replace(/^./,c=>c.toUpperCase()):model.supportAmbiguous?'Conflicting support records':'Not established'}</strong></div>{relevant.slice(0,3).map(g=><div key={g.id}><small>{g.label} · {timeLabel(g.latest!.time)}</small><strong>{g.latest!.value}</strong><small>{g.specimen}</small></div>)}</div>
   {vitalTimes.map(at=><p className="bedside-muted" key={at??'untimed'}>Vitals · {timeLabel(at)} · {vitals.filter(g=>(g.latest?.time??null)===at).map(g=>(vitalNames[g.concept]??g.label)+': '+(g.latest?.value??'Needs source review')).join(' / ')}</p>)}
   <p className="bedside-muted">Each measurement retains its own time. Earlier oxygen saturation is not assumed to describe the latest support.</p>
   <div className="bedside-overview-columns"><section><h3>What changed / needs attention</h3><ul>{model.support.length>1&&<li>Breathing support changed · {model.support.length} recorded points. <button type="button" className="bedside-link" onClick={()=>next('chart')}>See course →</button></li>}{changed.slice(0,3).map(g=><li key={g.id}>{g.label}: {g.latest!.value} · earlier results available.</li>)}{model.results.some(g=>g.ambiguous)&&<li>Conflicting or simultaneous results need source review.</li>}{!changed.length&&model.support.length<2&&<li>Inspect the recorded results and medication decisions.</li>}</ul></section>
   <section className="bedside-next"><small>NEXT TASK</small><h3>Review the changes</h3><p>{model.transition.medications.unresolved} medication reconciliation items need review.</p><p>{reviewLabel}</p><button type="button" onClick={()=>next('results')}>Review changes →</button></section></div>
   {latest&&<section className="bedside-latest-review"><h3>Latest bedside review</h3><p role="status">{reviewLabel}</p><p>{latest.draft.rationale}</p><small>{latest.draft.reviewer} · Next: {latest.draft.nextReview} · Saved {timeLabel(latest.recordedAt)}</small></section>}
   <details><summary>Other patient context &amp; detailed systems</summary><p>{model.transition.planValid?`Recorded destination: ${String(model.transition.plan?.fact.destination)} · Handover: ${String(model.transition.handover?.fact.state??'not documented')}`:'No confirmed transition plan.'}</p><p>Saved system reviews and the full recorded patient course remain available.</p><button type="button" className="secondary" onClick={()=>props.onSystem('recorded-overview')}>Open detailed patient course &amp; system reviews</button></details></>}
   <div className="bedside-actions"><button type="button" className="secondary" disabled={props.guarded} onClick={()=>void props.onRefresh().catch(()=>{})}>Refresh evidence</button></div>
  </section>
  <section hidden={props.page!=='chart'} aria-label="Connected patient course"><h2>Patient course</h2><p>Respiratory support at each recorded time.</p>{confirmed&&model.support.map(e=><article className="bedside-course-point" key={key(pin(e))}><time>{timeLabel(respiratoryTime(e))}</time><div><h3>{String(e.fact.title)}</h3><p>{supportText(e)}</p>{e.fact.conflict==='unresolved'&&<p className="bedside-warning">Unresolved source conflict</p>}{!knownBy(e,props.requested.end)&&<p className="bedside-warning">Report was not available at this review time.</p>}<Source source={e}/></div></article>)}{confirmed&&!model.support.length&&<p>No time-bounded support records supplied.</p>}<div className="bedside-actions"><button type="button" className="secondary" disabled={props.guarded} onClick={()=>props.onSystem('entry')}>Record an observation</button><button type="button" className="secondary" onClick={()=>props.onSystem('recorded-overview')}>Full patient course</button><button type="button" onClick={()=>next('results')}>Inspect results →</button></div></section>
  <section hidden={props.page!=='results'}><div className="bedside-section-head"><h2>Results</h2><span>1 / 3 · Inspect evidence</span></div>{confirmed&&<BedsideResults model={model} micro={props.bundle?.micro} onSystem={props.onSystem}/>}<div className="bedside-actions"><button type="button" className="secondary" onClick={()=>next('overview')}>Back to overview</button><button type="button" onClick={()=>next('medicines')}>Review medicines →</button></div></section>
  <div hidden={props.page!=='medicines'}>{confirmed&&<BedsideMedicines model={model} confirmed={model.complete} coverage={history?.coverage} onAntimicrobials={()=>props.onSystem('antibiotics')}/>}<div className="bedside-actions"><button type="button" className="secondary" onClick={()=>next('results')}>Back to results</button><button type="button" onClick={()=>next('review')}>Complete review →</button></div></div>
  <div hidden={props.page!=='review'}><BedsideReview model={model} signature={signature} scope={scope} saved={saved} requested={props.requested} current={confirmed} guarded={props.guarded}/>{latest&&<section><h3>Saved bedside review</h3><p>{reviewLabel}</p><p>{latest.draft.rationale}</p><small>{latest.draft.reviewer} · Next: {latest.draft.nextReview}</small><details><summary>Earlier reviews &amp; exact reviewed references</summary>{saved.reviews.map(r=><article key={r.id}><h4>{r.draft.reviewer} · {timeLabel(r.recordedAt)}</h4><p>{r.draft.rationale}</p><pre>{JSON.stringify(r.snapshot,null,2)}</pre></article>)}</details></section>}<div className="bedside-actions"><button type="button" className="secondary" onClick={()=>next('medicines')}>Back to medicines</button><button type="button" onClick={()=>next('overview')}>Return to overview →</button><button type="button" className="secondary" onClick={()=>props.onSystem('discharge')}>Open transfer / discharge plan</button></div></div>
 </div>;
}
