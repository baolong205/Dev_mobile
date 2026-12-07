'use strict';
const labels = {home:'Trang chủ',history:'Lịch sử',charts:'Biểu đồ',alerts:'Cảnh báo',settings:'Cài đặt'};
let page = 1, revision = 0;
function resetTabs() {
  revision++; page=1;
  for(const id of ['history','charts','alerts','account','avatar','heading','page']) el(id).replaceChildren();
}
function row(target,title,detail) {
  const div=document.createElement('div'), small=document.createElement('small'); div.className='list-group-item'; div.textContent=title; small.textContent=detail; div.append(small); target.append(div);
}
const measure=(v,u)=>Number.isFinite(v)?`${v} ${u}`:'—';
function plot(target,records,key,label,unit,color) {
  const values=records.map(r=>r[key]), valid=values.filter(Number.isFinite);
  if(!valid.length){row(target,label,'Không có số đo hợp lệ.');return;}
  const min=Math.min(...valid), max=Math.max(...valid); row(target,label,`Thấp nhất: ${min} ${unit} · Cao nhất: ${max} ${unit}`);
  const ns='http://www.w3.org/2000/svg', svg=document.createElementNS(ns,'svg'); svg.setAttribute('viewBox','0 0 320 96');svg.setAttribute('class','plot');svg.setAttribute('role','img');svg.setAttribute('aria-label',label);
  let path='',previous=false;
  let last=null;
  values.forEach((v,i)=>{if(!Number.isFinite(v)){previous=false;return;} const x=6+308*i/Math.max(1,values.length-1),y=max===min?48:87-78*(v-min)/(max-min);path+=`${previous?'L':'M'}${x} ${y} `;previous=true;last={x,y};});
  // Chỉ đánh dấu điểm mới nhất (giống app mobile), không vẽ chấm cho mọi điểm.
  if(last){const dot=document.createElementNS(ns,'circle');dot.setAttribute('cx',last.x);dot.setAttribute('cy',last.y);dot.setAttribute('r','3.5');dot.setAttribute('fill','#fff');dot.setAttribute('stroke',color);dot.setAttribute('stroke-width','2');svg.append(dot);}
  const line=document.createElementNS(ns,'path');line.setAttribute('d',path);line.setAttribute('stroke',color);line.setAttribute('fill','none');line.setAttribute('stroke-width','1.6');line.setAttribute('stroke-linejoin','round');line.setAttribute('stroke-linecap','round');svg.prepend(line);target.append(svg);
}
async function openTab(tab) {
  if (!session || !Object.hasOwn(labels,tab)) return;
  const ticket=++revision;
  document.querySelectorAll('[data-panel]').forEach(p=>{p.hidden=p.dataset.panel!==tab;});
  document.querySelectorAll('nav [data-go]').forEach(b=>{if(b.dataset.go===tab)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});
  const name=session.user.username;el('heading').textContent=tab==='home'?`Xin chào, ${name}`:labels[tab];el('avatar').textContent=name.slice(0,1).toUpperCase();el('side-user').textContent=name;el('side-role').textContent=admin?'Quản trị viên':'Chỉ xem';document.querySelectorAll('.avatar-letter').forEach(a=>{a.textContent=name.slice(0,1).toUpperCase();});
  document.getElementById('sidebar-menu')?.classList.remove('show');window.scrollTo(0,0);
  if(tab==='home'){window.dispatchEvent(new Event('smartstore:home'));return;}
  if(tab==='settings'){el('account').textContent=`${name} · ${admin?'Quản trị viên':'Chỉ xem'}`;el('server').textContent=location.origin;return;}
  const target=el(tab);target.textContent='Đang tải…';el('prev').disabled=el('next').disabled=true;el('page').textContent='';
  try {
    const path=tab==='alerts'?'/api/alerts?limit=30':`/api/sensors/history?limit=${tab==='charts'?60:20}&page=${tab==='charts'?1:page}`;
    const res=await fetch(path,{headers:{Authorization:`Bearer ${session.token}`},cache:'no-store'});if(ticket!==revision)return;
    if(res.status===401){logout('Phiên hết hạn. Hãy đăng nhập lại.');return;}
    if(!res.ok)throw Error();const body=await res.json();if(ticket!==revision)return;
    const records=body.data;target.replaceChildren();if(!records.length)target.textContent='Chưa có dữ liệu.';
    if(tab==='history'){records.forEach(r=>row(target,`${measure(r.temperature,'°C')} · ${measure(r.humidity,'%')}`,new Date(r.receivedAt).toLocaleString('vi-VN')));el('page').textContent=`${page} / ${Math.max(body.totalPages,1)}`;el('prev').disabled=page<=1;el('next').disabled=page>=body.totalPages;}
    if(tab==='charts'&&records.length){records.reverse();plot(target,records,'temperature','Nhiệt độ','°C','#101318');plot(target,records,'humidity','Độ ẩm','%','#101318');}
    if(tab==='alerts')records.forEach(a=>row(target,a.message,`${a.status==='ACTIVE'?'Đang hoạt động':'Đã kết thúc'} · ${new Date(a.startedAt).toLocaleString('vi-VN')}`));
  }catch{if(ticket===revision)target.textContent='Không tải được dữ liệu. Chạm lại tab để thử lại.';}
}
document.querySelectorAll('[data-go]').forEach(b=>{b.onclick=e=>{e.preventDefault();if(b.dataset.go==='history')page=1;openTab(b.dataset.go);};});
el('prev').onclick=()=>{page--;openTab('history');};el('next').onclick=()=>{page++;openTab('history');};