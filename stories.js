
/* BYAN_BZ Stories v1 — owner-only editor, public story viewer */
(function(){
'use strict';
var ctx,db,rows=[],active=[],index=-1,layer=null,timer=null,audio=null,photoPreview=null,locked=false,working=false;
var bucket='byan-stories', signed=new Map(), loadEpoch=0, refreshTimer=null, archiveOpen=false, groups=[], collections=[];
var filters={
 original:{label:'Natural',css:'none'},
 cinematico:{label:'Cine',css:'contrast(1.24) saturate(.86) brightness(.83)'},
 vintage:{label:'Vintage',css:'sepia(.45) saturate(.78) contrast(.98)'},
 noir:{label:'B&N',css:'grayscale(1) contrast(1.28)'},
 calido:{label:'Cálido',css:'sepia(.22) saturate(1.25) brightness(1.05)'},
 frio:{label:'Frío',css:'hue-rotate(15deg) saturate(.84) contrast(1.07)'},
 lila:{label:'Violeta',css:'hue-rotate(24deg) saturate(1.36) contrast(1.07)'},
 dreamy:{label:'Dreamy',css:'brightness(1.09) saturate(.78) contrast(.84)'}
};
function el(sel,base){return (base||document).querySelector(sel)}
function esc(v){return String(v==null?'':v).replace(/[&<>"']/g,function(ch){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]})}
function isAdmin(){return !!(ctx&&ctx.getIsAdmin&&ctx.getIsAdmin())}
function cssFilter(v){return (filters[v]||filters.original).css}
function mediaURL(path){if(!path||!/^[a-zA-Z0-9_./-]{1,300}$/.test(path))return '';return signed.get(path)||''}
function showMsg(message){var e=el('#story-message');if(e)e.textContent=message}
function labelDate(s){if(s.pinned)return 'Destacada';var mins=Math.max(0,Math.round((Date.now()-Date.parse(s.created_at))/60000));return mins<60?String(mins)+' min':String(Math.floor(mins/60))+' h'}
function validActive(s){return !!s.pinned||Date.parse(s.expires_at)>Date.now()}
function collectionKey(s){return s.collection_id||'legacy:'+((s.collection_name||'Destacadas').trim()||'Destacadas')}
async function prepareMedia(paths){
 var wanted=[...new Set(paths.filter(Boolean))];if(!wanted.length)return;
 var out=await db.storage.from(bucket).createSignedUrls(wanted,900);
 if(out.error)throw Error(out.error.message);
 (out.data||[]).forEach(function(x){if(x.signedUrl)signed.set(x.path,x.signedUrl)});
}
function thumbMedia(s){var url=esc(mediaURL(s.image_path));return s.media_type==='video'?'<video muted playsinline preload="metadata" src="'+url+'#t=0.1"></video>':'<img loading="lazy" src="'+url+'" alt="'+esc(s.title||'Historia')+'">'}
function tile(s,i){return '<button class="story-thumb" type="button" data-story-index="'+i+'"><span class="story-ring">'+thumbMedia(s)+'</span><span class="story-bubble-name">'+esc(s.title||'Mi historia')+'</span><span class="story-bubble-time">'+esc(labelDate(s))+(s.media_type==='video'?' · ▶':'')+'</span></button>'}
var recent=[],archived=[],bulkWorking=false,bulkCropURLs=[];
function draw(){
 var strip=el('#story-strip');if(!strip)return;
 recent=rows.filter(function(s){return Date.parse(s.expires_at)>Date.now()}).sort(function(a,b){return Date.parse(b.created_at)-Date.parse(a.created_at)});
 archived=isAdmin()?rows.filter(function(s){return !validActive(s)}):[];
 var map=new Map();collections.forEach(function(c){map.set(c.id,{id:c.id,name:c.name,cover_path:c.cover_path,items:[]})});
 rows.filter(function(s){return s.pinned}).forEach(function(s){var k=collectionKey(s);if(!map.has(k))map.set(k,{id:null,name:(s.collection_name||'Destacadas').trim()||'Destacadas',cover_path:null,items:[]});map.get(k).items.push(s)});
 groups=[...map.values()].filter(function(g){return g.items.length||isAdmin()}).map(function(g){g.items.sort(function(a,b){return Date.parse(a.created_at)-Date.parse(b.created_at)});g.cover=g.items.find(function(s){return s.collection_cover})||g.items[g.items.length-1];return g});
 strip.innerHTML=recent.length?recent.map(tile).join(''):'<div class="story-empty">No hay historias de las últimas 24 horas.</div>';
 var section=el('#story-collections');section.innerHTML=(isAdmin()?'<button class="story-collection collection-create" data-new-collection type="button"><span class="collection-cover collection-placeholder">＋</span><strong>Crear colección</strong><small>Nueva carpeta</small></button>':'')+groups.map(function(g,i){var cover=g.cover_path?'<img loading="lazy" src="'+esc(mediaURL(g.cover_path))+'" alt="">':g.cover?thumbMedia(g.cover):'<span class="collection-placeholder">✦</span>';return '<div class="collection-item"><button class="story-collection" data-collection="'+i+'" type="button"><span class="collection-cover">'+cover+'</span><strong>'+esc(g.name)+'</strong><small>'+g.items.length+' historias</small></button>'+(isAdmin()&&g.id?'<button class="collection-edit" data-edit-collection="'+i+'" type="button" aria-label="Editar '+esc(g.name)+'">✎ Editar</button>':'')+'</div>'}).join('')+(!groups.length&&!isAdmin()?'<p class="story-note">Todavía no hay colecciones destacadas.</p>':'');
 var arch=el('#story-archive');arch.hidden=!isAdmin();el('#story-archive-toggle').textContent=(archiveOpen?'Cerrar archivo':'Archivo privado')+' · '+archived.length;
 el('#story-archive-list').hidden=!archiveOpen||!isAdmin();el('#story-archive-list').innerHTML=archiveOpen&&isAdmin()?(archived.length?archived.map(function(s,i){return '<button class="story-archive-item" data-archive-index="'+i+'">'+thumbMedia(s)+'<span>'+esc(s.title||'Historia')+'<small>'+new Date(s.created_at).toLocaleDateString()+'</small></span></button>'}).join(''):'<p class="story-note">No hay historias vencidas.</p>'):'';
 var clean=el('#story-clean-btn');if(clean)clean.hidden=!isAdmin()||!archived.length;
 var add=el('#story-new-btn');if(add)add.hidden=!isAdmin();var bulk=el('#story-bulk-tools');if(bulk)bulk.hidden=!isAdmin();
}
async function load(){
 if(!db)return;var epoch=++loadEpoch, owner=isAdmin();
 var result=await Promise.all([db.from('stories').select('*').order('created_at',{ascending:false}).limit(1000),db.from('story_collections').select('id,name,cover_path,created_at').order('created_at',{ascending:true})]);var out=result[0],folders=result[1];
 if(epoch!==loadEpoch)return;
 if(out.error||folders.error){showMsg('No se pudieron cargar las historias: '+(out.error||folders.error).message);return}
 var next=out.data||[];if(!owner)next=next.filter(validActive);
 try{await prepareMedia(next.flatMap(function(s){return [s.image_path,s.music_path]}).concat((folders.data||[]).map(function(c){return c.cover_path})))}catch(e){showMsg('No se pudo cargar el contenido multimedia: '+e.message);return}
 if(epoch!==loadEpoch)return;rows=next;collections=folders.data||[];draw();showMsg(''); var news=next.filter(function(s){return Date.parse(s.expires_at)>Date.now()}).sort(function(a,b){return Date.parse(b.created_at)-Date.parse(a.created_at)});window.dispatchEvent(new CustomEvent('byan-story-news',{detail:{count:news.length,latest:news[0]?.created_at||''}}));
 clearTimeout(refreshTimer);refreshTimer=setTimeout(load,240000);
}
function stopPlayback(){
 if(timer){clearTimeout(timer);timer=null}
 if(audio){audio.pause();audio.src='';audio=null}var video=layer&&el('#story-main-video',layer);if(video){video.pause();video.removeAttribute('src');video.load()}
}
function removeLayer(){
 bulkCropURLs.forEach(function(u){URL.revokeObjectURL(u)});bulkCropURLs=[];
 if(window.BYAN_STORY_STUDIO)window.BYAN_STORY_STUDIO.cleanup();
 stopPlayback();
 if(photoPreview){URL.revokeObjectURL(photoPreview);photoPreview=null}
 if(layer){layer.remove();layer=null}
 document.body.style.overflow='';
 index=-1;
}
function mount(className,markup){
 removeLayer();
 layer=document.createElement('div');layer.className='story-layer';layer.setAttribute('role','dialog');layer.setAttribute('aria-modal','true');layer.setAttribute('aria-label',className==='viewer'?'Ver story':'Crear story');layer.innerHTML=markup;document.body.appendChild(layer);document.body.style.overflow='hidden';
 layer.addEventListener('click',function(e){if(e.target===layer&&!bulkWorking)removeLayer()});
}
function viewerMarkup(){
 return '<div class="story-dialog story-viewer" id="story-viewer">'
 +'<div class="story-backdrop"><img class="story-photo" id="story-main-photo" alt="Story de BYAN_BZ"><video class="story-photo" id="story-main-video" playsinline preload="metadata" hidden></video><div class="story-shade"></div></div>'
 +'<div class="story-lyrics karaoke" id="story-view-lyrics" aria-live="off"></div><div class="story-textoverlay bottom" id="story-view-caption"></div><div class="story-emoji" id="story-view-emoji"></div>'
 +'<div class="story-vtop"><div class="story-bars" id="story-bars"></div><div class="story-vheader"><div class="story-avatar">BZ</div><div><strong>BYAN_BZ</strong><small id="story-view-time"></small></div><div class="spacer"></div><button type="button" class="story-icon-btn" id="story-mute" title="Silenciar música" aria-label="Silenciar música">♫</button><button type="button" class="story-icon-btn" id="story-close" aria-label="Cerrar">×</button></div></div>'
 +'<div class="story-controls"><button type="button" class="story-tap" id="story-prev" aria-label="Story anterior"></button><button type="button" class="story-tap" id="story-next" aria-label="Siguiente story"></button></div>'
 +'<div class="story-license-credit" id="story-credit"></div><div class="story-vfooter"><div class="story-sound-label" id="story-song"></div><div class="story-admin-actions" id="story-admin-actions"></div></div>'
 +'</div>';
}
function openViewer(i,list){
 active=list||recent;if(!active.length)return;
 mount('viewer',viewerMarkup());
 el('#story-close').onclick=removeLayer;
 el('#story-prev').onclick=function(){showStory(index-1)};
 el('#story-next').onclick=function(){showStory(index+1)};
 el('#story-mute').onclick=function(){if(!audio){var v=el('#story-main-video');if(v&&!v.hidden){v.muted=!v.muted;el('#story-mute').textContent=v.muted?'♪':'♫'}return}if(audio.paused){audio.muted=false;audio.play().then(function(){el('#story-mute').textContent='♫'}).catch(function(){el('#story-song').textContent='No se pudo reproducir esta canción.'});return}audio.muted=!audio.muted;el('#story-mute').textContent=audio.muted?'♪':'♫'};
 var startX=0;layer.addEventListener('touchstart',function(e){startX=e.touches[0].clientX},{passive:true});
 layer.addEventListener('touchend',function(e){var dx=e.changedTouches[0].clientX-startX;if(Math.abs(dx)>70)showStory(index+(dx<0?1:-1))},{passive:true});
 showStory(i);
}

function parseStoryLyrics(raw){
 return String(raw||'').split(/\r?\n/).map(function(line){
  var m=line.match(/^\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]\s*(.{0,200})$/);
  if(!m||Number(m[2])>59||!m[4].trim())return null;
  return {time:Number(m[1])*60+Number(m[2])+(m[3]?Number(m[3].padEnd(3,'0'))/1000:0),text:m[4].trim()};
 }).filter(Boolean).sort(function(a,b){return a.time-b.time}).slice(0,140);
}

function showStory(i){
 if(!layer)return;
 if(i<0){showStory(0);return}
 if(i>=active.length){removeLayer();return}
 stopPlayback();index=i;var s=active[i];
 var seconds=Math.min(3600,Math.max(5,Number(s.duration_seconds||8)));
 el('#story-bars').innerHTML=active.map(function(v,j){return '<span class="'+(j<i?'done':j===i?'playing':'')+'" style="--story-duration:'+seconds+'s"><i></i></span>'}).join('');
 var isVideo=s.media_type==='video',img=el('#story-main-photo'),vid=el('#story-main-video');img.hidden=isVideo;vid.hidden=!isVideo;var p=isVideo?vid:img;
 p.src=mediaURL(s.image_path);if(isVideo){vid.muted=!!(s.music_path||s.music_track_id||s.music_external_url);vid.play().catch(function(){vid.muted=true;vid.play().catch(function(){})});vid.onended=function(){if(index===i)showStory(i+1)}}
 p.style.filter=cssFilter(s.image_filter);
 p.style.objectFit=s.photo_fit==='contain'?'contain':'cover';
 p.style.objectPosition=(Number(s.photo_x==null?50:s.photo_x)||0)+'% '+(Number(s.photo_y==null?50:s.photo_y)||0)+'%';
 p.style.transform='scale('+Math.min(3,Math.max(1,Number(s.photo_zoom)||1))+')';p.style.transformOrigin=p.style.objectPosition;
 el('#story-view-time').textContent=(s.title||'Mi story')+' · '+labelDate(s);
 var c=el('#story-view-caption');c.textContent=s.caption||'';c.style.color=s.caption_color||'#fff';c.className='story-textoverlay '+(s.caption_position||'bottom');
 el('#story-view-emoji').textContent=s.emoji||'';
 var lyricBox=el('#story-view-lyrics');
 var lyricLines=s.lyrics_enabled?parseStoryLyrics(s.lyrics_lrc):[];
 lyricBox.className='story-lyrics '+(['karaoke','clean','glass'].includes(s.lyrics_style)?s.lyrics_style:'karaoke');
 lyricBox.style.display=lyricLines.length?'block':'none';
 function paintLyric(at){if(!lyricLines.length)return;
   var line=lyricLines.filter(function(x){return x.time<=at}).pop();
   lyricBox.textContent=line?line.text:'';
 }
 paintLyric(s.music_mode==='full'?0:Number(s.music_start_sec)||0);
 el('#story-song').textContent=s.music_title?'♫ '+s.music_title+(s.music_artist?' — '+s.music_artist:'')+(s.music_source==='audius'?' · Audius':''):'BYAN_BZ · Digital Hub';
 el('#story-mute').style.display=(s.music_path||s.music_source==='audius'&&s.music_track_id||s.music_source==='openverse'&&s.music_external_url)?'grid':'none';
 var credit=el('#story-credit');credit.replaceChildren();
 if(s.music_source==='openverse'){
   credit.style.display='block';
   var creditText=document.createElement('span');creditText.textContent='♫ '+(s.music_attribution||s.music_artist+' — '+s.music_title)+' ('+String(s.music_license||'CC').toUpperCase()+')';credit.appendChild(creditText);
   try{var origin=new URL(s.music_origin||'');if(origin.protocol==='https:'){var anchor=document.createElement('a');anchor.href=origin.href;anchor.target='_blank';anchor.rel='noopener noreferrer';anchor.textContent=' · Fuente ↗';credit.appendChild(anchor)}}catch(err){}
   try{var licenseUrl=new URL(s.music_license_url||'');if(licenseUrl.protocol==='https:'){var licenseLink=document.createElement('a');licenseLink.href=licenseUrl.href;licenseLink.target='_blank';licenseLink.rel='noopener noreferrer';licenseLink.textContent=' · Licencia ↗';credit.appendChild(licenseLink)}}catch(err){}
 }else{credit.style.display='none'}
 var controls=el('#story-admin-actions');
 controls.innerHTML=isAdmin()?'<button type="button" id="story-edit">✎ Editar</button><button type="button" id="story-highlight">'+(s.pinned?'☆ Quitar destacada':'★ Destacar')+'</button><button type="button" id="story-folder">Carpeta</button>'+(s.pinned?'<button type="button" id="story-cover">Usar de portada</button>':'')+'<button type="button" id="story-delete">Eliminar</button>':'';
 if(isAdmin()){
   el('#story-edit').onclick=function(){openComposer(s)};
   el('#story-delete').onclick=function(){deleteStory(s)};
   el('#story-highlight').onclick=function(){togglePinned(s)};el('#story-folder').onclick=function(){chooseCollection(s)};if(s.pinned)el('#story-cover').onclick=function(){setCover(s)};
 }
 var audioSrc='';
 if(s.music_source==='audius'&&s.music_track_id&&/^[A-Za-z0-9_-]{2,100}$/.test(s.music_track_id))
   audioSrc='https://api.audius.co/v1/tracks/'+encodeURIComponent(s.music_track_id)+'/stream?app_name=BYAN_BZ_Digital_Hub';
 else if(s.music_source==='openverse'&&s.music_external_url){try{var audioURL=new URL(s.music_external_url);if(audioURL.protocol==='https:'&&audioURL.href.length<=1200)audioSrc=audioURL.href}catch(err){}}
 else if(s.music_path)audioSrc=mediaURL(s.music_path);
 if(audioSrc){
   var current=new Audio(audioSrc);audio=current;
   current.preload='metadata';current.loop=s.music_mode!=='full';
   current.addEventListener('loadedmetadata',function(){
     if(audio!==current)return;
     var start=s.music_mode==='full'?0:Number(s.music_start_sec)||0;
     try{current.currentTime=Math.min(start,Math.max(0,current.duration-.3))}catch(err){}
   },{once:true});
   current.addEventListener('timeupdate',function(){if(audio===current&&index===i)paintLyric(current.currentTime)});
   current.addEventListener('ended',function(){if(s.music_mode==='full'&&audio===current&&index===i)showStory(i+1)});
   current.addEventListener('error',function(){
     if(audio!==current)return;
     el('#story-song').textContent='La canción no está disponible. Puedes pasar a la siguiente story.';
     if(s.music_mode==='full'){clearTimeout(timer);timer=setTimeout(function(){showStory(i+1)},8000)}
   },{once:true});
   current.play().catch(function(){if(audio===current)el('#story-mute').textContent='▶'});
 }
 timer=setTimeout(function(){if(layer&&index===i)showStory(i+1)},seconds*1000);
}
function collectionOptions(current){return collections.map(function(c){return '<option value="'+esc(c.id)+'"'+(c.id===current?' selected':'')+'>'+esc(c.name)+'</option>'}).join('')}
function chooseCollection(s){
 if(!isAdmin())return;
 mount('compose','<div class="story-dialog collection-manager"><h2>Guardar en colección</h2><p>Elegí exactamente dónde querés guardar esta historia.</p><label>Colección<select id="collection-pick"><option value="">Seleccioná una carpeta</option>'+collectionOptions(s.collection_id)+'</select></label><div class="collection-buttons"><button class="story-button primary" id="collection-assign">Guardar</button><button class="story-button" id="collection-new-inline">＋ Nueva colección</button><button class="story-button" id="collection-cancel">Cancelar</button></div><p class="story-error" id="collection-error"></p></div>');
 el('#collection-cancel').onclick=removeLayer;el('#collection-new-inline').onclick=function(){openCollectionEditor(null,s)};
 el('#collection-assign').onclick=async function(){if(!isAdmin())return;var c=collections.find(function(x){return x.id===el('#collection-pick').value});if(!c){el('#collection-error').textContent='Elegí una colección.';return}this.disabled=true;var out=await db.from('stories').update({pinned:true,collection_id:c.id,collection_name:c.name,collection_cover:false}).eq('id',s.id).select('id');if(out.error||!out.data.length){el('#collection-error').textContent=out.error?out.error.message:'Sin permiso';this.disabled=false;return}removeLayer();await load()};
}
var deletingCollection=false;
async function deleteCollection(g,btn,err,save){
 if(!isAdmin()||!g||!g.id||deletingCollection||btn.disabled)return;
 if(!confirm('¿Eliminar la colección «'+g.name+'»? Se conservarán todas sus historias. Las vencidas pasarán al archivo privado y las recientes dejarán de estar destacadas.'))return;
 deletingCollection=true;btn.disabled=true;if(save)save.disabled=true;
 if(err)err.textContent='Eliminando colección…';else showMsg('Eliminando colección…');
 try{
  var out=await db.rpc('delete_story_collection',{p_collection_id:g.id});if(out.error)throw Error(out.error.message);
  var cover=out.data&&out.data.cover_path;
  if(cover&&/^covers\/[a-f0-9-]+\.(webp|jpg|png|avif)$/.test(cover)){try{var removed=await db.storage.from(bucket).remove([cover]);if(removed.error)console.warn('Portada pendiente de limpieza',removed.error)}catch(e){console.warn('Portada pendiente de limpieza',e)}signed.delete(cover)}
  if(err)removeLayer();await load();showMsg('Colección eliminada. Sus historias se conservaron.');
 }catch(e){if(err)err.textContent='No se pudo eliminar: '+e.message;else showMsg('No se pudo eliminar: '+e.message)}
 finally{deletingCollection=false;btn.disabled=false;if(save)save.disabled=false}
}
function openCollectionEditor(g,initial){
 if(!isAdmin())return;
 var current=g&&g.id,selected=new Set(rows.filter(function(s){return current&&s.pinned&&s.collection_id===current}).map(function(s){return s.id}));if(initial)selected.add(initial.id);
 var cover=g&&g.cover_path?mediaURL(g.cover_path):g&&g.cover&&g.cover.media_type!=='video'?mediaURL(g.cover.image_path):'';
 mount('compose','<div class="story-dialog collection-manager"><div class="collection-heading"><div><div class="story-group-title">COLECCIONES DESTACADAS</div><h2>'+(g?'Editar colección':'Crear colección')+'</h2></div><button class="story-icon-btn" id="collection-close" aria-label="Cerrar">×</button></div><label>Nombre de la colección<input id="collection-name" maxlength="72" placeholder="Ej. Nosotros" value="'+esc(g?g.name:'')+'"></label><div class="collection-profile"><span class="collection-cover" id="collection-preview">'+(cover?'<img src="'+esc(cover)+'" alt="Portada">':'<span class="collection-placeholder">✦</span>')+'</span><label>Portada (foto o fotograma de video)<input id="collection-file" type="file" accept="image/jpeg,image/png,image/webp,image/avif,video/mp4,video/webm"></label></div><h3>Elegí las historias</h3>'+(current?'<button type="button" class="story-button primary" id="collection-add-story">＋ Subir historia a esta colección</button> <button type="button" class="story-button" id="collection-bulk-upload">＋ Subir varios videos</button>':'')+'<p>Marcá las que querés guardar. Si están en otra carpeta, se moverán a esta. Quitar una historia de la colección no la elimina.</p><div class="collection-story-picker">'+(rows.length?rows.map(function(s){var other=collections.find(function(c){return c.id===s.collection_id});return '<label class="collection-story-option"><input type="checkbox" value="'+esc(s.id)+'"'+(selected.has(s.id)?' checked':'')+'>'+thumbMedia(s)+'<span>'+esc(s.title||'Mi historia')+'<small>'+esc(s.pinned?(other?other.name:'Destacada'):new Date(s.created_at).toLocaleDateString())+'</small></span></label>'}).join(''):'<p>Podés añadir historias después.</p>')+'</div><div class="collection-buttons"><button class="story-button primary" id="collection-save">Guardar colección</button><button class="story-button" id="collection-cancel">Cancelar</button>'+(current?'<button type="button" class="story-button collection-delete" id="collection-delete" style="color:#ffadb5;border:1px solid #f5657580;background:#f5657514">Eliminar colección</button>':'')+'</div><p class="story-error" id="collection-error" aria-live="polite"></p></div>');
 el('#collection-close').onclick=el('#collection-cancel').onclick=removeLayer;
 var addStory=el('#collection-add-story');if(addStory)addStory.onclick=function(){openComposer(null,current)};var bulkAdd=el('#collection-bulk-upload');if(bulkAdd)bulkAdd.onclick=function(){openBulkUpload(current)};
 var del=el('#collection-delete');
 if(del)del.onclick=function(){if(!el('#collection-save').disabled)deleteCollection(g,del,el('#collection-error'),el('#collection-save'))};
 el('#collection-file').onchange=function(){if(photoPreview)URL.revokeObjectURL(photoPreview);photoPreview=null;var f=this.files[0],p=el('#collection-preview');if(!f){p.innerHTML=cover?'<img alt="Portada" src="'+esc(cover)+'">':'<span class="collection-placeholder">✦</span>';return}photoPreview=URL.createObjectURL(f);p.innerHTML=/^video\/(mp4|webm)$/.test(f.type)?'<video muted playsinline preload="metadata" style="width:100%;height:100%;object-fit:cover" src="'+esc(photoPreview)+'#t=0.1"></video>':'<img alt="Vista previa" src="'+esc(photoPreview)+'">';};
 el('#collection-save').onclick=async function(){
  if(!isAdmin()||this.disabled||(del&&del.disabled))return;var btn=this,err=el('#collection-error'),name=el('#collection-name').value.trim();if(!name){err.textContent='Escribí un nombre.';return}
  var ids=[...layer.querySelectorAll('.collection-story-option input:checked')].map(function(x){return x.value}),file=el('#collection-file').files[0],path=null,id=current,collectionSaved=false;btn.disabled=true;err.textContent='Guardando…';
  try{
   if(file){var blob=await collectionCoverBlob(file),ext=({'image/webp':'webp','image/jpeg':'jpg','image/png':'png','image/avif':'avif'})[blob.type];if(!ext)throw Error('Formato de portada no compatible');path=await uploadFile('covers/'+crypto.randomUUID()+'.'+ext,blob)}
   var payload={name:name};if(path)payload.cover_path=path;
   var out=id?await db.from('story_collections').update(payload).eq('id',id).select('id').single():await db.from('story_collections').insert(payload).select('id').single();if(out.error)throw Error(out.error.message);id=out.data.id;collectionSaved=true;
   var remove=rows.filter(function(s){return s.collection_id===id&&s.pinned&&!ids.includes(s.id)}).map(function(s){return s.id});
   if(ids.length){var add=await db.from('stories').update({pinned:true,collection_id:id,collection_name:name}).in('id',ids).select('id');if(add.error||add.data.length!==ids.length)throw Error(add.error?add.error.message:'No se pudieron guardar todas las historias')}
   if(remove.length){var un=await db.from('stories').update({pinned:false,collection_id:null,collection_name:'',collection_cover:false}).in('id',remove).select('id');if(un.error||un.data.length!==remove.length)throw Error(un.error?un.error.message:'No se pudieron quitar todas las historias')}
   if(path&&g&&g.cover_path&&g.cover_path!==path)await db.storage.from(bucket).remove([g.cover_path]);
   removeLayer();await load();
  }catch(e){if(path&&!collectionSaved)await db.storage.from(bucket).remove([path]);err.textContent=(collectionSaved?'Colección guardada; revisá la selección de historias: ':'No se pudo guardar: ')+e.message;btn.disabled=false;if(collectionSaved){current=id;await load()}}
 };
}
async function setCover(s){
 if(!isAdmin())return;stopPlayback();var ids=rows.filter(function(x){return x.pinned&&collectionKey(x)===collectionKey(s)}).map(function(x){return x.id});
 var c=collections.find(function(x){return x.id===s.collection_id});
 var out=await db.from('stories').update({collection_cover:false}).in('id',ids);
 if(!out.error)out=await db.from('stories').update({collection_cover:true}).eq('id',s.id);
 if(!out.error&&c&&c.cover_path){out=await db.from('story_collections').update({cover_path:null}).eq('id',c.id);if(!out.error)await db.storage.from(bucket).remove([c.cover_path])}
 if(out.error)alert(out.error.message);removeLayer();await load();
}
async function togglePinned(s){
 if(!isAdmin())return;if(!s.pinned){chooseCollection(s);return}
 var out=await db.from('stories').update({pinned:false,collection_id:null,collection_name:'',collection_cover:false}).eq('id',s.id);
 if(out.error){alert('No se pudo cambiar: '+out.error.message);return}removeLayer();await load();
}
function bulkVideoDuration(file){return new Promise(function(resolve,reject){var v=document.createElement('video'),u=URL.createObjectURL(file),done=false,timer=setTimeout(function(){finish(Error('No se pudo leer la duración del video.'))},12000);function finish(error){if(done)return;done=true;clearTimeout(timer);var d=v.duration;v.removeAttribute('src');v.load();URL.revokeObjectURL(u);if(error)reject(error);else resolve(d)}v.preload='metadata';v.onloadedmetadata=function(){if(!Number.isFinite(v.duration)||v.duration<=0)finish(Error('Duración inválida.'));else finish()};v.onerror=function(){finish(Error('Formato de video no reproducible.'))};v.src=u})}
function openBulkUpload(collectionId){
 if(!isAdmin()||bulkWorking)return;
 mount('compose','<div class="story-dialog collection-manager"><h2>Subir varias historias</h2><p>Seleccioná varios videos MP4 o WebM (hasta 20 MB cada uno), o fotografías. Cada archivo se publicará como una historia independiente, sin añadir música externa.</p><label>Archivos<input type="file" id="bulk-files" multiple accept="video/mp4,video/webm,image/jpeg,image/png,image/webp,image/avif"></label><label>Guardar en colección<select id="bulk-folder"><option value="">Solo 24 horas</option>'+collectionOptions(collectionId)+'</select></label><div id="bulk-file-list" class="bulk-list"></div><div class="bulk-actions"><button type="button" class="story-button primary" id="bulk-publish" disabled>Publicar</button><button type="button" class="story-button" id="bulk-cancel">Cerrar</button></div><p id="bulk-status" class="bulk-progress" role="status" aria-live="polite"></p></div>');
 var input=el('#bulk-files'),folder=el('#bulk-folder'),list=el('#bulk-file-list'),status=el('#bulk-status'),publish=el('#bulk-publish'),cancel=el('#bulk-cancel'),queue=[],crops=new Map();
 function paint(){bulkCropURLs.forEach(function(u){URL.revokeObjectURL(u)});bulkCropURLs=[];list.replaceChildren();queue.forEach(function(f){var c=crops.get(f)||{fit:'cover',x:50,y:50,zoom:1};crops.set(f,c);var item=document.createElement('details'),summary=document.createElement('summary');summary.textContent=f.name+' · '+(f.size/1048576).toFixed(1)+' MB · Recortar';item.append(summary);var wrap=document.createElement('div');wrap.innerHTML='<div style="width:min(100%,160px);aspect-ratio:9/16;position:relative;overflow:hidden;margin:10px auto;background:#080a12;border:1px solid #ffffff33;border-radius:9px;touch-action:none"></div><label>Encuadre <select><option value="cover">Llenar</option><option value="contain">Completo</option></select></label><label>Zoom<input type="range" min="1" max="3" step=".05"></label><label>Horizontal<input type="range" min="0" max="100"></label><label>Vertical<input type="range" min="0" max="100"></label>';item.append(wrap);list.append(item);var frame=wrap.firstElementChild,media=document.createElement(f.type.startsWith('video/')?'video':'img'),u=URL.createObjectURL(f);bulkCropURLs.push(u);if(media.tagName==='VIDEO'){media.muted=true;media.playsInline=true;media.preload='metadata'}media.src=u;frame.append(media);var select=wrap.querySelector('select'),ranges=wrap.querySelectorAll('input');function render(){media.style.cssText='width:100%;height:100%;position:absolute;inset:0;object-fit:'+c.fit+';object-position:'+c.x+'% '+c.y+'%;transform-origin:'+c.x+'% '+c.y+'%;transform:scale('+c.zoom+')';select.value=c.fit;ranges[0].value=c.zoom;ranges[1].value=c.x;ranges[2].value=c.y}select.onchange=function(){c.fit=select.value;render()};['zoom','x','y'].forEach(function(k,i){ranges[i].oninput=function(){c[k]=Number(ranges[i].value);render()}});var drag=null;frame.onpointerdown=function(e){drag={x:e.clientX,y:e.clientY,cx:c.x,cy:c.y};frame.setPointerCapture(e.pointerId)};frame.onpointermove=function(e){if(!drag||bulkWorking)return;c.x=Math.max(0,Math.min(100,drag.cx-(e.clientX-drag.x)*100/frame.clientWidth));c.y=Math.max(0,Math.min(100,drag.cy-(e.clientY-drag.y)*100/frame.clientHeight));render()};frame.onpointerup=frame.onpointercancel=function(){drag=null};render()});publish.disabled=!queue.length||bulkWorking;publish.textContent='Publicar '+queue.length+' historias'}
 input.onchange=function(){queue=Array.from(input.files);crops.clear();status.textContent='';paint()};cancel.onclick=function(){if(!bulkWorking)removeLayer()};
 publish.onclick=async function(){if(!isAdmin()||bulkWorking||!queue.length)return;bulkWorking=true;input.disabled=folder.disabled=publish.disabled=cancel.disabled=true;list.querySelectorAll('input,select').forEach(function(e){e.disabled=true});var chosen=collections.find(function(c){return c.id===folder.value}),pending=queue.slice(),failed=[],messages=[],success=0;try{for(var i=0;i<pending.length;i++){if(!isAdmin()){failed.push.apply(failed,pending.slice(i));messages.push('Sesión cerrada.');break}var f=pending[i],path=null,committed=false;status.textContent='Procesando '+(i+1)+' de '+pending.length+' · '+f.name;try{var video=/^video\/(mp4|webm)$/.test(f.type),photo=/^image\/(jpeg|png|webp|avif)$/.test(f.type);if(!video&&!photo)throw Error('Formato no admitido.');if(video&&f.size>20971520)throw Error('Supera 20 MB.');var duration=video?Math.max(5,Math.min(120,Math.ceil(await bulkVideoDuration(f)))):8,blob=video?f:await compressPhoto(f),ext=({'video/mp4':'mp4','video/webm':'webm','image/jpeg':'jpg','image/png':'png','image/webp':'webp','image/avif':'avif'})[blob.type];if(!ext)throw Error('Formato no admitido.');path='images/'+crypto.randomUUID()+'.'+ext;var uploaded=await db.storage.from(bucket).upload(path,blob,{cacheControl:'3600',upsert:false,contentType:blob.type});if(uploaded.error){path=null;throw Error(uploaded.error.message)}var out=await db.from('stories').insert({title:'',image_path:path,media_type:video?'video':'image',duration_seconds:duration,pinned:!!chosen,collection_id:chosen?chosen.id:null,collection_name:chosen?chosen.name:'',collection_cover:false,music_mode:'clip',music_source:'upload',music_start_sec:0,image_filter:'original',photo_fit:(crops.get(f)||{}).fit||'cover',photo_x:crops.get(f)?.x??50,photo_y:crops.get(f)?.y??50,photo_zoom:crops.get(f)?.zoom??1}).select('id').single();if(out.error)throw Error(out.error.message);committed=true;success++}catch(e){if(path&&!committed)try{await db.storage.from(bucket).remove([path])}catch(ignore){}failed.push(f);messages.push(f.name+': '+e.message)}}}finally{queue=failed;bulkWorking=false;input.disabled=folder.disabled=cancel.disabled=false;input.value='';paint();status.textContent=success+' publicadas · '+failed.length+' pendientes.'+(messages.length?'\n'+messages.join('\n'):'');await load()}};
}
function openBulkManage(){
 if(!isAdmin()||bulkWorking)return;
 var stories=rows.slice(),folders=collections.slice();
 mount('compose','<div class="story-dialog collection-manager"><h2>Seleccionar y eliminar</h2><p>Marcá varias historias o carpetas. Eliminar una carpeta conserva sus historias, salvo que también las selecciones para borrar.</p><div class="bulk-actions"><button type="button" class="story-button" id="bulk-all-stories">Seleccionar todas las historias</button><button type="button" class="story-button" id="bulk-all-folders">Seleccionar todas las carpetas</button></div><h3>Historias ('+stories.length+')</h3><div class="bulk-list" id="bulk-story-list">'+(stories.map(function(s){var c=folders.find(function(x){return x.id===s.collection_id});return '<label><input type="checkbox" data-bulk-story value="'+esc(s.id)+'">'+thumbMedia(s)+'<span>'+esc(s.title||'Mi historia')+'<small>'+esc((c?c.name+' · ':'')+new Date(s.created_at).toLocaleDateString()+(validActive(s)?'':' · Archivo privado'))+'</small></span></label>'}).join('')||'<p>Sin historias.</p>')+'</div><h3>Carpetas ('+folders.length+')</h3><div class="bulk-list" id="bulk-folder-list">'+(folders.map(function(c){return '<label><input type="checkbox" data-bulk-folder value="'+esc(c.id)+'"><span>'+esc(c.name)+'</span></label>'}).join('')||'<p>Sin carpetas.</p>')+'</div><div class="bulk-actions"><button type="button" class="story-button" id="bulk-delete" style="color:#ffadb5;border-color:#f5657580" disabled>Eliminar seleccionados</button><button type="button" class="story-button" id="bulk-close">Cerrar</button></div><p id="bulk-delete-status" class="bulk-progress" role="status"></p></div>');
 var root=layer,btn=el('#bulk-delete'),status=el('#bulk-delete-status'),close=el('#bulk-close'),allS=el('#bulk-all-stories'),allF=el('#bulk-all-folders');function selected(sel){return Array.from(root.querySelectorAll(sel+':checked')).map(function(x){return x.value})}function paint(){var a=selected('[data-bulk-story]').length,b=selected('[data-bulk-folder]').length;btn.disabled=bulkWorking||!(a+b);btn.textContent='Eliminar '+a+' historias · '+b+' carpetas'}function toggle(sel){var boxes=Array.from(root.querySelectorAll(sel)).filter(function(x){return !x.disabled}),on=boxes.some(function(x){return !x.checked});boxes.forEach(function(x){x.checked=on});paint()}allS.onclick=function(){toggle('[data-bulk-story]')};allF.onclick=function(){toggle('[data-bulk-folder]')};root.addEventListener('change',paint);close.onclick=function(){if(!bulkWorking)removeLayer()};
 btn.onclick=async function(){if(!isAdmin()||bulkWorking)return;var a=selected('[data-bulk-story]'),b=selected('[data-bulk-folder]');if(!(a.length+b.length)||!confirm('¿Eliminar '+a.length+' historias permanentemente y '+b.length+' carpetas? Las historias no seleccionadas se conservarán.'))return;bulkWorking=true;btn.disabled=close.disabled=allS.disabled=allF.disabled=true;var boxes=Array.from(root.querySelectorAll('input[type=checkbox]'));boxes.forEach(function(x){x.disabled=true});var deletedStories=0,deletedFolders=0,errors=[],warnings=0;function done(sel,id){var x=boxes.find(function(v){return v.matches(sel)&&v.value===id});if(x)x.closest('label').remove()}try{for(var id of a){if(!isAdmin())break;var story=stories.find(function(x){return x.id===id});if(!story)continue;try{var out=await db.from('stories').delete().eq('id',id).select('id');if(out.error||!out.data.length)throw Error(out.error?out.error.message:'Sin permiso');deletedStories++;done('[data-bulk-story]',id);var files=[story.image_path].concat(story.music_source==='upload'&&story.music_path?[story.music_path]:[]).filter(Boolean);if(files.length)try{var removed=await db.storage.from(bucket).remove(files);if(removed.error)warnings++}catch(e){warnings++}}catch(e){errors.push('Historia '+(story.title||id)+': '+e.message)}status.textContent='Eliminando · '+deletedStories+' historias · '+deletedFolders+' carpetas'}for(var id of b){if(!isAdmin())break;var c=folders.find(function(x){return x.id===id});if(!c)continue;try{var out=await db.rpc('delete_story_collection',{p_collection_id:id});if(out.error)throw Error(out.error.message);deletedFolders++;done('[data-bulk-folder]',id);var cover=out.data&&out.data.cover_path;if(cover&&/^covers\/[a-f0-9-]+\.(webp|jpg|png|avif)$/.test(cover))try{var removed=await db.storage.from(bucket).remove([cover]);if(removed.error)warnings++}catch(e){warnings++}}catch(e){errors.push('Carpeta '+c.name+': '+e.message)}}}finally{bulkWorking=false;boxes.forEach(function(x){x.disabled=false});close.disabled=allS.disabled=allF.disabled=false;paint();status.textContent=deletedStories+' historias y '+deletedFolders+' carpetas eliminadas.'+(errors.length?'\n'+errors.join('\n'):'')+(warnings?'\nArchivos pendientes de limpieza: '+warnings:'');await load()}};
}
async function deleteStory(s,skipConfirm){
 if(!isAdmin())return;
 if(!skipConfirm&&!confirm('¿Eliminar esta story y sus archivos?'))return;
 var out=await db.from('stories').delete().eq('id',s.id);
 if(out.error){alert('No se pudo eliminar: '+out.error.message);return}
 var files=[s.image_path];if(s.music_source==='upload'&&s.music_path)files.push(s.music_path);
 if(files.length){var removed=await db.storage.from(bucket).remove(files);if(removed.error)console.warn('No se pudo borrar un archivo:',removed.error)}
 removeLayer();await load();
}
async function cleanExpired(){
 if(!isAdmin())return;var expired=rows.filter(function(s){return !validActive(s)});
 if(!expired.length)return;
 if(!confirm('¿Eliminar '+expired.length+' stories vencidas y sus fotos y música?'))return;
 for(var i=0;i<expired.length;i++){
   var s=expired[i],out=await db.from('stories').delete().eq('id',s.id);
   if(!out.error)await db.storage.from(bucket).remove([s.image_path].concat(s.music_source==='upload'&&s.music_path?[s.music_path]:[]));
 }
 await load();
}
function composeMarkup(editing){
 return '<div class="story-dialog story-compose" id="story-compose">'
 +'<div class="story-compose-preview"><h3>Vista previa · 9:16</h3><div class="story-phone"><div class="story-phone-placeholder" id="story-placeholder"><b>✦</b><span>Tu próxima story aquí</span></div><img class="story-photo" id="story-preview-image" alt="Vista previa"><div class="story-textoverlay bottom" id="story-preview-caption"></div><div class="story-emoji" id="story-preview-emoji"></div></div></div>'
 +'<div class="story-compose-panel"><div class="story-compose-title"><h2>'+(editing?'Editar story':'Crear nueva story')+'</h2><button type="button" class="story-icon-btn" id="story-cancel" aria-label="Cerrar">×</button></div>'
 +'<form class="story-form" id="story-form">'
 +(editing?'<p class="story-note">Puedes cambiar el filtro, texto, duración o destacarla. Para sustituir la foto o música, publica otra story.</p>':'<label>📷 Fotografía (se optimiza automáticamente)<input type="file" accept="image/jpeg,image/png,image/webp,image/avif" id="story-file" required></label>')
 +'<label>Nombre de la story<input id="story-title" maxlength="72" placeholder="Ej. Un día en la playa" value="'+esc(editing?editing.title:'')+'"></label>'
 +'<div><label>✨ Filtros de imagen</label><div class="story-filter-row" id="story-filters">'
 +Object.keys(filters).map(function(id){return '<button class="story-filter'+((editing?editing.image_filter:'original')===id?' active':'')+'" data-filter="'+id+'" type="button">'+esc(filters[id].label)+'</button>'}).join('')
 +'</div></div><label>Texto sobre la foto<textarea id="story-caption" maxlength="280" placeholder="Escribe algo bonito...">'+esc(editing?editing.caption:'')+'</textarea></label>'
 +'<div class="story-row three"><label>Color de letra<input type="color" id="story-color" value="'+(editing?esc(editing.caption_color):'#ffffff')+'"></label>'
 +'<label>Posición<select id="story-position"><option value="bottom">Abajo</option><option value="middle">Centro</option><option value="top">Arriba</option></select></label>'
 +'<label>Sticker / emoji<select id="story-emoji-select"><option value="">Ninguno</option><option value="💜">💜</option><option value="✨">✨</option><option value="🔥">🔥</option><option value="🎮">🎮</option><option value="🏀">🏀</option><option value="😍">😍</option><option value="🌙">🌙</option><option value="🌴">🌴</option><option value="⭐">⭐</option><option value="🪐">🪐</option></select></label></div>'
 +(editing?'<p class="story-note">Música actual: '+esc(editing.music_title||'sin música')+'</p>':'<label>🎵 Canción (opcional, MP3 / OGG / WAV / M4A, máximo 12 MB)<input type="file" id="story-music-file" accept=".mp3,.ogg,.wav,.m4a,audio/mpeg,audio/ogg,audio/mp4,audio/wav"></label>')
 +'<div class="story-row"><label>Nombre de la canción<input id="story-music-title" maxlength="100" placeholder="Artista — título" value="'+esc(editing?editing.music_title:'')+'"></label>'
 +'<label>Empezar música en el segundo<input id="story-start" type="number" min="0" max="600" value="'+Number(editing?editing.music_start_sec:0)+'"></label></div>'
 +'<div class="story-row"><label>Duración de story (5–20 segundos)<input id="story-duration" type="number" min="5" max="20" value="'+Number(editing?editing.duration_seconds:8)+'"></label>'
 +'<label class="story-check"><input type="checkbox" id="story-pinned"'+(editing&&editing.pinned?' checked':'')+'>★ Destacada (no desaparece)</label></div>'
 +'<p class="story-note">Las stories normales desaparecen de la vista después de 24 horas. Usa únicamente música propia o que tengas permiso de publicar; no incluye el catálogo de Instagram.</p>'
 +'<div id="story-form-error" class="story-error" aria-live="polite"></div>'
 +'<div class="story-submit"><button type="submit" class="story-button primary" id="story-publish">'+(editing?'Guardar cambios':'Publicar story')+'</button><button type="button" class="story-button" id="story-back">Cancelar</button></div>'
 +'</form></div></div>';
}
function openComposer(editing,collectionId){
 if(!isAdmin()){alert('Solo el propietario puede publicar stories.');return}
 if(!window.BYAN_STORY_STUDIO){alert('El editor está cargando. Actualiza la página y prueba otra vez.');return}
 window.BYAN_STORY_STUDIO.open(editing,{initialCollection:collectionId||'',db:db,isAdmin:isAdmin,collections:collections.map(function(c){return {id:c.id,name:c.name}}),prepareMedia:prepareMedia,mount:mount,removeLayer:removeLayer,mediaURL:mediaURL,compressPhoto:compressPhoto,uploadFile:uploadFile,load:load});
}
async function collectionCoverBlob(file){
 if(!/^video\/(mp4|webm)$/.test(file.type))return compressPhoto(file);
 var video=document.createElement('video'),url=URL.createObjectURL(file);video.muted=true;video.playsInline=true;video.preload='auto';
 try{
  await new Promise(function(resolve,reject){var timer=setTimeout(function(){finish(Error('No se pudo leer el video. Probá un MP4 H.264 o WebM.'))},12000);function finish(err){clearTimeout(timer);video.removeEventListener('loadeddata',ready);video.removeEventListener('error',fail);if(err)reject(err);else resolve()}function ready(){finish()}function fail(){finish(Error('El navegador no pudo abrir este video.'))}video.addEventListener('loadeddata',ready);video.addEventListener('error',fail);video.src=url;video.load()});
  if(!video.videoWidth||!video.videoHeight)throw Error('El archivo no contiene una imagen de video válida.');
  var can=document.createElement('canvas'),scale=Math.min(1,1000/Math.max(video.videoWidth,video.videoHeight));can.width=Math.max(1,Math.round(video.videoWidth*scale));can.height=Math.max(1,Math.round(video.videoHeight*scale));can.getContext('2d',{alpha:false}).drawImage(video,0,0,can.width,can.height);
  var blob=await new Promise(function(resolve){can.toBlob(resolve,'image/jpeg',.9)});if(!blob)throw Error('No se pudo generar la portada.');return blob;
 }finally{video.pause();video.removeAttribute('src');video.load();URL.revokeObjectURL(url)}
}
async function compressPhoto(file){
 if(!file||!/^image\/(jpeg|png|webp|avif)$/.test(file.type))throw Error('Usa una foto JPG, PNG, WebP o AVIF.');
 var img=await createImageBitmap(file);
 try{
   var scale=Math.min(1,1600/Math.max(img.width,img.height)),can=document.createElement('canvas');
   can.width=Math.max(1,Math.round(img.width*scale));can.height=Math.max(1,Math.round(img.height*scale));
   can.getContext('2d',{alpha:false}).drawImage(img,0,0,can.width,can.height);
   var blob=await new Promise(function(resolve){can.toBlob(resolve,'image/webp',.83)});
   var result=blob&&blob.type==='image/webp'?blob:file;
   if(result.size>12582912)throw Error('La fotografía supera 12 MB. Prueba con una imagen más pequeña.');
   return result;
 }finally{if(img.close)img.close()}
}
async function uploadFile(path,file){
 var out=await db.storage.from(bucket).upload(path,file,{cacheControl:'3600',upsert:false,contentType:file.type});
 if(out.error)throw Error(out.error.message);
 await prepareMedia([path]);return path;
}
async function submitStory(editing,filterName){
 if(working)return;
 if(!isAdmin()){alert('No tienes permisos de administrador');return}
 var err=el('#story-form-error'),btn=el('#story-publish');err.textContent='';
 var duration=Number(el('#story-duration').value),start=Number(el('#story-start').value);
 if(!Number.isInteger(duration)||duration<5||duration>20){err.textContent='Elige entre 5 y 20 segundos.';return}
 if(!Number.isInteger(start)||start<0||start>600){err.textContent='El segundo de la canción debe estar entre 0 y 600.';return}
 var payload={
 title:el('#story-title').value.trim(),
 image_filter:filterName,
 caption:el('#story-caption').value.trim(),
 caption_color:el('#story-color').value,
 caption_position:el('#story-position').value,
 emoji:el('#story-emoji-select').value,
 music_title:el('#story-music-title').value.trim(),
 music_start_sec:start,
 duration_seconds:duration,
 pinned:el('#story-pinned').checked
 };
 var uploaded=[];
 working=true;btn.disabled=true;btn.textContent='Guardando…';
 try{
   if(editing){
     var change=await db.from('stories').update(payload).eq('id',editing.id);
     if(change.error)throw Error(change.error.message);
   } else {
     var photo=el('#story-file').files[0];if(!photo)throw Error('Primero elige una fotografía.');
     var optimized=await compressPhoto(photo);
     var ext=optimized.type==='image/webp'?'webp':optimized.type==='image/png'?'png':optimized.type==='image/avif'?'avif':'jpg';
     payload.image_path=await uploadFile('images/'+crypto.randomUUID()+'.'+ext,optimized);uploaded.push(payload.image_path);
     var track=el('#story-music-file').files[0];
     if(track){
       if(track.size>12582912)throw Error('La canción supera 12 MB. Usa un archivo de audio más corto.');
       var types={'audio/mpeg':'mp3','audio/ogg':'ogg','audio/wav':'wav','audio/x-wav':'wav','audio/mp4':'m4a','audio/x-m4a':'m4a'};
       var type=track.type;
       if(!types[type]&&/\.mp3$/i.test(track.name))type='audio/mpeg';
       if(!types[type]&&/\.m4a$/i.test(track.name))type='audio/mp4';
       if(!types[type])throw Error('Formato no compatible. Prueba una canción MP3.');
       var audioBlob=track.type===type?track:track.slice(0,track.size,type);
       payload.music_path=await uploadFile('audio/'+crypto.randomUUID()+'.'+types[type],audioBlob);uploaded.push(payload.music_path);
       if(!payload.music_title)payload.music_title=track.name.replace(/\.[^.]+$/,'').slice(0,100);
     }
     var result=await db.from('stories').insert(payload).select('id').single();
     if(result.error)throw Error(result.error.message);
   }
   removeLayer();await load();
 }catch(ex){
   err.textContent='No se pudo guardar: '+ex.message;
   if(uploaded.length){await db.storage.from(bucket).remove(uploaded)}
 }finally{working=false;if(layer&&el('#story-publish')){btn.disabled=false;btn.textContent=editing?'Guardar cambios':'Publicar story'}}
}
function bind(){
 var add=el('#story-new-btn'),clean=el('#story-clean-btn'),strip=el('#story-strip');
 if(add){add.onclick=function(){openComposer(null)};add.insertAdjacentHTML('afterend','<span id="story-bulk-tools" hidden style="display:inline-flex;gap:8px;flex-wrap:wrap;margin:6px 0 6px 8px"><button type="button" class="story-button" id="story-bulk-upload">＋ Subir varios</button><button type="button" class="story-button" id="story-bulk-manage">☑ Seleccionar y eliminar</button></span><style>#story-bulk-tools[hidden]{display:none!important}.bulk-list{max-height:46vh;overflow:auto;margin:12px 0;display:grid;gap:7px}.bulk-list label{display:flex;align-items:center;gap:10px;padding:9px;border:1px solid #ffffff19;border-radius:9px;cursor:pointer;margin:0}.bulk-list label input{width:auto!important;flex-shrink:0}.bulk-list label img,.bulk-list label video{width:38px;height:48px;object-fit:cover;border-radius:5px}.bulk-list label span{min-width:0;overflow-wrap:anywhere}.bulk-list small{display:block;opacity:.7}.bulk-actions{display:flex;gap:8px;flex-wrap:wrap;margin:12px 0}.bulk-progress{white-space:pre-wrap;overflow-wrap:anywhere;max-height:24vh;overflow:auto}</style>');el('#story-bulk-upload').onclick=function(){openBulkUpload('')};el('#story-bulk-manage').onclick=openBulkManage;}
 if(clean)clean.onclick=cleanExpired;
 if(strip)strip.addEventListener('click',function(e){var button=e.target.closest('[data-story-index]');if(button)openViewer(Number(button.dataset.storyIndex),recent)});
 strip.insertAdjacentHTML('beforebegin','<h3 class="story-group-title">Recientes · 24 horas</h3>');
 strip.insertAdjacentHTML('afterend','<h3 class="story-group-title">Colecciones destacadas</h3><div id="story-collections" class="story-collections"></div><div id="story-archive" class="cloud-owner" hidden><button class="story-button" id="story-archive-toggle">Archivo privado</button><div id="story-archive-list" hidden></div></div>');
 el('#story-collections').onclick=function(e){if(e.target.closest('[data-new-collection]')){if(isAdmin())openCollectionEditor(null);return}var edit=e.target.closest('[data-edit-collection]');if(edit){if(isAdmin())openCollectionEditor(groups[Number(edit.dataset.editCollection)]);return}var b=e.target.closest('[data-collection]');if(b){var g=groups[Number(b.dataset.collection)];if(g&&g.items.length)openViewer(0,g.items);else if(g&&isAdmin())openCollectionEditor(g)}};
 el('#story-archive-toggle').onclick=function(){if(isAdmin()){archiveOpen=!archiveOpen;draw()}};
 el('#story-archive-list').onclick=function(e){var b=e.target.closest('[data-archive-index]');if(b&&isAdmin())openViewer(Number(b.dataset.archiveIndex),archived)};
 document.addEventListener('keydown',function(e){if(!layer)return;if(e.key==='Escape'&&!bulkWorking)removeLayer();else if(index>=0&&e.key==='ArrowRight')showStory(index+1);else if(index>=0&&e.key==='ArrowLeft')showStory(index-1)});
 window.addEventListener('byan-auth-changed',function(){if(!isAdmin()){removeLayer();archiveOpen=false;signed.clear();rows=[];collections=[];draw()}load()});
 document.addEventListener('visibilitychange',function(){if(document.hidden&&audio)audio.pause();else if(!document.hidden&&audio)audio.play().catch(function(){})});
}
var tries=0;
function boot(){
 if(!el('#stories'))return;
 ctx=window.BYAN_STORIES_CONTEXT;
 db=ctx&&ctx.getClient&&ctx.getClient();
 if(!db){if(++tries<100){setTimeout(boot,120)}else{var strip=el('#story-strip');if(strip)strip.innerHTML='<div class="story-empty"><span class="story-empty-icon">!</span><span>No se pudo conectar a Stories. Actualiza la página o revisa tu conexión.</span></div>'}return}
 bind();load();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});else boot();
})();
