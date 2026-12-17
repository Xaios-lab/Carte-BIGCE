/* BIG CE Mon budget — interface isolée du thème WordPress. */
(() => {
  'use strict';
  const esc = value => String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const icon = (key,size=20) => `<svg aria-hidden="true" focusable="false" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${BCEIcons[key]||''}</svg>`;
  const btn = (action,content,cls='',label='') => `<button type="button" data-act="${esc(action)}" class="${cls}" ${label?'aria-label="'+esc(label)+'" title="'+esc(label)+'"':''}>${content}</button>`;
  const catStyles = {
    groceries:['ShoppingBasket','#109b80','#e2f6ee'], food:['Utensils','#f59660','#fff0e5'],
    transport:['Car','#0B3C8C','#E6EDF8'],home:['House','#9874d1','#f2ecfb'],
    health:['HeartPulse','#d85883','#ffecf4'],leisure:['Ticket','#B07A00','#FFF4D1'],
    shopping:['ShoppingBag','#0A8597','#EAF7F9'],other:['Shapes','#6F7C99','#EEF1F7']
  };
  const cap = t=>t.charAt(0).toUpperCase()+t.slice(1);
  const monthLabel = month=>cap(new Date(month+'-15T12:00:00').toLocaleDateString('fr-FR',{month:'long',year:'numeric'}));
  const shortDate = date=>new Date(date+'T12:00:00').toLocaleDateString('fr-FR',{day:'numeric',month:'short'});
  const amount = n=>Number(n).toLocaleString('fr-FR',{maximumFractionDigits:0});
  const dateInMonth = (month,delta) => {
    const d = new Date(month+'-15T12:00:00Z'); d.setUTCMonth(d.getUTCMonth()+delta); return d.toISOString().slice(0,7);
  };
  const mark = `<svg viewBox="0 0 38 38" width="35" height="35" aria-hidden="true">${[0,72,144,216,288].map((a,i)=>`<path transform="rotate(${a} 19 19)" fill="${['#0B3C8C','#18C2D6','#8BE9EE','#1F6DB0','#0C2350'][i]}" d="M18.4 18.7C11.6 13 11.3 3.3 17.1 1.3c7.5-2.3 11.5 8.4 1.3 17.4"/>`).join('')}<circle cx="19" cy="19" r="4.1" fill="#FFC72C"/></svg>`;
  // Lagon et reliefs dessinés pour le bandeau de budget.
  const landscape = `<svg class="lagoon" aria-hidden="true" viewBox="0 0 410 218" preserveAspectRatio="xMaxYMid slice">
  <defs><linearGradient id="sky" x1="0" y1="1" x2="1" y2=".2"><stop stop-color="#062259"/><stop offset=".52" stop-color="#0B3C8C"/><stop offset="1" stop-color="#2FA9D6"/></linearGradient>
  <linearGradient id="sea" x1="0" y1="1" x2="1" y2="0"><stop stop-color="#0B3C8C"/><stop offset="1" stop-color="#18C2D6"/></linearGradient>
  <linearGradient id="sun" x1="0" x2="0" y2="1"><stop stop-color="#fff2bc"/><stop offset="1" stop-color="#FFC72C"/></linearGradient>
  <linearGradient id="veil"><stop stop-color="#0C2350"/><stop offset=".45" stop-color="#0C2350" stop-opacity=".4"/><stop offset="1" stop-color="#0C2350" stop-opacity="0"/></linearGradient></defs>
  <path fill="url(#sky)" d="M0 0h410v218H0z"/><circle fill="#fdffca" opacity=".095" cx="299" cy="78" r="77"/><circle fill="#fffcc1" opacity=".14" cx="299" cy="78" r="58"/><circle fill="url(#sun)" cx="299" cy="78" r="40"/>
  <g fill="none" stroke="#E6FAFD" opacity=".77" stroke-linecap="round" stroke-width="1.7"><path d="M183 59q7-3 12 2 2-7 10-8M212 40q6-1 9 2 1-5 8-6M226 62q5-2 9 1 1-4 6-5"/></g>
  <path fill="#2A78B8" d="M77 139l75-30 17-22 6 5 17-8 19 19 13-3 26-19 8-17 9 6 8 17 23 14 14-6 35 28 63-28v62H77Z"/>
  <path fill="#145FA0" d="M112 152l55-37 32-14 20-19 7 5 10-4 10-24 8-5 6 4 10 18 22 10 16 20 15-4 27 13 60-48v91Z"/>
  <path fill="#1F6DB0" d="M254 54l6 4 10 18 22 10 16 20 15-4 27 13 60-48v75l-73-16-42 8-18-25-12-7-7-25Z"/>
  <path fill="#0E4C93" d="M102 150l61-24 22-23 5 1 10-18 4-1 9 16 22-2 11-11 13 23 30 13 18-9 15-12 4-7 12-6 13-9 8-12 7 1 14-24 6-3 11 13 13-5v106Z"/>
  <path fill="#0B3C8C" d="M121 158l51-28 52-14 38 16 27 9 38-24 36-20 47-26v90z"/>
  <path fill="url(#sea)" d="M0 144h410v74H0z"/><path fill="#8BE9EE" opacity=".7" d="M186 144h224v3l-109 1-24 2-75-1z"/>
  <path fill="#F2FDFF" opacity=".56" d="M295 153h45l-33 2zm-63 7h78l-45 2zm100 4h57l-45 2zm-58 8h82l-53 2zm-26 13h80l-42 2z"/>
  <path fill="#0A2F6E" d="M410 135l-29 6-30 2 15-4 20-4 24-18z"/>
  <g transform="translate(318 126)"><path d="M0 35l1-34" stroke="#0A2F6E" stroke-width="1.6"/><path d="M-2 5l-14 25h14z" fill="#fff7cc"/><path d="M4 9l12 20H4z" fill="#FFC72C"/><path d="M-22 32h45l-8 5h-31z" fill="#0C2350"/></g>
  <path d="M348 218q29-37 62-39v39z" fill="#0A2C66"/>
  <g fill="#062259"><path d="M407 199q6-67-25-109 37 36 38 103z"/><path d="M384 92q-14-27-47-11 20-3 30 6-28-1-34 20 18-14 42-12-22 11-19 36 8-19 27-32-7 26 7 40-6-19-2-39 7 18 28 24l-19-27q9-1 20 7l-2-17-21 2 20-25q-26 1-30 21-3-24-29-30 18 16 22 34z"/></g>
  <path fill="url(#veil)" d="M0 0h262v218H0z"/></svg>`;
  const reward = {
    savings:`<svg width="58" height="58" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="31" fill="#EAF7F9"/><g transform="rotate(-13 32 32)"><rect x="14" y="19" width="35" height="26" rx="6" fill="#0B3C8C"/><path d="M17 19l25-3 1 7H17Z" fill="#8BE9EE"/><rect x="14" y="23" width="37" height="24" rx="6" fill="#18C2D6"/><rect x="35" y="29" width="17" height="11" rx="4" fill="#0C2350"/><circle fill="#fff" cx="40" cy="34.5" r="1.8"/></g><circle cx="43" cy="16" r="9.3" fill="#ffd46b" stroke="#fff8dd" stroke-width="2"/><path d="M43 12v8m-3-5h6" stroke="#c8851e" stroke-width="2" stroke-linecap="round"/></svg>`,
    points:`<svg width="58" height="58" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="31" fill="#fff3d4"/><path d="M20 54l2-22 14 2 7 19-12-5z" fill="#f3833d"/><path d="M24 32h9v17l-5-3-6 4z" fill="#ffad4f"/><circle cx="32" cy="28" r="18" fill="#e6a03d"/><circle cx="32" cy="26" r="18" fill="#ffd569"/><circle cx="32" cy="26" r="14" fill="#ffb931" stroke="#ffe99e" stroke-width="2"/><path fill="#fff9db" d="M32 15l3.3 7 8 1-5.9 5.8 1.5 8-6.9-4-7 4 1.4-8-5.7-5.8 8-1z"/></svg>`
  };

  for (const host of document.querySelectorAll('[data-bce-budget]')) {
    if (!host.shadowRoot) mount(host,JSON.parse(host.dataset.bceBudget));
  }
  function mount(host,cfg) {
    const $root=host.attachShadow({mode:'open'}), $=selector=>$root.querySelector(selector);
    const {copy,categories:cats}=cfg;
    const mock=cfg.demo && globalThis.BCEDemo;
    if (mock) cfg.today=mock.today;
    const state={month:cfg.today.slice(0,7),view:'home',page:1,category:'',q:'',filter:'',hidden:false,data:null};
    const asset=cfg.assets;
    $root.innerHTML=(mock?'<style>'+mock.css+'</style>':`<link rel="stylesheet" href="${esc(asset)}app.css?v=${esc(cfg.v)}">`)+
      '<div class="app"><div class="surface"><div class="wait">Chargement de ton budget…</div></div><dialog aria-labelledby="bce-title"></dialog><div class="toast" role="status" aria-live="polite"></div></div>';
    const root=$('.surface'), modal=$('dialog'), notice=$('.toast');
    let seq=0,toastTimer,photo='',checkTimer,lookup=0,scanId=0,processing=false;
    const ad=cfg.banners[Math.floor(Math.random()*cfg.banners.length)];
    const api=async (path,method='GET',body=null) => {
      if (mock) return mock.request(path,method,body);
      const [route,query]=path.split('?');
      const url=new URL(cfg.api,location.href);
      if(url.searchParams.has('rest_route')) url.searchParams.set('rest_route',url.searchParams.get('rest_route').replace(/\/?$/,'/')+route);
      else url.pathname=url.pathname.replace(/\/?$/,'/')+route;
      if (query) new URLSearchParams(query).forEach((v,k)=>url.searchParams.set(k,v));
      let res;
      try {
        res=await fetch(url,{method,headers:{'X-WP-Nonce':cfg.nonce,'Content-Type':'application/json'},cache:'no-store',
          credentials:'same-origin',body:body?JSON.stringify(body):undefined});
      } catch { throw Error('Connexion interrompue. Vérifie le réseau et réessaie.'); }
      const data=await res.json().catch(()=>null);
      if (!res.ok || !data) throw Error(res.status===401||res.status===403?'Session expirée. Recharge la page et reconnecte-toi.':data?.message||'Service indisponible. Réessaie dans un instant.');
      return data;
    };
    function toast(message) {
      notice.textContent=message;
      notice.classList.add('on');
      clearTimeout(toastTimer); toastTimer=setTimeout(()=>notice.classList.remove('on'),3900);
    }
    const money = (v,unit='F')=>state.hidden?'••••':`${amount(v)}<span class="unit">&nbsp;${unit}</span>`;
    const qty = n=>n+' ticket'+(n>1?'s':'');
    const navLink=(k,i,t)=>btn('nav:'+k,icon(i,20)+'<span>'+t+'</span>',state.view===k?'selected':'').replace('<button',state.view===k?'<button aria-current="page"':'<button');
    const avatar=esc((cfg.name||'M').split(/\s+/).filter(Boolean).slice(0,2).map(x=>x[0]).join('').toUpperCase());
    const scanner=btn('scan',icon('ScanLine',22)+esc(copy.cta),'primary scan');
    const navHome=()=>navLink('home','LayoutDashboard','Aperçu');
    const navTickets=()=>navLink('tickets','ReceiptText','Mes tickets');
    const navPoints=()=>navLink('points','Medal','Mes points');
    // Logo officiel du thème BIG CE s'il existe, sinon le pictogramme de la démo.
    const brand=`<span class="brand">${cfg.logo&&!mock?`<img class="logo" src="${esc(cfg.logo)}" alt="BIG CE" height="34">`:mark+'<b>BIG CE</b>'}<span>Premium</span></span>`;
    function header() {
      if (cfg.siteHeader) return '';
      return `<header><div class="bar">${mock?brand:`<a class="brandlink" href="${esc(cfg.home)}" aria-label="Retour à BIG CE">${brand}</a>`}
        ${mock?'<small class="demo">Démo</small>':''}</div></header>`;
    }
    function monthPicker() {
      return `<div class="period">${btn('prev',icon('ChevronLeft',18),'','Mois précédent').replace('<button',state.month<='2000-01'?'<button disabled':'<button')}${btn('month',monthLabel(state.month),'month','Choisir le mois')}
        ${btn('next',icon('ChevronRight',18),'','Mois suivant').replace('<button',state.month>=cfg.today.slice(0,7)?'<button disabled':'<button')}</div>`;
    }
    const scanAction=btn('scan',icon('ScanLine',25)+'<span class="scan-label">'+esc(copy.cta)+'</span><span class="scan-short">Scanner</span>','quick',copy.cta);
    const menu = ()=>`<nav class="bottom" aria-label="Mon budget">${navHome()}${navTickets()}${scanAction}${navPoints()}${navLink('account','CircleUserRound','Profil')}</nav>`;
    function hero(d) {
      const used = d.summary.ttc;
      const remaining=d.budget-used;
      const ratio = d.budget ? Math.max(0,Math.round(100*used/d.budget)):0;
      return `<section class="hero">${landscape}<div class="front">
        <div class="eyeline">Dépenses du mois ${btn('eye',icon(state.hidden?'EyeOff':'Eye',18),'eye',state.hidden?'Afficher les montants':'Masquer les montants')}</div>
        <div class="bigmoney">${money(used,'F CFP')}</div>
        ${d.budget?`<div class="meter"><div class="row"><span>Budget de ${money(d.budget)}</span>${btn('budget',icon('Pencil',14),'edit','Modifier le budget')}</div>
          <div class="track"><i style="width:${Math.min(ratio,100)}%;background:${remaining<0?'#ffb58a':'#8BE9EE'}"></i></div>
          <div class="row"><span class="light">${remaining<0?'Dépassement de ':''}<b>${money(Math.abs(remaining))}</b>${remaining<0?'':' restants'}</span><b>${state.hidden?'':ratio+' %'}</b></div></div>`:
        btn('budget',icon('Plus',17)+'Définir mon budget','ghost')}</div></section>`;
    }
    function stats(d) {
      const s=d.summary;
      return `<aside class="stats">
        ${btn('savings',reward.savings+`<span class="startext"><span>Économies du mois</span><strong>${money(s.discount_bigce+s.discount_other,'F CFP')}</strong><small>dont ${money(s.discount_bigce)} avec BIG CE</small></span>`+icon('ChevronRight',19),'paper metric')}
        ${btn('nav:points',reward.points+`<span class="startext"><span>Mes points BIG CE</span><strong>${amount(d.balance)} <span class="unit">pts</span></strong><small>${d.pending?amount(d.pending)+' en attente':'+'+amount(s.points)+' ce mois-ci'}</small></span>`+icon('ChevronRight',19),'paper metric')}</aside>`;
    }
    const categoryIcon = k=>{
      const [name,tint,bg] = catStyles[k]||catStyles.other;
      return `<span class="cat" style="background:${bg};color:${tint}">${icon(name,21)}</span>`;
    };
    const status = t => ({pending:amount(t.points)+' pts en attente',granted:'+'+amount(t.points)+' pts',duplicate:'Déjà présenté',rejected:'Points refusés',none:''})[t.status]||'';
    function ticketRow(t) {
      return btn('detail:'+t.id,`${categoryIcon(t.category)}
       <span class="shop"><b>${esc(t.merchant)}${t.partner?'<span class="verified" title="Partenaire BIG CE" aria-label="Partenaire BIG CE">'+icon('BadgeCheck',16)+'</span>':''}</b>
       <small>${shortDate(t.date)} · ${esc(cats[t.category])}</small></span>
       <span class="price"><b>${money(t.ttc)}</b>${t.status!=='none'?`<small class="${t.status}">${status(t)}</small>`:''}</span>${icon('ChevronRight',16)}`,'receipt');
    }
    function list(d,home=false) {
      return `<section class="paper list">
        <div class="row"><h2>${home?'Derniers tickets':qty(d.total)}</h2>${home&&d.total?btn('nav:tickets','Tout voir'+icon('ArrowRight',16),'link'):''}</div>
        ${d.items.length?d.items.slice(0,home?5:25).map(ticketRow).join(''):`<div class="empty">${icon('ReceiptText',34)}<p>${esc(state.view==='points'?'Aucun ticket avec des points pour ce mois.':!d.summary.count?copy.empty:'Aucun ticket ne correspond à ta recherche.')}</p>${!d.summary.count||state.view==='points'?scanner:btn('clear','Effacer les filtres','link')}</div>`}
        ${!home && d.total>d.size?`<div class="pager">${btn('backpage',icon('ChevronLeft'),'','Page précédente').replace('<button',d.page===1?'<button disabled':'<button')}Page ${d.page} / ${Math.ceil(d.total/d.size)}${btn('more',icon('ChevronRight'),'','Page suivante').replace('<button',d.page*d.size>=d.total?'<button disabled':'<button')}</div>`:''}
        </section>`;
    }
    function chart(d) {
      const rows=Object.entries(d.breakdown);
      const total=rows.reduce((n,[,s])=>n+Math.max(0,s.amount),0);
      let offset=0;
      const arcs=rows.map(([k,v])=>{
        const p=total?100*Math.max(0,v.amount)/total:0;
        if(!p)return '';
        const gap=p<100?Math.min(p*.25,1.1):0;
        const arc=`<circle cx="72" cy="72" r="60" fill="none" stroke="${catStyles[k][1]}" stroke-width="16" pathLength="100" stroke-dasharray="${p-gap} ${100-p+gap}" stroke-dashoffset="-${offset}" transform="rotate(-90 72 72)"/>`;
        offset+=p;
        return arc;
      }).join('');
      return `<section class="paper chart"><h2>Par catégorie</h2><div class="graphic">
        <div class="ring"><svg width="100%" viewBox="0 0 144 144" aria-hidden="true">${arcs||'<circle cx="72" cy="72" r="60" fill="none" stroke="#E6EBF3" stroke-width="16"/>'}</svg>
          <div><strong>${d.summary.count}</strong>ticket${d.summary.count>1?'s':''}</div></div>
        <div class="legend">${rows.map(([k,v])=>btn('category:'+k,`<i style="background:${catStyles[k][1]}"></i>${esc(cats[k])}<b>${money(v.amount)}</b>`,'legendrow')).join('')||'<p>La répartition apparaîtra dès le premier ticket.</p>'}</div></div>
        ${rows.some(([,v])=>v.amount<0)?'<small>Le cercle représente les catégories dont le solde est positif.</small>':''}</section>`;
    }
    function banner() {
      if (!ad) return '';
      const img=`<img src="${esc(ad.image)}" alt="${esc(ad.alt)}" loading="lazy">`;
      return `<aside class="ad"><small>Publicité</small>${ad.url?`<a href="${esc(ad.url)}" target="_blank" rel="noopener noreferrer sponsored">${img}</a>`:img}</aside>`;
    }
    const options=(active,empty='')=>(empty?`<option value="">${empty}</option>`:'')+Object.entries(cats).map(([k,v])=>`<option value="${k}" ${active===k?'selected':''}>${esc(v)}</option>`).join('');
    function filters() {
      return `<form id="filters" class="filters">
       <label class="search">${icon('Search',19)}<input name="q" aria-label="Rechercher une enseigne" type="search" placeholder="Chercher une enseigne" maxlength="120" value="${esc(state.q)}"></label>
       <select name="category" aria-label="Catégorie">${options(state.category,'Toutes les catégories')}</select>
       <select name="filter" aria-label="Type de ticket"><option value="">Tous les tickets</option><option value="points" ${state.filter==='points'?'selected':''}>Fidélité</option><option value="savings" ${state.filter==='savings'?'selected':''}>Avec remise</option></select>
       <button class="secondary" type="submit">Filtrer</button></form>`;
    }
    function points(d) {
      return `<section class="paper points"><div class="pointsrow">${reward.points}<div>Solde total<strong>${amount(d.balance)} points</strong></div><div>En attente<strong>${amount(d.pending)} pts</strong></div></div>
       <p>${esc(copy.points_text)}</p><p>${cfg.points?`<b>${cfg.points} points</b> par ticket partenaire. ${cfg.review?'BIG CE valide les points après vérification.':'Sans numéro de ticket, les points passent en vérification.'} Garde ton justificatif.`:'L’attribution de nouveaux points est suspendue.'} Les avoirs et les saisies manuelles sont exclus.</p>
       <small>${amount(d.summary.points)} points crédités sur les achats de ${monthLabel(state.month).toLowerCase()}.</small></section>`;
    }
    function render() {
      const d=state.data, home=state.view==='home';
      const title=home?copy.title:state.view==='tickets'?'Mes tickets':'Mes points';
      root.innerHTML=header()+`<main>${cfg.test&&!mock?'<p class="testmode" role="note">Mode test · visible uniquement par les administrateurs et les comptes testeurs</p>':''}<div class="heading"><div><h1>${esc(title)}</h1>${home&&copy.welcome?'<p>'+esc(copy.welcome)+'</p>':''}</div>${monthPicker()}</div>
        ${home?`<div class="grid">${hero(d)}${stats(d)}</div>${banner()}<div class="grid lower">${list(d,true)}${chart(d)}</div>`:
        `${state.view==='points'?points(d):filters()}${list(d)}`}
        <footer>${icon('LockKeyhole',14)} ${mock?'Démo locale · Les essais sont effacés au rechargement.':'Tes photos restent sur ton appareil.'} ${btn('privacy','En savoir plus','link')}</footer>
      </main>${menu()}`;
    }
    async function load() {
      const id=++seq;
      root.setAttribute('aria-busy','true');
      const {month,page,q,category,filter}=state;
      try {
        const d=await api('month?'+new URLSearchParams({month,page,q,category,filter}));
        if (id!==seq) return;
        state.data=d; state.page=d.page;
        render();
      } catch(e) {
        if (id===seq) root.innerHTML=`<div class="wait" role="alert">${esc(e.message)}${btn('retry','Réessayer','primary')}</div>`;
      } finally {if(id===seq) root.removeAttribute('aria-busy');}
    }
    function go(view,extra={}) {
      Object.assign(state,{view,page:1,category:'',filter:view==='points'?'points':'',q:''},extra);
      if (host.getBoundingClientRect().top<0) host.scrollIntoView({block:'start'});
      load();
    }
    load();

    function close() {
      clearTimeout(checkTimer); lookup++; scanId++;
      globalThis.BCEReader?.stop();
      if(photo) URL.revokeObjectURL(photo);
      photo='';
      modal.close(); modal.innerHTML='';
    }
    function show(title,html) {
      clearTimeout(checkTimer); lookup++;
      modal.innerHTML=`<div class="dialoghead"><h2 id="bce-title">${esc(title)}</h2>${btn('close',icon('X'),'round','Fermer')}</div><div class="body">${html}<div role="alert" class="error"></div></div>`;
      if(!modal.open) modal.showModal();
      modal.scrollTop=0;
    }
    const submit = label=>`<button type="submit" class="primary wide">${label}</button>`;
    const form = (id,html,label)=>`<form id="${id}">${html}${submit(label)}</form>`;
    const field = (label,key,v,type='text',attrs='')=>`<label class="field">${esc(label)}<input name="${key}" type="${type}" value="${esc(v)}" ${attrs}></label>`;
    const number = (label,k,v,required=false,positive=false)=>field(label,k,v,'number','step="1" max="999999999" min="'+(positive?0:-999999999)+'" inputmode="numeric" '+(required?'required':''));
    function account() {
      show('Mon espace',`<div class="identity"><div class="avatar">${avatar}</div><div><b>${esc(cfg.name)}</b><br><small>BIG CE Premium</small></div></div>
        ${btn('budget',icon('Wallet')+'Mon budget mensuel'+icon('ChevronRight',16),'option')}
        ${btn('manual',icon('Pencil')+'Saisir une dépense'+icon('ChevronRight',16),'option')}
        ${cfg.codes ? btn('codes',icon('QrCode')+'Lire un QR ou un code-barres'+icon('ChevronRight',16),'option'):''}
        ${btn('privacy',icon('ShieldCheck')+'Mes données'+icon('ChevronRight',16),'option')}
        ${!mock&&!cfg.siteHeader?`<a class="option" href="${esc(cfg.home)}">${icon('ExternalLink')}Retour au site BIG CE${icon('ChevronRight',16)}</a>`:''}`);
    }
    function privacy(){
      if(mock) return show('À propos de la démo',`<p>La démo contient des achats fictifs. Tes photos et tes essais sont traités uniquement sur cet appareil. Recharge la page pour rétablir les exemples.</p><p>L’annuaire de test reconnaît Tauati Ferry, HEI Restaurant, ACE et Charcuterie du Pacifique. Les points et les remises affichés servent uniquement à la démonstration.</p>`);
      show('Mes données',`<p>La photo et le texte brut sont lus sur ton appareil. Le lecteur n’envoie pas le contenu des codes à BIG CE.</p>
      <p>L’enseigne est comparée à l’annuaire. Quand tu valides, les champs du ticket et une empreinte de la photo sont associés à ton compte. L’empreinte sert à limiter les doublons.</p>
      <p>Tu peux supprimer un ticket depuis son détail. Ses points sont aussi retirés. Pour une copie ou l’effacement de toutes tes données, contacte BIG CE.</p>`);
    }
    function budget() {
      show('Mon budget mensuel',form('target',`<p>Fixe le montant à ne pas dépasser pour ${monthLabel(state.month).toLowerCase()}.</p>
        ${number('Budget en F CFP','budget',state.data.budget||'',true,true)}
        <label class="check"><input type="checkbox" name="repeat">Utiliser aussi ce montant par défaut pour les mois sans budget personnalisé.</label>
        <small>Indique 0 pour enlever la limite.</small>`,'Enregistrer le budget'));
    }
    function savings() {
      const d=state.data.summary;
      show('Mes économies',`<p>${monthLabel(state.month)}</p>${[['Remises BIG CE',d.discount_bigce],['Autres remises',d.discount_other],['Total économisé',d.discount_bigce+d.discount_other]].map(([l,v])=>`<div class="line"><span>${l}</span><b>${money(v,'F CFP')}</b></div>`).join('')}
        <p>Les remises sont déjà comprises dans le TTC. Elles ne sont pas déduites une seconde fois.</p>${btn('saved','Voir les tickets avec remise','primary wide')}`);
    }
    function scan(codes=false) {
      if(photo){URL.revokeObjectURL(photo);photo='';}
      const pick=(id,camera)=>`<label class="pick ${camera?'primary':'secondary'}">${icon(camera?'Camera':'Images')}${camera?'Prendre une photo':'Importer une image'}<input type="file" accept="image/*" ${camera?'capture="environment"':''} data-mode="${codes?'codes':'scan'}" id="${id}"></label>`;
      const guidance=codes?'Place le code bien au centre et garde les bords visibles.':copy.tip;
      show(codes?'Lire un code':copy.cta,`<div class="finder">${icon(codes?'QrCode':'ReceiptText',66)}<i></i><i></i><i></i><i></i></div>
       <p class="center">${esc(guidance)}</p>
       ${pick('camera',true)}${pick('file',false)}
       ${mock?`<div class="examples"><small>Exemples fictifs</small>${codes?btn('demo-code',icon('QrCode')+'Essayer un QR code','secondary wide'):btn('demo-scan',icon('BadgeCheck',17)+'Ticket partenaire · Tauati Ferry','secondary wide')+btn('demo-outside',icon('Store',17)+'Ticket hors réseau · Épicerie','secondary wide')}</div>`:''}
       ${!codes?btn('manual',icon('Pencil',18)+'Saisir à la main'+icon('ChevronRight',16),'option'):''}
       ${cfg.codes?btn(codes?'scan':'codes',icon(codes?'ReceiptText':'ScanBarcode',18)+(codes?'Scanner un ticket':'QR et codes-barres')+icon('ChevronRight',16),'option'):''}
       <small class="center">${mock?'Essai local · 20 Mo maximum · Aucun envoi à BIG CE':'Lecture sur ton appareil · Image de 20 Mo maximum'}</small>`);
    }
    function codeResult(codes) {
      if (!codes.length) return show('Code non détecté','<p>Essaie de rapprocher le code de l’objectif et évite les reflets.</p>'+btn('codes','Réessayer','primary wide'));
      show('Code détecté',codes.map((c,i)=>`<div class="result"><b>${esc(c.format.replaceAll('_',' ').toUpperCase())}</b><p id="code-${i}">${esc(c.value)}</p>${btn('copy:'+i,icon('Copy',16)+'Copier','secondary')}</div>`).join('')+
        '<small>Aucun lien ouvert. Cette lecture ne crée pas de dépense et ne crédite aucun point.</small>'+btn('codes','Lire un autre code','primary wide'));
    }
    async function read(file,codes) {
      if (!file) return;
      const id=++scanId;
      show(codes?'Lecture du code':'Lecture du ticket',`<div class="processing">${icon('ScanLine',48)}<p aria-live="polite">Préparation de la photo…</p><progress max="1"></progress></div>${btn('close','Annuler','secondary wide')}`);
      try {
        if (codes) {
          const codesFound=await BCEReader.decode(file,asset);
          if(id===scanId) codeResult(codesFound);
          return;
        }
        const {text,confidence,hash}=await BCEReader.ocr(file,(v,label)=>{
          if(id===scanId && $('progress')) {$('progress').value=v; $('.processing p').textContent=label;}
        },asset);
        if(id!==scanId) return;
        const parsed=BCEParse(text);
        if(confidence<65) parsed.warnings.unshift('Photo difficile à lire. Vérifie chaque champ.');
        photo=URL.createObjectURL(file);
        editor(parsed,hash);
      } catch (e) {
        if(id!==scanId || e.name==='AbortError') return;
        show('Lecture impossible',`<p>${esc(e.message)}</p>${btn(codes?'codes':'scan','Réessayer','primary wide')}${codes?'':btn('manual','Saisir une dépense','secondary wide')}`);
      }
    }
    function editor(t={},hash='') {
      const manual=!hash;
      const warnings=t.warnings||[];
      const headers=(t.headers||[]).slice(0,6);
      const merchant=field('Enseigne *','merchant',t.merchant,'text','required maxlength="120" autocomplete="off" list="shops"');
      show(manual?'Saisie manuelle':'Vérifie ton ticket',`${photo?`<details class="photo"><summary>Voir la photo</summary><img alt="Photo du ticket à vérifier" src="${esc(photo)}"></details>`:''}
        ${warnings.length?`<p class="warn">${esc(warnings.join(' '))}</p>`:''}
        <form id="edit"><input type="hidden" name="hash" value="${esc(hash)}">
        ${merchant}<datalist id="shops">${headers.map(s=>`<option value="${esc(s)}"></option>`).join('')}</datalist>
        <div class="partner" role="status"></div>
        <div class="pair">${field('Date *','date',manual?cfg.today:t.date,'date','required min="2000-01-01" max="'+cfg.today+'"')}${number('Total TTC en F *','ttc',t.ttc,true)}</div>
        <label class="field">Catégorie<select name="category">${options(t.category||'other')}</select></label>
        <div class="pair">${number('Remise BIG CE','discount_bigce',t.discount_bigce,false,true)}${number('Autre remise','discount_other',t.discount_other,false,true)}</div>
        <div class="pair">${number('Total HT','ht',t.ht)}${number('TVA','vat',t.vat)}</div>
        <div class="pair">${field('N° du ticket','reference',t.reference,'text','maxlength="64"')}${field('Heure','time',t.time,'time')}</div>
        <small>Montants en F CFP, remises positives. Garde le TTC payé, sans retrancher les remises. Pour un avoir, indique un total négatif.</small>
        ${submit('Enregistrer le ticket')}</form>`);
      checkMerchant();
    }
    async function checkMerchant() {
      const form=$('#edit');
      if(!form) return;
      const id=++lookup;
      const input=form.elements, merchant=input.merchant.value.trim(), info=$('.partner');
      info.classList.remove('found');
      if (!merchant) {info.textContent=input.hash.value?'':'Saisie manuelle · aucun point'; return;}
      info.textContent='Vérification de l’enseigne…';
      try {
        const {partner}=await api('match','POST',{merchant});
        if (id!==lookup || !form.isConnected) return;
        if(!input.category.dataset.custom) input.category.value=partner?.category||'other';
        const eligible=input.hash.value && Number(input.ttc.value)>0 && partner && cfg.points;
        const review=cfg.review||!input.reference.value.trim();
        info.classList.toggle('found',!!partner);
        info.textContent=(partner?'Partenaire BIG CE · '+partner.name:'Enseigne non reconnue dans le réseau')+
          (eligible?' · +'+cfg.points+' pts'+(review?' à valider':''):' · aucun point');
      } catch { if(id===lookup) info.textContent='Vérification de l’enseigne à l’enregistrement.'; }
    }
    function detail(t) {
      const rows=[['Date',shortDate(t.date)+' '+t.date.slice(0,4)+(t.time?' · '+esc(t.time):'')],['Référence',esc(t.reference)||'—'],['Total TTC',money(t.ttc,'F CFP')],['Hors taxes',t.ht===null?'—':money(t.ht)],['TVA',t.vat===null?'—':money(t.vat)],['Remise BIG CE',money(t.discount_bigce)],['Autres remises',money(t.discount_other)],['Fidélité',status(t)||'Aucun point']];
      show(t.merchant,`<p>${esc(t.partner?'Partenaire BIG CE · '+t.partner:'Hors réseau')} · ${t.source==='scan'?'Scan':'Saisie manuelle'}</p>
        ${rows.map(([l,v])=>`<div class="line"><span>${l}</span><b>${v}</b></div>`).join('')}
        <form id="reclass"><input type="hidden" name="id" value="${t.id}"><label class="field">Catégorie<select name="category">${options(t.category)}</select></label>${submit('Enregistrer la catégorie')}</form>
        ${btn('askdelete:'+t.id,icon('Trash2',17)+'Supprimer le ticket','danger wide')}`);
    }
    async function act(action) {
      const [a,arg]=action.split(':');
      const d=state.data;
      if(processing) return;
      switch(a){
        case 'nav': close(); return arg==='account'?account():go(arg);
        case 'scan': return scan();
        case 'codes': return scan(true);
        case 'manual':return editor();
        case 'close':return close();
        case 'privacy':return privacy();
        case 'retry':return load();
        case 'eye':state.hidden=!state.hidden;return render();
        case 'budget':return budget();
        case 'savings':return savings();
        case 'saved':close();return go('tickets',{filter:'savings'});
        case 'category':return go('tickets',{category:arg});
        case 'clear':return go('tickets');
        case 'month':return show('Choisir le mois',form('month',field('Période','month',state.month,'month','required min="2000-01" max="'+cfg.today.slice(0,7)+'" pattern="20[0-9]{2}-(0[1-9]|1[012])"'),'Afficher')+btn('today','Revenir au mois actuel','link wide'));
        case 'today':close();state.month=cfg.today.slice(0,7);state.page=1;return load();
        case 'next':case 'prev':{
          const m=dateInMonth(state.month,a==='next'?1:-1);
          if (m<'2000-01'||m>cfg.today.slice(0,7)) return;
          state.month=m;state.page=1;return load();
        }
        case 'more':case 'backpage':
          state.page=Math.max(1,Math.min(Math.ceil(d.total/d.size),d.page+(a==='more'?1:-1)));
          host.scrollIntoView({block:'start'});return load();
        case 'copy':{
          const code=$('#code-'+arg);
          try {await navigator.clipboard.writeText(code.textContent); $root.querySelector('[data-act="copy:'+arg+'"]').textContent='Copié';}
          catch {code.insertAdjacentHTML('afterend','<small>Sélectionne le texte pour le copier.</small>');}
          return;
        }
        case 'detail':return detail(d.items.find(t=>t.id===Number(arg)));
        case 'askdelete':return show('Supprimer ce ticket ?',`<p>Cette dépense et les éventuels points associés seront retirés. Cette action est définitive.</p>${form('remove',`<input type="hidden" name="id" value="${Number(arg)}">`,'Confirmer la suppression')}${btn('detail:'+arg,'Annuler','secondary wide')}`);
        case 'demo-scan':case 'demo-outside':if(mock) return editor(BCEParse(mock.sample(a==='demo-outside')),'demo-'+Date.now());break;
        case 'demo-code':if(mock) return codeResult([{format:'qr_code',value:'https://www.big-ce.pf/'}]);break;
      }
    }
    $root.addEventListener('click',event=>{
      const action=event.target.closest('[data-act]')?.dataset.act;
      if(action) {event.preventDefault();act(action);}
      if(event.target===modal && !processing) {
        const rect=modal.getBoundingClientRect();
        if(event.clientX<rect.left || event.clientX>rect.right ||event.clientY<rect.top||event.clientY>rect.bottom) close();
      }
    });
    modal.addEventListener('cancel',e=>{e.preventDefault(); if(!processing) close();});
    $root.addEventListener('change',e=>{
      const el=e.target;
      if(el.dataset.mode) read(el.files?.[0],el.dataset.mode==='codes');
      if(el.form?.id==='edit'&&el.name==='category') el.dataset.custom='true';
      if(el.form?.id==='filters' && el.tagName==='SELECT') el.form.requestSubmit();
    });
    $root.addEventListener('input',e=>{
      if(e.target.form?.id==='edit' && ['merchant','ttc','reference'].includes(e.target.name)){
        lookup++; clearTimeout(checkTimer); checkTimer=setTimeout(checkMerchant,350);
      }
    });
    $root.addEventListener('submit',async e=>{
      e.preventDefault();
      if(processing) return;
      const f=e.target, o=Object.fromEntries(new FormData(f));
      if(f.id==='filters') return go('tickets',o);
      const submitter=f.querySelector('[type="submit"]');
      processing=true; submitter.disabled=true;
      const err=$('.error');err.textContent='';
      try {
        let message='';
        switch(f.id) {
          case 'month':
            if(o.month<'2000-01'||o.month>cfg.today.slice(0,7)) throw Error('Choisis un mois passé ou le mois actuel.');
            state.month=o.month;state.page=1;break;
          case 'target':
            await api('target','POST',{month:state.month,budget:Number(o.budget),repeat:!!o.repeat});message='Budget enregistré.';break;
          case 'edit':{
            for(const k of ['ttc','discount_bigce','discount_other','ht','vat']) o[k]=o[k]===''?null:Number(o[k]);
            if(o.ht!==null && o.vat!==null && Math.abs(o.ht+o.vat-o.ttc)>2) throw Error('Le HT et la TVA ne correspondent pas au TTC. Corrige ou efface les montants incertains.');
            if(!o.ttc) throw Error('Indique un total TTC différent de zéro.');
            const {ticket}=await api('tickets','POST',o);
            close();
            go('home',{month:ticket.date.slice(0,7)});
            toast('Ticket enregistré · '+(status(ticket)||'Dépense ajoutée au budget'));
            return;
          }
          case 'reclass':await api('tickets/'+o.id+'/category','POST',{category:o.category});message='Catégorie modifiée.';break;
          case 'remove':await api('tickets/'+o.id,'DELETE');message='Ticket supprimé.';break;
        }
        close(); load(); if(message) toast(message);
      } catch(ex) {err.textContent=ex.message;err.scrollIntoView({block:'nearest'});}
      finally {processing=false;submitter.disabled=false;}
    });
    window.addEventListener('pagehide',()=>{close(); root.textContent='';seq++;});
    window.addEventListener('pageshow',e=>{if(e.persisted)load();});
  }
})();
