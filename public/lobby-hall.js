// (2026-12-08 사장님 "우리 강당") 실제 행사 강당 사진을 바탕으로 한 영구 대기실.
import {BoxGeometry, PlaneGeometry, CircleGeometry, CylinderGeometry, ConeGeometry, Mesh, MeshLambertMaterial, MeshBasicMaterial, CanvasTexture, SRGBColorSpace} from './vendor/three.min.js';
import {merge} from './g3d-util.js';
// 강당 치수 — 그리는 쪽(createLobbyHall)과 걸어 다닐 수 있는 바닥(hallFloor)이 같은 값을 쓴다
const SEAT_P=1.16, AISLE=1.7, SEAT_ROWS=20, SEAT_DZ=1.45;
function hallDims(world) {
  const width=Math.max(22,Math.min(54,world.cwHalf*1.8+12)), scale=Math.max(1,Math.min(1.8,width/25));
  const seatHalf=10*SEAT_P+AISLE; // 가운데 통로 두 개 포함 객석 반폭
  const z=world.zBack+4.5;
  return {width, scale, seatHalf, z, half:Math.max(world.cwHalf+5,width/2+3,seatHalf+AISLE+.4), apronZ:z-2.75*scale, seatFront:world.zS-4};
}
// (2026-12-09 사장님 "캐릭터가 이동할 수 있는 범위가 너무 적어") 걸어 다닐 수 있는 강당 바닥: 벽에서 벽까지 · 무대 앞에서 맨 뒷줄 뒤까지.
// blocks = 들어갈 수 없는 네모(객석 세 덩이 · 무대 양끝 계단 · 연단) [x0,x1,z0,z1] — 캐릭터 몸 반폭(R)만큼 미리 부풀려 둠. lanes = 통로 가운데 x(통로 찾기를 돕는 데 쓴다)
export function hallFloor(world) {
  const {width, half, apronZ, seatFront}=hallDims(world), R=.42;
  const x1=half-.9, z1=apronZ-.75, lastRow=seatFront-(SEAT_ROWS-1)*SEAT_DZ, z0=lastRow-2.1;
  const zs=[lastRow-.46-R, seatFront+.49+R]; // 객석 맨 뒤 등받이 ~ 맨 앞 방석 끝
  const mid=3.5*SEAT_P+.61+R, sideIn=4.5*SEAT_P+AISLE-.61-R, sideOut=9.5*SEAT_P+AISLE+.61+R;
  const blocks=[[-mid,mid,...zs],[sideIn,sideOut,...zs],[-sideOut,-sideIn,...zs]];
  const stepX=width/2-1.25;
  for(const side of [-1,1]) blocks.push([side*stepX-1.3-R,side*stepX+1.3+R,apronZ-2.25-R,z1+1]);
  const px=-(width/2+1.75), pz=apronZ-1.8;
  blocks.push([-half,px+1.03+R,pz-.6-R,pz+.45+R]);
  const lanes=[(mid+sideIn)/2,-(mid+sideIn)/2];
  if(x1-sideOut>.5) lanes.push((sideOut+x1)/2,-(sideOut+x1)/2);
  return {x0:-x1,x1,z0,z1,blocks,lanes,seatZ:zs};
}
// 객석 자리 x: 가운데 8석은 ±3.5칸, 양쪽 6석은 가운데 블록 끝에서 통로 하나 건너
function seatXs() {
  const xs=[];
  for(let i=0;i<8;i++) xs.push((i-3.5)*SEAT_P);
  for(const side of [-1,1]) for(let i=0;i<6;i++) xs.push(side*(4*SEAT_P+AISLE+(i+.5)*SEAT_P));
  return xs;
}
const seatRise=row=>Math.min(.95,row*.07);
// (2026-12-09 폰 검토 — 객석에 앉기) 바닥의 한 점에서 가장 가까운 자리: 앉는 점(x,z,y) · 그 줄 앞의 발 놓는 길(cz) · 드나드는 통로(lane).
// 의자는 무대(+z)를 보고 있다: 등받이가 뒤(-z), 방석이 앞. 방석 윗면 높이 .52+줄마다 올라가는 높이 — 캐릭터 엉덩이(발밑에서 .34)가 거기 오게 y 를 준다.
export function hallSeat(world, x, z) {
  const {seatFront}=hallDims(world), F=hallFloor(world);
  const row=Math.max(0,Math.min(SEAT_ROWS-1,Math.round((seatFront+.12-z)/SEAT_DZ)));
  const xs=seatXs(); let col=0;
  for(let i=1;i<xs.length;i++) if(Math.abs(xs[i]-x)<Math.abs(xs[col]-x)) col=i;
  return hallSeatAt(world,row,col,F);
}
export function hallSeatAt(world, row, col, F=hallFloor(world)) {
  const {seatFront}=hallDims(world), xs=seatXs();
  if(row<0||row>=SEAT_ROWS||col<0||col>=xs.length) return null;
  const sx=xs[col], zz=seatFront-row*SEAT_DZ;
  // 드나드는 통로: 가운데 블록은 가까운 가운데 통로, 양쪽 블록은 안쪽·벽 쪽 가운데 가까운 쪽(벽 쪽 통로가 없으면 안쪽)
  const side=Math.sign(sx)||1, inner=side*Math.abs(F.lanes[0]), outer=F.lanes.length>2?side*Math.abs(F.lanes[2]):inner;
  const lane=Math.abs(sx)<Math.abs(F.lanes[0])?(sx<0?-1:1)*Math.abs(F.lanes[0]):(Math.abs(sx-inner)<=Math.abs(sx-outer)?inner:outer);
  return {row,col,x:sx,z:zz+.1,y:.52+seatRise(row)-.34,cz:zz+.78,lane};
}
// 객석 줄들의 앞뒤 끝과, 통로를 바꿀 때 돌아 나가는 앞·뒤 바닥 z
export function hallSeatZone(world) {
  const {seatFront}=hallDims(world), F=hallFloor(world), lastRow=seatFront-(SEAT_ROWS-1)*SEAT_DZ;
  return {front:F.seatZ[1],back:F.seatZ[0],frontZ:seatFront+1.25,backZ:lastRow-1.3,rows:SEAT_ROWS,cols:20};
}
export function createLobbyHall(scene, world) {
  const meshes=[], geometries=new Set(), materials=new Set(), textures=new Set();
  const material=(color,opts={})=>{const m=new MeshLambertMaterial({color,...opts}); materials.add(m);return m};
  const oak=material('#d4bd96'), oakEdge=material('#a6875d'), wine=material('#481c2a'), wineShade=material('#34121f'), maple=material('#c7955b'), mapleEdge=material('#a57443'), cream=material('#f0e6cf'), brown=material('#3a2e28'), shell=material('#3e4142'), seat=material('#4e9676'), trimSeat=material('#79ad93'), black=material('#222428'), grey=material('#778084'), gold=material('#d4a842');
  const add=(geo,mat,x,y,z)=>{geometries.add(geo);const m=new Mesh(geo,mat);m.position.set(x,y,z);scene.add(m);meshes.push(m);return m};
  const box=(w,h,d,m,x,y,z)=>add(new BoxGeometry(w,h,d),m,x,y,z);
  const canvasMat=(w,h,draw)=>{const cv=document.createElement('canvas');cv.width=w;cv.height=h;const g=cv.getContext('2d');draw(g,w,h);const tx=new CanvasTexture(cv);tx.colorSpace=SRGBColorSpace;tx.anisotropy=4;textures.add(tx);const m=material('#ffffff',{map:tx,side:2});return m};
  // 객석 한 줄 = 왼쪽 6 · 가운데 8 · 오른쪽 6석, 구역마다 양옆에 통로(벽 쪽 통로 포함) — 2026-12-08 사장님 "좌측 6개, 중앙 8개, 우측 6개, 구역마다 복도"
  const {width, scale, z, half, apronZ, seatFront}=hallDims(world);
  const back=z+4.2, front=world.zS-38, H=Math.max(14.5,13*scale);
  const wallMat=canvasMat(1024,1024,(g,w,h)=>{g.fillStyle='#d5bf9d';g.fillRect(0,0,w,h);for(let x=0;x<w;x+=10){g.fillStyle=x%30===0?'#bfa77e':'#c9b28c';g.fillRect(x,0,1,h);g.fillStyle='#e1d0b0';g.fillRect(x+3,0,1,h)}g.strokeStyle='#a58e6e';g.lineWidth=3;for(let y=0;y<h;y+=340){g.beginPath();g.moveTo(0,y);g.lineTo(w,y);g.stroke()}});
  box(half*2+2,H,.35,oak,0,H/2,back);
  for(const side of [-1,1]){
    const x=side*(half+.48), m=add(new PlaneGeometry(back-front,H),wallMat,x,H/2,(front+back)/2);m.rotation.y=side*Math.PI/2;
    box(.18,H,.2,oakEdge,side*half,H/2,back-.2);
    // Panel seams.
    for(let y=4.7;y<H-1;y+=4.7) box(.045,.045,back-front,oakEdge,side*(half+.49),y,(front+back)/2);
    box(1.65,3.75,.14,brown,side*(width/2+1),H-2.2,back-1.5);
    // Suspended line arrays, matching the tall dark pillars in the rear-view photo.
    for(let i=0;i<5;i++) box(1.25,.64,.85,black,side*(width/2+.85),H-2-i*.68,back-2.1);
  }
  // Velvet surface painted as vertical gradient folds; curtain and shallow scalloped valance.
  const curtain=canvasMat(1024,1024,(g,w,h)=>{g.fillStyle='#421725';g.fillRect(0,0,w,h);for(let x=0;x<w;x++){const k=(Math.sin(x*.083)+.35*Math.sin(x*.16+1))/1.35;const a=Math.round(35+14*k),b=Math.round(10+5*k),c=Math.round(21+8*k);g.fillStyle=`rgb(${a},${b},${c})`;g.fillRect(x,0,1,h)}for(let y=0;y<h;y+=85){g.fillStyle='#ffffff05';g.fillRect(0,y,w,2)}});
  add(new PlaneGeometry(width-2,H-2.0),curtain,0,(H+1.9)/2,back-.47);
  box(width+1,1.15,.6,wineShade,0,H-.64,back-1.2);
  for(let i=-16;i<=16;i++) box(.21,.16+(i%3)*.14,.12,wine,i*(width/32),H-1.25,back-1.6);
  for(const side of [-1,1]){
    for(let i=0;i<5;i++) {const t=i/4;box(2.5-t*.35,.48,.35,i%2?wine:wineShade,side*(width/2-1.5-t*.27),H-1.2-t*.32,back-1.55-i*.11)}
  }
  // Swept cream soffit, repeated circular recessed downlights.
  box(half*2+2,.6,4.2,cream,0,H-.16,z-1.7);
  box(half*2+2,.28,.35,oak,0,H-.68,z-3.5);
  for(let i=-5;i<=5;i++){const x=i*(half*1.65/5);const disc=add(new CircleGeometry(.28,20),grey,x,H-.47,z-2.65);disc.rotation.x=Math.PI/2;const light=add(new CircleGeometry(.18,20),cream,x,H-.48,z-2.65);light.rotation.x=Math.PI/2}
  // A maple stage, horizontal-plank apron and steps at both ends.
  box(width,.74,5.5*scale,maple,0,.39,z);
  for(let row=0;row<4;row++){box(width,.025,.06,mapleEdge,0,.13+row*.18,apronZ-.026)}
  for(const side of [-1,1]) for(let i=0;i<4;i++) box(2.6,.18+i*.17,.54,maple,side*(width/2-1.25),.09+i*.085,apronZ-.45-i*.5);
  // 나무 양문은 무대 정면이 아니라 강당 좌우 옆벽에(사장님 "문은 벽에 있는 거야") — 무대 앞쪽 옆벽, 안쪽(객석 쪽)을 향해.
  for(const side of [-1,1]){
    const wx=side*(half+.48), dz=apronZ-2.2;
    box(.22,4.35,2.5,oakEdge,wx-side*.12,2.22,dz);
    for(const q of [-1,1]){box(.24,4.1,1.12,oak,wx-side*.24,2.18,dz+q*.6);box(.06,.12,.07,black,wx-side*.39,2.16,dz+q*.17)}
  }
  // Four stage-edge wedge monitor enclosures, cables omitted to keep the floor uncluttered.
  for(const x of [-.37,-.12,.12,.37].map(n=>n*width)){const wedge=box(1.55,.55,.82,black,x,1.05,apronZ+.35);wedge.rotation.x=-.16;box(1.36,.04,.72,grey,x,1.37,apronZ+.32)}
  // Unbranded floor-level wooden lectern and digital grey podium at front-right.
  const px=-(width/2+1.75), pz=apronZ-1.8;
  box(1.65,1.85,.74,mapleEdge,px,1.0,pz);box(2.05,.28,.9,maple,px,2.02,pz-.13);box(.06,.65,.06,black,px+.42,2.4,pz);
  box(1.48,1.78,.85,grey,px-2.3,.98,pz);box(1.6,.24,.92,black,px-2.3,1.97,pz-.04);
  // Taegeukgi: correct white field, upper-red/lower-blue yin-yang and four trigrams.
  const flag=canvasMat(384,512,(g,w,h)=>{
    g.fillStyle='#fff';g.fillRect(14,10,w-28,h-45);const cx=w/2,cy=h/2-12,r=76;
    g.save();g.translate(cx,cy);g.rotate(-.22);g.fillStyle='#cd2e3a';g.beginPath();g.arc(0,0,r,Math.PI,0);g.fill();g.fillStyle='#0047a0';g.beginPath();g.arc(0,0,r,0,Math.PI);g.fill();g.fillStyle='#cd2e3a';g.beginPath();g.arc(-r/2,0,r/2,0,Math.PI*2);g.fill();g.fillStyle='#0047a0';g.beginPath();g.arc(r/2,0,r/2,0,Math.PI*2);g.fill();g.restore();
    // ☰, ☵, ☲, ☷ in the official corner order, their bars slanted toward the centre.
    const gram=(x,y,angle,pattern)=>{g.save();g.translate(x,y);g.rotate(angle);g.fillStyle='#111';pattern.forEach((split,i)=>{let yy=(i-1)*13;if(split){g.fillRect(-38,yy,32,8);g.fillRect(6,yy,32,8)}else g.fillRect(-38,yy,76,8)});g.restore()};
    gram(83,92,-.52,[0,0,0]);gram(301,92,.52,[1,0,1]);gram(83,376,.52,[0,1,0]);gram(301,376,-.52,[1,1,1]);
    g.fillStyle='#d5ac45';g.fillRect(14,h-36,w-28,11);for(let x=14;x<w-14;x+=10)g.fillRect(x,h-25,3,16);
  });
  const fx=width/2-2.3,fz=z+1.05;
  const fm=add(new PlaneGeometry(1.25,2.05),flag,fx,2.35,fz);fm.rotation.y=Math.PI;
  add(new CylinderGeometry(.035,.04,3.4,8),gold,fx-.64,1.75,fz);add(new ConeGeometry(.12,.25,8),gold,fx-.64,3.56,fz);
  add(new CylinderGeometry(.5,.6,.12,16),brown,fx-.64,.08,fz);
  // Seat banks: narrow tiered side/rear bleachers preserve the entire character plaza.
  // One continuous grey back shell, green upholstered edge, maple armrests per seat.
  const seatRows=SEAT_ROWS, dz=SEAT_DZ;
  // (2026-12-09) 의자가 무대를 보게 고쳤다 — 예전에는 등받이가 무대 쪽(+z)에 있어 거꾸로 놓인 의자였다(뒤에서 보면 티가 안 났다).
  // 등받이(초록 테두리 + 회색 껍데기)는 뒤(-z), 방석·팔걸이는 앞(+z). 뒤에서 본 모습은 그대로다.
  for(let row=0;row<seatRows;row++) {
    const zz=seatFront-row*dz, rise=seatRise(row);
    for(const xx of seatXs()) {
      box(1.02,1.13,.19,trimSeat,xx,.88+rise,zz-.29);
      box(.87,.98,.14,shell,xx,.89+rise,zz-.39);
      box(.94,.20,.74,seat,xx,.42+rise,zz+.12);
      for(const a of [-1,1])box(.12,.08,.72,mapleEdge,xx+a*.55,.65+rise,zz+.13);
    }
  }
  for(const material of materials){const group=meshes.filter(m=>m.material===material);if(group.length<2)continue;const parts=group.map(m=>{m.updateMatrix();return m.geometry.clone().applyMatrix4(m.matrix)});const joined=merge(parts);geometries.add(joined);const out=new Mesh(joined,material);for(const m of group)scene.remove(m);scene.add(out);meshes.push(out)}
  return {dispose(){for(const m of meshes)scene.remove(m);for(const g of geometries)g.dispose();for(const m of materials)m.dispose();for(const t of textures)t.dispose()}};
}
