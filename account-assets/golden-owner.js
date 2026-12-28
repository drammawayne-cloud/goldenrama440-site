import {openGoldenSignIn} from './golden-sign-in.js?v=20261128';
import {accountIdentity} from './account-view.js?v=20261125-library1';
import {siteFetch,clearSession} from './site-context.js?v=20261130-native';
const root=document.querySelector('[data-golden-owner]');
const token=()=>sessionStorage.getItem('rr_artist_token')||'';
const el=(tag,attrs={},...children)=>{const n=document.createElement(tag);for(const[k,v]of Object.entries(attrs)){if(k.startsWith('on'))n.addEventListener(k.slice(2),v);else if(k==='class')n.className=v;else if(k in n)n[k]=v;else n.setAttribute(k,v);}n.append(...children.flat().filter(v=>v!==null&&v!==undefined));return n;};
const say=message=>{document.getElementById('post-status').textContent=message;};
const button=(label,fn)=>el('button',{type:'button',onclick:async()=>{try{await fn();}catch(e){say(e.message);}}},label);
const link=(label,href)=>el('a',{class:'gp-link',href},label);
const number=n=>Number(n||0).toLocaleString();
const date=v=>v?new Date(v).toLocaleDateString():'—';
let days=30,page=0,search='',generation=0;
async function api(path,data){const owner=accountIdentity(token());const target=(path.startsWith('golden-library/')||path.startsWith('golden-account/')||path.startsWith('golden-booking/'))?path:'golden-owner/'+path;const r=await siteFetch('/api/addon/'+target,{method:data?'POST':'GET',body:data?JSON.stringify(data):undefined,headers:{Authorization:'Bearer '+token(),...(data?{'Content-Type':'application/json','X-Rich-Row-Request':'1'}:{})},signal:AbortSignal.timeout(30000)});const result=await r.json();if(owner!==accountIdentity(token()))throw Error('Your account changed. Refresh the dashboard.');if(!r.ok)throw Object.assign(Error(result.error||'The dashboard could not load.'),{status:r.status});return result;}
async function login(){return openGoldenSignIn({role:'artist',onSuccess:()=>load()});}
function table(headers,rows){return el('div',{class:'go-table-wrap'},el('table',{class:'go-table'},el('thead',{},el('tr',{},headers.map(h=>el('th',{scope:'col'},h)))),el('tbody',{},rows.length?rows.map(row=>el('tr',{},row.map(c=>el('td',{},c)))):el('tr',{},el('td',{colSpan:headers.length},'No activity recorded for this period.')))));}
const stats=items=>el('div',{class:'go-stats'},items.map(([label,value,note])=>el('article',{class:'go-stat'},el('span',{},label),el('strong',{},number(value)),note?el('span',{},note):null)));
function section(title,...children){return el('section',{class:'go-section'},el('h2',{},title),...children);}
async function load(){const request=++generation;root.replaceChildren();say('');try{if(!token()){root.replaceChildren(el('p',{class:'gp-eyebrow'},'PRIVATE OWNER ACCESS'),el('h1',{},root.hasAttribute('data-statistics-only')?'App Statistics':'Your audience. Your business.'),el('p',{class:'gp-copy'},'Sign in with an authorized Golden Rama owner account.'),button('Sign in',login),root.hasAttribute('data-statistics-only')?link('Back to the app','/app/'):link('Post Now','/post-now/'));return;}
 if(root.hasAttribute('data-statistics-only')){
  const data=await api('store-report');
  const {renderPrivate}=await import('/app/statistics/private.js?v=20261226-apple');
  if(request!==generation)return;
  const reports=el('div',{id:'store-reports',class:'app-report'});
  renderPrivate(reports,data);
  root.replaceChildren(el('p',{class:'gp-eyebrow'},'GOLDEN RAMA RADIO / OWNER ONLY'),
   el('h1',{},'App Statistics'),el('div',{class:'gp-actions'},link('Owner dashboard','/owner/'),button('Refresh',load),button('Sign out',()=>{clearSession();return load();})),reports);
  return;
 }
 const optional=promise=>promise.catch(e=>{if(e.status===401)throw e;return null;});
 const [a,m,catalog,deletions]=await Promise.all([api('activity?days='+days),api('subscribers?page='+page+'&search='+encodeURIComponent(search)),optional(api('golden-library/catalog')),optional(api('golden-account/deletion-requests'))]);if(request!==generation)return;
 root.replaceChildren(el('p',{class:'gp-eyebrow'},'GOLDEN RAMA / PRIVATE OWNER DASHBOARD'),el('h1',{},'Your audience. In view.'),el('div',{class:'gp-actions'},link('Post Now','/post-now/'),link('View website','/'),link('Settings & team','/settings.html'),button('Refresh',load),button('Sign out',()=>{clearSession();return load();})));
 const report=el('div',{class:'app-report'});
 const stores=el('div',{class:'app-report',id:'store-reports','aria-live':'polite'},'Checking store report access…');
 api('store-report').then(async data=>{
  const {renderPrivate}=await import('/app/statistics/private.js?v=20261226-apple');
  if(request===generation&&stores.isConnected)renderPrivate(stores,data);
 }).catch(e=>{
  if(request===generation)stores.textContent=e.status===403?'Store analytics require owner access.':'Store report PENDING.';
 });
 root.append(section('Golden Rama Radio',
  el('div',{class:'gp-actions'},link('Golden Rama App','/app/'),link('App Statistics','/app/statistics/'),link('Manage iOS','https://appstoreconnect.apple.com/apps/6834608827/distribution'),link('Google Play Console','https://play.google.com/console/')),
  el('p',{class:'go-note'},'Verified 25 Dec 2026 · iOS 1.0.0 Ready for Distribution · Android listed on Google Play, version PENDING.'),
  stores,el('details',{},el('summary',{},'Private performance report'),
   el('p',{},'Load one authorized daily aggregate CSV for com.goldenrama440.radio. Use one platform per file. Leave unavailable values blank. Reports stay in this tab and clear on dashboard refresh.'),
   el('code',{style:'overflow-wrap:anywhere'},'package,date,downloads,installations,active_users,sessions'),
   el('p',{},'Use YYYY-MM-DD dates. Sessions measure engagement. Imported figures are not independently verified.'),
   button('Choose local report',async()=>{const {viewer}=await import('/app/statistics/owner.js');viewer(report);report.querySelector('input').click();}),report)));
 root.append(section('Subscribers' ,stats([['Registered accounts',m.registered],['Active paid subscribers',m.active],['Tier A',m.tiers.a],['Tier B',m.tiers.b],['Tier C',m.tiers.c]]),el('p',{class:'go-note'},'Active subscribers have an unexpired paid membership in the latest recorded billing status. Website and production Apple memberships are combined; each account counts once at its highest tier. Test purchases are excluded.')));
 const range=el('select',{'aria-label':'Activity period',onchange:()=>{days=Number(range.value);void load();}},[7,30,90].map(v=>el('option',{value:String(v),selected:v===days},'Last '+v+' days')));
 const chart=el('div',{class:'go-chart',role:'img','aria-label':'Daily page views. Exact values appear in the table below.'});const top=Math.max(1,...a.daily.map(d=>d.views));for(const d of a.daily)chart.append(el('span',{class:'go-bar',title:d.day+': '+number(d.views)+' views',style:'height:'+Math.max(2,Math.round(d.views/top*100))+'%'}));
 root.append(section('Website activity',el('div',{class:'go-controls'},el('label',{class:'gp-field'},'Period',range)),stats([['Page views',a.totals.views],['Daily browser sessions',a.totals.sessions,'Estimated; not unique people'],['Link & button clicks',a.totals.clicks],['Media plays',a.totals.plays],['Shares',a.totals.shares]]),el('p',{class:'go-note'},a.availableFrom?'Recorded activity is available from '+date(a.availableFrom)+'. Dates use UTC.':'Activity will appear as visitors use the website.'),el('p',{class:'go-note'},'Tracking starts with this update. Counts exclude the owner dashboard and account forms, respect browser privacy signals, and may miss blocked tracking. Visits are not a count of unique people.'),chart,table(['Date (UTC)','Views','Sessions','Clicks','Plays','Shares'],a.daily.map(d=>[d.day,number(d.views),number(d.sessions),number(d.clicks),number(d.plays),number(d.shares)]))));
 root.append(section('Most visited pages',table(['Page','Views'],a.pages.map(p=>[p.path,number(p.views)]))),section('What people click',table(['From page','Destination or control','Clicks'],a.clicks.map(c=>[c.path,c.target||'Page control',number(c.clicks)]))),section('Media & sharing',table(['Page','Action','Content','Count'],a.media.map(x=>[x.path,x.kind==='share'?'Share':'Play',x.target,number(x.events)]))));
 const input=el('input',{type:'search',value:search,maxLength:100,placeholder:'Name or email','aria-label':'Search subscribers'});const form=el('form',{class:'go-controls',onsubmit:e=>{e.preventDefault();search=input.value.trim();page=0;void load();}},el('label',{class:'gp-field'},'Find a subscriber',input),el('button',{type:'submit'},'Search'));
 const memberRows=m.items.map(x=>[el('span',{},x.name||'Member',el('small',{},x.email||'No email')),x.plan?'Tier '+x.plan.toUpperCase():'No active plan',el('div',{},x.subscriptions.length?x.subscriptions.map(s=>el('div',{class:'go-subscription'},(s.provider==='apple'?'Apple':'Website')+' · Tier '+String(s.plan).toUpperCase()+' · '+s.status,el('small',{},'Access through '+date(s.expires_at)))):'No subscription recorded'),date(x.joined_at)]);
 const nav=el('div',{class:'gp-actions'},el('span',{},number(m.matching)+' matching accounts · Page '+(page+1)));if(page>0)nav.append(button('Previous',()=>{page--;return load();}));if((page+1)*50<m.matching)nav.append(button('Next',()=>{page++;return load();}));root.append(section('Subscriber list',form,table(['Member','Current access','Subscriptions','Joined'],memberRows),nav));
 root.append(bookingInbox());
 root.append(catalog?memberSelection(catalog.items):section('Member music','Catalog controls unavailable.'));
 if(!deletions)root.append(section('Account deletion requests','This list is unavailable. Refresh or check your permissions.'));
 else root.append(section('Account deletion requests',el('p',{class:'go-note'},'Complete requests within 7 days. Remove the Golden Rama account and associated personal data, handle website subscription cancellation, retain only legally required billing records, and send completion confirmation. Other Rich Row accounts need separate scoping.'),table(['Account','Requested','Due','Status'],deletions.items.map(d=>[d.email,date(d.requested_at),date(d.due_at),d.status]))));
 }catch(e){if(request!==generation)return;root.replaceChildren(el('h1',{},'Owner dashboard'),el('p',{role:'alert'},e.message),...(e.status===403?[el('p',{class:'go-note'},'This account does not have dashboard access. Switch to an authorized Golden Rama owner account.'),button('Switch account',()=>{clearSession();return load();})]:[]),button(e.status===401?'Sign in again':'Try again',e.status===401?login:load),link('My account','/account.html'));}}

function memberSelection(items){
 const controls=items.map(item=>{
  const toggle=el('input',{type:'checkbox',checked:item.allow_b,'aria-label':'Include '+item.title+' in Tier B'});
  toggle.addEventListener('change',async()=>{
   const next=toggle.checked;toggle.disabled=true;
   try{await api('golden-library/selection',{id:item.id,allow_b:next});say(item.title+(next?' is included in Tier B.':' is available to Tier A only.'));}
   catch(e){toggle.checked=!next;say(e.message);}finally{toggle.disabled=false;}
  });
  const audio=el('audio',{controls:true,preload:'none','aria-label':item.title,style:'max-width:100%;width:100%'});
  return el('article',{class:'go-selection',style:'display:grid'},el('label',{style:'display:flex;align-items:center;gap:12px;min-height:44px'},toggle,el('span',{},item.title,el('small',{},item.ready?'Protected recording connected':'Recording unavailable'))),button('Preview '+item.title,async()=>{const file=await api('golden-library/preview?id='+item.id);audio.src=file.url;await audio.play();}),audio);
 });
 return section('Member music access',el('p',{class:'go-note'},'Tier A includes all 26 member recordings. Select the songs Tier B may stream. Tier C includes previews. Membership does not include downloads; the 24 purchased releases stay separate.'),el('div',{class:'go-selection-grid'},...controls));
}
window.addEventListener('pagehide',()=>{generation++;root.replaceChildren();});
window.addEventListener('pageshow',e=>{if(e.persisted)void load();});
window.addEventListener('storage',e=>{if(e.key==='rr_member_session'||e.key===null){generation++;root.replaceChildren();location.reload();}});
void load();

function bookingInbox(){
 let inboxPage=0;
 const items=el('div'),status=el('p',{role:'status',class:'go-note'});
 const panel=section('Booking inquiries',el('p',{class:'go-note'},'Private inquiries from the public booking form. A saved inquiry is not a confirmed booking or proof of WhatsApp delivery.'),link('Open booking form','/booking/'),button('Load booking inquiries',()=>{inboxPage=0;return refresh();}),status,items);
 async function refresh(){
  const identity=accountIdentity(token());status.textContent='Loading inquiries…';
  try{
   const result=await api('golden-booking/inquiries?page='+inboxPage);
   if(identity!==accountIdentity(token()))return;
   items.replaceChildren();status.textContent=result.items.length?'Page '+(inboxPage+1):'No booking inquiries yet.';
   for(const row of result.items){
    const pick=el('select',{'aria-label':'Status for '+row.name},['new','contacted','closed'].map(value=>el('option',{value,selected:row.status===value},value[0].toUpperCase()+value.slice(1))));
    const card=el('article',{class:'go-section'},el('h3',{},row.type+' · '+row.name),el('p',{},date(row.created_at)+' · '+row.status),el('p',{class:'go-note'},'Email notification: '+(row.email_status==='sent'?'sent':'pending')+' · WhatsApp: '+(row.whatsapp_status==='sent'?'sent':'delivery not verified')),el('p',{},el('a',{href:'mailto:'+row.email},row.email),row.phone?' · '+row.phone:''),el('p',{},[row.event_date?'Proposed date: '+row.event_date:'',row.location,row.venue].filter(Boolean).join(' · ')),el('p',{style:'white-space:pre-wrap;overflow-wrap:anywhere'},row.message),el('small',{},'Reference: '+row.id),el('div',{class:'go-controls'},pick,button('Save status',async()=>{await api('golden-booking/status',{id:row.id,status:pick.value});await refresh();})));
    items.append(card);
   }
   const pagination=el('div',{class:'gp-actions'});
   if(inboxPage>0)pagination.append(button('Previous inquiries',()=>{inboxPage--;return refresh();}));
   if(result.hasMore)pagination.append(button('Next inquiries',()=>{inboxPage++;return refresh();}));items.append(pagination);
  }catch(e){status.textContent=e.message;}
 }
 return panel;
}
