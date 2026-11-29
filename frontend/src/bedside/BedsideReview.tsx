import {useLayoutEffect,useRef,useState,type FormEvent} from 'react';
import type {SavedReview,ReviewScope} from '../clinical/savedReviewStore';
import type {useSavedReviews} from '../clinical/useSavedReviews';
import type {BedsideModel} from './model';
export interface BedsideDraft {reviewer:string;rationale:string;nextReview:string;plan:string}
export type BedsideSaved=ReturnType<typeof useSavedReviews<BedsideDraft>>;
const blank:BedsideDraft={reviewer:'',rationale:'',nextReview:'',plan:''};
export function BedsideReview({model,signature,scope,saved,current,guarded,requested}:{model:BedsideModel;signature:string;scope?:ReviewScope;saved:BedsideSaved;current:boolean;guarded:boolean;requested:{start:string;end:string}}){
 const [draft,setDraft]=useState(blank),[started,setStarted]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[status,setStatus]=useState('');
 const latest=useRef(''),pending=useRef(false);const confirmed=current&&model.complete&&!!signature&&!guarded;
 useLayoutEffect(()=>{latest.current=confirmed?model.identity:'';return()=>{latest.current='';};},[confirmed,model.identity]);
 const stale=!!started&&started!==model.identity;
 function change(field:keyof BedsideDraft,value:string){if(!started)setStarted(model.identity);setDraft(d=>({...d,[field]:value}));setStatus('');setError('');}
 async function submit(event:FormEvent){event.preventDefault();if(pending.current)return;setError('');setStatus('');
  if(!confirmed||!scope||!saved.ready||!started||stale){setError('Review the current evidence before saving.');return;}
  if(model.transition.pins.length>500){setError('This evidence set exceeds the browser review limit. No review was saved.');return;}
  const cleaned={...draft,reviewer:draft.reviewer.trim(),rationale:draft.rationale.trim(),nextReview:draft.nextReview.trim()};
  if(!cleaned.reviewer||!cleaned.rationale||!cleaned.nextReview){setError('Enter the reviewer, assessment and next review.');return;}
  const identity=model.identity;pending.current=true;setBusy(true);
  try{const review:SavedReview<BedsideDraft>={...scope,format:'clinrx-local-review',version:1,id:crypto.randomUUID(),period:{start:requested.start,end:requested.end},snapshot:{signature,cutoff:model.sources[0]?.cutoff??0,pins:model.transition.pins,context:{transitionId:model.transition.planId}},draft:cleaned,recordedAt:new Date().toISOString()};
   await saved.save(review,()=>latest.current===identity);setStatus('Review saved in this browser.');setDraft(blank);setStarted('');
  }catch(cause){setError(cause instanceof Error?cause.message:'Review could not be saved.');}finally{pending.current=false;setBusy(false);}
 }
 return <section aria-label="Bedside assessment"><h2>Review &amp; handover</h2>
  <p>A bedside assessment is separate from prescriptions and handover completion.</p>
  <p>{model.transition.planValid?`Recorded handover: ${String(model.transition.handover?.fact.state??'not documented').replaceAll('_',' ')} · ${String(model.transition.plan?.fact.destination)}`:'No confirmed transfer or discharge plan.'} {model.transition.medications.unresolved} medication items remain unresolved.</p>
  {!confirmed&&<p role="status">Shared evidence is loading or unconfirmed. Review saving is unavailable.</p>}
  <form onSubmit={event=>void submit(event)}><fieldset disabled={!confirmed||!saved.ready||busy||model.transition.pins.length>500}>
   <label>Reviewer<input value={draft.reviewer} onChange={e=>change('reviewer',e.target.value)} maxLength={120} required/></label>
   <label>Assessment &amp; next steps<textarea value={draft.rationale} onChange={e=>change('rationale',e.target.value)} maxLength={2000} rows={4} required/></label>
   <label>Next review<input value={draft.nextReview} onChange={e=>change('nextReview',e.target.value)} maxLength={250} required/></label>
   <div className="bedside-actions"><button type="submit" disabled={stale}>{busy?'Saving…':'Save review'}</button>{started&&<button type="button" className="secondary" onClick={()=>{setDraft(blank);setStarted('');setError('');}}>Clear draft</button>}</div>
  </fieldset></form>
  {model.transition.pins.length>500&&<p role="alert">This evidence set exceeds the browser review limit. Saving is unavailable; all results remain inspectable.</p>}
  {stale&&<p role="alert">Evidence changed after this draft began. Clear the draft and review the new evidence.</p>}
  {(error||saved.issue)&&<p role="alert">{error||saved.issue}</p>}{status&&<p role="status">{status}</p>}
 </section>;
}
