// Shared by the offline fitter and the Node producer. No target footage or
// destination motion data are needed. A binding is always subject to review.
function createTakeMatcher(assert) {
  const delta=(a,b)=>[a[0]-b[0],a[1]-b[1]];
  const length=a=>Math.hypot(...a);
  const numeric=(v,a,b)=>Number.isFinite(v)&&v>=a&&v<=b;
  function cost(a,b,height){
    if(a.hand!==b.hand)return Infinity;
    const A=a.points,B=b.points;
    let sum=0,weights=0;
    for(const [k,w] of Object.entries({grip:5,neck:1,eye:1,elbowA:2,elbowB:1,soleA:2,soleB:2,kneeA:1,kneeB:1,tip:.55})){
      if(!A[k]||!B[k])continue;
      const err=length(delta(delta(A[k],A.belt),delta(B[k],B.belt)));
      sum+=w*(err/height)**2;weights+=w;
    }
    // When the contact is recorded it is a stronger signal than a fluttering sleeve.
    return sum/Math.max(1,weights)+(a.contact&&b.contact&&a.contact!==b.contact?.01:0);
  }
  function match(t,items,{use={},changeCost=.0012}={}){
    const {rows,size}=t,first=rows[0].f;
    assert(numeric(changeCost,0,1),'invalid changeCost');
    const entries=Object.entries(items);
    assert(entries.length&&entries.length<=256,'1–256 poses per library');
    const byFrame=new Map();
    for (const [id,item] of entries){
      assert(Number.isInteger(item.at)&&rows[item.at-first]&&!byFrame.has(item.at),'bad or duplicate reference '+id);
      byFrame.set(item.at,id);
    }
    for (const [f,id] of Object.entries(use))assert(rows[Number(f)-first]?.f===Number(f)&&Object.hasOwn(items,id),'invalid binding F'+f);
    const back=[],errors=[];
    let prev=entries.map(()=>0);
    for(const e of rows){
      const pinned=use[e.f]??byFrame.get(e.f);
      const best=Math.min(...prev),winner=prev.indexOf(best);
      const transition=[],residuals=[];
      const next=entries.map(([id,item],j)=>{
        const from=prev[j]<=best+changeCost?j:winner;
        transition.push(from);
        const err=cost(e,rows[item.at-first],size[1]);
        residuals.push(Math.sqrt(err)*size[1]);
        return pinned&&pinned!==id?Infinity:prev[from]+(j===from?0:changeCost)+err;
      });
      assert(next.some(Number.isFinite),'no compatible pose for hand at F'+e.f);
      prev=next;back.push(transition);errors.push(residuals);
    }
    let idx=prev.indexOf(Math.min(...prev));
    const track=[];
    for(let i=rows.length-1;i>=0;i--){
      const id=entries[idx][0];
      track[i]={id,errorPx:+errors[i][idx].toFixed(2),method:use[rows[i].f]?'override':byFrame.has(rows[i].f)?'anchor':'matched'};
      idx=back[i][idx];
    }
    return track;
  }
  // Group unresolved frames into short pose families. The first pending
  // exposure must always be covered. Never rewrite an explicit artist choice.
  match.repairs=function(t,skin){
    const H=t.size[1],first=t.rows[0].f,threshold=H*.05,targets=[],reuse=[],manual=[];
    const row=f=>t.rows[f-first];
    const distance=(a,b)=>H*Math.sqrt(cost(row(a),row(b),H));
    const sources=Object.entries(skin.items);
    for(const [i,item] of skin.track.entries()){
      const f=i+first;
      if(item.method==='override'){manual.push(f);continue}
      if(!(item.errorPx>threshold))continue;
      let best=null;
      for(const [id,v] of sources){
        const px=distance(f,v.at);
        if(!best||px<best.px)best={id,px};
      }
      if(best&&best.px<=threshold)reuse.push({f,from:item.id,to:best.id,errorPx:+best.px.toFixed(2)});
      else targets.push(f);
    }
    const cards=[],pending=new Set(targets);
    const span=Math.max(1,Math.min(24,Math.round(t.fps*.5)));
    for(const start of targets){
      if(!pending.has(start))continue;
      const group=[];
      for(let f=start;f<=start+span&&pending.has(f);f++){
        if(row(f).hand!==row(start).hand||row(f).contact!==row(start).contact||f!==start&&(row(f).hits?.length||row(f).cue))break;
        group.push(f);
      }
      const choices=[];
      for(const at of group){
        if(row(start).hits?.length&&at!==start)continue;
        const errors=group.map(f=>distance(f,at));
        const stop=errors.findIndex(e=>e>threshold);
        if(stop>=0&&at>=group[stop])continue;
        const covered=group.slice(0,stop<0?group.length:stop);
        const loss=errors.slice(0,covered.length).reduce((s,v)=>s+v*v,0);
        choices.push({at,covered,loss});
      }
      const best=choices.sort((a,b)=>b.covered.length-a.covered.length||a.loss-b.loss||
        Math.abs(a.at-start-(a.covered.length-1)/2)-Math.abs(b.at-start-(b.covered.length-1)/2))[0];
      for(const f of best.covered)pending.delete(f);
      cards.push({at:best.at,frames:best.covered,hand:row(best.at).hand??null,
        errorPx:skin.track[best.at-first].errorPx,hit:!!row(best.at).hits?.length});
    }
    return {name:skin.name,skinSHA256:skin.sha256,thresholdPx:+threshold.toFixed(2),manual,reuse,targets,cards};
  };
  return match;
}
if(typeof module!=='undefined')module.exports={createTakeMatcher};
