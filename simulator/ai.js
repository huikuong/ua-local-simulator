(function(root){'use strict';
const extraAI=typeof module!=='undefined'&&module.exports?require('./all-ai'):root.UAAllAI;
const cardValue=(g,u)=>{const c=g.card(u);return c.bp/850+c.cost*.4+(c.spec.raid?2:0)+(c.type==='event'?2:0);};
// Strategy uses our hand and public zones only. Never estimate a draw by looking
// at a hidden deck card, or infer an opponent's hand from the engine state.
let decisionCache=null;
function cached(g,key,fn){if(decisionCache?.g!==g)return fn();if(!decisionCache.values.has(key))decisionCache.values.set(key,fn());return decisionCache.values.get(key);}
// Cache only for one immutable decision, then discard it before the action.
function locate(g,id){return cached(g,'loc:'+id,()=>g.locate(id));}
function tacticalBP(g,u){return cached(g,'bp:'+u.uid,()=>g.bp(u));}
function visibleEnergy(g,o){return cached(g,'energy:'+o,()=>g.energy(o));}
function keyword(g,u,k){return cached(g,'keyword:'+u.uid+':'+k,()=>g.keyword(u,k));}
function targets(g,f,o,src){return cached(g,'targets:'+o+':'+src+':'+JSON.stringify(f),()=>g.targets(f,o,src));}
function handValue(g,o,u){return cached(g,'hand:'+o+':'+u.uid,()=>rawHandValue(g,o,u));}
function fieldValue(g,u,viewer=u.owner){return cached(g,'field:'+viewer+':'+u.uid,()=>rawFieldValue(g,u,viewer));}
function effectEstimate(g,o,src,jobs,target,depth=0,excluded=new Set(),entry=null,budget={remaining:120}){return depth===0?cached(g,'effect:'+o+':'+src+':'+target+':'+JSON.stringify([jobs,entry]),()=>rawEffectEstimate(g,o,src,jobs,target,depth,excluded,entry,budget)):rawEffectEstimate(g,o,src,jobs,target,depth,excluded,entry,budget);}
function walk(x,fn){if(!x||typeof x!=='object')return;fn(x);for(const v of Object.values(x))if(v&&typeof v==='object')walk(v,fn);}
function knownPlans(g,o){return cached(g,'plans:'+o,()=>[...g.field(o),...g.state.players[o].hand].map(x=>({u:x,spec:g.spec(x)})));}
function namedRequirement(g,u,f){return (f.name&&g.named(u,f.name))||(f.names?.some(n=>g.named(u,n)))||(f.nameContains&&g.names(u).some(n=>n.includes(f.nameContains)));}
function componentValue(g,o,u){return cached(g,'component:'+o+':'+u.uid,()=>{
 const p=g.state.players[o],c=g.card(u),field=g.field(o);let score=0;
 if(c.type==='character'&&!c.spec.raid){const upper=p.hand.filter(h=>h.uid!==u.uid&&g.card(h).spec.raid&&g.canRaid(h,u));if(upper.length){const onField=field.some(b=>upper.some(h=>g.canRaid(h,b))),inHand=p.hand.some(b=>b.uid!==u.uid&&upper.some(h=>g.canRaid(h,b)));score+=onField?1:inHand?3:9;}}
 if(c.spec.raid){const bases=field.filter(b=>g.canRaid(u,b));score+=bases.length?3:0;const duplicates=p.hand.filter(h=>h.id===u.id&&h.uid!==u.uid).length;score-=Math.min(6,duplicates*3);}
 for(const plan of knownPlans(g,o)){if(plan.u.uid===u.uid)continue;let missing=false;walk(plan.spec,x=>{if(x.side==='enemy'||x.zone==='grave'||x.zone==='removed')return;if(namedRequirement(g,u,x)&&!field.some(b=>b.uid!==u.uid&&namedRequirement(g,b,x)))missing=true;});if(missing)score+=2;}
 // One green event enables both Sunraku's defense and Emul's revival; further
 // copies are useful costs rather than all being hoarded as finishers.
 if(c.series==='SNF'&&c.color==='green'&&g.isType(u,'event')&&field.some(x=>['SNF-1-007','SNF-1-014','SNF-1-015'].includes(x.id))){const n=p.hand.filter(x=>g.card(x).color==='green'&&g.isType(x,'event')).length;score+=n<=1?5:1;}
 return Math.min(12,score);
 });}
function graveValue(g,o,u){return cached(g,'grave:'+o+':'+u.uid,()=>{
 const c=g.card(u),p=g.state.players[o];let v=0;
 if(g.named(u,'宿傩的手指'))v+=p.grave.filter(x=>g.named(x,'宿傩的手指')).length<4?14:6;
 if(c.id==='SNF-1-040')v+=4;
 if(c.series==='BAC'&&c.spec.onGraveSelected?.length)v+=c.id==='BAC-1-101'?8:6;
 if(c.series==='NIK'&&c.type==='event'&&g.field(o).some(x=>x.id==='NIK-1-011'))v+=2; // Its own-effect discard replaces the card.
 for(const plan of knownPlans(g,o))walk(plan.spec,x=>{const f=x.filter;if(!f||!(f.zone==='grave'||Array.isArray(f.zone)&&f.zone.includes('grave'))||f.side==='enemy')return;if(!namedRequirement(g,u,f))return;if(!p.grave.some(b=>namedRequirement(g,b,f)))v=Math.max(v,5);});
 return v;
 });}
function rawHandValue(g,o,u){const p=g.state.players[o],c=g.card(u),sp=g.spec(u);let v=cardValue(g,u)+developmentValue(g,o,u,p.hand)+componentValue(g,o,u);
 if(c.type==='event'){if(sp.onPlay?.some(x=>x.op==='restoreAP'))v+=(p.hand.some(h=>g.apCost(h)>p.ap)&&p.maxAP>p.ap?3:0);if(c.trigger==='special')v+=g.state.players[1-o].front.some(x=>tacticalBP(g,x)>=4000)?3:0;}
 if(required(g,u)===0&&(visibleEnergy(g,o)[c.genColor]||0)>=energyGoal(g,p.hand,c.genColor)&&p.energy.length>=3)v-=3;
 return v;
}
function discardValue(g,o,u){return -handValue(g,o,u)+graveValue(g,o,u);}
function drawValue(g,o,n){const p=g.state.players[o],amount=Math.min(p.deck.length,Math.max(0,n));return amount>=p.deck.length-1?-20*amount:amount*(p.hand.length<5?1.8:1.25);}
function millValue(g,o,n){const p=g.state.players[o];if(p.deck.length<=n+2||energyStarved(g,o,p.hand))return -15;let v=0;for(const plan of knownPlans(g,o))walk(plan.spec,x=>{const t=x.graveAtLeast;if(t>p.grave.length&&t<=p.grave.length+n)v=Math.max(v,4);});return v+(knownPlans(g,o).some(x=>['KJN','TKG','JJK','MSS'].includes(g.card(x.u).series))?.3*n:0);}
function buffValue(g,o,u,amount){if(!u)return 0;const enemy=u.owner!==o,zone=locate(g,u.uid)?.zone;if(zone!=='front')return Math.abs(amount)/5000;const bp=tacticalBP(g,u),rivals=g.state.players[enemy?o:1-o].front;
 let v=Math.abs(amount)/3000;for(const x of rivals){if(!x.ready)continue;const b=tacticalBP(g,x);if(amount>0&&bp<b&&bp+amount>=b||amount<0&&bp>b&&bp+amount<=b)v+=3.5;}
 if(!u.ready&&g.state.phase!=='attack')v*=.45;return v*(enemy?-1:1)*Math.sign(amount);
}
function sixthModerniaPlan(g,o,source,selected=[]){
 const costs=g.state.players[o].hand.filter(x=>g.isType(x,'event')&&!selected.includes(x.uid)).map(u=>({u,cost:Math.max(.35,-discardValue(g,o,u))})).sort((a,b)=>a.cost-b.cost);
 let best={value:0,ids:[]};for(const u of g.state.players[1-o].front){if(!g.canSelect(u,o,source))continue;const n=Math.max(0,Math.ceil((tacticalBP(g,u)-1000)/1000)-selected.length);if(n>costs.length)continue;const pay=costs.slice(0,n),value=fieldValue(g,u,o)-pay.reduce((a,b)=>a+b.cost,0);if(value>best.value+.05)best={value,ids:pay.map(x=>x.u.uid)};}return best;
}
// The same visible-board valuation is used before paying a cost and when
// selecting its victim. Draws are uncertain resources, not a promised finisher.
function rawFieldValue(g,u,viewer=u.owner){const z=locate(g,u.uid)?.zone,bp=tacticalBP(g,u),sp=g.spec(u),p=g.state.players[u.owner];
 let v=2+bp/800+(keyword(g,u,'impact')||0)*2.8+(keyword(g,u,'damage')>1?1.8:0)+(keyword(g,u,'impactNull')?1.6:0);
 if(z==='front'){if(u.ready&&g.state.active===u.owner&&!keyword(g,u,'cannotAttack'))v+=2.5+(keyword(g,u,'doubleAttack')&&!u.attacks?2:0);if(p.life.length<=2)v+=2.5;}
 if(z==='energy'||sp.frontEnergy){const color=g.card(u).genColor,en=visibleEnergy(g,u.owner)[color]||0,need=u.owner===viewer?energyGoal(g,p.hand,color):4;v+=g.generated(u)*(en<=need?3.5:1);}
 return v+(u.owner===viewer?componentValue(g,u.owner,u)*.35:0);
}
function rawEffectEstimate(g,owner,source,jobs,target,depth=0,excluded=new Set(),entry=null,budget={remaining:120}){
 if(depth>6||--budget.remaining<0)return {value:0,risky:false};let value=0,risky=false;
 const add=r=>{value+=r.value;risky||=r.risky;},src=locate(g,source)?.u;
 const recur=(xs,t=target,removed=excluded)=>effectEstimate(g,owner,source,xs,t,depth+1,removed,entry,budget);
 const condition=when=>{let c={...when};if(c.firstAttack&&src?.ready&&!g.state.players[owner].attackCount&&['main','attack'].includes(g.state.phase))delete c.firstAttack;if(c.and){if(!c.and.every(condition))return false;delete c.and;}if(c.or){if(!c.or.some(condition))return false;delete c.or;}if(c.not){if(condition(c.not))return false;delete c.not;}if(entry)for(const [key,v]of [['enteredFrom',entry.from],['sourceZone',entry.dest],['enteredThisTurn',true]]){if(c[key]!=null){if(c[key]!==v)return false;delete c[key];}}return g.condition(owner,source,c,{target});};
 const candidates=f=>targets(g,f||{},owner,source).filter(u=>!excluded.has(u.uid)&&g.canSelect(u,owner,source));
 for(const op of jobs||[]){const u=locate(g,op.target||target||source)?.u;
  const extra=extraAI?.effectEstimate(g,owner,source,op,target,{recur,depth,excluded,fieldValue,handValue});if(extra){add(extra);continue;}
  switch(op.op){
   case 'source':add(recur(op.then,source));break;
   case 'repeatHook':if(src)add(recur(g.hookJobs(src,op.timing),undefined));break;
   case 'if':add(recur(condition(op.when)?op.then:op.else));break;
   case 'once':case 'optional':add(recur(op.then));break;
   case 'draw':value+=drawValue(g,owner,g.value(op.amount,owner,source));break;
   case 'discard':{const xs=g.state.players[owner].hand.map(x=>discardValue(g,owner,x)*.25).sort((a,b)=>b-a);value+=xs.slice(0,g.value(op.amount,owner,source)).reduce((n,x)=>n+x,0);break;}
   case 'mill':case 'optionalMill':value+=millValue(g,owner,op.amount||op.max||1);break;
   case 'arrange':case 'scryFaceUp':case 'topOne':value+=1.4;break;
   case 'inspect':case 'search':case 'inspectRoute':case 'inspectGroups':value+=g.state.players[owner].deck.length>3?2:0;break;
   case 'inspectPlay':case 'inspectDeploy':case 'inspectDeployReady':value+=g.state.players[owner].deck.length>=3?4.5:0;break; // Expected board resource, never a known hit.
   case 'drawFaceUp':value+=g.state.players[owner].deck[0]?.faceUp?drawValue(g,owner,1)+1:1;break;
   case 'takePublicTop':value+=g.state.players[owner].deck[0]?.faceUp?2:0;break;
   case 'faceUpTop':value+=g.state.players[owner].deck[0]?.faceUp?0:.5;break;
   case 'combineRaid':{const hand=g.state.players[owner].hand,partner=hand.find(x=>g.named(x,op.attachName)),finisher=hand.find(x=>g.named(x,op.raidName));risky=true;value+=partner&&finisher&&src?.under.some(x=>!x.faceDown)?9:-100;break;}
   case 'peelTop':if(u?.under.some(x=>!x.faceDown)){risky=u.owner===owner;value+=(u.owner===owner?-1:1)*fieldValue(g,u,owner)*.65;add(recur(op.then));}break;
   case 'relayRaid':{const base=u?.under.find(x=>!x.faceDown),next=base&&g.state.players[owner].hand.filter(x=>g.canRaid(x,base)&&g.hasEnergy(owner,g.card(x),x)&&(!op.difference||g.card(x).cost!==g.card(u).cost));risky=true;value+=next?.length?6:-5;break;}
   case 'underPayment':value-=op.amount||1;add(recur(op.then));break;
   case 'exilePlayableTop':value+=g.state.players[owner].ap>0&&g.state.players[owner].deck.length>3?1.7:-2;break;
   case 'restoreAP':value+=Math.min(op.amount,g.state.players[owner].maxAP-g.state.players[owner].ap)*1.5;break;
   case 'spendAP':value-=(op.amount||1)*1.5;break;
   case 'payAP':if(g.state.players[owner].ap>=(op.amount||1)){value-=(op.amount||1)*1.5;add(recur(op.then));}break;
   case 'choose':{const scores=candidates(op.filter).map(x=>recur(op.then,x.uid));if(scores.length){scores.sort((a,b)=>b.value-a.value);add(scores[0]);}else if(op.then?.some(x=>x.op==='moveThen'&&x.retire))risky=true;break;}
   case 'modes':case 'fourModes':case 'fifthModes':{const scores=(op.items||[]).filter(x=>!x.when||condition(x.when)).filter(x=>!x.shared||!g.turnUsed(owner,x.shared)).map(x=>recur(x.ops)).sort((a,b)=>b.value-a.value);if(scores.length)add(scores[0]);break;}
   case 'sixthGraveRecycle':{const xs=candidates({zone:'grave',anyType:true,...op.filter});risky=true;if(xs.length<op.amount){value-=100;break;}add(recur(op.then));const gains=xs.map(x=>effectEstimate(g,owner,x.uid,g.card(x).spec.onGraveSelected||[],undefined,depth+1,excluded,null,budget).value).sort((a,b)=>b-a);value+=gains.slice(0,op.amount).reduce((a,b)=>a+b,0)+.3*op.amount;break;}
   case 'sixthDeckUnder':value+=u&&g.state.players[owner].deck.length>3?(u.under.some(x=>x.faceDown)?.5:2.2):0;break;
   case 'sixthAmmoPayment':risky=true;if(g.sixthAmmo(owner,op.charactersOnly!==false).length>=op.amount){value-=.6*op.amount;add(recur(op.then));}else value-=100;break;
   case 'sixthEnergyCost':if(u){const before=required(g,u),after=before+op.amount;value+=['BAC-1-072','BAC-1-073','BAC-1-075','BAC-1-079'].includes(u.id)&&before<g.card(u).cost+2&&after>=g.card(u).cost+2?5:1;value+=u.id==='BAC-1-076'&&g.state.players[1-owner].front.some(x=>required(g,x)<=after)?6:0;}break;
   case 'sixthModerniaRemoval':value+=sixthModerniaPlan(g,owner,source).value;break;
   case 'sixthHandUnder':value+=g.state.players[owner].hand.length&&g.field(owner).some(x=>!x.under.some(y=>y.faceDown)&&g.card(x).features.includes('泰特拉'))?1.5:0;break;
   case 'sixthAliceInspect':value+=g.state.players[owner].deck.length>=4?4.5:0;break;
   case 'sixthMillRemoved':value+=g.state.players[owner].deck.length>op.amount+4?(g.state.players[owner].removed.length<10?2.5:1):-20;break;
   case 'sixthDeployRaidBase':{const x=src?.under.find(x=>!x.faceDown);if(x)value+=1.5+g.card(x).bp/1300;break;}
   case 'sixthPlayGraveEvent':if(u){add(effectEstimate(g,owner,u.uid,g.card(u).spec.onPlay,undefined,depth+1,excluded,null,budget));value-=g.apCost(u)*1.5;}break;
   case 'sixthSacrificeCostRemoval':risky=true;if(src){value-=fieldValue(g,src,owner);const xs=g.state.players[1-owner].front.filter(x=>required(g,x)<=required(g,src));if(xs.length)value+=Math.max(...xs.map(x=>fieldValue(g,x,owner)));}break;
   case 'sixthCopyOnPlay':if(u)add(recur(g.hookJobs(u,'onPlay'),undefined));break;
   case 'sixthDrawTo':value+=drawValue(g,owner,Math.max(0,op.amount-g.state.players[owner].hand.length));break;
   case 'sixthInspectMill':case 'sixthTopOne':value+=1.3;break;
   case 'sixthEnemyDiscard':value+=g.state.players[1-owner].hand.length?2:0;break;
   case 'sixthOpponentRetireOrDraw':value+=g.state.players[1-owner].front.length?3.2:drawValue(g,owner,3)-1;break;
   case 'sixthEntryDiscount':value+=g.state.players[owner].hand.some(x=>g.named(x,op.name))?3:0;break;
   case 'sixthRedHoodShield':value+=g.state.players[owner].front.some(x=>g.named(x,'小红帽'))?3:0;break;
   case 'sixthConditional':value+=u?1:0;break;
   case 'activateSelectedTrigger':value+=g.state.players[1-owner].front.length?9:1;break;
   case 'fifthLifeGuard':value+=g.state.players[owner].fifthLifeGuard?0:g.field(owner).some(x=>[70,99,101,102].some(n=>x.id==='TOA-1-'+String(n).padStart(3,'0')))?6:1;break;
   case 'fifthHandGuess':{const hand=g.state.players[owner].hand;if(hand.length){const frequencies=new Map();for(const x of hand)for(const n of new Set([required(g,x),g.card(x).spec.fifthRevealEnergyAlso].filter(n=>n!=null)))frequencies.set(n,(frequencies.get(n)||0)+1);const chance=Math.max(...frequencies.values())/hand.length;value+=chance*recur(op.then).value+(1-chance)*recur(op.otherwise).value;value+=hand.some(x=>g.card(x).spec.onHandReveal)?1:0;}break;}
   case 'fifthUnpetrify':if(u?.under.some(x=>x.faceDown)){value+=3+tacticalBP(g,u)/1000+(op.restoreAP?1.5:0);risky=false;}break;
   case 'fifthRestBP':{const xs=candidates(op.filter),total=xs.reduce((n,x)=>n+tacticalBP(g,x),0);risky=true;value+=total>=op.minimum?recur(op.then).value-xs.filter(x=>x.ready).reduce((n,x)=>n+Math.min(2,tacticalBP(g,x)/2000),0):-100;break;}
   case 'fifthFrontEnergy':value+=g.state.players[owner].fifthFrontEnergy?0:g.state.players[owner].front.reduce((n,x)=>n+(g.spec(x).frontEnergy||keyword(g,x,'frontEnergy')?0:g.generated(x)),0)*1.5;break;
   case 'fifthDoubleEnergy':{const en=visibleEnergy(g,owner);value+=g.state.players[owner].hand.some(x=>required(g,x)>(en[g.card(x).color]||0)&&required(g,x)<=2*(en[g.card(x).color]||0))?10:1.2;break;}
   case 'fifthRaidSelf':{const xs=candidates({zone:'hand',raid:true,...op.filter,raidBase:source});value+=xs.length?8:-20;break;}
   case 'fifthUseEvent':add(recur([{op:'choose',filter:{zone:'hand',type:'event',anyType:true,...op.filter},then:[{op:'fifthUseChosenEvent'}]}]));break;
   case 'fifthUseChosenEvent':if(u)add(effectEstimate(g,owner,u.uid,g.card(u).spec.onPlay,undefined,depth+1,excluded,null,budget));break;
   case 'fifthInspectDeploy':value+=g.state.players[owner].deck.length>=4?4:0;break;
   case 'fifthOptionalMill':case 'fifthMillRecover':value+=millValue(g,owner,op.max);break;
   case 'fifthOnlyBlocker':if(u&&src)value+=tacticalBP(g,u)<tacticalBP(g,src)?5:1;break;
   case 'fifthMoveOther':if(u&&locate(g,u.uid)?.zone==='energy'&&u.ready&&tacticalBP(g,u)>=3500)value+=3;break;
   case 'fifthSwapSource':if(src&&u)value+=locate(g,src.uid)?.zone==='energy'&&src.ready&&!u.ready?4:0;break;
   case 'fifthDeployBase':{const base=src&&g.fifthBase(src);risky=true;value+=base?1+g.card(base).bp/1000-(g.spec(src).constantBP||0)/500-(keyword(g,src,'impact')||0)*2:-50;break;}
   case 'fifthTargetEnergy':value+=u?g.state.players[owner].hand.some(x=>required(g,x)>(visibleEnergy(g,owner)[g.card(x).color]||0))?op.amount*1.5:0:0;break;
   case 'moveThen':case 'retire':{if(!u)break;const z=locate(g,u.uid)?.zone,dest=op.dest||'grave';let next=excluded;
    if(['front','energy'].includes(z)){if(u.owner===owner){risky=true;value-=fieldValue(g,u,owner);if(dest==='hand')value+=1.8;next=new Set([...excluded,u.uid]);if(op.retire||op.op==='retire')add(effectEstimate(g,owner,u.uid,g.hookJobs(u,'onRetire'),u.uid,depth+1,next,null,budget));}else value+=fieldValue(g,u,owner)*.85;}
    else if(z==='hand'&&u.owner===owner){risky=true;value+=dest==='grave'?discardValue(g,owner,u)*.3:-handValue(g,owner,u)*.3;}
    else if(z==='looked'&&u.owner===owner)value+=dest==='hand'?handValue(g,owner,u)*.25:dest==='grave'?graveValue(g,owner,u)*.4:.1;
    add(recur(op.then,target,next));break;}
   case 'paySelect':{const xs=candidates(op.filter).map(x=>({x,r:recur([{op:'moveThen',dest:op.dest||'grave',retire:op.retire}],x.uid)})).sort((a,b)=>b.r.value-a.r.value),n=op.amount||1;if(xs.length<n){risky=true;value-=100;break;}const selected=xs.slice(0,n);for(const x of selected)add(x.r);add(recur(op.then,target,new Set([...excluded,...selected.map(x=>x.x.uid)])));break;}
   case 'restPayment':{const xs=candidates(op.filter).filter(x=>x.ready).map(x=>({x,c:locate(g,x.uid)?.zone==='front'?2+tacticalBP(g,x)/1200:Math.max(0,g.generated(x)-g.generated({...x,ready:false}))*3})).sort((a,b)=>a.c-b.c);risky=true;if(xs.length<(op.amount||1)){value-=100;break;}value-=xs.slice(0,op.amount||1).reduce((n,x)=>n+x.c,0);add(recur(op.then));break;}
   case 'deploy':if(u&&!excluded.has(u.uid)){const c=g.card(u),raid=op.allowRaid&&g.field(owner).some(b=>!excluded.has(b.uid)&&g.canRaid(u,b)),sp=raid?{...c.spec,...c.spec.raidSpec}:c.spec,ready=op.ready||sp.enterReady||raid;if(op.raidOnly&&!raid){risky=true;value-=100;break;}value+=1.5+c.bp/1000+(ready?2.5:0)+(sp.keywords?.impact||0)*2;if(!op.suppressOnPlay)add(effectEstimate(g,owner,u.uid,sp.onPlay,undefined,depth+1,excluded,{from:locate(g,u.uid)?.zone,dest:op.dest||'front'},budget));if(!ready&&c.bp<3000&&visibleEnergy(g,owner)[c.genColor]<energyGoal(g,g.state.players[owner].hand,c.genColor))value+=c.gen*1.5;}break;
   case 'recover':if(u)value+=1+Math.min(5,handValue(g,owner,u)/4);break;
   case 'readyTarget':if(u&&!u.ready&&locate(g,u.uid)?.zone==='front'){const blocks=g.state.players[1-owner].front.filter(b=>b.ready&&g.canBlock(b,u)),other=g.state.players[owner].front.some(b=>b.uid!==u.uid&&b.ready);value+=blocks.length&&!other&&blocks.every(b=>tacticalBP(g,b)>tacticalBP(g,u))?.6:2.5+tacticalBP(g,u)/1500;}break;
   case 'buff':if(u)value+=buffValue(g,owner,u,g.value(op.amount,owner,source));break;
   case 'rest':if(u&&u.owner!==owner&&u.ready)value+=2+(tacticalBP(g,u)>=3000?2:0);break;
   case 'bounce':case 'bounceThen':case 'remove':if(u)value+=u.owner===owner?-fieldValue(g,u,owner)+2:fieldValue(g,u,owner)*.75;break;
   case 'all':for(const x of candidates(op.filter))add(recur(op.then,x.uid));break;
   case 'selectMany':{const scores=(op.pool?op.pool.map(id=>locate(g,id)?.u).filter(Boolean):candidates(op.filter)).map(x=>recur(op.each,x.uid)).sort((a,b)=>b.value-a.value);for(const r of scores.slice(0,Math.min(scores.length,typeof op.max==='number'?op.max:1)))if(r.value>0||op.min)add(r);add(recur(op.then));break;}
   case 'turnDiscount':case 'nextDiscount':{const xs=g.state.players[owner].hand.filter(x=>g.matches(x,{anyType:true,...op.filter},owner,source));value+=xs.some(x=>required(g,x)<=(visibleEnergy(g,owner)[g.card(x).color]||0)+(op.energy||0))?2.5:0;if(op.energy>=6&&xs.some(x=>x.id==='NIK-2-015'&&required(g,x)-op.energy<=(visibleEnergy(g,owner).yellow||0)-[...excluded].map(id=>locate(g,id)?.u).filter(x=>x&&locate(g,x.uid)?.zone==='energy').reduce((n,x)=>n+g.generated(x),0)))value+=22;break;}
   case 'payOr':{const paid=recur([{op:'paySelect',filter:{zone:'hand',anyType:true,...op.filter},amount:1,then:op.then}]),other=recur(op.otherwise);add(paid.value>other.value?paid:other);break;}
   case 'keyword':if(u&&locate(g,u.uid)?.zone==='front'&&u.ready&&!keyword(g,u,op.key))value+=['impact','doubleAttack'].includes(op.key)?3:1;break;
  }
 }
 return {value,risky};
}
function activationEstimate(g,owner,u,ability){let jobs=ability.ops||[];if(ability.cost)jobs=[{op:'paySelect',...ability.cost,then:jobs}];if(ability.retireSelf)jobs=[{op:'moveThen',target:u.uid,dest:'grave',retire:true,then:jobs}];const r=effectEstimate(g,owner,u.uid,jobs);if(r.risky){r.value-=(ability.ap||0)*1.5;if(ability.rest&&locate(g,u.uid)?.zone==='front'&&u.ready)r.value-=2+tacticalBP(g,u)/1500;}return r;}
function attackReserve(g,o){let best={ap:0,value:0};for(const u of g.state.players[o].front.filter(x=>x.ready)){const jobs=g.hookJobs(u,'onAttack');let ap=0;walk(jobs,x=>{if(['spendAP','payAP'].includes(x.op))ap+=x.amount||1;});if(ap&&ap<=g.state.players[o].ap){const r=effectEstimate(g,o,u.uid,jobs);if(r.value>best.value)best={ap,value:r.value};}}return best;}
const required=(g,u)=>g.requiredEnergy(u,'hand');
const energyGoal=(g,hand,color)=>Math.max(3,...hand.filter(u=>g.card(u).color===color).map(u=>required(g,u)));
const readyEnergy=(g,u)=>g.generated({...u,ready:true});
const energyStarved=(g,owner,hand)=>hand.some(u=>g.card(u).type!=='event')&&!hand.some(u=>g.card(u).type!=='event'&&g.hasEnergy(owner,g.card(u),u));
function developmentValue(g,owner,u,hand){const c=g.card(u),en=visibleEnergy(g,owner)[c.color]||0,cost=required(g,u);
 if(c.type==='event'||!c.gen||en>=energyGoal(g,hand,c.color))return 0;
 // Preserve/search the next affordable energy step instead of another expensive finisher.
 return (cost<=en?16:cost===en+1?10:0)+Math.max(0,readyEnergy(g,u)-1)*3;
}
function chooseBlock(g,owner,view,legal){
 const attacker=locate(g,g.state.battle?.attacker)?.u;if(!attacker)return legal.at(-1);
 const self=view.players[owner],enemy=view.players[1-owner],units=self.front;
 // Forecast only visible combat values. Hidden life triggers and future optional
 // card effects are not assumed to rescue lethal damage; the engine resolves them.
 const threats=[attacker,...[...enemy.front,...enemy.energy.filter(u=>keyword(g,u,'energyAttack'))].filter(u=>u.ready&&g.card(u).type==='character'&&!keyword(g,u,'cannotAttack'))];
 const attacks=threats.map((a,i)=>({damage:keyword(g,a,'damage')||1,impact:keyword(g,a,'impact')||0,
  forced:!!keyword(g,a,'mustBeBlocked'),count:i===0?1:keyword(g,a,'doubleAttack')&&!a.attacks&&!a.lock?2:1,
  blocks:units.map(u=>({legal:g.canBlock(u,a),wins:tacticalBP(g,u)>tacticalBP(g,a)}))}));
 const defenders=units.map(u=>({value:1+cardValue(g,u),nullImpact:!!keyword(g,u,'impactNull'),
  forced:!!keyword(g,u,'mustBlock'),protected:g.protected(u),
  capacity:u.ready?(keyword(g,u,'doubleBlock')&&!u.blocks&&!u.lock?2:1):0,
  reducer:!!g.spec(u).reduceDamage&&!g.state.players[owner].turnUsed?.[u.uid+':reduceDamage']}));
 const damageWeight=self.life<=2?12:self.life<=3?8:self.life<=5?4:2.5;
 const memo=new Map(),allAlive=(1<<units.length)-1;
 const initialReduction=defenders.reduce((mask,d,i)=>mask|(d.reducer?1<<i:0),0);
 function step(a,j,counts,capacity,alive,reduction,life,details=false){
  let damage=a.damage,loss=0,next=capacity;
  if(j>=0){const d=defenders[j],dies=!a.blocks[j].wins&&!d.protected;
   damage=a.blocks[j].wins||d.nullImpact?0:a.impact;
   next=capacity.slice();next[j]=dies?0:next[j]-1;
   if(dies){alive&=~(1<<j);loss=d.value;}
  }
  // Reduction belongs to a surviving front-line card and is once per turn.
  const reducers=reduction&alive;
  if(damage>=2&&reducers){damage=1;reduction&=~(reducers&-reducers);}
  const cost=damage*damageWeight+loss,lethal=damage>=life;
  const score=lethal?100000+cost:cost+forecast(counts,next,alive,reduction,life-damage);
  return details?{score,lethal}:score;
 }
 function forecast(counts,capacity,alive,reduction,life){
  if(!counts.some(Boolean))return 0;
  const key=[counts.join(''),capacity.join(''),alive,reduction,life].join(':');
  if(memo.has(key))return memo.get(key);
  let worst=0;
  // Opponent chooses the most dangerous remaining attack order; we reserve
  // blockers for the response that survives that sequence with the least cost.
  for(let i=1;i<attacks.length;i++){if(!counts[i])continue;const a=attacks[i],remaining=counts.slice();remaining[i]--;
   let options=defenders.map((_,j)=>j).filter(j=>capacity[j]>0&&a.blocks[j].legal);
   const forced=options.filter(j=>defenders[j].forced);if(forced.length)options=forced;
   if(!options.length||!forced.length&&!a.forced)options.push(-1);
   const best=Math.min(...options.map(j=>step(a,j,remaining,capacity,alive,reduction,life)));
   worst=Math.max(worst,best);
  }
  memo.set(key,worst);return worst;
 }
 const counts=attacks.map((a,i)=>i?a.count:0),capacity=defenders.map(d=>d.capacity);
 // A pessimistic forecast must never prefer dying now over surviving this hit.
 return legal.map((action,i)=>({action,i,...step(attacks[0],action.value==='pass'?-1:units.findIndex(u=>u.uid===action.value),counts,capacity,allAlive,initialReduction,self.life,true)}))
  .sort((a,b)=>Number(a.lethal)-Number(b.lethal)||a.score-b.score||a.i-b.i)[0].action;
}
function choose(g,owner,difficulty='normal'){const previous=decisionCache;decisionCache={g,values:new Map()};try{return chooseDecision(g,owner,difficulty);}finally{decisionCache=previous;}}
function chooseDecision(g,owner,difficulty='normal'){
 const v=g.publicView(owner),s=v.players[owner],enemy=v.players[1-owner],legal=g.legalActions(owner),q=v.pending;
 if(!legal.length)return null;
 const pick=(scorer)=>legal.map((a,i)=>({a,i,score:scorer(a)})).sort((a,b)=>b.score-a.score||a.i-b.i)[0].a;
 if(q){
  const extra=extraAI?.promptChoice(g,owner,q,legal,{fieldValue,handValue,effectEstimate});if(extra)return extra;
  if(q.kind==='sixthDoubleMode')return pick(a=>{if(a.value==='skip')return 0;const u=locate(g,a.value)?.u;if(!u)return -100;const scores=q.op.original.items.map(x=>effectEstimate(g,owner,q.op.source,x.ops,q.op.target).value).sort((a,b)=>b-a);return (scores[1]||0)-(locate(g,u.uid)?.zone==='front'?2+tacticalBP(g,u)/1500:.6)-.6;});
  if(q.kind==='sixthDoll')return legal.find(a=>a.value==='protect')||legal[0];
  if(q.kind==='sixthOpponentRetire')return pick(a=>a.value==='draw'?-5:-fieldValue(g,locate(g,a.value).u,owner));
  if(q.kind==='fifthHandPick'||q.kind==='fourPerfectPick')return legal[0]; // Anonymous shuffled choices; never read the concealed pool.
  if(q.kind==='fifthGuess')return pick(a=>a.value==='skip'?-1:s.hand.filter(x=>required(g,x)===+a.value||g.card(x).spec.fifthRevealEnergyAlso===+a.value).length);
  if(q.kind==='fifthRestBP')return legal.find(a=>a.value==='done')||pick(a=>-tacticalBP(g,locate(g,a.value).u));
  if(q.kind==='fifthMillCount'){const hasPlan=knownPlans(g,owner).some(x=>g.card(x.u).series==='TTG'&&(x.spec.attackWhen?.and||x.spec.fifthNiaExclusive));return pick(a=>+a.value===0?0:s.deck<=5?-20:+a.value*(hasPlan&&s.deck>20?2:.5));}
  if(q.kind==='fifthLeave')return legal.find(a=>a.value==='protect')||legal[0];
  if(q.kind==='mulligan'){const cheap=s.hand.filter(u=>g.card(u).type!=='event'&&g.card(u).gen>0&&required(g,u)===0);const unconditional=cheap.filter(u=>!g.card(u).spec.discounts?.some(d=>d.when?.emptyField)).length;const starters=unconditional+Math.min(1,cheap.length-unconditional);return {type:'choose',value:starters<2&&q.options.includes('redraw')?'redraw':'keep'};}
  if(q.kind==='lifePick')return legal[0]; // Never inspect the identity of a face-down life card.
  if(['lifeCost','lifeGain','lifeToDeck','riderLifeCost','flipLife'].includes(q.kind))return legal[0];
  if(q.kind==='gravePairs')return legal.at(-1);
  if(q.kind==='sameEnergy')return pick(a=>{const u=locate(g,a.value).u,n=(q.op.amount||3)-(q.op.selected?.length||0);const group=g.sameEnergyOptions(u).map(cost=>s.hand.filter(x=>!q.op.selected?.includes(x.uid)&&g.sameEnergyOptions(x).includes(cost)).map(x=>discardValue(g,owner,x)).sort((a,b)=>b-a).slice(0,n));return Math.max(...group.filter(x=>x.length===n).map(x=>x.reduce((a,b)=>a+b,0)))+discardValue(g,owner,u)*.01;});
  if(q.kind==='quantity'&&q.op.op==='mill')return pick(a=>Number(a.value)?millValue(g,owner,Number(a.value)):0);
  if(q.kind==='quantity')return legal.at(-1);
  if(q.kind==='retireReplacement')return legal.find(a=>a.value.startsWith('replace:'))||legal[0];
  if(q.kind==='getReplacement')return legal.find(a=>a.value==='deploy')||legal[0];
  if(q.kind==='optional'&&q.op.then?.[0]?.op==='spendAP'&&s.ap===0)return legal.find(a=>a.value==='skip')||legal[0];
  if(q.kind==='optional'){const r=effectEstimate(g,owner,q.op.source,q.op.then,q.op.target);return legal.find(a=>a.value===(r.value<-.25?'skip':'yes'))||legal[0];}
  if(q.kind==='mode')return pick(a=>a.value==='skip'?0:effectEstimate(g,owner,q.op.source,q.op.items[Number(a.value.split(':')[1])].ops,q.op.target).value);
  if(q.kind==='triggerGroups')return pick(a=>{const group=q.op.groups[Number(a.value.split(':')[1])];let priority=effectEstimate(g,owner,group.source,group.ops).value;walk(group.ops,x=>{if(['arrange','topOne','scryFaceUp','faceUpTop'].includes(x.op))priority+=4;});return priority;});
  if(q.kind==='arrange')return pick(a=>{const [id,dest]=a.value.split(':'),u=locate(g,id)?.u;if(!u)return -100;const value=handValue(g,owner,u);if(dest==='grave')return graveValue(g,owner,u)-value*.15;if(dest==='removed')return g.card(u).series==='NIK'&&s.removed.length<10?5-value*.15:-value*.2;if(dest==='top')return value-7;return 7-value;});
  if(q.kind==='publicHandTop')return pick(a=>a.value==='skip'?-10:cardValue(g,locate(g,a.value).u)); // This effect explicitly reveals that hand.
  if(q.kind==='many'&&q.op.purpose==='sixthModernia'){const plan=sixthModerniaPlan(g,owner,q.op.source,q.op.selected);return legal.find(a=>a.value===(plan.ids[0]||'done'))||legal[0];}
  if(q.kind==='many'&&q.op.purpose==='sixthAmmoBoost'){const src=locate(g,q.op.source)?.u,n=q.op.selected.length;let best=n,score=buffValue(g,owner,src,n*500);for(let k=n+1;k<=src.under.filter(x=>x.faceDown).length;k++){const value=buffValue(g,owner,src,k*500)-(k-n)*.6;if(value>score+.05){best=k;score=value;}}return legal.find(a=>best===n?a.value==='done':a.value!=='done')||legal[0];}
  if(q.kind==='many')return pick(a=>{if(a.value==='done')return q.op.min>0||q.op.requireSuccess?-100:0;const u=locate(g,a.value)?.u;if(!u)return -200;if(q.op.then?.[0]?.op==='sixthGraveRecycleSelected')return effectEstimate(g,owner,u.uid,g.card(u).spec.onGraveSelected||[]).value*2-cardValue(g,u)*.05;const ops=q.op.each||[],r=effectEstimate(g,owner,q.op.source,ops,a.value),move=ops.find(x=>x.op==='moveThen');if(locate(g,u.uid)?.zone==='hand'&&move)return move.dest==='grave'?discardValue(g,owner,u):-handValue(g,owner,u);if(locate(g,u.uid)?.zone==='looked'&&move)return move.dest==='grave'?graveValue(g,owner,u)+.1:handValue(g,owner,u);if(r.risky||r.value!==0)return r.value;return cardValue(g,u);});
  if(q.kind==='restoreAP')return {type:'choose',value:q.options.at(-1)};
  if(q.kind==='payDiscard')return {type:'choose',value:q.op.then.some(o=>o.op==='restoreAP')&&s.ap===s.maxAP?'skip':'pay'};
  if(q.kind==='attachment')return pick(a=>-cardValue(g,locate(g,a.value).u)); // Only our own face-down stack is inspectable.
  if(q.kind==='trigger')return legal.find(a=>a.value.endsWith(':activate')&&g.card(locate(g,a.value.split(':')[0]).u).trigger==='final'&&s.life===0)||legal.find(a=>a.value.endsWith(':activate'))||legal[0];
  if(q.kind==='block')return chooseBlock(g,owner,v,legal);
  if(q.kind==='raidTrigger')return legal.find(a=>a.value!=='get'&&q.raids[Number(a.value.split(':')[1])].dest==='front'&&!q.raids[Number(a.value.split(':')[1])].replace)||legal.find(a=>a.value!=='get')||legal[0];
  if(q.kind==='deploy')return pick(a=>{const p=q.places[Number(a.value)],u=locate(g,q.op.target)?.u,c=u&&g.card(u);return (p.dest==='front'?(c?.bp||0)/1000:3+(s.energy.length<3?5:0))-(p.replace?cardValue(g,locate(g,p.replace).u):0);});
  if(q.kind==='discard'||q.kind==='handLimit')return pick(a=>{const u=s.hand.find(x=>x.uid===a.value);return q.kind==='discard'?discardValue(g,owner,u):-handValue(g,owner,u);});
  if(q.kind==='orderBottom')return legal[0];
  if(q.kind==='search')return pick(a=>a.value==='skip'?-100:handValue(g,owner,locate(g,a.value).u));
  if(q.kind==='bounceOther')return pick(a=>a.value==='self'?-20:-cardValue(g,locate(g,a.value).u));
  if(q.kind==='target')return pick(a=>{
   if(a.value==='skip')return 0;const u=locate(g,a.value)?.u;if(!u)return -100;const kind=q.op.then?.[0]?.op,bp=tacticalBP(g,u);
   const estimate=effectEstimate(g,owner,q.op.source,q.op.then,a.value);if(estimate.risky)return estimate.value;
   if(kind==='clearStack'){const weight=u.under.length*12+u.attachments.length*3;return u.owner!==owner?weight:!weight?0:-weight;}
   if(['recover','deploy','buff','readyTarget','rest'].includes(kind))return estimate.value;
   if(u.owner!==owner)return bp/700+(u.ready?4:0)+(keyword(g,u,'impact')?3:0);
   if(kind==='bounce'||kind==='bounceThen')return -cardValue(g,u)+(locate(g,u.uid).zone==='front'?1:0);
   if(kind==='readyBuff')return bp/1000+(u.ready?0:8)+(locate(g,u.uid).zone==='front'?8:0);
   if(kind==='protect')return u.mods.some(m=>m.retireMain)?20:bp/1000;
   return bp/1000+(locate(g,u.uid).zone==='front'?4:0)+(u.ready?1:0);
  });
  return legal[0];
 }
 if(v.phase==='start'){
  if(s.deck>2&&s.front.some(u=>g.spec(u).freeExtraDraw))return legal.find(a=>a.type==='extraDraw')||legal[0];
  const useful=s.hand.some(u=>g.hasEnergy(owner,g.card(u),u));
  if(s.ap>=2&&s.deck>1&&energyStarved(g,owner,s.hand))return legal.find(a=>a.type==='extraDraw')||legal[0];
  if(s.ap>=2&&s.hand.length<(difficulty==='relaxed'?3:5)&&s.deck>3&&(!useful||s.ap===3))return legal.find(a=>a.type==='extraDraw')||legal[0];return legal[0];
 }
 if(v.phase==='move'){
  const toFront=[],toEnergy=[],remove=[];let energy={...visibleEnergy(g,owner)},spaces=4-s.front.length;
  // All moves are planned from public state, then committed simultaneously.
  const candidates=s.energy.filter(u=>g.card(u).type==='character'&&g.frontAllowed(u)&&!g.spec(u).phaseMoveForbidden&&!keyword(g,u,'cannotMove')&&!keyword(g,u,'opponentCannotMove')).sort((a,b)=>tacticalBP(g,b)-tacticalBP(g,a));
  for(const u of candidates){if(!spaces)break;const c=g.card(u),needed=energyGoal(g,s.hand,c.genColor),remaining=(energy[c.genColor]||0)-(g.spec(u).frontEnergy||keyword(g,u,'frontEnergy')?0:g.generated(u));
   const refill=s.hand.some(h=>g.card(h).genColor===c.genColor&&required(g,h)<=remaining&&g.card(h).gen>0&&g.apCost(h)<=s.ap);
   const preservesPlan=remaining>=needed||remaining>=needed-1&&refill;
   // A third-turn attacker is not worth switching off every playable card.
   // Allow surplus energy to attack, but preserve the current development step
   // unless a known affordable replacement can restore it this main phase.
   const losesAccess=s.hand.some(h=>required(g,h)>(remaining||0)&&required(g,h)<=(energy[c.genColor]||0)&&g.card(h).color===c.genColor);
   const spare=remaining>=3&&!losesAccess;
   const lethalPressure=enemy.life<=2&&s.front.filter(x=>x.ready).length+toFront.length>=enemy.front.filter(x=>x.ready).length;
   const needsDefense=enemy.front.length>=s.life+s.front.length+toFront.length;
   if((tacticalBP(g,u)>=3000&&(preservesPlan||spare))||(s.turns>=3&&s.front.length+toFront.length<2&&(preservesPlan||spare))||((lethalPressure||needsDefense)&&tacticalBP(g,u)>=2000&&remaining>=1&&(refill||!losesAccess))){
    toFront.push(u.uid);energy[c.genColor]=remaining;spaces--;
   }
  }
  return {type:'move',toFront,toEnergy,remove};
 }
 if(v.phase==='main'){const reserve=attackReserve(g,owner);return pick(a=>{const score=(()=>{
  if(a.type==='advance')return 0;
  if(a.type==='activate'){
   if(g.state.noEffectActivations?.[a.uid+':'+a.index])return -100;
   const u=locate(g,a.uid).u,ability=g.spec(u).activate[a.index],ops=ability.ops;
   const estimate=activationEstimate(g,owner,u,ability);if(estimate.risky)return estimate.value>.5?estimate.value:-100;
   if(estimate.value<-.5)return -50;
   if(estimate.value>0){let value=estimate.value*1.5-(ability.ap||0)*1.5;if(ability.rest&&locate(g,u.uid).zone==='front'&&u.ready)value-=2+tacticalBP(g,u)/1500;
    if(ops.some(x=>['arrange','scryFaceUp','topOne','faceUpTop'].includes(x.op))&&g.field(owner).some(x=>g.spec(x).activate?.some(ab=>ab.ops?.some(j=>['draw','drawFaceUp'].includes(j.op)))))value+=5;
    return value>.3?value:-4;}
   if(ops.some(o=>o.op==='takeAttachment'))return 9;
   if(ops.some(o=>o.op==='retire'))return s.grave.some(x=>g.card(x).type==='character')||s.ap<s.maxAP?7:-3;
   if(ops.some(o=>o.op==='mill'))return locate(g,u.uid).zone==='energy'&&s.deck>5&&!energyStarved(g,owner,s.hand)?3:-4;
   if(ops.some(o=>o.op==='energyBoost'))return s.hand.some(h=>g.card(h).cost===(visibleEnergy(g,owner)[g.card(h).color]||0)+1)&&s.ap>0?10:-20;
   if(ops.some(o=>o.op==='keyword'))return u.ready&&s.front.some(x=>x.uid===u.uid)&&enemy.life>=2?6:-5;
   if(ops.some(o=>o.op==='all'))return s.front.filter(x=>x.ready).length>=2?5:-4;
   if(ability.rest&&locate(g,u.uid).zone==='front')return enemy.front.some(x=>x.ready&&tacticalBP(g,x)>=3000)&&s.front.filter(x=>x.ready).length>=2?8:-5;
   return 1;
  }
  if(a.type!=='play')return -100;
  const u=locate(g,a.uid)?.u,c=g.card(u);let score=0;
  if(c.type==='event'){
   const ops=c.spec.onPlay||[];
   const estimate=effectEstimate(g,owner,u.uid,ops);if(estimate.risky)return estimate.value>.5?estimate.value:-100;
   if(estimate.value!==0)return estimate.value*1.7-g.apCost(u)*.5;
   if(ops.some(o=>o.op==='restoreAP'))return s.maxAP-s.ap>=2&&s.hand.length>=2?12:-3;
   const q=ops.find(o=>o.op==='choose');
   if(q){const candidates=targets(g,q.filter,owner,u.uid);return candidates.length?Math.max(...candidates.map(x=>tacticalBP(g,x)))/400:-20;}
   if(ops.some(o=>o.op==='conditionalRemove')){const op=ops[0],cap=[...s.front,...s.energy].some(x=>g.card(x).name===op.name)?op.enhanced:op.normal;return enemy.front.some(x=>tacticalBP(g,x)<=cap)?9:-20;}
   return 1;
  }
  if(a.raid)score=12+c.bp/1000+(a.dest==='front'?4:0);
  else if(a.dest==='energy'){
   const en=visibleEnergy(g,owner)[c.genColor]||0,goal=energyGoal(g,s.hand,c.genColor),gain=readyEnergy(g,u)-(a.replace?readyEnergy(g,locate(g,a.replace).u):0);
   score=(en<Math.min(4,goal)?14:en<goal?10:-4)+c.gen*2-c.bp/2500+(c.type==='field'?3:0)+(c.spec.activeEnergy?3:0);
   if(en<goal)score+=6*Math.max(0,Math.min(goal-en,gain));
   if(a.replace&&gain<=0)score-=12;
   // An empty-field discount disappears after any other unit is deployed.
   if(!g.field(owner).length&&required(g,u)<c.cost)score+=12;
   if(c.spec.raid&&s.hand.some(h=>h.uid!==u.uid&&g.canRaid(u,h)))score-=8;
  }else score=c.bp/650+(s.front.length<2?5:0)+(c.spec.raid?-2:0);
  if(a.replace){const old=locate(g,a.replace).u;score-=cardValue(g,old)+5;if(tacticalBP(g,old)>=c.bp&&a.dest==='front'&&!a.raid)score-=20;}
  const printed=a.raid?{...c.spec,...c.spec.raidSpec}:c.spec;
  if(printed.onPlay?.length)score+=Math.max(-8,Math.min(8,effectEstimate(g,owner,u.uid,printed.onPlay,undefined,0,new Set(),{from:locate(g,u.uid)?.zone,dest:a.dest}).value));
  if(a.raid&&a.dest==='front'&&locate(g,a.raid)?.zone==='energy'){
   const b=locate(g,a.raid).u,en=visibleEnergy(g,owner)[c.genColor]||0,remaining=en-g.generated(b)+(printed.frontEnergy?g.generated(u):0),ap=s.ap-g.raidAPCost(u);
   // Reserve energy for a follow-up that is actually playable now. A seven-energy
   // card already out of reach must not keep a ready raider stranded in the back.
   if(s.hand.some(x=>x.uid!==u.uid&&g.card(x).color===c.genColor&&g.card(x).type!=='event'&&g.apCost(x)<=ap&&required(g,x)>remaining&&required(g,x)<=en))score-=7;
  }
  if(a.dest==='front'&&enemy.front.length>=s.life+s.front.length&&s.front.length<4)score+=a.raid?8:6;
  if(!a.raid&&c.spec.raid&&s.hand.some(h=>h.uid!==u.uid&&g.canRaid(u,h)))score-=5;
  if(required(g,u)===0&&a.dest==='front'&&s.energy.length<3)score-=12;
  return score;
 })();const cost=a.type==='play'?(a.raid?g.raidAPCost(locate(g,a.uid).u):g.apCost(locate(g,a.uid).u)):a.type==='activate'?(g.spec(locate(g,a.uid).u).activate[a.index].ap||0):0;return cost&&s.ap-cost<reserve.ap?score-reserve.value*2.5:score;
 });}
 if(v.phase==='attack')return pick(a=>{
  if(a.type==='advance')return -.1;const u=[...s.front,...s.energy].find(x=>x.uid===a.uid);if(!u)return -100;
  const bp=tacticalBP(g,u),damage=keyword(g,u,'damage')||1,impact=keyword(g,u,'impact')||0;
  const others=new Set(legal.filter(x=>x.type==='attack'&&x.uid!==u.uid).map(x=>x.uid)).size+(keyword(g,u,'doubleAttack')&&!u.attacks&&!u.lock?1:0);
  const dmg=n=>n>=enemy.life?1000+n:n*(enemy.life<=2?12:6);
  const attackEffect=effectEstimate(g,owner,u.uid,g.hookJobs(u,'onAttack')).value;
  if(a.target){const b=enemy.front.find(x=>x.uid===a.target);return b&&bp>=tacticalBP(g,b)?fieldValue(g,b,owner)*.8+(keyword(g,b,'impactNull')?4:0)+attackEffect:-20;}
  const blockers=enemy.front.filter(x=>x.ready&&g.canBlock(x,u));
  const unblocked=dmg(damage)+effectEstimate(g,owner,u.uid,g.hookJobs(u,'onUnblocked')).value;
  // Official Q34: a higher-BP blocker leaves BOTH characters on the field.
  // It spends a blocking opportunity, not the attacker's board value. Real
  // costs from onAttack are still evaluated separately below.
  const scores=blockers.map(b=>{const wins=bp>=tacticalBP(g,b),blockCost=wins&&!g.protected(b)?fieldValue(g,b,owner)*.65:0,spentBlock=(keyword(g,b,'doubleBlock')&&!b.blocks&&!b.lock?1.5:3)*Math.min(2,others);return (wins?dmg(keyword(g,b,'impactNull')?0:impact):0)+blockCost+spentBlock;});
  if(!keyword(g,u,'mustBeBlocked')||!scores.length)scores.push(unblocked);
  return Math.min(...scores)+attackEffect+(keyword(g,u,'doubleAttack')&&!u.attacks?.5:0);
 });
 return legal[0];
}
const api={choose,activationEstimate,fieldValue,handValue,discardValue,effectEstimate};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.UAAI=api;
})(globalThis);
