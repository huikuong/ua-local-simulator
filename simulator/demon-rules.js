(function(root){'use strict';
const FIELD=['front','energy'];
function install(Game){const P=Game.prototype;if(P.demonRules)return;P.demonRules=true;const old={};for(const k of ['condition','matches','value','emit','beginTurn','moveOff','placements','deploy','performMove','movePlan','canSelect','legalActions','resolve','runAdvanced'])old[k]=P[k];
 P.condition=function(owner,source,c={},ctx={}){const u=this.locate(source)?.u,src=this.locate(ctx.causeSource)?.u,eventSource=this.locate(ctx.event?.causeSource)?.u;
  if(c.retiredAtLeast!=null&&(this.state.retiredCount||0)<c.retiredAtLeast||c.eventFromZone&&ctx.event?.from!==c.eventFromZone||c.eventIsSource&&ctx.event?.uid!==source)return false;
  if(c.eventCauseFeature&&(!eventSource||eventSource.owner!==owner||!this.card(eventSource).features.includes(c.eventCauseFeature)))return false;
  if(c.selectedByFeature&&u?.selectedFeatures?.[c.selectedByFeature]!==this.state.turn)return false;
  if(c.causedByName&&(!src||!this.named(src,c.causedByName))||c.causedByRengokuOrEvent&&(!src||src.owner!==owner||!(this.named(src,'炼狱 杏寿郎')||this.card(src).type==='event')))return false;
  if(c.retiredByOwnEffect&&!(ctx.movedBy===owner&&ctx.retireReason==='effect'))return false;
  if(c.faceDownUnderAtLeast!=null&&(u?.under.filter(x=>x.faceDown).length||0)<c.faceDownUnderAtLeast||c.retiredFaceDownAtLeast!=null&&(ctx.retiredUnder?.filter(x=>x.faceDown).length||0)<c.retiredFaceDownAtLeast)return false;
  return old.condition.call(this,owner,source,c,ctx);
 };
 P.value=function(v,owner,source,ctx={}){let n=v?.retiredCount?(v.base||0)+(this.state.retiredCount||0)*(v.multiplier??1):old.value.call(this,v,owner,source,ctx);return v?.cap!=null?Math.min(v.cap,n):n;};
 P.matches=function(u,f={},owner,source){if(f.selectedByFeature&&u.selectedFeatures?.[f.selectedByFeature]!==this.state.turn||f.notSelectedByFeature&&u.selectedFeatures?.[f.notSelectedByFeature]===this.state.turn)return false;return old.matches.call(this,u,f,owner,source);};
 P.emit=function(event,payload){if(event==='move'){const u=this.locate(payload.uid)?.u;if(u)u.movedTurn=this.state.turn;}if(event==='retire'&&this.card(payload.card).type==='character'){this.state.retiredCount=(this.state.retiredCount||0)+1;payload={...payload,from:this._retireFrom};}return old.emit.call(this,event,payload);};
 P.beginTurn=function(owner){this.state.retiredCount=0;for(const p of this.state.players)p.nextBPLimit=0;return old.beginTurn.call(this,owner);};
 P.frontAllowed=function(u){const sp=this.spec(u);return !sp.energyOnly&&(!sp.frontWhen||this.condition(u.owner,u.uid,sp.frontWhen));};
 P.placements=function(owner,u,dest){return old.placements.call(this,owner,u,dest).filter(a=>a.dest!=='front'||this.frontAllowed(u));};
 P.deploy=function(u,dest,...rest){if(dest==='front'&&!this.frontAllowed(u))throw Error('尚不满足前线登场条件');u.selectedFeatures={};return old.deploy.call(this,u,dest,...rest);};
 P.performMove=function(u,dest,op){if(dest==='front'&&!this.frontAllowed(u))return;return old.performMove.call(this,u,dest,op);};
 P.movePlan=function(owner,a){for(const id of a.toFront||[]){const u=this.locate(id)?.u;if(u&&!this.frontAllowed(u))throw Error('尚不满足前线移动条件');}return old.movePlan.call(this,owner,a);};
 P.canSelect=function(u,owner,source){const src=this.locate(source)?.u,isTrigger=this.locate(source)?.zone==='check';if(owner!==u.owner&&FIELD.includes(this.locate(u.uid)?.zone)){if(!isTrigger&&src&&this.card(src).type==='character'&&this.keyword(u,'characterUntargetable'))return false;for(const x of this.state.players[u.owner].front){const name=this.spec(x).protectNamedCharacterTrigger;if(name&&this.named(u,name)&&this.state.active===u.owner&&(isTrigger||src&&this.card(src).type==='character'))return false;}}return old.canSelect.call(this,u,owner,source);};
 P.canSnipe=function(a,u){if(this.keyword(u,'noSnipe'))return false;for(const x of this.state.players[u.owner].front){const name=this.spec(x).protectSnipeExcept;if(name&&!this.named(u,name))return false;}const max=this.keyword(a,'snipeMaxBP');return max==null||this.bp(u)<=max;};
 P.legalActions=function(owner){return old.legalActions.call(this,owner).filter(a=>a.type!=='attack'||!a.target||this.canSnipe(this.locate(a.uid).u,this.locate(a.target).u));};
 P.moveOff=function(u,dest,retire=false,meta={}){const loc=this.locate(u.uid),source=this.locate(this._effectContext?.source)?.u,by=meta.owner??this._effectContext?.owner??u.owner,wasField=FIELD.includes(loc?.zone);
  if(retire&&wasField&&meta.reason!=='battle'&&by!==u.owner&&this.keyword(u,'noEnemyCharacterEventRetire')&&this.locate(source?.uid)?.zone!=='check'&&source&&['character','event'].includes(this.card(source).type)&&this.bp(u)>0)return false;
  const carry=wasField&&dest==='hand'&&this.spec(u).bounceWithBase?u.under.slice():[],previous=this._retireFrom;this._retireFrom=loc?.zone;let ok;try{ok=old.moveOff.call(this,u,dest,retire,meta);}finally{this._retireFrom=previous;}
  if(ok){for(const x of carry)if(this.locate(x.uid)?.zone==='grave')this.moveOff(this.locate(x.uid).u,'hand');if(wasField)u.selectedFeatures={};if(loc?.zone==='hand'&&dest==='grave'&&source&&source.owner===u.owner&&(this.named(source,'炼狱 杏寿郎')||this.card(source).type==='event'))this.mark(u.owner,'rengokuDiscard');}return ok;
 };
 P.resolve=function(value){const q=this.state.pending,ctx=q?.op,chosen=['target','many'].includes(q?.kind)?this.locate(value)?.u:null,source=this.locate(ctx?.source)?.u;const result=old.resolve.call(this,value);if(chosen&&source){if(ctx.bpLimitApplied)this.state.players[ctx.owner].nextBPLimit=0;if(chosen.owner===source.owner&&FIELD.includes(this.locate(chosen.uid)?.zone)){chosen.selectedFeatures??={};for(const f of this.card(source).features.split(/[,，]/).map(x=>x.trim()).filter(Boolean))chosen.selectedFeatures[f]=this.state.turn;const previous=this._effectContext;this._effectContext=ctx;try{this.emit('selected',{owner:chosen.owner,uid:chosen.uid,card:chosen,causeSource:source.uid});}finally{this._effectContext=previous;}}}return result;};
 P.runAdvanced=function(op){const s=this.state,o=op.owner,p=s.players[o],source=this.locate(op.source)?.u,u=this.locate(op.target||op.source)?.u;
  switch(op.op){
   case 'choose':case 'selectMany':if(op.filter&&!op.bpLimitApplied&&p.nextBPLimit&&(op.filter.maxBP!=null||op.filter.minBP!=null)){const f={...op.filter};for(const k of ['maxBP','minBP'])if(f[k]!=null)f[k]=this.value(f[k],o,op.source,op)+p.nextBPLimit;op={...op,filter:f,bpLimitApplied:true};}break;
   case 'nextBPLimit':p.nextBPLimit=(p.nextBPLimit||0)+op.amount;return;
   case 'pairSwap':this.add({op:'choose',filter:{side:op.side||'self',zone:'front',...op.front},optional:op.optional!==false,then:[{op:'pairSwapSecond',filter:op.energy||{},side:op.side||'self'}]},op);return;
   case 'pairSwapSecond':this.add({op:'choose',filter:{side:op.side,zone:'energy',...op.filter},optional:false,then:[{op:'swapWith',other:op.target}]},op);return;
   case 'swap':if(source&&u){if(this.locate(source.uid)?.zone==='energy'&&!this.frontAllowed(source)||this.locate(u.uid)?.zone==='energy'&&!this.frontAllowed(u)||this.spec(source).frontOnly&&this.locate(u.uid)?.zone==='energy'||this.spec(u).frontOnly&&this.locate(source.uid)?.zone==='energy')return;}break;
   case 'removeEnemyGrave':{const n=this.state.players[1-o].grave.length>=10?2:1;this.add({op:'selectMany',filter:{side:'enemy',zone:'grave',anyType:true},chooser:'enemy',min:Math.min(n,this.state.players[1-o].grave.length),max:n,each:[{op:'moveThen',dest:'removed'}]},op);return;}
   case 'peekTopBuff':{const top=p.deck[0];if(!top)return;this.add({op:'peekOne',uid:top.uid,filter:op.filter,then:[{op:'source',then:[{op:'buff',amount:op.amount}]}]},op);return;}
   case 'peekOne':this.prompt(o,'peekOne','确认卡组顶部；符合条件时可公开以发动效果',this.matches(this.locate(op.uid).u,op.filter,o,op.source)?['reveal','skip']:['skip'],{op,shown:[op.uid]});return;
   case 'targetPayExtra':if(u)this.add({op:'paySelect',filter:{zone:'hand',anyType:true},amount:1,optional:true,then:op.then.map(x=>({...x,target:u.uid}))},op);return;
   case 'underFromSource':if(u&&source&&u!==source&&FIELD.includes(this.locate(u.uid)?.zone)&&FIELD.includes(this.locate(source.uid)?.zone)){this.moveOff(source,'resolving');const at=this.locate(source.uid);at.list.splice(at.index,1);source.faceDown=false;u.under.push(source);if(op.ready)this.ready(u);}return;
   case 'consumeClones':this.add(op.names.map(name=>({op:'choose',filter:{zone:'field',name},optional:true,then:[{op:'moveThen',dest:'grave',retire:true,then:[{op:'putUnderSource',faceDown:true}]}]})),op);return;
   case 'putUnderSource':if(u&&source&&u!==source&&FIELD.includes(this.locate(source.uid)?.zone)&&this.locate(u.uid)?.zone==='grave'){const at=this.locate(u.uid);at.list.splice(at.index,1);u.faceDown=!!op.faceDown;source.under.push(u);}return;
   case 'splitClones':this.add({op:'collectNamed',names:op.names,index:0,selected:[],then:'splitCollected'},op);return;
   case 'collectNamed':if(op.index>=op.names.length){this.add({op:op.then,pool:op.selected,all:op.selected},op);return;}this.add({op:'selectMany',filter:{zone:'grave',name:op.names[op.index]},min:1,partial:true,max:1,each:[{op:'rememberCollected',original:op}],then:[]},op);if(!this.targets({zone:'grave',name:op.names[op.index]},o,op.source).length)this.add({...op,index:op.index+1},op);return;
   case 'rememberCollected':this.add({...op.original,index:op.original.index+1,selected:[...op.original.selected,op.target]},op);return;
   case 'splitCollected':this.add({op:'selectMany',pool:op.pool,min:0,max:2,each:[{op:'deploy',ready:false}],then:[{op:'recoverCollected',pool:op.all}]},op);return;
   case 'recoverCollected':for(const id of op.pool){const x=this.locate(id);if(x?.zone==='grave')this.moveOff(x.u,'hand');}return;
   case 'inspectNamed':{const shown=p.deck.splice(0,op.count);p.looked.push(...shown);this.add({op:'namedLookPick',shown:shown.map(x=>x.uid),names:op.names,index:0,picks:[],discardAt:op.discardAt},op);return;}
   case 'namedLookPick':if(op.index>=op.names.length){this.add({op:'arrange',pool:op.shown.filter(id=>this.locate(id)?.zone==='looked'),dests:['bottom'],then:op.picks.length>=op.discardAt?[{op:'discard',amount:1}]:[]},op);return;}this.add({op:'selectMany',pool:op.shown.filter(id=>this.locate(id)?.zone==='looked'&&this.named(this.locate(id).u,op.names[op.index])),min:0,max:1,each:[{op:'moveThen',dest:'hand',reveal:true}],then:[{op:'namedLookNext',original:op}]},op);return;
   case 'namedLookNext':this.add({...op.original,index:op.original.index+1,picks:[...op.original.picks,...op.selected||[]]},op);return;
  }
  return old.runAdvanced.call(this,op);
 };
 const resolver=P.resolve;P.resolve=function(value){const q=this.state.pending;if(q?.kind==='peekOne'){if(!q.options.includes(value))throw Error('无效选择');this.state.pending=null;if(value==='reveal'){this.revealCard(this.locate(q.op.uid).u,q.op);this.add(q.op.then,q.op);}return;}return resolver.call(this,value);};
}
const api={install};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.UADemon=api;
})(globalThis);
