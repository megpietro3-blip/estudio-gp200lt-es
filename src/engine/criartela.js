/* criartela.js - janela "Criar/Importar": escolher o bloco, pedir o som (nome, descrição, arquivo ou link), conferir e colocar na pedaleira. Igual nos dois programas.
   x: {dlg,ask,tell,esc,toast,pick,ls,modelo:'lt'|'gp200',cat,ligada(),cadeia(),slots(kind),lerLista(kind),KIND,usa(kind,slot,familia),abrePrst(file),cofre,
       efeito:{abrir(txt),instala(nome,bytes,motor)},timbre:{abrir(txt)},esquema:{abrir({bloco})},site(url),volta(),fetch} */
window.CRIARTELA=function(x){'use strict';
const K=window.CRIAR, T=K.T3K, {esc}=x, FAMN=['PRE','WAH','DST','AMP','NR','CAB','EQ','MOD','DLY','RVB','VOL','NAM'];
const M={passo:'bloco',bl:null,modo:'nome',txt:'',link:'',res:null,tom:null,mods:null,item:null,zip:null,slot:null,ocup:'',feito:null,ini:0};
const fx=(u,o)=>(x.fetch||fetch)(u,o);
// ---- sessao do TONE3000: fica so neste computador, no perfil do programa
const sessao=()=>{ const s=x.ls.get('t3k',null); return s&&typeof s.access==='string'?s:null; }, chave=()=>x.ls.get('t3kChave','')||T.CHAVE;
async function acesso(){ const s=sessao(); if(!s) return null; if(s.vence-60000>Date.now()) return s.access; if(!s.refresh){ x.ls.set('t3k',null); return null; }
  try{ const n=await T.token(fx,{chave:chave(),refresh:s.refresh}); x.ls.set('t3k',n); return n.access; }catch(e){ x.ls.set('t3k',null); return null; } }
const espera=ms=>new Promise(r=>setTimeout(r,ms));
/* Abre um endereco do TONE3000 no navegador. No programa do Windows quem abre e o proprio programa; no Mac (sem o programa por tras), uma aba nova. */
const abreSite=async u=>{ if(await x.site(u)) return true; try{ window.open(u,'_blank','noopener'); }catch(e){ AVISOS.erro('No se pudo abrir el sitio en el navegador.',e); } return true; };
/** Login so onde o programa pode receber a volta do TONE3000 (no Mac nao pode: fica o caminho de baixar e arrastar). */
const podeEntrar=()=>!!chave()&&x.podeEntrar!==false;
/** Login no navegador do sistema. O programa abre a pagina do TONE3000 e espera a volta em /t3k/volta. */
async function entra(){ const k=chave(); if(!k){ await x.tell('TONE3000','<p>Este programa todavía no tiene la clave de TONE3000. Mientras tanto, usa <b>Buscar en el sitio</b>: descarga el archivo allí y arrástralo aquí.</p>'); return false; }
  const pk=await T.pkce(window.crypto), volta=location.origin+'/t3k/volta', url=T.autoriza({chave:k,volta,challenge:pk.challenge,state:pk.state});
  if(!await x.site(url)){ await x.tell('TONE3000','<p>No pude abrir el navegador. Actualiza el programa para entrar por TONE3000, o usa <b>Buscar en el sitio</b>.</p>'); return false; }
  M.ocup='Entra en tu cuenta en la página que se abrió en el navegador. Después vuelve aquí.'; tela();
  try{ for(let i=0;i<200&&!M.fim;i++){ await espera(1500); const v=await x.volta().catch(()=>null); if(!v||!v.state) continue; if(v.state!==pk.state) continue;
      if(!v.code) throw Error('el inicio de sesión se canceló'); const s=await T.token(fx,{chave:k,code:v.code,verifier:pk.verifier,volta}); x.ls.set('t3k',s); x.toast('Listo: conectado a TONE3000.'); return true; }
    if(!M.fim) x.toast('El inicio de sesión en TONE3000 tardó demasiado. Prueba de nuevo.',true); return false; }
  catch(e){ x.toast('Error: '+e.message,true); return false; } finally{ M.ocup=''; tela(); } }
// ---- telas
let el=null, fecha=null; M.fim=false;
const B=()=>K.bloco(M.bl), q=s=>el&&el.querySelector(s);
const chips=()=>{ const c=x.cadeia&&x.cadeia(); if(!c||!c.length) return ''; const b=B(); return '<div class="cri-cad">'+c.map(k=>'<span class="'+(b&&b.f.includes(k.f)?'alvo':'')+'" title="'+esc(k.nome)+'">'+esc(FAMN[k.f]||'')+'</span>').join('<i>›</i>')+'</div>'+(b?'<p class="mut">El nuevo sonido entra en el bloque resaltado.</p>':''); };
function passoBloco(){ return '<p>Elige el bloque que quieres llenar.</p>'+chips()+'<div class="cri-bl">'+K.BLOCOS.map(b=>'<button data-bl="'+b.id+'" class="'+(M.bl===b.id?'on':'')+'"><b>'+esc(b.nome)+'</b><span>'+esc(b.dica)+'</span></button>').join('')+'</div>'; }
const ABAS=[['nome','Por nombre'],['descr','Describir'],['arq','Archivo'],['link','Enlace'],['esq','Foto del esquemático']];
function passoPedir(){ const b=B(), s=sessao(), nam=b.rotas.includes('nam')||b.id==='cab';
  let h='<div class="row"><button id="cvb">← '+esc(b.nome)+'</button></div>'+chips()+'<div class="abas" role="tablist">'+ABAS.filter(([a])=>a!=='esq'||(b.rotas.includes('vfx')&&x.esquema)).map(([a,t])=>'<button role="tab" data-modo="'+a+'" aria-selected="'+(M.modo===a)+'" class="'+(M.modo===a?'on':'')+'">'+t+'</button>').join('')+'</div>';
  if(M.modo==='nome'){
    if(nam){ h+='<p>Escribe el nombre del '+(b.id==='cab'?'IR o de la caja':'equipo')+'. Ej.: '+esc(b.id==='cab'?'“4x12 V30”':b.id==='amp'?'“Twin limpio”':'“Klon transparente”')+'.</p><div class="row"><input id="cbu" placeholder="Nombre o estilo" value="'+esc(M.txt)+'" maxlength="120">'+(s?'<button id="cbb" class="pri">Buscar en TONE3000</button>':'')+'<button id="cbs">Buscar en el sitio</button></div>';
      h+=s?'<p class="mut">Conectado a TONE3000. <button id="cbx">Cerrar sesión</button></p>':'<p class="mut">'+(podeEntrar()?'<button id="cbe">Entrar en TONE3000</button> para buscar y descargar aquí. ':'')+'Sin iniciar sesión, abre el sitio, descarga el archivo y arrástralo aquí.</p>'+zona();
      if(M.res) h+=M.res.lista.length?'<div class="cri-res">'+M.res.lista.map((t,i)=>'<div class="pdc"><h4>'+esc(t.titulo)+'</h4><p>'+esc(t.autor?'por '+t.autor:'')+'</p><p class="mut">'+esc(t.licencaTexto)+'</p><div class="row"><button data-tom="'+i+'" class="pri">Elegir</button><button data-ver="'+i+'">Ver en el sitio</button></div></div>').join('')+'</div>':'<p>No se encontró nada con ese nombre. Prueba otras palabras.</p>';
      if(M.mods) h+='<h4>'+esc(M.tom.titulo)+'</h4>'+(M.mods.some(m=>m.serve)?'<div class="iae">'+M.mods.map((m,i)=>m.serve?'<button data-mod="'+i+'">'+esc(m.nome||'captura '+(i+1))+'</button>':'').join('')+'</div>':'<p class="warn">Este tono no tiene '+(b.id==='cab'?'IR':'captura A2 Lite')+', que es lo que usa la pedalera. Elige otro.</p>'); }
    else h+='<p>Escribe el nombre del pedal. La IA investiga cómo funciona y crea un efecto parecido, con nombre genérico.</p><div class="row"><input id="cbu" placeholder="Ej.: compresor estilo Dyna Comp" value="'+esc(M.txt)+'" maxlength="120"><button id="cbi" class="pri">Crear con la IA</button></div>'; }
  else if(M.modo==='descr'){ h+='<p>Describe el sonido que quieres. Puedes inventar un pedal que no existe.</p><textarea id="cbd" rows="3" maxlength="'+(x.maxp?x.maxp():400)+'" placeholder="Ej.: fuzz que se limpia cuando bajo el volumen de la guitarra, con gate">'+esc(M.txt)+'</textarea><div class="row">'
      +(b.rotas.includes('vfx')?'<button id="cbi" class="pri">Crear efecto nuevo</button>':'')+(b.rotas.includes('preset')?'<button id="cbt"'+(b.rotas.includes('vfx')?'':' class="pri"')+'>Armar tono con la IA</button>':'')+'</div>'
      +(b.id==='cab'?'<p class="mut">Una caja necesita un archivo de IR. Busca por nombre o abre un .wav.</p>':'<p class="mut">'+(b.rotas.includes('vfx')?'<b>Efecto nuevo:</b> la IA construye un efecto propio, lo escuchas y lo pones en la pedalera. ':'')+(b.rotas.includes('preset')?'<b>Tono:</b> la IA arma el preset con los bloques que la pedalera ya tiene.':'')+'</p>'); }
  else if(M.modo==='arq') h+='<p>Elige o arrastra un archivo. El programa lee el contenido, explica qué es y dice dónde entra.</p>'+zona()+'<p class="mut">.nam (A2 Lite), .wav (IR), .prst, preset completo, .fxlab, .vfx, .hlx (Helix), .aidax (AIDA-X), .zip con varios.</p>';
  else if(M.modo==='esq') h+='<p>¿Tienes el esquema de un pedal analógico tuyo? Envía la foto o el PDF. El programa lee el circuito, muestra lo que entendió para que lo revises y corrijas, y solo después crea el efecto con los valores de las piezas.</p><p class="mut">Comprobado para overdrive, distorsión y fuzz de op-amp y drive de dos transistores. Otros tipos se vuelven una aproximación que ajustas, o cancelas.</p><div class="row"><button id="cbq" class="pri">Abrir la foto del esquemático</button></div>';
  else h+='<p>Pega un enlace de tono de TONE3000.</p><div class="row"><input id="cbl" placeholder="https://www.tone3000.com/tones/…" value="'+esc(M.link)+'"><button id="cbk" class="pri">Abrir</button></div><p class="mut">De otros sitios, abre el enlace en el navegador, descarga el archivo y arrástralo en <b>Archivo</b>.</p>';
  return h; }
const zona=()=>'<div class="cri-zona" id="cbz" tabindex="0" role="button">Arrastra el archivo aquí o <u>haz clic para elegir</u></div>';
function passoZip(){ const z=M.zip; return '<div class="row"><button id="cvp">← Volver</button></div><h3>'+esc(z.rotulo)+'</h3><p>'+esc(z.resumo)+'</p><div class="cri-res">'+z.itens.map((i,n)=>'<div class="pdc"><h4>'+esc(i.nome)+' <small>'+esc(i.rotulo)+'</small></h4><p class="mut">'+esc(i.erro||i.resumo||'')+'</p>'+(i.destino?'<div class="row"><button data-zi="'+n+'" class="pri">Usar este</button></div>':'')+'</div>').join('')+'</div>'; }
function plano(){ const i=M.item, b=B(), k=i.destino, sl=k==='nam'||k==='ir'?x.slots(k):null; return K.confere(i,{bloco:b&&b.id,modelo:x.modelo,slots:sl?{[k]:sl}:{},slot:M.slot,namNoPreset:k==='nam'&&x.temNam&&x.temNam()}); }
function passoConferir(){ const i=M.item, p=plano(), b=K.bloco(p.bloco), lig=x.ligada(), linha=(t,v)=>v?'<tr><th>'+t+'</th><td>'+v+'</td></tr>':'';
  let h='<div class="row"><button id="cvp">← Volver</button></div><h3>Revisar antes de grabar</h3><table class="cri-tab">'+linha('Archivo',esc(i.nome))+linha('Qué es',esc(i.rotulo)+(i.resumo?' · '+esc(i.resumo):''))+linha('Autor',esc(i.autor||(i.nam&&i.nam.autor)||'no indicado'))
    +linha('Licencia',esc(i.licencaTexto||'no indicada: revisa antes de compartir'))+linha('Fuente',i.fonte?esc(i.fonte):'archivo de tu computadora')+(p.kind==='prst'||p.kind==='pacote'||p.kind==='hlx'?'':linha('Bloque',b?esc(b.nome):''))+linha('Va a',esc(p.onde))+'</table>';
  if((p.kind==='nam'||p.kind==='ir')&&lig){ const sl=x.slots(p.kind)||[]; if(sl.length) h+='<div class="row"><label>Slot <select id="csl">'+sl.map((n,s)=>'<option value="'+s+'" '+(s===p.slot?'selected':'')+'>'+(p.kind==='nam'?'NAM ':'IR ')+(s+1)+' · '+esc(n||'vazio')+'</option>').join('')+'</select></label></div>'; }
  if(p.substitui) h+='<p class="warn">Reemplaza “'+esc(p.substitui)+'”. Otros presets que usan este slot también cambian de sonido.</p>';
  for(const a of p.avisos) h+='<p class="warn">'+esc(a)+'</p>'; if(p.erro) h+='<p class="err">'+esc(p.erro.charAt(0).toUpperCase()+p.erro.slice(1))+'.</p>'+proximo(i);
  if(p.ok&&p.kind==='hlx'&&i.conv) h+=relHlx(i.conv);
  if(!lig&&p.ok) h+='<p class="warn">Conecta la pedalera para grabar.</p>';
  h+='<div class="row">'+(p.ok?'<button id="cpo" class="pri" '+(lig&&(p.slot!==null||p.kind==='prst'||p.kind==='pacote'||p.kind==='efeito'||p.kind==='hlx')?'':'disabled')+'>Poner en la pedalera</button>':'')+(p.ok&&p.kind==='hlx'?'<button data-modo2="descr">Describirlo a la IA</button>':'')+'</div>'; return h; }
/* Helix: o que virou o que. status: igual, aproximado, fora, extra (posto pelo programa). */
const EST={igual:'Mismo equipo',aproximado:'Parecido',fora:'Quedó fuera',extra:'Añadido'};
function relHlx(r){ const c=r.contagem, s=r.snapshots;
  let h='<h4>Cómo quedó el preset</h4><p class="mut">'+['igual','aproximado','fora'].map(k=>esc(EST[k])+': '+c[k]).join(' · ')+'</p><table class="cri-tab cri-hlx">'
   +r.relatorio.map(z=>'<tr><th>'+esc(z.nome||'—')+(z.real?'<br><small>'+esc(z.real)+'</small>':'')+'</th><td>'+esc(z.vira||'—')+(z.vira&&!z.ligado?' <small>(apagado)</small>':'')+'</td><td><b>'+esc(EST[z.status]||'')+'</b>'+(z.motivo&&z.codigo!=='mesmo'&&z.codigo!=='parecido'?'<br><small>'+esc(z.motivo)+'</small>':'')+'</td></tr>').join('')+'</table>';
  if(s.total) h+='<p class="warn">Snapshots en el archivo: '+s.total+'. La pedalera recibe solo el estado actual de los bloques; los snapshots no se convierten.</p>';
  if(r.controles) h+='<p class="warn">El pedal de expresión y los footswitches del Helix no se convierten.</p>';
  return h; }
/** Um .hlx e convertido ao abrir: o que nao converte fica so com a explicacao e a IA. */
function prepara(i){ if(i.destino!=='hlx'||i.conv) return i; try{ if(!window.HELIX||!x.cat) throw Error('este programa todavía no convierte presets del Helix'); i.conv=window.HELIX.converte(i.dados,x.cat,{modelo:x.modelo,C:window.GPCORE}); }
  catch(e){ i.destino=null; i.erro=String(e&&e.message||e); } return i; }
/** Proximo passo para o que ainda nao entra direto. */
function proximo(i){ if(i.tipo==='aidax') return '<div class="row"><button data-modo2="nome">Buscar como NAM</button><button data-modo2="descr">Recrear con la IA</button></div>';
  if(i.tipo==='hlx') return '<p class="mut">Todavía puedes armar el tono con la IA describiendo el preset.</p><div class="row"><button data-modo2="descr">Describirlo a la IA</button></div>';
  if(i.tipo==='audio') return '<p class="mut">Para una captura: graba la señal de entrenamiento de NAM por tu equipo y entrénala en el sitio de TONE3000. Después abre aquí el .nam.</p><div class="row"><button id="cpm">Armar un tono parecido con la IA</button></div>';
  if(i.tipo==='nam') return '<div class="row"><button data-modo2="nome">Buscar la versión A2</button></div>'; return ''; }
function passoFeito(){ const f=M.feito; return '<h3>Listo</h3><p>'+f.texto+'</p>'+(f.k?'<p class="mut">Para dejarlo al mismo volumen que los otros presets, usa <b>Volumen igual</b>. Para guardarlo en el preset, haz clic en <b>Guardar</b>.</p>':'')+'<div class="row">'+(f.desfaz?'<button id="cdz">Deshacer</button>':'')+'<button id="cnv" class="pri">Crear otro</button></div>'; }
function tela(){ if(!el||M.fim) return; const h=M.ocup?'<p>'+esc(M.ocup)+'</p><div class="bar"><i style="width:100%"></i></div>':M.passo==='bloco'?passoBloco():M.passo==='pedir'?passoPedir():M.passo==='zip'?passoZip():M.passo==='conferir'?passoConferir():passoFeito();
  HTMLUI.montar(el, h); liga(); }
/* Outra janela (pergunta, nome, barra de progresso) fecha esta. reabre() volta para onde estava. */
const reabre=()=>M.fim?abrir(true):tela();
const vai=f=>Promise.resolve().then(f).catch(e=>{ M.ocup=''; x.toast('Error: '+e.message,true); reabre(); });
/* Um NAM ou IR so entra no bloco dele: se a pessoa tinha escolhido outro bloco, o arquivo decide (um IR vai para a caixa). */
const blocoDo=i=>{ if(!M.bl||((i.destino==='nam'||i.destino==='ir')&&i.blocos.length&&!i.blocos.includes(M.bl))) M.bl=i.blocos[0]||'amp'; };
async function ocupado(t,f){ M.ocup=t; tela(); try{ return await f(); } finally{ M.ocup=''; } }
async function abreBytes(nome,u,meta){ const i=await K.identifica(nome,u,{unzip:window.PACOTE&&window.PACOTE.unzip,namPick:window.IMP&&window.IMP.namPick}); Object.assign(i,meta||{}); i.dados=u; prepara(i);
  if(i.tipo==='zip'&&i.itens&&!i.erro){ M.zip=i; M.passo='zip'; return tela(); } M.item=i; M.slot=null; blocoDo(i); M.passo='conferir'; if((i.destino==='nam'||i.destino==='ir')&&x.ligada()) await x.lerLista(i.destino); reabre(); }
const abreArquivo=async f=>{ if(f) await abreBytes(f.name,new Uint8Array(await f.arrayBuffer())); };
async function escolheTom(t){ const a=await acesso(); if(!a) return entra(); M.tom=t; M.mods=await ocupado('Leyendo las capturas de “'+t.titulo+'”…',()=>T.modelos(fx,a,t.id,B().formato)); tela(); }
async function baixaMod(m){ const a=await acesso(); if(!a) return entra(); const t=M.tom, d=await ocupado('Descargando “'+(m.nome||t.titulo)+'”…',()=>T.baixa(fx,a,m)); await abreBytes(d.nome,d.dados,{autor:t.autor,licenca:t.licenca,licencaTexto:t.licencaTexto,fonte:'TONE3000 · '+t.url}); }
async function coloca(){ const i=M.item, p=plano(); if(!p.ok) return; const b=K.bloco(p.bloco), arq=new File([i.dados],i.nome);
  if(p.kind==='nam'||p.kind==='ir'){ const KD=x.KIND[p.kind], s=p.slot, ant=p.substitui; let velho=null;
    if(ant){ velho=x.cofre?await x.cofre.le(p.kind,s,ant):null; if(!await x.ask('Reemplazar '+KD.lab(s),'<p>“'+esc(ant)+'” será reemplazado. Otros presets que usan este slot también cambian.</p><p>'+(velho?'El programa guarda una copia: el botón <b>Deshacer</b> lo devuelve.':'El programa no tiene una copia. Para volver, hará falta el archivo original.')+'</p>','Reemplazar','bad')) return; }
    const nm=await KD.put(s,arq,undefined,{criadoPor:'importado',fonte:i.fonte||'',autor:i.autor||'',licenca:i.licenca||'',licencaTexto:i.licencaTexto||''}); if(!nm) return reabre(); const fam=b?b.f[0]:p.kind==='ir'?5:3; await x.usa(p.kind,s,fam).catch(()=>{});
    M.feito={k:p.kind,texto:'“'+esc(nm)+'” está en '+esc(KD.lab(s))+' y en el preset abierto, en el bloque '+esc(FAMN[p.kind==='ir'?5:fam])+'.',desfaz:{k:p.kind,s,nm,velho,ant}}; M.passo='feito'; return reabre(); }
  if(p.kind==='hlx'){ fecha(null); return x.abrePrst(new File([i.conv.prst],(i.conv.nome||'Helix').replace(/[^\w -]/g,'_')+'.prst')); }
  if(p.kind==='prst'||p.kind==='pacote'){ const f=p.kind==='pacote'&&!/\.zip$/i.test(arq.name)?new File([i.dados],arq.name+'.zip'):arq; fecha(null); return x.abrePrst(f); }
  if(p.kind==='efeito'){ let u=i.dados, mt=b&&b.motor||'livre'; if(u[0]!==0x46||u[1]!==0x58||u[2]!==0x4c){ const v=window.VFX.abre(new TextDecoder().decode(u),x.modelo==='lt'?'gp200lt':'gp200'); u=v.bytes; mt=({delay:'eco',reverb:'sala',drive:'pedal'})[v.bloco]||mt; }
    fecha(null); return x.efeito.instala(window.EFEITO.ler(u).nome,u,mt); } }
async function desfaz(){ const d=M.feito&&M.feito.desfaz; if(!d) return; const KD=x.KIND[d.k];
  if(d.velho){ const nm=await KD.put(d.s,new File([d.velho.dados],d.velho.arq||d.ant),d.ant,{criadoPor:'programa',fonte:'copia guardada en esta computadora'}); if(nm){ M.feito={texto:'“'+esc(d.ant)+'” volvió a '+esc(KD.lab(d.s))+'.'}; if(x.reload) await x.reload(d.k,d.s); } }
  else if(!d.ant){ if(await x.ask('Deshacer','<p>“'+esc(d.nm)+'” será borrado de '+esc(KD.lab(d.s))+', que estaba vacío.</p>','Borrar','bad')&&await x.apaga(d.k,d.s)) M.feito={texto:esc(KD.lab(d.s))+' quedó vacío de nuevo.'}; }
  else{ await x.tell('Deshacer','<p>El programa no tiene una copia de “'+esc(d.ant)+'”. Para volver, importa el archivo original en el slot '+esc(KD.lab(d.s))+'.</p>'); } reabre(); }
function liga(){ const on=(s,f)=>{ const e=q(s); if(e) e.onclick=()=>vai(f); };
  el.querySelectorAll('[data-bl]').forEach(b=>b.onclick=()=>{ M.bl=b.dataset.bl; M.passo='pedir'; M.res=M.mods=M.tom=null; tela(); });
  el.querySelectorAll('[data-modo]').forEach(b=>b.onclick=()=>{ M.modo=b.dataset.modo; tela(); });
  el.querySelectorAll('[data-modo2]').forEach(b=>b.onclick=()=>{ M.modo=b.dataset.modo2; M.passo='pedir'; if(M.item&&M.item.hlx&&M.modo==='descr') M.txt='Recrea este preset de Helix: '+M.item.hlx.blocos.join(', '); tela(); });
  const ip=q('#cbu')||q('#cbd'); if(ip){ ip.oninput=()=>{ M.txt=ip.value; }; if(ip.id==='cbu') ip.onkeydown=e=>{ if(e.key==='Enter'){ e.preventDefault(); const b=q('#cbb')||q('#cbi')||q('#cbs'); if(b) b.click(); } }; }
  const il=q('#cbl'); if(il) il.oninput=()=>{ M.link=il.value; };
  on('#cvb',()=>{ M.passo='bloco'; tela(); }); on('#cvp',()=>{ M.passo=M.zip&&M.passo==='conferir'?'zip':'pedir'; if(M.passo==='pedir') M.zip=null; tela(); });
  on('#cbe',async()=>{ await entra(); reabre(); }); on('#cbx',()=>{ x.ls.set('t3k',null); M.res=null; tela(); });
  on('#cbs',()=>abreSite(T.buscaSite(M.txt,M.bl)).then(()=>x.toast('Descarga el archivo en el sitio y arrástralo aquí.')));
  on('#cbb',async()=>{ if(!M.txt.trim()) return x.toast('Escribe qué buscar.',true); const a=await acesso(); if(!a) return entra(); M.mods=M.tom=null; M.res=await ocupado('Buscando en TONE3000…',()=>T.busca(fx,a,{texto:M.txt,bl:M.bl})); tela(); });
  el.querySelectorAll('[data-tom]').forEach(b=>b.onclick=()=>vai(()=>escolheTom(M.res.lista[b.dataset.tom]))); el.querySelectorAll('[data-ver]').forEach(b=>b.onclick=()=>vai(()=>abreSite(M.res.lista[b.dataset.ver].url)));
  el.querySelectorAll('[data-mod]').forEach(b=>b.onclick=()=>vai(()=>baixaMod(M.mods[b.dataset.mod])));
  el.querySelectorAll('[data-zi]').forEach(b=>b.onclick=()=>vai(async()=>{ const i=prepara(M.zip.itens[b.dataset.zi]); M.item=i; M.slot=null; blocoDo(i); M.passo='conferir'; if((i.destino==='nam'||i.destino==='ir')&&x.ligada()) await x.lerLista(i.destino); reabre(); }));
  on('#cbi',()=>{ const b=B(), t=(M.txt||'').trim(); if(!t) return x.toast('Escribe lo que quieres.',true); fecha(null); return x.efeito.abrir((M.modo==='nome'?'Recrea con nombre genérico el sonido de este pedal ('+b.nome+'): ':b.nome+': ')+t); });
  on('#cbt',()=>{ const t=(M.txt||'').trim(); if(!t) return x.toast('Escribe lo que quieres.',true); fecha(null); return x.timbre.abrir(t); });
  on('#cpm',()=>{ fecha(null); return x.timbre.abrir(''); });
  on('#cbq',()=>{ fecha(null); return x.esquema.abrir({bloco:M.bl}); });
  on('#cbk',async()=>{ const id=T.linkTom(M.link); if(!id) return x.toast('Ese enlace no es de un tono de TONE3000. De otro sitio, descarga el archivo y arrástralo en Archivo.',true); const a=await acesso(); if(!a){ await abreSite('https://www.tone3000.com/tones/'+id); return x.toast('Descarga la captura A2 Lite en el sitio y arrástrala en Archivo.'); } const t=await ocupado('Leyendo el tono…',()=>T.detalhe(fx,a,id)); M.modo='nome'; M.res={lista:[t]}; await escolheTom(t); });
  const z=q('#cbz'); if(z){ const pega=()=>vai(async()=>{ const [f]=await x.pick(''); await abreArquivo(f); }); z.onclick=pega; z.onkeydown=e=>{ if(e.key==='Enter'||e.key===' '){ e.preventDefault(); pega(); } };
    z.ondragover=e=>{ e.preventDefault(); z.classList.add('on'); }; z.ondragleave=()=>z.classList.remove('on'); z.ondrop=e=>{ e.preventDefault(); z.classList.remove('on'); const f=e.dataTransfer.files[0]; vai(()=>abreArquivo(f)); }; }
  const sl=q('#csl'); if(sl) sl.onchange=()=>{ M.slot=+sl.value; tela(); };
  on('#cpo',coloca); on('#cdz',desfaz); on('#cnv',()=>{ Object.assign(M,{passo:'bloco',item:null,zip:null,res:null,mods:null,tom:null,feito:null,slot:null}); tela(); }); }
async function abrir(continua){ M.fim=false; if(!continua&&M.passo==='feito') Object.assign(M,{passo:'bloco',feito:null,item:null,zip:null});
  await x.dlg({title:'Crear / Importar',html:'<div id="cri"></div>',buttons:[['Cerrar',null]],open:(bd,done)=>{ el=bd.querySelector('#cri'); fecha=done; tela(); }}); M.fim=true; el=null; }
return {abrir,M,abreBytes};
};
