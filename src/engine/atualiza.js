/* atualiza.js - avisa que saiu versao nova e troca o conteudo do programa quando a pessoa clica. So no Windows: no Mac quem faz isso e o abridor. */
(function(root){'use strict';
root.GPUP={
  /** o: {ver, dlg, toast, leave, disconnect, post, esc, box} */
  start(o){
    const b=document.createElement('button'); b.id='b-up'; b.className='hidden pri'; o.box.prepend(b); let last=null;
    const look=async()=>{ let r; try{ r=await (await fetch('/api/update')).json(); }catch(e){ r={err:'sin respuesta'}; } last=r; const up=!!r.nova; b.classList.toggle('hidden',!up); if(up){ b.textContent='Actualizar a '+r.nova; b.title='Salió una versión nueva del programa'; } return r; };
    b.onclick=async()=>{ const r=last; if(!r||!r.nova) return;
      if(!r.pode){ if(await o.dlg({small:true,title:'Versión '+r.nova,html:'<p>Esta versión cambió una parte del programa que no se puede reemplazar desde aquí. Descarga el archivo nuevo en la página del proyecto y úsalo en lugar de este.</p>',buttons:[['Ahora no',null],['Abrir la página',1,'pri']]})) o.post('/api/site').catch(()=>0); return; }
      if(!await o.dlg({small:true,title:'Actualizar a la versión '+r.nova,html:'<p>Estás en la '+o.esc(r.atual)+'. El programa descarga la versión nueva de nuestro GitHub, verifica el archivo y recarga la ventana. Tus presets y ajustes quedan como están.</p><p class="mut">Esto actualiza el programa de la computadora. No toca el firmware de la pedalera.</p>',buttons:[['Ahora no',null],['Actualizar',1,'pri']]})||!await o.leave()) return;
      b.disabled=true; b.textContent='Descargando…'; let q; try{ q=await o.post('/api/update'); }catch(e){ q={}; } if(q.ok){ o.disconnect(); location.reload(); return; }
      b.disabled=false; b.textContent='Actualizar a '+r.nova; o.toast('No se actualizó: '+(q.err||'sin respuesta')+'. El programa sigue en la versión '+r.atual+'.',true); };
    fetch('/api/ok',{method:'POST',headers:{'X-Token':o.token||''}}).catch(()=>0);
    setTimeout(look,1500); return {look,button:b}; } };
})(self);
