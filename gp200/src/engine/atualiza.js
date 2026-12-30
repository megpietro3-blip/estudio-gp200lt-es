/* atualiza.js - avisa que saiu versao nova e troca o programa quando a pessoa clica. So no Windows: no Mac quem faz isso e o abridor.
   Ate a 2.16 o .exe so sabia trocar a tela: ficava antigo por baixo, sem as funcoes novas. r.exe e a versao do .exe; quem nao responde isso e um desses. */
(function(root){'use strict';
const menor=(a,b)=>{ const [x,y]=[a,b].map(v=>v.split('.').map(Number)); return x[0]-y[0]||x[1]-y[1]; };
root.GPUP={
  /** o: {ver, dlg, toast, leave, disconnect, post, esc, box} */
  start(o){
    const b=document.createElement('button'); b.id='b-up'; b.className='hidden pri'; o.box.prepend(b); let last=null;
    const rotulo=r=>r.nova?'Actualizar a '+r.nova:'Completar actualización';
    const look=async()=>{ let r; try{ r=await (await fetch('/api/update')).json(); }catch(e){ r={err:'sin respuesta'}; } last=r; r.velho=!!r.atual&&!r.exe; r.meio=r.velho||!!r.exe&&menor(r.exe,r.atual)<0;
      const up=!!r.nova||r.meio; b.classList.toggle('hidden',!up); if(up){ b.textContent=rotulo(r); b.title=r.nova?'Salió una versión nueva del programa':'La pantalla está actualizada, pero el archivo del programa sigue siendo antiguo'; } return r; };
    const baixar=async r=>{ if(await o.dlg({small:true,title:'Descarga el programa por última vez',html:'<p>Tu pantalla ya es nueva, pero el archivo del programa (.exe) sigue siendo antiguo. Por eso algunas funciones, como abrir plugins, están apagadas.</p><p>En la página que se abrirá, descarga el archivo de <b>Windows</b> de tu pedalera, cierra este programa y abre el archivo nuevo. Tus presets y ajustes se mantienen.</p><p class="mut">Después de eso, el botón de actualizar cambia el programa completo por sí solo.</p>',buttons:[['Ahora no',null],['Abrir la página',1,'pri']]})) o.post('/api/site').catch(()=>0); };
    b.onclick=async()=>{ const r=last; if(!r||!r.nova&&!r.meio) return; if(r.velho&&(!r.nova||!r.pode)) return baixar(r);
      const v=r.nova||r.atual; if(!await o.dlg({small:true,title:'Actualizar a la versión '+v,html:'<p>El programa descarga la versión nueva de nuestro GitHub, verifica el archivo y se abre de nuevo solo. Tus presets y ajustes quedan como están.</p><p class="mut">Esto actualiza el programa de la computadora. No toca el firmware de la pedalera.</p>',buttons:[['Ahora no',null],['Actualizar',1,'pri']]})||!await o.leave()) return;
      b.disabled=true; b.textContent='Descargando…'; let q={};
      if(!r.velho){ try{ q=await o.post('/api/programa'); }catch(e){ q={}; } if(q.ok){ b.textContent='Abriendo de nuevo…'; o.disconnect(); return; } }
      const err=q.err; if(r.nova&&r.pode){ try{ q=await o.post('/api/update'); }catch(e){ q={}; } if(q.ok){ o.disconnect(); location.reload(); return; } }
      b.disabled=false; b.textContent=rotulo(r); o.toast('No se actualizó: '+(err||q.err||'sin respuesta')+'. El programa sigue en la versión '+r.atual+'.',true); };
    fetch('/api/ok',{method:'POST',headers:{'X-Token':o.token||''}}).catch(()=>0);
    setTimeout(look,1500); return {look,button:b,baixar}; } };
})(self);
