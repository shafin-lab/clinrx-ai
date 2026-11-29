import type {BedsideModel} from './model';
import type {MedicationSource,TransitionEvent} from '../discharge/transitionMedications';
import {timeLabel} from './model';
function Source({source}:{source:MedicationSource}){return <details><summary>Source · {source.fact.id} · revision {source.fact.revision}</summary><pre>{JSON.stringify(source.fact,null,2)}</pre></details>;}
function History({events}:{events:TransitionEvent[]}){return <div className="bedside-table"><table><caption>Actual medication events</caption><thead><tr><th>Time</th><th>Event</th><th>Dose / route</th><th>Reason</th></tr></thead><tbody>{events.map((e,n)=><tr key={n}><td>{timeLabel(e.time||null)}</td><td>{e.status}</td><td>{e.dose} · {e.route}</td><td>{e.reason}{e.reference&&<small>Prescription {e.reference.id} / {e.reference.version}</small>}<Source source={e.source}/></td></tr>)}</tbody></table></div>;}
export function BedsideMedicines({model,confirmed,coverage,onAntimicrobials}:{model:BedsideModel;confirmed:boolean;coverage?:string;onAntimicrobials:()=>void}){
 const meds=model.transition.medications;
 return <section><div className="bedside-section-head"><h2>Medicines &amp; actual doses</h2><span>2 / 3 · Check continuity</span></div><p>Recorded prescriptions and transition decisions. Missing events do not mean missed doses.</p>
 {!confirmed&&<p role="status">Medication history is loading or unconfirmed. Review saving is unavailable.</p>}
 <p>{meds.unresolved} medication reconciliation items need review.</p>
 <div className="bedside-table"><table aria-label="Bedside medication continuity"><thead><tr><th>Medicine · dose · route · frequency</th><th>Latest actual event</th><th>Transition decision</th></tr></thead><tbody>{meds.rows.map(row=><tr key={row.key}><td><strong>{row.medicine}</strong><p>{row.dose} · {row.route} · {row.frequency}</p><small>Prescription {row.source.fact.id} · {row.status}</small><details><summary>Details &amp; history · {row.medicine}</summary>{row.history.length?<History events={row.history}/>:<p>No administration in supplied records.</p>}{row.revisions.map((source,n)=><Source key={n} source={source}/>)}{row.decisions.map((source,n)=><Source key={n} source={source}/>)}</details></td><td>{row.latest}</td><td>{row.decision}{row.issues.map(issue=><p className="bedside-warning" key={issue}>{issue}</p>)}</td></tr>)}</tbody></table></div>
 {!meds.rows.length&&<p>No prescriptions supplied.</p>}
 {!!meds.unlinked.length&&<details><summary>Unlinked actual events · {meds.unlinked.length} · need review</summary><History events={meds.unlinked}/></details>}
 {!!meds.orphanDecisions.length&&<details><summary>Decisions without an exact prescription · {meds.orphanDecisions.length} · need review</summary>{meds.orphanDecisions.map((source,n)=><Source key={n} source={source}/>)}</details>}
 <details><summary>History coverage</summary><p>{coverage==='seven-day'?'Antimicrobial events cover the existing seven-day history at this cutoff.':'Only selected-period antimicrobial history is confirmed; earlier-only courses remain unknown.'} Other medicines use the supplied shared catalog. A held prescription and a held individual dose are different records.</p></details>
 <button type="button" className="secondary" onClick={onAntimicrobials}>Antimicrobial prescriptions, cultures &amp; reference library</button>
 </section>;
}
