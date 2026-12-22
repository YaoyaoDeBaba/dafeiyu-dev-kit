// Rank only measured quantities. Fractional samples have no reference silhouette.
function evaluateTake({R,seq,createTracking},options,refs,marks,labels){
 const monitor=createTracking(options,R),start=seq.controls[0],end=seq.controls.at(-1),rate=options.stepsPerFrame;
 let samples=0,math=0,boundary=0,straight=0,minDet=Infinity,previous=null,rows=[],faults=[];
 for(let i=0;i<=(end-start)*rate;i++){
   const f=start+i/rate,{test:t,b,layers,actual}=seq.frame(f);
   samples++;math=Math.max(math,t.math);boundary=Math.max(boundary,t.boundary);
   straight=Math.max(straight,t.straight);minDet=Math.min(t.det,minDet);
   if(!(t.math<=.1&&t.boundary<=1&&t.straight<1e-6&&t.det>0))faults.push({f,kind:'contact',detail:t.joints.filter(j=>j.math>.1||j.seam>1)});
   monitor.sample(f,b,layers,refs[f]||null,labels[f]);
   if(!Number.isInteger(f))continue;
   let m=R.metrics(refs[f],marks[f],actual),extra=0;
   for(let n of Object.keys(m.joints)){
     if(previous&&n in previous.joints)extra=Math.max(extra,R.dist(m.actual[n],previous.actual[n])-R.dist(marks[f].points[n],marks[f-1].points[n]))
   }
   previous=m;
   const row={f,control:seq.controls.includes(f),body:m.body,head:m.head,joint:m.maxJoint,neck:m.neckMax,extra:+extra.toFixed(4),pass:m.pass&&extra<=4};
   if(!row.pass)faults.push({f,kind:'reference',detail:{...row,joints:m.joints,neck:m.error}});
   rows.push(row)
 }
 const tracked=monitor.finish();
 const rank=r=>Math.max((1-r.body)/.10,(1-r.head)/.15,r.joint/8,r.neck/5,r.extra/4);
 const worst=rows.slice().sort((a,b)=>rank(b)-rank(a)).slice(0,options.top);
 return {samples,math,boundary,straight,minDet,faults,rows,worst,tracked,pass:faults.length===0&&tracked.pass}
}
