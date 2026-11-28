(function(root){'use strict';
function install(Game){
 const P=Game.prototype;if(P.timingRules)return;P.timingRules=true;
 const schedule=P.scheduleGroups;
 // Capture all triggers caused by one atomic action before asking for order.
 // Effects already resolving keep their existing deferred frame, including
 // across choices and save/restore; only triggers without that frame land here.
 P.scheduleGroups=function(groups){if(this._triggerBatch)this._triggerBatch.push(...groups);else schedule.call(this,groups);};
 for(const method of ['_act','execute','beginTurn','deploy','moveOff','emit','movePlan']){
  const original=P[method];
  P[method]=function(...args){
   if(this._triggerBatch)return original.apply(this,args);
   const groups=[];this._triggerBatch=groups;let success=false;
   try{const result=original.apply(this,args);success=true;return result;}
   finally{this._triggerBatch=null;if(success&&groups.length)schedule.call(this,groups);}
  };
 }
}
if(typeof module!=='undefined'&&module.exports)module.exports={install};else root.UATiming={install};
})(globalThis);
