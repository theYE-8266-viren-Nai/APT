const fs=require('fs');const [osmP,admP,ybs]=process.argv.slice(2);
const R=6371000,rad=Math.PI/180;const dist=(a,b,c,d)=>{const x=(d-b)*rad*Math.cos((a+c)/2*rad),y=(c-a)*rad;return R*Math.hypot(x,y)};
const BB={s:16.75,w:95.95,n:17.06,e:96.40};
// stitch outer rings
function rings(rel){let segs=rel.members.filter(m=>m.type==='way'&&m.role!=='inner'&&m.geometry).map(m=>m.geometry.map(p=>[p.lon,p.lat]));const out=[];const k=p=>p[0].toFixed(7)+','+p[1].toFixed(7);
 while(segs.length){let r=segs.shift();let grew=true;while(k(r[0])!==k(r[r.length-1])&&grew){grew=false;for(let i=0;i<segs.length;i++){const s=segs[i];if(k(s[0])===k(r[r.length-1])){r=r.concat(s.slice(1))}else if(k(s[s.length-1])===k(r[r.length-1])){r=r.concat(s.slice().reverse().slice(1))}else if(k(s[s.length-1])===k(r[0])){r=s.concat(r.slice(1))}else if(k(s[0])===k(r[0])){r=s.slice().reverse().concat(r.slice(1))}else continue;segs.splice(i,1);grew=true;break}}out.push(r)}return out}
const pip=(x,y,r)=>{let c=false;for(let i=0,j=r.length-1;i<r.length;j=i++){const[xi,yi]=r[i],[xj,yj]=r[j];if((yi>y)!=(yj>y)&&x<(xj-xi)*(y-yi)/(yj-yi)+xi)c=!c}return c};
const area=r=>{let a=0;for(let i=0,j=r.length-1;i<r.length;j=i++)a+=(r[j][0]*rad*R*Math.cos(r[i][1]*rad))*(r[i][1]*rad*R)-(r[i][0]*rad*R*Math.cos(r[i][1]*rad))*(r[j][1]*rad*R);return Math.abs(a)/2/1e6};
const T=JSON.parse(fs.readFileSync(admP)).elements.map(e=>{const rs=rings(e);const my=s=>s&&/[\u1000-\u109F]/.test(s)?s:null;return{name:e.tags['name:en']||e.tags.name,name_mm:my(e.tags['name:my'])||my(e.tags.name),rs,area:rs.reduce((s,r)=>s+area(r),0),bbox:rs.flat().reduce((b,[x,y])=>({w:Math.min(b.w,x),e:Math.max(b.e,x),s:Math.min(b.s,y),n:Math.max(b.n,y)}),{w:999,e:-999,s:999,n:-999}),lightL:0,lightW:0,places:0,help:{},stops:[],routes:new Set(),openRings:rs.filter(r=>r[0]+''!==r[r.length-1]+'').length}});
const find=(lon,lat)=>T.find(t=>lon>=t.bbox.w&&lon<=t.bbox.e&&lat>=t.bbox.s&&lat<=t.bbox.n&&t.rs.some(r=>pip(lon,lat,r)));
const cls=h=>/^(motorway|trunk|primary|secondary)/.test(h)?70:/^(tertiary|unclassified)/.test(h)?50:30;
for(const e of JSON.parse(fs.readFileSync(osmP)).elements){const t=e.tags||{};
 if(e.type==='way'&&t.highway&&e.geometry){const g=e.geometry;for(let i=1;i<g.length;i++){const L=dist(g[i-1].lat,g[i-1].lon,g[i].lat,g[i].lon);const z=find((g[i-1].lon+g[i].lon)/2,(g[i-1].lat+g[i].lat)/2);if(!z)continue;const v=t.lit==='yes'?100:t.lit==='no'?20:cls(t.highway);z.lightL+=L;z.lightW+=L*v}continue}
 let p=e.lat!=null?[e.lon,e.lat]:e.center?[e.center.lon,e.center.lat]:e.geometry?[e.geometry.reduce((s,q)=>s+q.lon,0)/e.geometry.length,e.geometry.reduce((s,q)=>s+q.lat,0)/e.geometry.length]:e.bounds?[(e.bounds.minlon+e.bounds.maxlon)/2,(e.bounds.minlat+e.bounds.maxlat)/2]:null;if(!p)continue;const z=find(...p);if(!z)continue;
 if(t.shop||/^(restaurant|cafe|fast_food|marketplace)$/.test(t.amenity))z.places++;
 if(/^(police|hospital|clinic|pharmacy)$/.test(t.amenity))z.help[t.amenity]=(z.help[t.amenity]||0)+1;}
const rows=fs.readFileSync(ybs+'/stops.tsv','utf8').trim().split('\n').slice(1).map(l=>l.split('\t'));const S=new Map(rows.map(r=>[r[0],{lat:+r[1],lng:+r[2],routes:new Set()}]));
for(const f of fs.readdirSync(ybs+'/routes')){const j=JSON.parse(fs.readFileSync(ybs+'/routes/'+f));for(const id of j.stops||[]){const s=S.get(String(id));if(s)s.routes.add(j.route_id)}}
const allStops=[...S.values()];for(const s of allStops){const z=find(s.lng,s.lat);if(z){z.stops.push(s);s.routes.forEach(r=>z.routes.add(r))}}
// inside-bbox fraction by sampling
for(const z of T){let inr=0,inb=0,cx=0,cy=0;const b=z.bbox;for(let i=0;i<60;i++)for(let j=0;j<60;j++){const x=b.w+(b.e-b.w)*(i+.5)/60,y=b.s+(b.n-b.s)*(j+.5)/60;if(z.rs.some(r=>pip(x,y,r))){inr++;cx+=x;cy+=y;if(x>=BB.w&&x<=BB.e&&y>=BB.s&&y<=BB.n)inb++}}z.frac=inb/inr;z.c=[cx/inr,cy/inr];
 const d=Math.min(...allStops.map(s=>dist(z.c[1],z.c[0],s.lat,s.lng)));z.dStop=d;z.transport=d<=200?100:d<=500?80:d<=1000?40:0;
 // share of area within 500 m of a stop (alt transport)
 z.lighting=z.lightL?z.lightW/z.lightL:null;z.density=z.places/z.area;}
const Z=T.filter(z=>z.frac>=0.8);
const pct=(arr,v)=>arr.filter(x=>x<v).length/(arr.length-1||1);
const dens=Z.map(z=>z.density),rts=Z.map(z=>z.routes.size);
for(const z of Z){z.crowdRank=(pct(dens,z.density)+pct(rts,z.routes.size))/2}
const ranks=Z.map(z=>z.crowdRank).sort((a,b)=>a-b);const t1=ranks[Math.floor(ranks.length/3)],t2=ranks[Math.floor(2*ranks.length/3)];
for(const z of Z){z.crowdLabel=z.crowdRank<t1?'empty':z.crowdRank<t2?'moderate':'packed';z.crowd={empty:20,moderate:100,packed:50}[z.crowdLabel];z.base=0.4*z.lighting+0.35*z.crowd+0.25*z.transport}
console.log('excluded (<80% in area):',T.filter(z=>z.frac<0.8).map(z=>z.name+' '+(z.frac*100).toFixed(0)+'%').join('; '));
console.log('open rings:',T.filter(z=>z.openRings).map(z=>z.name).join(', ')||'none');
console.log('name|km2|road km|lighting|places|places/km2|stops|routes|crowd|dist stop m|transport|base|help P/H/C/Ph');
for(const z of Z.sort((a,b)=>b.base-a.base))console.log([z.name,z.area.toFixed(1),(z.lightL/1000).toFixed(0),z.lighting.toFixed(1),z.places,z.density.toFixed(0),z.stops.length,z.routes.size,z.crowdLabel,z.dStop.toFixed(0),z.transport,z.base.toFixed(1),[z.help.police||0,z.help.hospital||0,z.help.clinic||0,z.help.pharmacy||0].join('/')].join('|'));
// --- transport v2: share of road length within 500 m of a stop
const grid=new Map();const gk=(la,lo)=>Math.floor(la/0.005)+','+Math.floor(lo/0.005);
for(const s of allStops){const k=gk(s.lat,s.lng);if(!grid.has(k))grid.set(k,[]);grid.get(k).push(s)}
const near=(la,lo)=>{const a=Math.floor(la/0.005),b=Math.floor(lo/0.005);for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)for(const s of grid.get((a+i)+','+(b+j))||[])if(dist(la,lo,s.lat,s.lng)<=500)return true;return false};
for(const z of Z){z.nearL=0}
for(const e of JSON.parse(fs.readFileSync(osmP)).elements){if(e.type!=='way'||!e.geometry||!(e.tags||{}).highway)continue;const g=e.geometry;for(let i=1;i<g.length;i++){const la=(g[i-1].lat+g[i].lat)/2,lo=(g[i-1].lon+g[i].lon)/2;const z=Z.find(t=>lo>=t.bbox.w&&lo<=t.bbox.e&&la>=t.bbox.s&&la<=t.bbox.n&&t.rs.some(r=>pip(lo,la,r)));if(z&&near(la,lo))z.nearL+=dist(g[i-1].lat,g[i-1].lon,g[i].lat,g[i].lon)}}
// simplify
function rdp(p,eps){if(p.length<3)return p;let dm=0,ix=0;const[a,b]=[p[0],p[p.length-1]];for(let i=1;i<p.length-1;i++){const[x,y]=p[i];const dx=b[0]-a[0],dy=b[1]-a[1];const d=Math.abs(dy*x-dx*y+b[0]*a[1]-b[1]*a[0])/(Math.hypot(dx,dy)||1e-12);if(d>dm){dm=d;ix=i}}return dm>eps?rdp(p.slice(0,ix+1),eps).slice(0,-1).concat(rdp(p.slice(ix),eps)):[a,b]}
const slug=s=>s.toLowerCase().replace(/township|\(|\)/g,'').trim().replace(/[^a-z0-9]+/g,'-');
const out=Z.map(z=>{const share=z.nearL/z.lightL;const transport=Math.round(share*1000)/10;const lighting=Math.round(z.lighting*10)/10;const base=0.4*lighting+0.35*z.crowd+0.25*transport;
 return{id:slug(z.name),name:z.name.replace(' Township',''),name_mm:z.name_mm,is_demo:false,area_km2:+z.area.toFixed(1),
 polygon:z.rs.map(r=>{const m=r.length>>1;return rdp(r.slice(0,m+1),0.0002).concat(rdp(r.slice(m),0.0002).slice(1)).map(([x,y])=>[+x.toFixed(5),+y.toFixed(5)])}),
 lighting:{value:lighting,source:'estimated',basis:'road class (OSM lit tags almost absent)'},
 crowd:{value:z.crowd,level:z.crowdLabel,source:'estimated',places:z.places,bus_routes:z.routes.size},
 transport:{value:transport,source:'ybs-data',basis:'share of street length within 500 m of a bus stop',stops:z.stops.length},
 base:Math.round(base*10)/10,
 help_nearby:{police:z.help.police||0,hospital:z.help.hospital||0,clinic:z.help.clinic||0,pharmacy:z.help.pharmacy||0}}}).sort((a,b)=>b.base-a.base);
fs.writeFileSync(process.argv[5],JSON.stringify({generated:'2026-12-17',sources:['© OpenStreetMap contributors (ODbL)','YBS-Data by thantthet (CC BY-SA 4.0)'],formula:'base = 0.40*lighting + 0.35*crowd + 0.25*transport; zones with fewer than 3 reports never show red (display floor 40)',zones:out},null,1));
console.log('\nV2');for(const z of out)console.log(z.name,z.lighting.value,z.crowd.level,z.transport.value,z.base);
// --- demo zones (fictional, not on the map; sample reports live only here)
// Demo A reproduces the CONTEXT.md test case: base 77.5, 3 sample reports with W = 3.5 -> score 70.5.
// Demo B has 2 reports, so the next report crosses the 3-report threshold.
const out2=JSON.parse(fs.readFileSync(process.argv[5]));
out2.zones.push(
 {id:'demo-a',name:'Demo Zone A',name_mm:'နမူနာဇုန် A',is_demo:true,polygon:[],
  lighting:{value:100,source:'demo'},crowd:{value:50,level:'packed',source:'demo'},transport:{value:80,source:'demo'},base:77.5,help_nearby:null},
 {id:'demo-b',name:'Demo Zone B',name_mm:'နမူနာဇုန် B',is_demo:true,polygon:[],
  lighting:{value:60,source:'demo'},crowd:{value:100,level:'moderate',source:'demo'},transport:{value:40,source:'demo'},base:69,help_nearby:null});
fs.writeFileSync(process.argv[5],JSON.stringify(out2,null,1));
// Sample reports. Weights (never shown to users): verbal 1, following 2, physical 3; recency 7d 1, 30d 0.5, 90d 0.25; unverified 0.5, verified 1.
// Demo A: two 'verbal' from different devices within 7 days (both verified, 1+1) + one recent unverified 'physical' (1.5) = 3.5.
// Dates assume the demo runs 17-18 Dec 2026.
const reports=[
 {id:'r1',zone_id:'demo-a',category:'verbal',time_of_day:'evening',device_id:'demo-device-1',created_at:'2026-12-14T19:30:00+06:30',is_demo:true},
 {id:'r2',zone_id:'demo-a',category:'verbal',time_of_day:'night',device_id:'demo-device-2',created_at:'2026-12-16T21:10:00+06:30',is_demo:true},
 {id:'r3',zone_id:'demo-a',category:'physical',time_of_day:'evening',device_id:'demo-device-3',created_at:'2026-12-15T18:45:00+06:30',is_demo:true},
 {id:'r4',zone_id:'demo-b',category:'verbal',time_of_day:'evening',device_id:'demo-device-1',created_at:'2026-12-12T18:00:00+06:30',is_demo:true},
 {id:'r5',zone_id:'demo-b',category:'following',time_of_day:'night',device_id:'demo-device-4',created_at:'2026-11-30T20:15:00+06:30',is_demo:true}];
fs.writeFileSync(require('path').join(require('path').dirname(process.argv[5]),'sample-reports.json'),JSON.stringify({note:'Synthetic demo reports. Only for demo zones, never real townships.',reports},null,1));
