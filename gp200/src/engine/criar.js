/* criar.js - "Criar/Importar": a pessoa escolhe o bloco, pede o som, e a pedaleira recebe. Sem DOM. Igual nos dois programas.
   Aqui ficam: a lista de blocos, a leitura de qualquer arquivo (pelo conteudo, nao pela extensao), o cliente do TONE3000 (API oficial v1, OAuth com PKCE)
   e a conferencia antes de gravar. Quem grava e o mesmo codigo dos botoes NAM e IR. */
(function(root,f){ if(typeof module==='object'&&module.exports) module.exports=f(); else root.CRIAR=f(); })(typeof self!=='undefined'?self:this,function(){
'use strict';
// familias da pedaleira, na ordem do core.js
const PRE=0, WAH=1, DST=2, AMP=3, NR=4, CAB=5, EQ=6, MOD=7, DLY=8, RVB=9, VOL=10, NAM=11;
/* Blocos que a pessoa pode pedir. f: blocos da pedaleira onde o som entra (o primeiro e o normal). rotas: nam (captura), ir (caixa), vfx (efeito proprio),
   preset (blocos de fabrica, pela IA de timbres). gears/formato: filtro do TONE3000. motor: grupo de lugares para um efeito proprio (instala.js). */
const BLOCOS=[
 {id:'amp',nome:'Amplificador',dica:'El corazón del tono: limpio, crunch o distorsionado.',f:[AMP],rotas:['nam','preset'],gears:'amp_amp-cab',formato:'nam'},
 {id:'cab',nome:'Caja / IR',dica:'La caja y el micrófono, en un archivo de respuesta (IR).',f:[CAB],rotas:['ir'],gears:'cab',formato:'ir'},
 {id:'dist',nome:'Distorsión',dica:'Pedal de distorsión, del rock al metal.',f:[DST],rotas:['nam','vfx','preset'],gears:'pedal',formato:'nam',motor:'pedal'},
 {id:'drive',nome:'Drive / overdrive',dica:'Saturación suave, de transparente a crunch.',f:[DST,PRE],rotas:['nam','vfx','preset'],gears:'pedal',formato:'nam',motor:'pedal'},
 {id:'fuzz',nome:'Fuzz',dica:'Saturación de transistor, llena y áspera.',f:[DST],rotas:['nam','vfx','preset'],gears:'pedal',formato:'nam',motor:'pedal'},
 {id:'boost',nome:'Boost',dica:'Más volumen o más ganancia en la entrada.',f:[PRE,DST],rotas:['nam','vfx','preset'],gears:'pedal',formato:'nam',motor:'pedal'},
 {id:'comp',nome:'Compressor',dica:'Iguala las notas y da sustain.',f:[PRE],rotas:['vfx','preset'],motor:'livre'},
 {id:'eq',nome:'Ecualizador',dica:'Corta o realza bandas de frecuencia.',f:[EQ],rotas:['vfx','preset'],motor:'grave'},
 {id:'gate',nome:'Noise gate',dica:'Corta el ruido cuando dejas de tocar.',f:[NR],rotas:['vfx','preset'],motor:'livre'},
 {id:'wah',nome:'Wah',dica:'Filtro que abre y cierra, en el pedal de expresión.',f:[WAH],rotas:['vfx','preset'],motor:'livre'},
 {id:'mod',nome:'Modulación',dica:'Chorus, flanger, phaser, tremolo, vibrato.',f:[MOD],rotas:['vfx','preset'],motor:'livre'},
 {id:'delay',nome:'Delay',dica:'Eco: digital, analógico, cinta.',f:[DLY],rotas:['vfx','preset'],motor:'eco'},
 {id:'reverb',nome:'Reverb',dica:'Sala, placa, resorte, ambiente.',f:[RVB],rotas:['vfx','preset'],motor:'sala'},
 {id:'pitch',nome:'Pitch / octavador',dica:'Octava, armonía o afinación más baja.',f:[MOD,PRE],rotas:['vfx','preset'],motor:'livre'},
 {id:'synth',nome:'Synth / filtro',dica:'Filtro de envolvente y sonidos de sintetizador.',f:[MOD,WAH],rotas:['vfx','preset'],motor:'livre'},
 {id:'vol',nome:'Volumen / utilidad',dica:'Volumen, pan, división y otras utilidades.',f:[VOL],rotas:['vfx','preset'],motor:'livre'},
 {id:'combo',nome:'Pedal combinado',dica:'Más de una etapa junta: amp + caja, drive + gate + EQ, wah + fuzz.',f:[AMP,DST,PRE],rotas:['nam','preset','vfx'],gears:'amp-cab_pedal',formato:'nam',motor:'pedal'}];
const bloco=id=>BLOCOS.find(b=>b.id===id)||null;

// ---- leitura de arquivo pelo conteudo
const dec=new TextDecoder();
const u32=(u,o)=>(u[o]|u[o+1]<<8|u[o+2]<<16|u[o+3]<<24)>>>0, txt4=(u,o)=>String.fromCharCode(u[o],u[o+1],u[o+2],u[o+3]);
/** Cabecalho de um WAV, sem ler o audio. */
function wavInfo(u){ if(u.length<44||txt4(u,0)!=='RIFF'||txt4(u,8)!=='WAVE') return null; const v=new DataView(u.buffer,u.byteOffset,u.byteLength); let p=12, w=null;
  while(p+8<=u.length){ const id=txt4(u,p), sz=v.getUint32(p+4,true), b=p+8; if(id==='fmt '&&sz>=16&&b+16<=u.length) w={fmt:v.getUint16(b,true),ch:v.getUint16(b+2,true),rate:v.getUint32(b+4,true),bits:v.getUint16(b+14,true),align:v.getUint16(b+12,true)};
    else if(id==='data'&&w){ const n=Math.min(sz,u.length-b); w.frames=w.align?Math.floor(n/w.align):0; w.ms=w.rate?w.frames/w.rate*1000:0; return w; } p=b+sz+(sz&1); } return w&&w.frames!==undefined?w:null; }
const ms=x=>x<10?x.toFixed(1).replace('.',','):String(Math.round(x));
/* O que o NAM diz de si. gear_type: amp, pedal, pedal_amp, amp_cab, amp_pedal_cab, preamp, studio (metadados do NAM). */
const COM_CAB=/cab/i;
function namInfo(j){ const md=j.metadata&&typeof j.metadata==='object'?j.metadata:{}, subs=j.config&&Array.isArray(j.config.submodels)?j.config.submodels.map(s=>s&&s.model).filter(Boolean):[];
  const lite=m=>!!m&&m.architecture==='WaveNet'&&Array.isArray(m.weights)&&m.weights.length===1871, temLite=lite(j)||subs.some(lite), sr=+((subs.find(lite)||{}).sample_rate||j.sample_rate||0);
  const gt=String(md.gear_type||'').toLowerCase(), nome=[md.gear_make,md.gear_model].filter(x=>typeof x==='string'&&x.trim()).join(' ')||(typeof md.name==='string'?md.name:'');
  return {lite:temLite&&(!sr||sr===48000),sr,arq:j.architecture,gear:gt,nome:nome.slice(0,60),autor:typeof md.modeled_by==='string'?md.modeled_by.slice(0,60):'',tom:typeof md.tone_type==='string'?md.tone_type:'',loud:Number.isFinite(+md.loudness)&&md.loudness!==null&&md.loudness!==''?+md.loudness:null,comCab:COM_CAB.test(gt)}; }
const sugereNam=g=>/pedal/.test(g)&&!/amp/.test(g)?['drive','dist','fuzz','boost']:/amp/.test(g)&&/pedal/.test(g)?['combo','amp']:/cab/.test(g)?['amp','combo']:['amp','drive','dist'];
/* Helix .hlx: {data:{tone:{dsp0,dsp1,...},meta:{name}}}. AIDA-X .aidax/.json: {model_data:{...},state_dict:{...}}. */
const ehHlx=j=>!!(j&&j.data&&typeof j.data==='object'&&j.data.tone&&typeof j.data.tone==='object'&&(j.data.tone.dsp0||j.data.tone.dsp1));
const ehAida=j=>!!(j&&j.model_data&&typeof j.model_data==='object'&&j.state_dict&&typeof j.state_dict==='object');
function hlxResumo(j){ const t=j.data.tone, blocos=[]; for(const d of ['dsp0','dsp1']){ const x=t[d]; if(!x||typeof x!=='object') continue; for(const k of Object.keys(x)) if(/^block\d+$/.test(k)&&x[k]&&typeof x[k]==='object'&&typeof x[k]['@model']==='string') blocos.push(x[k]['@model']); }
  const nm=j.data.meta&&typeof j.data.meta.name==='string'?j.data.meta.name:''; return {nome:nm.slice(0,40),blocos:blocos.slice(0,32),snaps:Object.keys(t).filter(k=>/^snapshot\d+$/.test(k)).length}; }
/* modelo: 'lt' ou 'gp200'. unzip: async (bytes) -> {nome:bytes} (PACOTE.unzip). Devolve {tipo,rotulo,resumo,destino,blocos,avisos,erro,itens}.
   destino: o que o programa ja sabe gravar (nam, ir, prst, pacote, efeito, hlx = convertido pelo helix.js); null = so explica. */
async function identifica(nome,u,o){ o=o||{}; nome=String(nome||''); const r=(tipo,rotulo,x)=>Object.assign({tipo,rotulo,nome,tamanho:u.length,resumo:'',destino:null,blocos:[],avisos:[],erro:null},x||{});
  if(!u||!u.length) return r('vazio','Archivo vacío',{erro:'el archivo está vacío'});
  if(u.length>64e6) return r('grande','Archivo demasiado grande',{erro:'el archivo pasa de 64 MB; nada de lo que usa la pedalera es tan grande'});
  if(u[0]===0x50&&u[1]===0x4B&&u[2]===3&&u[3]===4){ let Z=null; try{ Z=o.unzip?await o.unzip(u):null; }catch(e){ return r('zip','ZIP',{erro:e.message}); }
    if(!Z) return r('zip','ZIP',{erro:'no pude abrir el .zip aquí'});
    if(Z['pacote.json']&&Z['preset.prst']) return r('pacote','Preset completo',{destino:'pacote',resumo:'Preset con las escenas y los NAM, IR y efectos que usa.'});
    const itens=[]; for(const [n,d] of Object.entries(Z).slice(0,40)){ if(/(^|\/)\.|__MACOSX/.test(n)) continue; const i=await identifica(n.split('/').pop(),d,{...o,unzip:null}); i.caminho=n; i.dados=d; itens.push(i); }
    const ok=itens.filter(i=>i.destino), fora=itens.length-ok.length; return r('zip','Archivo ZIP',{itens,resumo:'Archivos: '+itens.length+'. Van a la pedalera: '+ok.length+(fora?'. Quedan fuera: '+fora:'')+'.',erro:itens.length?null:'el .zip está vacío'}); }
  const w=wavInfo(u); if(w){ const desc=w.rate+' Hz · '+(w.fmt===3?'float':w.bits+' bits')+' · '+(w.ch===1?'mono':w.ch===2?'estéreo':w.ch+' canales')+' · '+(w.ms>=1000?(w.ms/1000).toFixed(1).replace('.',',')+' s':ms(w.ms)+' ms');
    if(w.ms<=1500) return r('ir','IR (respuesta de caja)',{destino:'ir',blocos:['cab'],resumo:desc,wav:w,avisos:[w.ms>23.3?'La pedalera usa solo los primeros 23 ms. El resto del archivo queda fuera.':'',w.rate!==44100?'Se convierte a 44,1 kHz al grabar.':'',w.ch===2?'Estéreo: la pedalera usa solo el canal izquierdo.':''].filter(Boolean)});
    return r('audio','Audio',{resumo:desc,wav:w,blocos:['amp','drive','dist'],avisos:['Un audio no entra directo en la pedalera. Con un par seco y procesado se puede entrenar una captura NAM; con una canción, la IA de tonos arma un preset parecido.']}); }
  if(u.length===1224&&txt4(u,0)==='TSRP') return r('prst','Preset .prst',{destino:'prst',resumo:'Preset exportado por el programa de Valeton o por este.'});
  if(u.length>=1080&&u32(u,0)===0x314c5846) return r('efeito','Efecto propio .fxlab',{destino:'efeito',blocos:['delay','reverb','dist','mod'],resumo:'Efecto creado con la IA o con ToneFX.'});
  let j=null; const ini=u.subarray(0,64).findIndex(c=>c>32&&c!==0xEF&&c!==0xBB&&c!==0xBF);
  if(ini>=0&&(u[ini]===0x7B||u[ini]===0x5B)&&u.length<=40e6){ try{ j=JSON.parse(dec.decode(u)); }catch(e){ j=null; } }
  if(j&&typeof j==='object'){
    if(j.format==='vfx') return r('efeito','Efecto .vfx (ToneFX)',{destino:'efeito',blocos:['delay','reverb','dist','mod'],resumo:'Formato abierto de ToneFX VFX.'});
    if(typeof j.architecture==='string'){ const n=namInfo(j), bl=sugereNam(n.gear); const res=[n.nome,n.autor?'por '+n.autor:'',n.gear?'tipo '+n.gear:'',n.loud!==null?'volume '+n.loud.toFixed(1).replace('.',',')+' dB':''].filter(Boolean).join(' · ');
      // o importador do programa tem a palavra final (confere camadas e canais, e acha a Lite dentro de um arquivo A2): o que ele recusa nao aparece como pronto
      if(o.namPick){ let msg=null; try{ o.namPick(dec.decode(u),nome); }catch(e){ msg=String(e&&e.message||e); } n.lite=!msg; if(msg) return r('nam','Captura NAM',{blocos:bl,nam:n,resumo:res,erro:msg}); }
      if(!n.lite) return r('nam','Captura NAM',{blocos:bl,nam:n,resumo:res,erro:n.sr&&n.sr!==48000?'esta captura fue hecha a '+n.sr+' Hz; la pedalera solo usa capturas de 48 kHz':'esta captura no es A2 Lite (la pedalera solo usa A2 Lite de 48 kHz). Busca su versión A2, que trae la Lite incluida'});
      return r('nam','Captura NAM A2 Lite',{destino:'nam',blocos:bl,nam:n,resumo:res,avisos:n.comCab?['Esta captura ya incluye la caja. Apaga el bloque CAB, o el sonido queda con dos cajas.']:[]}); }
    if(ehHlx(j)){ const h=hlxResumo(j); return r('hlx','Preset de Helix (.hlx)',{hlx:h,destino:h.blocos.length?'hlx':null,resumo:(h.nome?'“'+h.nome+'” · ':'')+h.blocos.length+' blocos'+(h.snaps?' · '+h.snaps+' snapshots':''),avisos:['El programa lee la cadena del Helix y arma el preset más cercano con los bloques de la pedalera.']}); }
    if(ehAida(j)){ const m=j.model_data; return r('aidax','Modelo AIDA-X',{resumo:[typeof m.model==='string'?m.model:'',m.hidden_size?m.hidden_size+' unidades':'',m.sample_rate?m.sample_rate+' Hz':''].filter(Boolean).join(' · '),blocos:['amp','drive'],avisos:['Un modelo AIDA-X no funciona en la GP-200. Se puede buscar el mismo equipo como NAM en TONE3000, o recrear el sonido con una captura o con un efecto propio.']}); }
    return r('json','Archivo JSON',{erro:'no reconocí este JSON: no es NAM, .vfx, Helix ni AIDA-X'}); }
  return r('desconhecido','Archivo desconocido',{erro:'no reconocí este archivo'+(/\.\w+$/.test(nome)?' ('+nome.split('.').pop()+')':'')+'. La pedalera usa .nam (A2 Lite), .wav (IR), .prst, preset completo (.zip), .fxlab y .vfx'}); }

// ---- TONE3000 (https://www.tone3000.com/api). O login acontece no navegador do sistema; o programa nunca ve a senha.
const T3K_SITE='https://www.tone3000.com', T3K_API=T3K_SITE+'/api/v1';
// Chave publica do projeto (t3k_pub_...), criada em Settings > API Keys no TONE3000. Vazia = so o caminho manual (abrir o site e arrastar o arquivo).
const T3K_CHAVE='t3k_pub_9ESSIxofY35JAIXUV-SSVFyr2trlmCOz';
const LICENCA={t3k:'Licencia de TONE3000: uso personal, mira los términos en el sitio','cc-by':'CC BY: puedes usarlo, citando al autor','cc-by-sa':'CC BY-SA: puedes usarlo, citando al autor y manteniendo la licencia','cc-by-nc':'CC BY-NC: puedes usarlo, sin fines comerciales','cc-by-nc-sa':'CC BY-NC-SA: sin fines comerciales, manteniendo la licencia','cc-by-nd':'CC BY-ND: puedes usarlo, sin modificarlo','cc-by-nc-nd':'CC BY-NC-ND: sin fines comerciales y sin modificar',cco:'CC0: dominio público'};
const b64url=u=>{ let s=''; for(const c of u) s+=String.fromCharCode(c); return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''); };
/** Par do PKCE (S256). cr: crypto (window.crypto ou require('crypto').webcrypto). */
async function pkce(cr){ const v=b64url(cr.getRandomValues(new Uint8Array(32))), h=new Uint8Array(await cr.subtle.digest('SHA-256',new TextEncoder().encode(v))); return {verifier:v,challenge:b64url(h),state:b64url(cr.getRandomValues(new Uint8Array(16)))}; }
function autoriza({chave,volta,challenge,state,prompt,toneId,bl}){ if(!/^t3k_pub_[\w-]+$/.test(chave||'')) throw Error('falta la clave pública de TONE3000');
  const q=new URLSearchParams({client_id:chave,redirect_uri:volta,response_type:'code',code_challenge:challenge,code_challenge_method:'S256',state}); if(prompt) q.set('prompt',prompt); if(prompt==='load_tone'&&toneId) q.set('tone_id',String(toneId));
  const b=bl&&bloco(bl); if(b&&b.gears){ q.set('gears',b.gears); q.set('format',b.formato); if(b.formato==='nam') q.set('architecture','2'); } return T3K_API+'/oauth/authorize?'+q; }
const erroT3K=async(r,o)=>{ let j=null; try{ j=await r.json(); }catch(e){} const m=j&&(j.error_description||j.message||j.error); return Object.assign(Error((r.status===429?'TONE3000 pidió esperar un poco. Prueba de nuevo en un minuto':r.status===401?'el inicio de sesión en TONE3000 venció. Entra de nuevo':r.status===403?'TONE3000 no permitió esta descarga para el programa. Descárgalo en el sitio y arrastra el archivo aquí':(o||'TONE3000 respondió con un error')+(m?' ('+String(m).slice(0,120)+')':''))+' (HTTP '+r.status+')'+(r.status>=500?'. Inténtalo de nuevo en unos minutos':'')),{status:r.status}); };
/** Troca o codigo da volta do login por tokens. */
async function token(fx,{chave,code,verifier,volta,refresh}){ const b=new URLSearchParams(refresh?{grant_type:'refresh_token',refresh_token:refresh,client_id:chave}:{grant_type:'authorization_code',code,code_verifier:verifier,redirect_uri:volta,client_id:chave});
  const r=await fx(T3K_API+'/oauth/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:b.toString()}); if(!r.ok) throw await erroT3K(r,'TONE3000 no aceptó el inicio de sesión'); const j=await r.json();
  if(!j.access_token) throw Error('TONE3000 no envió el acceso'); return {access:j.access_token,refresh:j.refresh_token||refresh||null,vence:Date.now()+1000*Math.max(60,+j.expires_in||3600)}; }
const tom=t=>({id:t.id,titulo:String(t.title||'').slice(0,80),autor:t.user?String(t.user.display_name||t.user.username||'').slice(0,40):'',licenca:t.license||'',licencaTexto:LICENCA[t.license]||'Licencia no indicada: revísala en el sitio antes de usarla',
  gear:t.gear||'',formato:t.format||'',tamanhos:Array.isArray(t.sizes)?t.sizes:[],imagem:Array.isArray(t.images)&&typeof t.images[0]==='string'?t.images[0]:'',url:typeof t.url==='string'&&t.url.indexOf(T3K_SITE+'/')===0?t.url:T3K_SITE+'/tones/'+t.id,
  baixados:+t.downloads_count||0,a2:+t.a2_models_count||0,irs:+t.irs_count||0});
/** Busca filtrada pelo bloco. Para NAM, so A2 no tamanho Lite, que e o que a pedaleira roda. */
async function busca(fx,acesso,{texto,bl,pagina}){ const b=bloco(bl)||bloco('amp'), q=new URLSearchParams({query:String(texto||'').slice(0,120),page:String(pagina||1),page_size:'12'}); if(b.gears) q.set('gears',b.gears); q.set('format',b.formato||'nam'); if((b.formato||'nam')==='nam'){ q.set('architecture','2'); q.set('sizes','lite'); }
  const r=await fx(T3K_API+'/tones/search?'+q,{headers:{Authorization:'Bearer '+acesso}}); if(!r.ok) throw await erroT3K(r,'la búsqueda en TONE3000 falló'); const j=await r.json(); return {lista:(Array.isArray(j.data)?j.data:[]).map(tom),total:+j.total||0,paginas:+j.total_pages||1}; }
async function detalhe(fx,acesso,id){ const r=await fx(T3K_API+'/tones/'+encodeURIComponent(id),{headers:{Authorization:'Bearer '+acesso}}); if(!r.ok) throw await erroT3K(r); return tom(await r.json()); }
/** Modelos de um tom. serve: o que a pedaleira roda (NAM A2 Lite ou IR). */
async function modelos(fx,acesso,id,formato){ const r=await fx(T3K_API+'/models?tone_id='+encodeURIComponent(id)+'&page_size=100',{headers:{Authorization:'Bearer '+acesso}}); if(!r.ok) throw await erroT3K(r); const j=await r.json();
  return (Array.isArray(j.data)?j.data:[]).filter(m=>m&&typeof m.model_url==='string'&&/^https:\/\//.test(m.model_url)).map(m=>({id:m.id,nome:String(m.name||'').slice(0,80),tamanho:m.size||'',arq:String(m.architecture_version||''),url:m.model_url,
    serve:formato==='ir'?m.architecture_version===null||m.architecture_version===undefined:String(m.architecture_version)==='2'&&/lite/i.test(String(m.size||''))})); }
async function baixa(fx,acesso,m){ const r=await fx(m.url,{headers:{Authorization:'Bearer '+acesso}}); if(!r.ok) throw await erroT3K(r,'la descarga falló'); const u=new Uint8Array(await r.arrayBuffer()); if(u.length>64e6) throw Error('el archivo es demasiado grande');
  const n=(decodeURIComponent(m.url.split('?')[0].split('/').pop()||'')||m.nome||'captura').replace(/[^\w .()-]/g,'_').slice(-80); return {nome:n,dados:u}; }
/** Numero do tom num link do TONE3000 (https://www.tone3000.com/tones/nome-123). Qualquer outro endereco: null. */
function linkTom(s){ let u; try{ u=new URL(String(s||'').trim()); }catch(e){ return null; } if(u.protocol!=='https:'||!/^(www\.)?tone3000\.com$/.test(u.hostname)) return null; const m=u.pathname.match(/^\/tones\/(?:[\w-]*?-)?(\d+)\/?$/); return m?m[1]:null; }
/** Busca no site (caminho manual, sem chave). */
const buscaSite=(texto,bl)=>{ const b=bloco(bl), q=new URLSearchParams(); if(texto) q.set('query',String(texto).slice(0,120)); if(b&&b.gears) q.set('gears',b.gears); if(b&&b.formato) q.set('format',b.formato); return T3K_SITE+'/search'+(String(q)?'?'+q:''); };

// ---- conferencia antes de gravar
const vazio=n=>!n;
/* item: resultado de identifica (+ autor/licenca/fonte se veio do TONE3000). ctx: {modelo:'lt'|'gp200', slots:{nam:[nome],ir:[nome]}, namNoPreset:bool, bloco:id}
   -> {ok, kind, slot, substitui, onde, avisos, erro} */
function confere(item,ctx){ ctx=ctx||{}; const b=bloco(ctx.bloco)||bloco(item.blocos&&item.blocos[0])||null, av=(item.avisos||[]).slice(), out=(x)=>Object.assign({ok:!x.erro,kind:null,slot:null,substitui:null,onde:'',avisos:av,erro:null,bloco:b&&b.id},x);
  if(item.erro) return out({erro:item.erro});
  if(item.destino==='nam'||item.destino==='ir'){ const k=item.destino, L=(ctx.slots&&ctx.slots[k])||[], n=k==='nam'?32:20, livre=L.length?L.findIndex(vazio):-1, slot=Number.isInteger(ctx.slot)?ctx.slot:livre>=0?livre:null;
    if(b&&k==='ir'&&b.id!=='cab') av.push('Un IR va en el bloque de caja (CAB), no en '+b.nome+'.');
    if(b&&k==='nam'&&!b.rotas.includes('nam')) av.push('Una captura NAM no sirve para '+b.nome+'. Va al bloque de '+(item.blocos&&bloco(item.blocos[0])?bloco(item.blocos[0]).nome:'amplificador')+'.');
    if(k==='nam'&&ctx.namNoPreset) av.push('Solo cabe 1 NAM por preset. Si el preset abierto ya usa otro, este entra en su lugar.');
    if(slot===null&&!L.length) av.push('Lee los slots de la pedalera para elegir dónde grabar.');
    if(slot===null&&L.length) av.push('Los '+n+' slots están ocupados: elige cuál reemplazar.');
    return out({kind:k,slot,substitui:slot!==null&&L[slot]?L[slot]:null,onde:(k==='nam'?'NAM ':'IR ')+(slot!==null?slot+1:'?')}); }
  if(item.destino==='prst'||item.destino==='pacote'||item.destino==='hlx') return out({kind:item.destino,onde:'preset abierto (solo se graba cuando guardes)'});
  if(item.destino==='efeito'){ if(ctx.modelo&&item.alvo&&item.alvo!==ctx.modelo) return out({erro:'este efecto fue hecho para la otra pedalera'}); return out({kind:'efeito',onde:'uno de los lugares de efecto propio'}); }
  return out({erro:'este tipo de archivo todavía no va directo a la pedalera'}); }

return {BLOCOS,bloco,identifica,wavInfo,namInfo,hlxResumo,confere,T3K:{SITE:T3K_SITE,API:T3K_API,CHAVE:T3K_CHAVE,LICENCA,pkce,autoriza,token,busca,detalhe,modelos,baixa,linkTom,buscaSite},FAM:{PRE,WAH,DST,AMP,NR,CAB,EQ,MOD,DLY,RVB,VOL,NAM}};
});
