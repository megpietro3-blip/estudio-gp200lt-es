/* painel.js - cor da luz de cada chave e tela de palco, guardadas na propria pedaleira (mensagem 0x1003 versao 5). Igual nos dois programas. So medidor() mexe na tela.
   No programa uma cor e sempre: 0 = apagada, 1 a 7 = cor, 8 = a cor original. Cada pedaleira guarda do seu jeito (ver firmware/lt-painel e firmware/gp200-painel). */
(function(root,f){ if(typeof module==='object'&&module.exports) module.exports=f(); else root.PAINEL=f(); })(typeof self!=='undefined'?self:this,function(){
'use strict';
const TIPO=0x1003, V=5, FABRICA=8;
const NOMES=['Sin luz','Rojo','Verde','Amarillo','Azul','Magenta','Cian','Blanco','Color original'], TOM=['#151312','#ff3b30','#2fd158','#ffd60a','#3b82ff','#ff3bd4','#28e0e0','#ffffff',''];
/** gp: a GP-200 comum guarda 0 = original, 1 = apagada, 2 a 8 = cor. */
const MODELO={ lt:{n:4,vai:c=>c,vem:x=>x}, gp:{n:8,vai:c=>c===FABRICA?0:c+1,vem:x=>x?x-1:FABRICA} };
const M=k=>{ const m=MODELO[k]; if(!m) throw Error('pedalera desconocida'); return m; };
const ler=tag=>{ const v=new Uint8Array(16); v[0]=V; v[2]=tag; return v; };
function trocar(k,tag,cor){ const m=M(k); if(!Array.isArray(cor)||cor.length!==m.n||!cor.every(c=>Number.isInteger(c)&&c>=0&&c<=FABRICA)) throw Error('color no válido'); const v=ler(tag); v[1]=1; cor.forEach((c,i)=>{ v[4+i]=m.vai(c); }); return v; }
/** Resposta da pedaleira; undefined se nao for a deste pedido. */
function resposta(k,x,op,tag){ const m=M(k); if(x.length!==16||x[0]!==V||x[1]!==op||x[2]!==tag) return undefined; const cor=[...x.slice(4,4+m.n)].map(m.vem); return {st:x[3],cor:cor.every(c=>c>=0&&c<=FABRICA)?cor:null, palco:x[12]===1, tempo:k==='lt'&&x[9]===1}; }
/** Liga ou desliga a tela de palco (nome do preset e cena bem grandes na tela inicial). */
function palco(tag,liga){ const v=ler(tag); v[1]=2; v[12]=liga?1:0; return v; }
/** So na GP-200LT, firmware 2.18: tempo global, o BPM do tap vale em todos os presets. A resposta traz o estado no 10o byte. */
function tempo(tag,liga){ const v=ler(tag); v[1]=4; v[12]=liga?1:0; return v; }
/** Pergunta o pico do som desde a ultima vez (firmware 2.12). A pedaleira so mede enquanto alguem pergunta. */
const medir=tag=>{ const v=ler(tag); v[1]=3; return v; };
/** {e, l, r}: maior valor na entrada e nas duas saidas; 1 = limite. null = este firmware nao mede; undefined = nao e a resposta deste pedido. */
function pico(x,tag){ if(x.length!==16||x[0]!==V||x[1]!==3||x[2]!==tag) return undefined; if(x[3]) return null; const d=new DataView(Uint8Array.from(x).buffer), f=i=>{ const a=d.getFloat32(4+4*i,true); return a>=0&&a<1e6?a:a>=1e6?1e6:0; }; return {e:f(0),l:f(1),r:f(2)}; }
/** Medidor de entrada e saida no rodape. ouvindo() = pode perguntar agora. */
function medidor({ped,$,ls,ouvindo}){ const b=$('vu'), L=[['e','Entrada'],['s','Salida']]; let liga=ls.get('vu',1)!==0, cheio={e:0,s:0}, topo={e:[-99,0],s:[-99,0]};
  b.innerHTML=L.map(([k,n])=>'<span>'+n+'</span><i data-vu="'+k+'"><b></b><u></u></i><em data-vt="'+k+'"></em>').join('')+'<button id="vu-b"></button>'; const bt=$('vu-b'), q=(a,k)=>b.querySelector('['+a+'="'+k+'"]'), pct=v=>Math.max(0,Math.min(100,(v+60)/.6));
  function estado(){ b.classList.toggle('hidden',!ped.isLive||!ped.temMedidor); b.classList.toggle('para',!liga); bt.textContent=liga?'Parar':'Medir volumen'; bt.title='Muestra el volumen que entra de la guitarra y el que sale de la pedalera. Rojo = pasó del límite y distorsiona'; }
  function poe(m){ const t=Date.now(); for(const [k] of L){ const a=k==='e'?m.e:Math.max(m.l,m.r), v=a>0?20*Math.log10(a):-99; if(a>=.99) cheio[k]=t; if(v>=topo[k][0]||t-topo[k][1]>1500) topo[k]=[v,t]; const i=q('data-vu',k), r=t-cheio[k]<2000; i.classList.toggle('cheio',r); i.querySelector('b').style.width=pct(v)+'%'; i.querySelector('u').style.left=pct(topo[k][0])+'%'; q('data-vt',k).textContent=r?'Estourou':topo[k][0]<-60?'':topo[k][0].toFixed(0).replace('-','−')+' dB'; } }
  bt.onclick=()=>{ liga=!liga; ls.set('vu',liga?1:0); poe({e:0,l:0,r:0}); estado(); }; ped.on('pico',poe).on('state',estado); estado();
  setInterval(()=>{ if(liga&&ouvindo()) ped.medPoll(); },100); return {estado,poe}; }
/** O que pode sair do programa: leituras com tudo zerado, ou troca so com cores validas. */
function pode(k,v){ const m=M(k); if(v.length!==16||v[0]!==V||v[1]>4||v[3]||(v[1]===4&&k!=='lt')) return false; if(v[1]===2||v[1]===4) return v[12]<2&&v.every((c,i)=>i<3||i===12||!c); for(let i=4;i<16;i++) if(v[1]===1&&i<4+m.n?v[i]>FABRICA:v[i]) return false; return true; }
/** Tabela para a tela de ajustes. null = o firmware da pedaleira ainda nao tem isto. */
function html(cor,versao){ const t='<h4>Color de la luz de cada pulsador</h4>'; if(!cor) return t+'<p class="mut">Para elegir el color, instala nuestro firmware '+versao+' en la pedalera (botón <b>Firmware</b>).</p>';
  const L=NOMES.map((n,i)=>[i,n]), op=c=>L.map(([i,n])=>'<option value="'+i+'" '+(i===c?'selected':'')+'>'+n+'</option>').join('');
  return t+'<table>'+cor.map((c,i)=>'<tr><td>Pulsador '+(i+1)+'</td><td><i style="display:inline-block;width:14px;height:14px;border-radius:50%;margin-right:9px;vertical-align:-2px;border:1px solid #8a8178;background:'+(TOM[c]||'conic-gradient(#ff3b30,#ffd60a,#2fd158,#28e0e0,#3b82ff,#ff3bd4,#ff3b30)')+'"></i><select data-luz="'+i+'">'+op(c)+'</select></td></tr>').join('')+'<tr><td>Todas a la vez</td><td><select data-luz="t"><option value="" selected>Elegir…</option>'+L.map(([i,n])=>'<option value="'+i+'">'+n+'</option>').join('')+'</select></td></tr></table><p class="mut">La luz se enciende en el color elegido cuando la función del pulsador está activa. “Sin luz” deja el pulsador siempre apagado.</p>'; }
const htmlPalco=(liga,versao)=>'<h4>Pantalla de escenario</h4><p class="mut">Cambia la pantalla inicial de la pedalera por el número, el nombre del preset y la escena, bien grandes, para leer de pie en el escenario. Queda guardada en la pedalera.</p>'+(liga===null?'<p class="mut">Para usarla, instala nuestro firmware '+versao+' en la pedalera (botón <b>Firmware</b>).</p>':'<div class="row"><label>Pantalla de escenario</label><select data-palco="1"><option value="0">Desactivada</option><option value="1"'+(liga?' selected':'')+'>Activada</option></select></div>');
const htmlTempo=(liga,versao)=>'<h4>Tiempo global</h4><p class="mut">Encendido, el BPM que marques con el tap, la perilla o aquí en el programa sigue valiendo cuando cambias de preset. El delay sincronizado lo acompaña. Apagado, cada preset usa el tempo guardado en él. Queda guardado en la pedalera.</p>'+(liga===null?'<p class="mut">Para usarla, instala nuestro firmware '+versao+' en la pedalera (botón <b>Firmware</b>).</p>':'<div class="row"><label>Tiempo global</label><select data-tempo="1"><option value="0">Apagado</option><option value="1"'+(liga?' selected':'')+'>Encendido</option></select></div>');
return {TIPO,FABRICA,NOMES,medir,pico,medidor,ler,trocar,resposta,pode,html,palco,htmlPalco,tempo,htmlTempo,quantas:k=>M(k).n};
});
