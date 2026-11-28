import {render,screen,within} from '@testing-library/react';
import {expect,it} from 'vitest';
import {TransitionMedicationTable} from '../src/discharge/TransitionMedicationTable';
import {transitionMedications} from '../src/discharge/transitionMedications';
import type {Evidence} from '../src/api/rf2Client';
const rx={repository:'repo',fact:{kind:'medication_order',id:'insulin',revision:'1',binding:{target:{patient_id:'p',encounter_id:'e'}},medication:{product_id:'Insulin lispro'},prescribed_dose:{amount:{value:'4',unit:{raw:'units'}},basis:'per_dose'},route:'SC',schedule_text:'Before meals',order_status:'held'},digest:'a',ingestion:{repository_id:'repo',ingestion_sequence:1},cutoff:1,metadata:null,superseded:false} as unknown as Evidence;
it('shows prescription and recorded hold decision together without inventing administration',()=>{
 const d={...rx,fact:{...rx.fact,kind:'discharge_record',id:'decision',category:'reconciliation',medication_reference:{kind:'medication_order',id:'insulin',version:'1'},medication_decision:'hold',state:'confirmed',record_status:'recorded',report_status:'final',narrative:'Hold until oral intake is reviewed.'}} as Evidence;
 render(<TransitionMedicationTable model={transitionMedications([rx],[],[d])} confirmed historyLoading={false}/>);
 const table=screen.getByRole('table',{name:'Transition medication reconciliation'});expect(table).toHaveTextContent('Insulin lispro');expect(table).toHaveTextContent('4 units');expect(table).toHaveTextContent('Hold');expect(table).toHaveTextContent('No administration in supplied records');expect(screen.queryByText('Given')).toBeNull();expect(within(table).getByText('Decision recorded')).toBeInTheDocument();
});
it('makes missing decisions and unknown source coverage explicit',()=>{
 render(<TransitionMedicationTable model={transitionMedications([rx],[],[])} confirmed={false} historyLoading historyError="History unavailable"/>);
 expect(screen.getByText(/No confirmed transition medication decision/)).toBeVisible();expect(screen.getByText(/Shared medication evidence is unconfirmed/)).toBeVisible();expect(screen.getByText(/History unavailable/)).toBeVisible();
});
