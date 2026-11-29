import {key,pin} from '../api/rf2Client';
import {measurementText} from '../respiratory/respiratoryModel';
import type {RespiratorySample} from '../respiratory/respiratoryModel';
import {cultureOptions} from '../antibioticWorkflow/patientModel';
import type {MicroState} from '../api/microTypes';
import type {BedsideModel,ResultGroup} from './model';
import {timeLabel} from './model';
import {BedsideSource,ResultHistory} from './BedsideEvidence';
function ResultsTable({groups,name}:{groups:ResultGroup[];name:string}){return <div className="bedside-table"><table aria-label={name}><thead><tr><th>Result / specimen</th><th>Latest recorded</th><th>Earlier values / evidence</th></tr></thead><tbody>{groups.map(g=><tr key={g.id}><th>{g.label}<small>{g.specimen} · {g.origin}</small></th><td>{g.latest?<>{g.latest.value}<small>{timeLabel(g.latest.time)}</small>{g.latest.qualifications.map(q=><small key={q}>{q}</small>)}</>:g.ambiguous?'Needs source review':'No unique time-bounded result'}</td><td><ResultHistory group={g}/></td></tr>)}</tbody></table></div>;}
function Gas({sample}:{sample:RespiratorySample}){
 const main=sample.record.measurements.filter(m=>['ph','paco2','pao2','pvco2','pvo2','bicarbonate'].includes(m.concept));
 return <section className="bedside-gas"><h3>{sample.record.title}</h3><p>{sample.record.context.sample_type} · Specimen {sample.record.context.specimen_id??'not recorded'} · {timeLabel(sample.record.times.collected.value)}</p>
 <p className="bedside-muted">Sample-time device: {sample.record.context.oxygen_device??'not recorded'} · FiO₂: {sample.record.measurements.filter(m=>m.concept==='fio2').map(measurementText).join(' / ')||'not recorded'} · Mode: {sample.record.context.ventilator_mode??'not recorded'} · {sample.record.report_status} · {sample.record.record_status}{sample.record.conflict==='unresolved'&&' · Unresolved conflict'}</p>
 <div className="bedside-abg-values">{main.map((m,n)=><span key={n}>{m.label} <strong>{measurementText(m)}</strong>{m.quality!=='usable'&&<small>{m.quality}</small>}</span>)}</div>
 <details><summary>Full ABG report · all parameters</summary><div className="bedside-table"><table aria-label={'Blood gas '+sample.record.context.specimen_id}><thead><tr><th>Parameter</th><th>Reported value</th><th>Method / quality</th></tr></thead><tbody>{sample.record.measurements.map((m,n)=><tr key={n}><th>{m.label}</th><td>{measurementText(m)}</td><td>{m.role.replaceAll('_',' ')} · {m.quality}</td></tr>)}</tbody></table></div>{sample.issues.map(issue=><p key={issue}>{issue}</p>)}{sample.evidence.map(e=><BedsideSource key={key(pin(e))} source={e}/>)}</details></section>;
}
export function BedsideResults({model,micro,onSystem}:{model:BedsideModel;micro?:MicroState;onSystem:(page:'respiratory'|'antibiotics')=>void}){
 const important=new Set(['synthetic-serum-creatinine','creatinine','urea','sodium','potassium','glucose','inr']);
 const primary=model.results.filter(g=>important.has(g.concept)||g.ambiguous),other=model.results.filter(g=>!primary.includes(g));
 const cultures=cultureOptions(micro);
 return <><ResultsTable groups={primary} name="Shared laboratory and observation results"/>
 {other.length>0&&<details><summary>Other results · {other.length}</summary><ResultsTable groups={other} name="Other shared results"/></details>}
 {model.gases.map(sample=><Gas key={sample.id} sample={sample}/>)}{!model.gases.length&&<p>No blood-gas report supplied in this period.</p>}
 <details><summary>Culture reports &amp; susceptibilities · {cultures.length} reported rows</summary>{!model.transition.microConfirmed?<p>Culture evidence unconfirmed.</p>:cultures.length?cultures.map(row=><article key={row.item.fact.id+'/'+row.item.fact.revision}><h3>{row.organism} · {row.specimenName}</h3><p>{row.medicine}: {row.raw} · {row.category} · {row.standard}</p>{row.reasons.map(reason=><small key={reason}>{reason}</small>)}<details><summary>Exact specimen, isolate and susceptibility source</summary><pre>{JSON.stringify({specimen:row.specimen?.fact,isolate:row.isolate?.fact,susceptibility:row.item.fact},null,2)}</pre></details></article>):<p>No linked susceptibility results supplied. This does not establish a negative culture.</p>}<button type="button" className="secondary" onClick={()=>onSystem('antibiotics')}>Open culture review</button></details>
 <details><summary>Imaging &amp; lung function</summary>{model.sources.filter(e=>!e.superseded&&e.fact.kind==='respiratory_record'&&['imaging','lung_function'].includes(String(e.fact.category))).map(e=><div key={key(pin(e))}><h3>{String(e.fact.title)}</h3><p>{String(e.fact.narrative??'Inspect source report')}</p><BedsideSource source={e}/></div>)}<p>Chest imaging and PFT reports retain their own sources. No supplied report does not mean a normal study.</p><button type="button" className="secondary" onClick={()=>onSystem('respiratory')}>Respiratory investigations</button></details></>;
}
