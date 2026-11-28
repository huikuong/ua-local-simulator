(function(root){'use strict';
// Estimates use our hand and public cards. Hidden deck/life contents and the
// opponent's hand identities are deliberately outside this adapter's inputs.
const FIELD=['front','energy'];
function visible(g,o,id){const a=id&&g.locate(id);if(!a)return null;return FIELD.includes(a.zone)||['grave','removed','resolving','check'].includes(a.zone)||['hand','looked'].includes(a.zone)&&a.u.owner===o||a.zone==='under'&&!a.u.faceDown||a.u.faceUp?a.u:null;}
function effectEstimate(g,o,source,op,target,helpers={}){
 if(!op?.op?.startsWith('gb'))return null;
 if((helpers.depth||0)>6)return {value:0,risky:false};
 const p=g.state.players[o],src=visible(g,o,source),u=visible(g,o,op.target||target||source),out=(value,risky=false)=>({value:Number.isFinite(value)?value:-100,risky});
 const recur=(jobs,t=target)=>helpers.recur?helpers.recur(jobs||[],t):out(0);
 const card=x=>x?g.card(x):null,field=x=>x?(helpers.fieldValue?helpers.fieldValue(x):2+g.bp(x)/800+(g.keyword(x,'impact')||0)*2.8+(g.keyword(x,'doubleAttack')?2:0)+(g.locate(x.uid)?.zone==='energy'?g.generated(x)*2:0)):0;
 const hand=x=>x?(helpers.handValue?helpers.handValue(x):card(x).bp/850+card(x).cost*.4+(card(x).spec.raid?2:0)+(card(x).type==='event'?2:0)):0;
 const discarded=x=>helpers.discardValue?helpers.discardValue(x):-hand(x);
 const draw=n=>helpers.drawValue?helpers.drawValue(n):p.deck.length<=n+1?-20*n:n*(p.hand.length<5?1.8:1.25);
 const mill=n=>helpers.millValue?helpers.millValue(n):p.deck.length<=n+2?-20:.15*n;
 const eligible=f=>{const zones=Array.isArray(f?.zone)?f.zone:[f?.zone||'field'];if(zones.some(z=>['deck','life'].includes(z))||f?.side==='enemy'&&zones.includes('hand'))return [];return g.targets(f||{},o,source).filter(x=>visible(g,o,x.uid)&&!helpers.excluded?.has(x.uid)&&g.canSelect(x,o,source));};
 const rest=x=>x&&x.ready?2+(g.bp(x)>=3000?2:0):0;
 const deploy=x=>x?Math.max(0,recur([{op:'deploy',ready:!!op.ready,allowRaid:op.allowRaid}],x.uid).value):0;
 const raidLoss=x=>{if(!x||x.under.filter(b=>!b.faceDown).length!==1)return 0;const r=card(x).spec.raidSpec||{},k=r.keywords||{};return (r.constantBP||0)/1000+(k.impact||0)*2.8+(k.doubleAttack?3:0)+(k.snipe?1.5:0)+(k.impactNull?1.6:0)+(r.conditional?.length||0)*.75+(r.activate?.length||0)*1.2+(r.onAttack?.length||0)*.8+(r.gbProtectAura||r.gbTargetTax?2:0);};
 const move=x=>{if(!x||!FIELD.includes(g.locate(x.uid)?.zone)||g.keyword(x,'cannotMove')||g.keyword(x,'opponentCannotMove')&&x.owner!==o)return -100;const z=g.locate(x.uid).zone,attack=x.ready&&!g.keyword(x,'cannotAttack')?2+g.bp(x)/1600:0;return (x.owner===o?1:-1)*(z==='energy'?attack-1:1-attack);};
 const swap=(a,b)=>a&&b&&a.owner===b.owner&&g.locate(a.uid)?.zone!==g.locate(b.uid)?.zone?move(a)+move(b):-100;
 const scaleJobs=(jobs,n)=>{const visit=x=>Array.isArray(x)?x.map(visit):x&&typeof x==='object'?x.gbMilledMatches?(x.base||0)+(x.multiplier??1)*n:Object.fromEntries(Object.entries(x).map(([k,v])=>[k,visit(v)])):x;return visit(jobs);};
 switch(op.op){
  case 'gbMoveOther':return out(move(u),true);
  case 'gbSwapPair':{const a=eligible({side:op.side||'self',...op.filter,zone:'front'}),b=eligible({side:op.side||'self',...op.filter,zone:'energy'});return out(Math.max(op.optional===false?-100:0,...a.flatMap(x=>b.map(y=>swap(x,y)))),true);}
  case 'gbSwapFirst':return out(Math.max(op.optional===false?-100:0,...eligible(op.filter).map(x=>swap(u,x))),true);
  case 'gbSwapApply':return out(swap(visible(g,o,op.first),u)+recur(op.then).value,true);
  case 'gbSwapSource':return out(swap(src,u)+recur(op.then).value,true);
  case 'gbRestSwap':case 'gbRestSwapFront':{const a=eligible({side:'enemy',zone:'front'}),b=eligible({side:'enemy',zone:'energy',maxGen:1});return out(Math.max(0,...a.map(rest))+Math.max(0,...b.map(rest)));}
  case 'gbRestSwapFinish':return out([op.front,op.selected?.[0]].map(id=>visible(g,o,id)).reduce((n,x)=>n+rest(x),0));
  case 'gbRaidChosen':return out(u?Math.max(0,...p.hand.filter(x=>card(x).spec.raid&&g.canRaid(x,u)&&g.hasEnergy(o,card(x),x)).map(x=>recur([{op:'deploy',allowRaid:true,raidOnly:true,raidBase:u.uid}],x.uid).value)):0);
  case 'gbRevealTake':return out(p.deck.length?draw(1)*.65+.35:0);
  case 'gbInspectTakeOrDeploy':return out(p.deck.length?2.8:0);
  case 'gbTakeOrDeploy':return out(u?Math.max(hand(u)*.25,g.hasEnergy(o,card(u),u)?deploy(u):0):0);
  case 'gbInspectDeploy':return out(p.deck.length?2.3+(op.ready?1:0):0);
  case 'gbInspectSplit':return out(p.deck.length?(op.groups||[]).reduce((n,x)=>n+(x.dest==='hand'?1.5:.2)*Math.min(x.max||1,op.count),0):0);
  case 'gbSplitStep':return out((op.groups||[]).slice(op.index||0).reduce((n,x)=>n+(x.dest==='hand'?1.5:.2),0));
  case 'gbInspectSplitChoice':return out(p.deck.length?1.6:0);
  case 'gbSplitChoice':return out(Math.max(0,...(op.dests||[]).map(dest=>dest==='hand'?(u?hand(u)*.25:draw(1))+recur(op.handThen).value:.2)));
  case 'gbMillScale':case 'gbMillScalePaid':{if(p.deck.length<op.count)return out(0);const known=[...p.hand,...p.front,...p.energy,...p.grave,...p.removed],rate=known.length?known.filter(x=>g.matches(x,{anyType:true,...op.filter},o,source)).length/known.length:.45;return out(mill(op.count)+recur(scaleJobs(op.then,op.count*rate)).value,true);}
  case 'gbDeckExile':{let v=mill(op.amount);if(p.deck.length>op.amount+2)for(const x of [...p.hand,...p.front,...p.energy]){const walk=n=>{if(!n||typeof n!=='object')return;if(n.removedAtLeast>p.removed.length&&n.removedAtLeast<=p.removed.length+op.amount)v=Math.max(v,2);for(const a of Object.values(n))walk(a);};walk(card(x).spec);}return out(v,true);}
  case 'gbMarkTarget':return out(0);
  case 'gbHostJobs':{const host=src&&visible(g,o,g.locate(src.uid)?.parent);return host?recur(op.then,host.uid):out(0);}
  case 'gbRetiredBottomHand':{const base=(op.retiredUnder||src?.under||[]).find(x=>!x.faceDown);return out(base&&visible(g,o,base.uid)?1+hand(base)*.25:0);}
  case 'gbRetiredAllUnderHand':{const ids=src?.gbLastUnderIds||src?.under.map(x=>x.uid)||[];return out(ids.reduce((n,id)=>{const x=visible(g,o,id);return n+(x?1+hand(x)*.25:0);},0));}
  case 'gbNextEntry':return out(p.hand.some(x=>g.matches(x,{anyType:true,...op.filter},o,source)&&g.hasEnergy(o,card(x),x))?recur(op.then).value*.8:0);
  case 'gbBaseToLife':return out(src?.under.some(x=>!x.faceDown)?Math.max(0,3.5+(p.life.length<3?2:0)-raidLoss(src)):0,true);
  case 'gbToLife':return out(u?3.5+(p.life.length<3?2:0)-raidLoss(src):0,true);
  case 'gbReturnGraveEnhanced':{const normal=recur(op.otherwise),better=recur(op.then);return p.grave.length>=op.amount?out(Math.max(normal.value,better.value-.15*op.amount),better.risky):normal;}
  case 'gbBottomBaseDeploy':{const base=src?.under.find(x=>!x.faceDown);return out(base?deploy(base)-raidLoss(src):0,true);}
  case 'gbStripUnder':return out((u?.under.filter(x=>!x.faceDown).length?raidLoss(u):0)*(u?.owner===o?-1:1),u?.owner===o);
  case 'gbRevealDraw':return out(draw(1)+recur(op.then).value*.45);
  case 'gbInspectUnder':return out(p.deck.length?1.3:0);
  case 'gbAttachUnder':return out(u?.owner===o?Math.max(.2,hand(u)*.1):0);
  case 'gbInsertRaidBase':{if(!src||!u||src===u)return out(0);const r=card(u).spec.raidSpec||{},kw=r.keywords||{},onPlay=recur(r.onPlay,u.uid).value;return out(-field(src)+(!u.ready?2.5+g.bp(u)/1500:0)+(kw.impact||0)*2.8+(kw.impactNull?1.6:0)+(kw.doubleAttack?3:0)+onPlay,true);}
  case 'gbBaseDiscard':return out(-raidLoss(src)-.2,true);
  case 'gbAllModes':{const plans=[...p.hand,...p.front,...p.energy].filter(x=>card(x).color==='purple');let extra=0;for(const x of plans){const walk=n=>{if(!n||typeof n!=='object')return;if(n.op==='modes'&&n.gbPrintedModes&&(n.count??1)===1){const values=n.items.map(a=>recur(a.ops).value).sort((a,b)=>b-a);extra=Math.max(extra,values.slice(1).reduce((a,b)=>a+Math.max(0,b),0));}for(const a of Object.values(n))walk(a);};walk(card(x).spec);}return out(extra);}
  case 'gbTopToGrave':return recur([{op:'peelTop',target:src?.uid,dest:'grave'}],src?.uid);
  case 'gbOfferRetire':{const cost=p.hand.length?Math.max(...p.hand.map(x=>discarded(x)*.3)):-100,retire=u?-field(u)+recur(g.hookJobs(u,'onRetire'),u.uid).value:0;return out(Math.max(cost,retire),true);}
  case 'gbKeepRetire':return out(0);
  case 'gbResumeRetire':return recur([{op:'moveThen',target:op.target,dest:op.dest||'grave',retire:true,then:op.resume?.jobs||[]}],op.target);
  default:return out(0);
 }
}
// Main integration: estimate(op,{g,owner,source,target,recur,depth,excluded,
// fieldValue(u),handValue(u),discardValue(u),drawValue(n),millValue(n)}).
// All helpers are optional; recur should be supplied for full native-DSL value.
function estimate(op,helpers){return effectEstimate(helpers.g,helpers.owner,helpers.source,op,helpers.target,helpers);}
const api={estimate,effectEstimate};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.UAGroupBAI=api;
})(globalThis);
