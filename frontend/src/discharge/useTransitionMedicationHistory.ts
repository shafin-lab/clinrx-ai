import {useEffect,useState} from 'react';
import {AntibioticClient,type AntibioticBundle} from '../api/antibioticClient';
import type {Item} from '../api/microTypes';
import {stable} from '../api/rf2Client';
export interface TransitionMedicationHistory {identity:string;items:Item[];confirmed:boolean;coverage:'seven-day'|'selected-period';error?:string}
export function medicationHistoryIdentity(bundle:AntibioticBundle|undefined){return bundle?stable(bundle.micro.assembly.request.scope):'';}
export function useTransitionMedicationHistory(bundle:AntibioticBundle|undefined,current:boolean){
 const [client]=useState(()=>new AntibioticClient()),[loaded,setLoaded]=useState<TransitionMedicationHistory>(),identity=medicationHistoryIdentity(bundle);
 const state=bundle?.micro,reference=state?.assembly.snapshot.items?.find(i=>String(i.fact.kind).startsWith('antimicrobial_'))?.fact;
 const selected=reference?stable({kind:reference.kind,id:reference.id,version:reference.revision}):'';
 useEffect(()=>{let active=true;if(!current||!state||!identity)return;setLoaded(undefined);
  if(!selected){setLoaded({identity,items:[],confirmed:true,coverage:'selected-period'});return;}
  void client.courseHistory(state,JSON.parse(selected)).then(result=>{if(active)setLoaded({identity,items:(result.assembly.snapshot.items??[]).filter(item=>String(item.fact.kind).startsWith('antimicrobial_')),confirmed:true,coverage:'seven-day'});}).catch(()=>{if(active)setLoaded({identity,items:[],confirmed:false,coverage:'selected-period',error:'Previous antimicrobial history could not be confirmed'});});
  return()=>{active=false;};
 },[client,identity,current,selected]);
 return loaded?.identity===identity?loaded:undefined;
}
