function overlay(g,z){
 const b=z.b,side=z.e.channel;
 g.save();g.translate(64,102);g.lineJoin='round';g.lineCap='round';
 const colors=['#7cece9','#ffe290','#fffdf0','#ff7041'];
 const nodes=new Map();
 const chain=(s,k)=>{
    const a=s.split(' ');g.beginPath();
    for(let [i,id] of a.entries()){
       if(i)g.lineTo(...b[id]);else g.moveTo(...b[id]);nodes.set(id,k)
    }
    g.lineWidth=6;g.strokeStyle='#0a2228d6';g.stroke();
    g.lineWidth=2.8;g.strokeStyle=colors[k];g.stroke()
 };
 for(let [j,k] of [['B',0],['A',1]]){
    chain('belt hip'+j+' knee'+j+' ankle'+j+' toe'+j,k);
    chain('chest shoulder'+j+' elbow'+j+' wrist'+j+' palm'+j,k)
 }
 chain('belt chest nape face tie sway strand curl',2);
 chain('nape chin',2);chain('hipA hem',2);chain('waist flap',2);
 chain('pommel palm'+side+' hilt tip',3);
 for(let [id,k] of nodes){
  const hidden=z.view.hidden.includes(id);
  g.fillStyle=hidden?'#1d3338':colors[k];g.strokeStyle=hidden?colors[k]:'#142a2a';g.lineWidth=2.2;
  g.beginPath();g.arc(...b[id],id==='palm'+side?8:5.4,0,7);g.fill();g.stroke()
 }
 g.restore()
}
