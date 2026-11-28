(function(root){'use strict';
const FIELD=['front','energy'];
function install(Game){const P=Game.prototype;if(P.expansionRules)return;P.expansionRules=true;const old={};for(const k of ['condition','matches','value','requiredEnergy','apCost','deploy','placements','moveOff','beginTurn','playActions','_act','runAdvanced','ready'])old[k]=P[k];
 P.matches=function(u,f={},owner,source){if(f.exactFeature&&!this.card(u).features.split(/[,，／/]/).map(x=>x.trim()).includes(f.feature))return false;if(f.extraAPUnlessName&&!this.named(u,f.extraAPUnlessName)&&this.state.players[owner].ap<1)return false;return old.matches.call(this,u,f,owner,source);};
 P.eventCountBonus=function(owner,source,filter){return source&&filter?.zone==='grave'&&filter.type==='event'&&filter.side!=='enemy'&&this.field(owner).some(x=>this.spec(x).graveEventBonus)?1:0;};
 P.condition=function(owner,source,c={},ctx={}){const u=this.locate(source)?.u,p=this.state.players[owner];if(c.enteredFrom&&u?.enteredFrom!==c.enteredFrom||c.playedFrom&&u?.playedFrom!==c.playedFrom||c.revealedAtLeast!=null&&(ctx.revealedCost??-1)<c.revealedAtLeast||c.revealedColor&&ctx.revealedColor!==c.revealedColor)return false;
  if(c.enteredNames){const f=c.enteredNames,n=new Set((p.enteredRecords||[]).filter(x=>x.features.includes(f.feature)).map(x=>x.name)).size;if(n<f.min)return false;}
  if(c.count&&this.eventCountBonus(owner,source,c.count.filter)){const n=c.count;c={...c,count:{...n,min:n.min==null?undefined:n.min-1,max:n.max==null?undefined:n.max-1,eq:n.eq==null?undefined:n.eq-1}};}
  return old.condition.call(this,owner,source,c,ctx);
 };
 P.value=function(v,owner,source,ctx={}){if(v?.count&&!v.uniqueNames&&this.eventCountBonus(owner,source,v.count)){const n=this.targets({...v.count,anyType:true},owner,source).length+1;return (v.base||0)+Math.floor(n/(v.divisor||1))*(v.multiplier??1);}return old.value.call(this,v,owner,source,ctx);};
 P.requiredEnergy=function(u,zone){if(this._costFilter)return this.card(u).cost??0;const z=zone||this.locate(u.uid)?.zone;let n=old.requiredEnergy.call(this,u,zone);if(z==='deck'||z==='looked')for(const x of this.field(u.owner)){const d=this.spec(x).deckDiscount;if(d&&this.card(u).color===d.color)n-=d.energy;}return Math.max(0,n);};
 P.apCost=function(u){return Math.max(0,old.apCost.call(this,u)-(this.locate(u.uid)?.zone==='removed'?(this.state.players[u.owner].removedDiscount||0):0));};
 P.ready=function(u,reason){if(reason==='phase'&&this.state.phase==='end'&&this.keyword(u,'noEndReady'))return;return old.ready.call(this,u,reason);};
 P.deploy=function(u,dest,ready,replace,raid,details={}){const from=this.locate(u.uid)?.zone,sp=this.card(u).spec;if(sp.deployWhen&&!this.condition(u.owner,u.uid,sp.deployWhen))throw Error('不满足此卡的登场限制');u.enteredFrom=from;const p=this.state.players[u.owner];p.enteredRecords??=[];p.enteredRecords.push({id:u.id,name:this.names(u)[0].replace(/\s/g,''),features:this.card(u).features});if(from==='removed'&&this.card(u).type==='character')this.mark(u.owner,'removedCharacterEntered');return old.deploy.call(this,u,dest,ready,replace,raid,details);};
 P.placements=function(owner,u,forcedDest){if(this.card(u).spec.deployWhen&&!this.condition(owner,u.uid,this.card(u).spec.deployWhen))return [];return old.placements.call(this,owner,u,forcedDest);};
 P.moveOff=function(u,dest,retire=false,meta={}){if(dest==='removed'&&FIELD.includes(this.locate(u.uid)?.zone)&&meta.reason!=='capacity'&&this.state.players[u.owner].front.some(x=>this.spec(x).protectNamedRemove&&this.named(u,this.spec(x).protectNamedRemove)))return false;return old.moveOff.call(this,u,dest,retire,meta);};
 P.beginTurn=function(owner){for(const p of this.state.players){p.enteredRecords=[];p.removedDiscount=0;}return old.beginTurn.call(this,owner);};
 P.playActions=function(owner){const out=old.playActions.call(this,owner),p=this.state.players[owner],providers=this.field(owner).filter(x=>{const sp=this.spec(x).playRemoved;return sp&&(!sp.sourceZone||this.locate(x.uid).zone===sp.sourceZone);});for(const u of p.removed){const c=this.card(u),sp=c.spec;if(!c.supported||!providers.some(x=>this.matches(u,this.spec(x).playRemoved.filter,owner,x.uid))||this.apCost(u)>p.ap||!this.hasEnergy(owner,c,u)||sp.playWhen&&!this.condition(owner,u.uid,sp.playWhen)||sp.playOnce&&this.turnUsed(owner,'play:'+sp.playOnce))continue;if(c.type==='event')out.push({type:'play',uid:u.uid});else for(const place of this.placements(owner,u))out.push({type:'play',uid:u.uid,...place});}return out;};
 P._act=function(owner,a){let u,from;if(a.type==='play'&&!this.state.pending){u=this.locate(a.uid)?.u;from=this.locate(a.uid)?.zone;if(u){u.playedFrom=from;u.playedAP=this.apCost(u);}}const result=old._act.call(this,owner,a);if(u&&from==='removed')this.state.players[owner].removedDiscount=0;return result;};
 P.revealCard=function(u,ctx){const cost=this.requiredEnergy(u,'deck'),color=this.card(u).color;this.log('公开 '+this.card(u).name+'（'+u.id+'）。');if(cost>=5)this.mark(u.owner,'revealed5');this.queueTrigger(this.card(u).spec.onReveal||[],{...ctx,owner:u.owner,source:u.uid,previousZone:'deck'});return {revealedCost:cost,revealedColor:color};};
 P.runAdvanced=function(op){const s=this.state,o=op.owner,p=s.players[o],source=this.locate(op.source)?.u,u=this.locate(op.target||op.source)?.u;
  switch(op.op){
   case 'removedDiscount':p.removedDiscount=(p.removedDiscount||0)+op.ap;return;
   case 'revealTop':{if(!p.deck.length)return;const x=p.deck[0],value=this.revealCard(x,op);this.moveOff(x,op.dest==='hand'?'hand':'looked');if(op.dest==='hand')this.add(op.then,{...op,...value});else this.add({op:'arrange',pool:[x.uid],dests:['top','grave'],then:op.then||[]},{...op,...value});return;}
   case 'moveThen':if(op.reveal&&u&&this.locate(u.uid)?.zone==='looked')this.revealCard(u,op);break;
   case 'targetPaidBonus':{const low=(source?.playedAP||0)<2;this.add({op:'choose',filter:{zone:'front',...(low?{extraAPUnlessName:op.name}:{})},optional:false,then:[...(low?[{op:'if',when:{not:{target:{name:op.name}}},then:[{op:'spendAP',amount:1}]}]:[]),...op.then]},op);return;}
   case 'costSumPayment':this.add({op:'selectMany',filter:op.filter,min:0,max:50,minCost:op.minimumCost,each:[{op:'moveThen',dest:op.dest}],then:op.then},op);return;
   case 'inspectOrKeep':if(op.mandatory){const shown=p.deck.splice(0,op.count);p.looked.push(...shown);const pool=shown.filter(x=>this.matches(x,{anyType:true,...op.filter},o,op.source)).map(x=>x.uid);this.add({op:'selectMany',pool,min:Math.min(1,pool.length),max:1,each:[{op:'moveThen',dest:'hand',reveal:true}],then:[{op:'keepLooked',shown:shown.map(x=>x.uid)}]},op);return;}break;
  }
  return old.runAdvanced.call(this,op);
 };
}
const api={install};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.UAExpansion=api;
})(globalThis);
