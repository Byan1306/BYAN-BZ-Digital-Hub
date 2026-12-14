
/* BYAN_BZ · Stories Studio. Audius search streams tracks, private library reuses owned uploads. */
(function () {
'use strict';
var S=null,opts=null,searchAbort=null,searchTimer=null,listenAudio=null,previewURL=null,listenEndsAt=0;
var fns={
  esc:function(v){return String(v==null?'':v).replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})},
  clamp:function(n,low,high){return Math.min(high,Math.max(low,Number(n)||0))},
  minutes:function(s){var n=Math.max(0,Math.floor(Number(s)||0));return Math.floor(n/60)+':'+String(n%60).padStart(2,'0')},
  url:function(track){if(!track)return '';if(track.source==='audius'){return /^[a-zA-Z0-9_-]{2,100}$/.test(track.id)?'https://api.audius.co/v1/tracks/'+encodeURIComponent(track.id)+'/stream?app_name=BYAN_BZ_Digital_Hub':''}if(track.source==='openverse')return safeHTTPS(track.audioUrl);return track.path?opts.mediaURL(track.path):''}
};
function $(x){return document.querySelector(x)}
function timeNow(){return Date.now()}
function safeLink(s){try{var url=new URL(s);return url.protocol==='https:'&&(url.hostname==='audius.co'||url.hostname.endsWith('.audius.co'))?url.href:''}catch(e){return ''}}
function imgSrc(u){try{var v=new URL(u);return v.protocol==='https:'?v.href:''}catch(e){return ''}}
function safeHTTPS(s){try{var u=new URL(s);return u.protocol==='https:'&&!u.username&&!u.password&&u.href.length<=1200?u.href:''}catch(e){return ''}}
function appleEmbedURL(t){try{if(!t||!t.link)return '';var u=new URL(t.link);if(u.hostname!=='music.apple.com')return '';u.hostname='embed.music.apple.com';return u.href}catch(e){return ''}}
function cleanup(){if(searchTimer){clearTimeout(searchTimer);searchTimer=null}if(searchAbort){searchAbort.abort();searchAbort=null}stopAudio();if(previewURL){URL.revokeObjectURL(previewURL);previewURL=null}}
function stopAudio(){if(listenAudio){listenAudio.pause();listenAudio.removeAttribute('src');listenAudio.load();listenAudio=null}listenEndsAt=0}
function markup(){
 return '<style>.studio-wave-editor{background:#15151d;border:1px solid #ffffff0c;border-radius:16px;padding:15px;margin-top:12px}.studio-wave-range{text-align:center;font-size:24px;font-weight:750;color:#f2f2f5;margin:12px 0 3px;font-variant-numeric:tabular-nums}.studio-wave-caption{text-align:center;font-size:12px;color:#a7a7b5;margin-bottom:16px}.studio-wave-svg{display:block;width:100%;height:clamp(90px,18vw,150px)}.studio-wave-editor input[type=range]{width:100%;accent-color:#d5fa47;cursor:pointer}.studio-wave-editor .studio-time-labels{display:flex;justify-content:space-between;color:#b8b8c6;font-size:12px;margin:4px 0 12px}.studio-duration-heading{display:flex;justify-content:space-between;align-items:center;border-top:1px solid #ffffff18;padding-top:14px;margin-top:12px;font-size:14px}.studio-duration-heading b{color:#d5fa47}.studio-wave-note{font-size:11px;color:#a1a1b2}.studio-music-title{font-size:18px;font-weight:700;margin:0 0 16px;color:#f4f3ff}.studio-compact-media{display:flex;align-items:center;justify-content:center;gap:8px;padding:8px 12px;flex-wrap:wrap}.studio-file-label{position:relative;overflow:hidden;cursor:pointer;display:inline-flex;align-items:center;margin:0!important}.studio-file-label input{position:absolute;inset:0;opacity:0;cursor:pointer;width:100%;height:100%}.studio-compact-media select{max-width:48%;font-size:12px}.studio-music-only #studio-results[hidden]{display:none!important}#studio-root .studio-left{flex-direction:column;justify-content:flex-start;overflow:auto;gap:4px}#studio-root .studio-compact-media,#studio-root .studio-crop-controls{flex-shrink:0;width:min(100%,340px);box-sizing:border-box}#studio-root .studio-canvas{flex:0 0 auto;width:min(100%,290px);height:auto;max-height:none;aspect-ratio:9/16;margin:6px auto 12px}@media(max-width:760px){#studio-root .studio-canvas{width:min(100%,200px)}#studio-root .studio-left{min-height:240px}}.studio-crop-controls{margin:8px 12px;padding:10px;border:1px solid #ffffff24;border-radius:10px}.studio-crop-controls summary{cursor:pointer;font-size:13px;font-weight:700}.studio-crop-controls label{font-size:12px;display:block;margin:7px 0}.studio-crop-controls input[type=range]{width:100%;accent-color:#a5f7d8}.studio-crop-controls .studio-row{display:grid;grid-template-columns:1fr 1fr;gap:8px}.studio-crop-controls button{font-size:12px}.studio-crop-controls [data-photo-fit].active{border-color:#a5f7d8;color:#a5f7d8}.studio-canvas{touch-action:none}.studio-canvas.crop-active:after{content:"";position:absolute;inset:0;z-index:5;pointer-events:none;background:linear-gradient(to right,transparent 33.1%,#ffffff50 33.3%,transparent 33.6%,transparent 66.4%,#ffffff50 66.6%,transparent 66.9%),linear-gradient(to bottom,transparent 33.1%,#ffffff50 33.3%,transparent 33.6%,transparent 66.4%,#ffffff50 66.6%,transparent 66.9%)}.studio-music-only #studio-selected-box:empty{display:none}.studio-music-only:has(#studio-selected-box .studio-track-selected) .studio-uploads,.studio-music-only:has(#studio-selected-box .studio-track-selected) .studio-licensed-music-extra{display:none}</style><div class="story-dialog story-studio" id="studio-root">'
 +'<div class="studio-left"><div class="studio-top"><button type="button" class="studio-ghost" id="studio-cancel">← Cancelar</button><strong>BYAN_BZ · STORY</strong><button type="button" class="studio-publish" id="studio-publish">Publicar</button></div>'
 +'<div class="studio-compact-media"><label class="studio-action secondary studio-file-label">＋ Foto o video<input id="studio-photo-file" type="file" accept="image/jpeg,image/png,image/webp,image/avif,video/mp4,video/webm"></label><select id="studio-collection" aria-label="Guardar en colección"><option value="">Solo 24 horas</option></select></div>'
 +'<details class="studio-crop-controls" id="studio-crop-controls"><summary>✂ Recortar / encuadrar · 9:16</summary><div class="studio-preview-controls"><button type="button" class="studio-action secondary" data-photo-fit="cover">Llenar</button><button type="button" class="studio-action secondary" data-photo-fit="contain">Completo</button><button type="button" class="studio-action secondary" id="studio-photo-reset">Centrar</button></div><label>Zoom <b>100%</b><input aria-label="Zoom" type="range" id="studio-photo-zoom" min="1" max="3" step=".05" value="1"></label><div class="studio-row"><label>Horizontal<input type="range" id="studio-photo-x" min="0" max="100" value="50"></label><label>Vertical<input type="range" id="studio-photo-y" min="0" max="100" value="50"></label></div></details>'
 +'<div class="studio-canvas" id="studio-canvas"><div class="studio-placeholder" id="studio-photo-placeholder"><span>✦</span>Selecciona una fotografía<br>para comenzar tu story</div><img id="studio-preview" alt="Vista previa de la story"><video id="studio-video-preview" muted playsinline loop hidden></video><div class="story-lyrics karaoke" id="studio-lyrics-preview"></div><div class="story-textoverlay bottom" id="studio-caption-preview"></div><div class="story-emoji" id="studio-emoji-preview"></div><div class="studio-crop-hint" id="studio-drag-hint" hidden>Arrastra la foto para ajustar el encuadre</div></div></div>'
 +'<div class="studio-right"><div class="studio-body"><div class="studio-status" id="studio-status" role="status"></div><div id="studio-panel-body"></div><p class="studio-error" id="studio-error" aria-live="polite"></p></div></div></div>';
}
function initStoryState(editing){
 return {
   editing:editing||null, panel:'photo', file:null, selected:null, catalog:'all', searchTerm:'', searchArtist:'', results:[], library:[], libraryLoaded:false, loading:false, applePreview:null,licenseTarget:null,licenseConfirmed:false,
   filter:editing&&editing.image_filter||'original', fit:editing&&editing.photo_fit||'cover',
   photoX:editing?Number(editing.photo_x):50,photoY:editing?Number(editing.photo_y):50,photoZoom:editing?Number(editing.photo_zoom):1,
   caption:editing&&editing.caption||'',captionColor:editing&&editing.caption_color||'#ffffff',captionPosition:editing&&editing.caption_position||'bottom',
   emoji:editing&&editing.emoji||'',title:editing&&editing.title||'',pinned:!!(editing&&editing.pinned),collection:editing&&editing.pinned&&editing.collection_id||'',videoDuration:0,
   mode:editing&&editing.music_mode||'clip',start:editing?Number(editing.music_start_sec||0):0,clip:editing?Math.min(120,Number(editing.duration_seconds||15)):15,
   noMusicDuration:editing?fns.clamp(editing.duration_seconds||8,5,20):8,
   lyricsEnabled:!!(editing&&editing.lyrics_enabled),lyricsLrc:editing&&editing.lyrics_lrc||'',lyricsStyle:editing&&editing.lyrics_style||'karaoke',busy:false
 };
}
function preview(){
 if(!S)return;
 var image=$('#studio-preview'),video=$('#studio-video-preview'),holder=$('#studio-photo-placeholder');if(!image)return;var isVideo=S.file?S.file.type.startsWith('video/'):S.editing&&S.editing.media_type==='video';var img=isVideo?video:image;image.hidden=!!isVideo;video.hidden=!isVideo;if(isVideo)image.style.display='none';else{video.pause();video.style.display='none'}
 var src=previewURL||(S.editing?opts.mediaURL(S.editing.image_path):'');
 if(src){if(img.getAttribute('src')!==src)img.src=src;img.style.display='block';holder.hidden=true;if(isVideo)video.play().catch(function(){})}
 else{img.style.display='none';holder.hidden=false}
 img.style.objectFit=S.fit;img.style.objectPosition=fns.clamp(S.photoX,0,100)+'% '+fns.clamp(S.photoY,0,100)+'%';
 img.style.transform='scale('+fns.clamp(S.photoZoom,1,3)+')';img.style.transformOrigin=fns.clamp(S.photoX,0,100)+'% '+fns.clamp(S.photoY,0,100)+'%';syncCropControls();
 var filterClasses={original:'none',cinematico:'contrast(1.24) saturate(.86) brightness(.83)',vintage:'sepia(.45) saturate(.78) contrast(.98)',
 noir:'grayscale(1) contrast(1.28)',calido:'sepia(.22) saturate(1.25) brightness(1.05)',frio:'hue-rotate(15deg) saturate(.84) contrast(1.07)',
 lila:'hue-rotate(24deg) saturate(1.36) contrast(1.07)',dreamy:'brightness(1.09) saturate(.78) contrast(.84)'};
 img.style.filter=filterClasses[S.filter]||'none';
 var c=$('#studio-caption-preview');c.textContent=S.caption;c.style.color=S.captionColor;c.className='story-textoverlay '+S.captionPosition;
 $('#studio-emoji-preview').textContent=S.emoji;
 showStudioLyrics(listenAudio?listenAudio.currentTime:S.start);
 var hint=$('#studio-drag-hint');hint.hidden=!src;
}
function syncCropControls(){var root=$('#studio-crop-controls');if(!root||!S)return;[['studio-photo-x',S.photoX],['studio-photo-y',S.photoY],['studio-photo-zoom',S.photoZoom]].forEach(function(p){var e=root.querySelector('#'+p[0]);if(e)e.value=p[1]});var b=root.querySelector('b');if(b)b.textContent=Math.round(S.photoZoom*100)+'%';root.querySelectorAll('[data-photo-fit]').forEach(function(b){b.classList.toggle('active',b.dataset.photoFit===S.fit)});var c=$('#studio-canvas');if(c)c.classList.toggle('crop-active',root.open)}
function setPanel(panel){
 if(!S)return;
 S.panel=panel;
 document.querySelectorAll('[data-studio-panel]').forEach(function(b){b.classList.toggle('active',b.dataset.studioPanel===panel)});
 var html;
 if(panel==='photo')html=photoPanel();
 if(panel==='music')html=musicPanel();
 if(panel==='text')html=textPanel();
 if(panel==='lyrics')html=lyricsPanel();
 if(panel==='filters')html=filtersPanel();
 if(panel==='options')html=optionsPanel();
 $('#studio-panel-body').innerHTML=html||'';
 if(panel==='music'){paintResults();showApplePreview();loadWave();if(S.catalog==='all'&&!S.libraryLoaded){S.libraryLoaded=true;loadLibrary()}else if(S.catalog==='library')loadLibrary();}
}
function photoPanel(){
 return '<div class="studio-panel"><h3>Encuadre de foto</h3><p class="studio-sub">Como en las Stories: elige cómo llenar el marco y arrastra la foto para recolocarla.</p>'
 +(S.editing?'<p class="studio-note">Puedes cambiar el encuadre sin volver a subir la fotografía.</p>':
 '<label>Foto o video (MP4/WebM, hasta 20 MB)<input id="studio-photo-file" type="file" accept="image/jpeg,image/png,image/webp,image/avif,video/mp4,video/webm"></label>')
 +collectionField()
 +'<div class="studio-preview-controls"><span class="studio-note">Ajuste</span><div class="studio-photo-modes">'
 +'<button type="button" data-photo-fit="cover" class="'+(S.fit==='cover'?'active':'')+'">Llenar</button>'
 +'<button type="button" data-photo-fit="contain" class="'+(S.fit==='contain'?'active':'')+'">Foto completa</button></div></div>'
 +'<label>Zoom: <b>'+Math.round(S.photoZoom*100)+'%</b><input type="range" id="studio-photo-zoom" min="1" max="3" step=".05" value="'+S.photoZoom+'"></label>'
 +'<div class="studio-row"><label>Horizontal <input type="range" id="studio-photo-x" min="0" max="100" value="'+S.photoX+'"></label>'
 +'<label>Vertical <input type="range" id="studio-photo-y" min="0" max="100" value="'+S.photoY+'"></label></div>'
 +'<button type="button" class="studio-action secondary" id="studio-photo-reset">↺ Centrar la foto</button>'
 +'<p class="studio-note">«Llenar» recorta los bordes para ocupar toda la pantalla; «Foto completa» conserva toda la imagen con márgenes.</p></div>';
}
function textPanel(){
 return '<div class="studio-panel"><h3>Texto y stickers</h3><p class="studio-sub">Escribe un mensaje sobre tu fotografía.</p>'
 +'<label>Mensaje <textarea maxlength="280" id="studio-text-value" placeholder="Algo que quieras compartir...">'+fns.esc(S.caption)+'</textarea></label>'
 +'<div class="studio-row"><label>Color <input type="color" id="studio-text-color" value="'+fns.esc(S.captionColor)+'"></label>'
 +'<label>Posición <select id="studio-text-position"><option value="bottom"'+(S.captionPosition==='bottom'?' selected':'')+'>Abajo</option><option value="middle"'+(S.captionPosition==='middle'?' selected':'')+'>Centro</option><option value="top"'+(S.captionPosition==='top'?' selected':'')+'>Arriba</option></select></label></div>'
 +'<label>Sticker <select id="studio-emoji"><option value="">Ninguno</option>'
 +['💜','✨','🔥','🎮','🏀','😍','🌙','🌴','⭐','🪐'].map(function(x){return '<option value="'+x+'"'+(S.emoji===x?' selected':'')+'>'+x+'</option>'}).join('')
 +'</select></label></div>';
}

function parseTimedLyrics(raw){
 return String(raw||'').split(/\r?\n/).map(function(line){
  var m=line.match(/^\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]\s*(.{0,200})$/);
  if(!m||Number(m[2])>59||!m[4].trim())return null;
  return {time:Number(m[1])*60+Number(m[2])+(m[3]?Number(m[3].padEnd(3,'0'))/1000:0),text:m[4].trim()};
 }).filter(Boolean).sort(function(a,b){return a.time-b.time}).slice(0,140);
}
function showStudioLyrics(seconds){
 var box=$('#studio-lyrics-preview');if(!box||!S)return;
 box.className='story-lyrics '+S.lyricsStyle;
 if(!S.lyricsEnabled){box.textContent='';box.style.display='none';return}
 var lines=parseTimedLyrics(S.lyricsLrc),on=lines.filter(function(l){return l.time<=seconds}).pop();
 box.style.display='block';
 box.textContent=on?on.text:'♪ Sincroniza las frases en la pestaña Letras';
}
function lyricsPanel(){
 return '<div class="studio-panel"><h3>Letras sincronizadas</h3>'
 +'<p class="studio-sub">Estilo karaoke: cada frase aparece cuando suena su segundo. Añade únicamente letras que sean tuyas o tengas permiso de publicar.</p>'
 +'<label class="studio-check"><input id="studio-lyrics-enabled" type="checkbox"'+(S.lyricsEnabled?' checked':'')+'> Mostrar letras sobre la story</label>'
 +'<label>Estilo<select id="studio-lyrics-style"><option value="karaoke"'+(S.lyricsStyle==='karaoke'?' selected':'')+'>Karaoke luminoso</option><option value="clean"'+(S.lyricsStyle==='clean'?' selected':'')+'>Blanco limpio</option><option value="glass"'+(S.lyricsStyle==='glass'?' selected':'')+'>Cristal violeta</option></select></label>'
 +'<label>Letras con tiempo (formato LRC)<textarea id="studio-lyrics-lrc" rows="9" maxlength="12000" spellcheck="false" placeholder="[00:00.00]Primera frase\n[00:05.50]Siguiente frase">'+fns.esc(S.lyricsLrc)+'</textarea></label>'
 +'<div class="studio-preview-controls"><button class="studio-action secondary" id="studio-stamp-lyric" type="button">⏱ Insertar segundo actual</button><button class="studio-action secondary" id="studio-check-lyrics" type="button">Verificar letras</button></div>'
 +'<p class="studio-note">Reproduce tu audio desde Música y pulsa «Insertar segundo actual» para marcar el momento. Después escribe la frase. Las marcas son relativas a la canción completa.</p>'
 +'<div id="studio-lyrics-info" class="studio-status" aria-live="polite"></div>'
 +'</div>';
}

function filtersPanel(){
 var filters=[['original','Natural'],['cinematico','Cine'],['vintage','Vintage'],['noir','Blanco y negro'],['calido','Cálido'],['frio','Frío'],['lila','Violeta'],['dreamy','Dreamy']];
 return '<div class="studio-panel"><h3>Filtros</h3><p class="studio-sub">Elige el aspecto de la foto y mira el cambio al instante.</p><div class="studio-filters">'
 +filters.map(function(k){return '<button type="button" class="studio-filter'+(k[0]===S.filter?' active':'')+'" data-studio-filter="'+k[0]+'">'+k[1]+'</button>'}).join('')
 +'</div></div>';
}
function collectionField(){return '<label>Guardar en colección<select id="studio-collection"><option value="">Solo 24 horas</option>'+(opts.collections||[]).map(function(c){return '<option value="'+fns.esc(c.id)+'"'+(c.id===S.collection?' selected':'')+'>'+fns.esc(c.name)+'</option>'}).join('')+'</select></label>'+(!(opts.collections||[]).length?'<p class="studio-note">Creá primero una colección desde Mis historias para poder destacar publicaciones.</p>':'')}
function optionsPanel(){
 return '<div class="studio-panel"><h3>Detalles de la story</h3><p class="studio-sub">El nombre aparece bajo la miniatura.</p>'
 +'<label>Nombre<input type="text" id="studio-title" maxlength="72" value="'+fns.esc(S.title)+'" placeholder="Ej. Un día increíble"></label>'
 +collectionField()
 +'<p class="studio-note">Sin colección, la historia dura 24 horas. Elegí una carpeta para mantenerla destacada.</p>'
 +(!S.selected?'<label>Duración sin música (5–20 s)<input type="number" id="studio-no-music-duration" min="5" max="20" value="'+S.noMusicDuration+'"></label>':'')
 +'<div class="studio-preview-controls"><button type="button" class="studio-action secondary" id="studio-go-music">♫ Añadir música</button></div>'
 +'</div>';
}

function musicPanel(){
 return '<div class="studio-panel studio-music-only"><div class="studio-music-title">♫ Agregar música</div>'
 
 +(!S.selected?'<label class="studio-music-query"><input autocomplete="off" type="search" id="studio-search" placeholder="Buscar canción o artista…" value="'+fns.esc(S.searchTerm)+'"></label>':'')
 +'<div id="studio-selected-box">'+selectedMarkup()+'</div><div class="studio-results" id="studio-results"'+(S.selected?' hidden':'')+'></div><div id="studio-apple-preview"></div><div id="studio-license-panel">'+licensePanel()+'</div>'
 +'<details class="studio-uploads"><summary>＋ Añadir un audio a Mis canciones</summary><div>'
 +'<label>MP3, WAV, OGG o M4A (máximo 12 MB)<input type="file" id="studio-upload-audio" accept=".mp3,.ogg,.wav,.m4a,audio/mpeg,audio/mp4,audio/ogg,audio/wav"></label>'
 +'<label>Título<input id="studio-upload-title" placeholder="Nombre de la canción"></label>'
 +'<label>Artista<input id="studio-upload-artist" placeholder="Artista"></label>'
 +'<label>Tipo de autorización<select id="studio-rights-basis"><option value="original">Soy titular</option><option value="open_license">Licencia abierta</option><option value="direct_permission">Permiso escrito</option><option value="commercial_license">Licencia comercial</option></select></label>'
 +'<label>Referencia privada del permiso<input id="studio-rights-reference" maxlength="900" placeholder="URL o número de licencia"></label>'
 +'<label class="studio-check"><input id="studio-rights" type="checkbox"> Confirmo que este audio se puede alojar, reproducir y sincronizar con fotografías en mi web</label>'
 +'<button class="studio-action" id="studio-upload-track" type="button">Guardar en mi biblioteca</button></div></details>'
 +'<details class="studio-licensed-music-extra"><summary>Explorar música gratuita</summary><p>Verifica las condiciones originales antes de subir una grabación.</p>'
 +'<div class="studio-import-links"><button class="studio-action secondary" id="studio-pixabay-music" type="button">Pixabay Music ↗</button><button class="studio-action secondary" id="studio-mixkit-music" type="button">Mixkit ↗</button></div></details>'
 +'</div>';
}
function licenseRequestText(t){
 var track=(t&&t.title||'').trim(),artist=(t&&t.artist||'').trim();
 return 'Asunto: Solicitud de licencia para '+track+' — '+artist+'\n\n'+
 'Hola, quisiera solicitar autorización para sincronizar la grabación original "'+track+
 '" de '+artist+' con fotografías en las Stories de mi sitio personal BYAN_BZ Digital Hub, accesible desde Costa Rica. '+
 'De momento el sitio no está monetizado. La música se reproduciría dentro de las historias publicadas y podría permanecer en historias destacadas.\n\n'+
 '¿Ustedes pueden autorizar tanto los derechos de la grabación (máster) como los de la composición? '+
 'Si no, ¿me pueden indicar con quién gestionarlos? También necesito confirmar la reproducción pública, el alojamiento del audio, '+
 'el territorio, la duración de la licencia y si existe algún costo.\n\nGracias.';
}
function licensePanel(){
 if(!S||!S.licenseTarget)return '';
 var t=S.licenseTarget;
 return '<div class="studio-license-workflow"><strong>Licencia para '+fns.esc(t.title)+' — '+fns.esc(t.artist)+'</strong>'
 +'<p>Esta versión comercial todavía no está autorizada para publicarse en tu web. Escucharla en Apple Music no concede derechos sobre la música ni la grabación.</p>'
 +'<div class="studio-import-links">'
 +'<button type="button" class="studio-action secondary" id="studio-request-license">Copiar solicitud de permiso</button>'
 +'<button type="button" class="studio-action secondary" id="studio-open-feed">Explorar Feed Clips ↗</button>'
 +'<button type="button" class="studio-action" id="studio-licensed-import">Ya tengo licencia y el audio ↓</button>'
 +'</div><p class="studio-note">El catálogo de Feed Clips es comercial y sujeto a acuerdos y territorios; no garantiza esta canción. No contrataremos nada automáticamente.</p>'
 +'<textarea id="studio-license-request-text" readonly rows="6" aria-label="Texto para solicitar licencia">'+fns.esc(licenseRequestText(t))+'</textarea></div>';
}
function updateLicensePanel(){var box=$('#studio-license-panel');if(box)box.innerHTML=licensePanel()}

function selectedMarkup(){
 if(!S.selected)return '';
 var t=S.selected;
 var dur=t.duration||null;
 var maxStart=dur?Math.max(0,dur-S.clip):600;
 S.start=fns.clamp(S.start,0,maxStart);
 var maxClip=Math.max(5,Math.min(120,dur||120));
 S.clip=fns.clamp(S.clip,5,maxClip); maxStart=dur?Math.max(0,dur-S.clip):600; S.start=fns.clamp(S.start,0,maxStart);
 var openLic=t.source==='openverse';
 var licenseLine=openLic?'<div class="studio-search-hint"><strong>Licencia declarada: '+fns.esc(t.license.toUpperCase())+'</strong>'
  +'<div class="studio-note">Crédito: '+fns.esc(t.attribution||t.artist+' — '+t.title)+'</div>'
  +(safeHTTPS(t.licenseUrl)?'<a href="'+fns.esc(safeHTTPS(t.licenseUrl))+'" target="_blank" rel="noopener noreferrer">Leer licencia ↗</a> ':'')
  +(safeHTTPS(t.link)?'<a href="'+fns.esc(safeHTTPS(t.link))+'" target="_blank" rel="noopener noreferrer">Ver origen ↗</a>':'')
  +'<label class="studio-check"><input type="checkbox" id="studio-license-confirm"'+(S.licenseConfirmed?' checked':'')+'> Revisé la fuente original y confirmo que puedo usar esta grabación junto a mi fotografía.</label></div>':
  t.source==='audius'?'<div class="studio-search-hint"><strong>Permisos por verificar · Audius</strong><p class="studio-note">Que se pueda escuchar no significa que esté autorizada para usarla en una Story. Comprueba los derechos y la licencia de la grabación.</p><label class="studio-check"><input type="checkbox" id="studio-license-confirm"'+(S.licenseConfirmed?' checked':'')+'> Confirmo que esta canción puede acompañar mi Story.</label></div>':'';
 var trackLink=t.source==='audius'?safeLink(t.link):t.source==='openverse'?safeHTTPS(t.link):'';
 return '<div class="studio-track-selected"><div class="studio-flex"><div style="min-width:0"><strong>♫ '+fns.esc(t.title)+'</strong><small>'+fns.esc(t.artist||'Artista')+' · '+(dur?fns.minutes(dur):'Duración sin confirmar')+'</small></div>'
 +'<button class="studio-ghost" id="studio-clear-song" type="button" title="Cambiar canción">Cambiar</button></div>'
 +'<div class="studio-preview-controls"><button id="studio-listen" class="studio-action secondary" type="button">▶ Escuchar</button>'
 +(trackLink?'<a href="'+fns.esc(trackLink)+'" target="_blank" rel="noopener noreferrer" class="studio-note">Ver fuente original ↗</a>':'')+'</div>'
 +licenseLine
 +'<div class="studio-mode"><button type="button" data-studio-mode="full" class="'+(S.mode==='full'?'active':'')+'">Toda la canción</button>'
 +'<button type="button" data-studio-mode="clip" class="'+(S.mode==='clip'?'active':'')+'">Elegir segundos</button></div>'
 +'<div class="studio-timeline">'
 +(S.mode==='clip'?'<div class="studio-wave-editor"><div id="studio-wave-range" class="studio-wave-range">'+fns.minutes(S.start)+' – '+fns.minutes(S.start+S.clip)+'</div><div class="studio-wave-caption">Fragmento seleccionado</div><svg id="studio-wave" class="studio-wave-svg" viewBox="0 0 320 90" preserveAspectRatio="none" aria-hidden="true">'+waveGraphic()+'</svg><input aria-label="Inicio del fragmento" type="range" id="studio-start" min="0" max="'+maxStart+'" step="1" value="'+S.start+'"><div class="studio-time-labels"><span>0:00</span><span>'+(dur?fns.minutes(dur):'Duración por confirmar')+'</span></div><div class="studio-duration-heading"><span>Duración del fragmento</span><b id="studio-clip-label">'+S.clip+' segundos</b></div><input aria-label="Duración del fragmento" type="range" id="studio-clip" min="5" max="'+maxClip+'" step="1" value="'+S.clip+'"><div class="studio-time-labels"><span>5 s</span><span>'+maxClip+' s</span></div><small class="studio-wave-note">'+(S.wavePeaks?'Forma de onda real':'Línea de tiempo · onda no disponible todavía')+'</small></div>'
  :'<div class="studio-time-labels"><span>Reproducción completa</span><span class="studio-time-value">'+(dur?fns.minutes(dur):'Sin duración')+'</span></div>'
 +'<p class="studio-note">La story seguirá visible mientras se reproduce la canción (hasta 60 minutos).</p>')+'</div></div>';
}
function waveGraphic(){var total=Math.max(1,Number(S.selected&&S.selected.duration)||S.start+S.clip,S.start+S.clip),x=4+312*S.start/total,w=312*S.clip/total,peaks=S.wavePeaks,html='<rect x="'+x+'" y="3" width="'+w+'" height="84" rx="5" fill="#d5fa471a" stroke="#d5fa47" stroke-width="1.8"/>';for(var i=0;i<76;i++){var px=6+i*308/75,h=peaks?Math.max(3,72*peaks[i]):8;html+='<rect x="'+px+'" y="'+(45-h/2)+'" width="2.6" height="'+h+'" rx="1.3" fill="'+(px>=x&&px<=x+w?'#d5fa47':'#777789')+'"/>'}return html}
function refreshWave(){var d=Number(S.selected&&S.selected.duration)||0;S.clip=fns.clamp(S.clip,5,Math.max(5,Math.min(120,d||120)));S.start=fns.clamp(S.start,0,d?Math.max(0,d-S.clip):600);var a=$('#studio-start'),b=$('#studio-clip-label'),range=$('#studio-wave-range'),svg=$('#studio-wave');if(a){a.max=d?Math.max(0,d-S.clip):600;a.value=S.start}if(b)b.textContent=S.clip+' segundos';if(range)range.textContent=fns.minutes(S.start)+' – '+fns.minutes(S.start+S.clip);if(svg)svg.innerHTML=waveGraphic()}
async function loadWave(){if(!S||!S.selected||S.waveTrack===S.selected)return;var st=S,track=S.selected;st.waveTrack=track;st.wavePeaks=null;var src=fns.url(track);if(!src)return;var ctrl=new AbortController(),timer=setTimeout(function(){ctrl.abort()},15000),ctx;try{var res=await fetch(src,{signal:ctrl.signal});if(!res.ok||!res.body)throw Error('Audio no disponible');var reader=res.body.getReader(),parts=[],size=0;while(true){var next=await reader.read();if(next.done)break;size+=next.value.length;if(size>12582912){await reader.cancel();throw Error('Audio grande')}parts.push(next.value)}var bytes=new Uint8Array(size),at=0;parts.forEach(function(p){bytes.set(p,at);at+=p.length});var AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;ctx=new AC();var audio=await ctx.decodeAudioData(bytes.buffer),data=audio.getChannelData(0),peaks=[];for(var i=0;i<76;i++){var lo=Math.floor(i*data.length/76),hi=Math.floor((i+1)*data.length/76),peak=0;for(var j=lo;j<hi;j+=Math.max(1,Math.floor((hi-lo)/2000)))peak=Math.max(peak,Math.abs(data[j]));peaks.push(peak)}var norm=Math.max(.01,...peaks);if(S!==st||S.selected!==track)return;S.wavePeaks=peaks.map(function(p){return p/norm});if(!track.duration)track.duration=Math.floor(audio.duration);updateSelectionMarkup()}catch(e){}finally{clearTimeout(timer);if(ctx)ctx.close().catch(function(){})}}
function updateSelectionMarkup(){
 var box=$('#studio-selected-box');if(box)box.innerHTML=selectedMarkup();
}
function showApplePreview(){
 var root=$('#studio-apple-preview');if(!root)return;
 if(!S.applePreview){root.replaceChildren();return}
 var embed=appleEmbedURL(S.applePreview);
 if(!embed){root.textContent='Vista previa no disponible para esta canción. Puedes abrirla en Apple Music.';return}
 var section=document.createElement('div');section.className='studio-official-player';
 var title=document.createElement('div');title.className='studio-official-header';title.textContent='▶ Escucha oficial: '+S.applePreview.title+' — '+S.applePreview.artist;
 var frame=document.createElement('iframe');frame.src=embed;frame.title='Reproductor oficial Apple Music';frame.loading='lazy';
 frame.width='100%';frame.height='150';frame.style.cssText='width:100%;height:150px;border:0;border-radius:13px;background:#1c1b29';
 frame.setAttribute('allow','autoplay *; encrypted-media *; clipboard-write');
 frame.referrerPolicy='strict-origin-when-cross-origin';
 var note=document.createElement('p');note.className='studio-note';
 note.textContent='Apple Music permite preescuchar mediante su reproductor oficial. Para musicalizar una Story necesitas una licencia independiente.';
 section.append(title,frame,note);
 var official=safeCatalogLink(S.applePreview.link||'');
 if(official&&/^https:\/\/music\.apple\.com\//.test(official)){
  var openTrack=document.createElement('a');openTrack.href=official;openTrack.target='_blank';openTrack.rel='noopener noreferrer';openTrack.className='studio-note';openTrack.textContent='Ver canción en Apple Music ↗';section.appendChild(openTrack);
 }
 root.replaceChildren(section);
}

function renderSearchMessage(msg){
 var target=$('#studio-results');if(target)target.innerHTML='<div class="studio-message">'+fns.esc(msg)+'</div>';
}
function paintResults(){
 var box=$('#studio-results');if(!box||!S||S.panel!=='music')return;
 if(S.loading){renderSearchMessage('Buscando canciones…');return}
 var q=S.searchTerm.trim(),list=q.length>=2?(S.results||[]):(S.library||[]).slice(0,12);
 if(q.length<2){
  box.innerHTML='<div class="studio-suggest">'
    +['Shock The World','Bad Bunny','Karol G','electronic','piano'].map(function(t){return '<button type="button" data-studio-suggest="'+fns.esc(t)+'">'+fns.esc(t)+'</button>'}).join('')+'</div>'
    +(list.length?'<div class="studio-section-count">Tus canciones recientes</div>':'');
 }else if(!list.length){
  box.innerHTML='<div class="studio-message">No encontramos coincidencias ahora. Prueba otro nombre o artista.</div>'
  +'<button type="button" class="studio-action secondary" data-license-query="1">Consultar autorización para «'+fns.esc(q)+'»</button>';return;
 }else box.innerHTML='';
 box.insertAdjacentHTML('beforeend',list.map(function(t,i){
  var art=imgSrc(t.artwork);
  return '<button type="button" class="studio-song studio-unified-song" data-unified-song="'+i+'">'
   +(art?'<img class="studio-art" loading="lazy" alt="" src="'+fns.esc(art)+'">':'<span class="studio-art" aria-hidden="true" style="display:grid;place-items:center;font-size:21px">♫</span>')
   +'<span class="studio-song-main"><span class="studio-song-title">'+fns.esc(t.title||'Sin título')+'</span><span class="studio-song-artist">'+fns.esc(t.artist||'Artista')+'</span>'
   +(t.album?'<span class="studio-song-meta">'+fns.esc(t.album)+'</span>':'')+'</span>'
   +'<span class="studio-song-time">'+(t.duration?fns.minutes(t.duration):'♫')+'</span></button>';
 }).join(''));
}
function updateResultsFromLibrary(){
 if(!S)return;
 var q=S.searchTerm.trim().toLocaleLowerCase();
 S.results=S.library.filter(function(t){return !q||String(t.title+' '+t.artist).toLocaleLowerCase().includes(q)});
 S.loading=false;paintResults();
}
async function loadLibrary(){
 if(!S||!opts.db)return;
 var out=await opts.db.from('music_library').select('id,title,artist,path,duration_seconds').order('created_at',{ascending:false}).limit(100);
 if(!S)return;
 if(out.error){renderSearchMessage('No se pudo leer tu biblioteca: '+out.error.message);return}
 try{await opts.prepareMedia((out.data||[]).map(function(t){return t.path}))}catch(e){setError(e.message);return}if(!S)return;S.library=(out.data||[]).map(function(t){return {source:'library',id:t.id,title:t.title,artist:t.artist||'',path:t.path,duration:Number(t.duration_seconds)||0,artwork:'',link:''}});
 if(S.catalog==='library')updateResultsFromLibrary();
 if(S.catalog==='all'&&!S.searchTerm.trim())paintResults();
}
function safeCatalogLink(s){
 try{var u=new URL(s);if(u.protocol!=='https:')return '';
 if(['music.apple.com','itunes.apple.com','musicbrainz.org'].includes(u.hostname))return u.href;
 return '';}catch(e){return ''}
}
function normalizeSong(x){return String(x||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()}
function songSearchScore(t,q){
 var title=normalizeSong(t.title),artist=normalizeSong(t.artist),needle=normalizeSong(q),score=0;
 if(title===needle)score+=110;
 if(title.startsWith(needle))score+=60;
 if(title.includes(needle))score+=35;
 if(artist===needle)score+=80;
 if(artist.includes(needle))score+=30;
 needle.split(' ').filter(function(w){return w.length>1}).forEach(function(w){if(title.includes(w))score+=14;if(artist.includes(w))score+=9});
 if(t.source==='library')score+=24;
 if(t.source==='popular')score+=12;
 return score;
}
async function searchAllMusic(){
 if(!S||S.catalog!=='all')return;
 if(searchAbort)searchAbort.abort();
 var q=S.searchTerm.trim();
 if(q.length<2){S.results=[];S.loading=false;paintResults();return}
 var token=searchAbort=new AbortController();
 var timeout=setTimeout(function(){token.abort()},10000);
 S.loading=true;paintResults();
 function get(url){return fetch(url,{signal:token.signal}).then(function(r){if(!r.ok)throw Error('HTTP '+r.status);return r.json()})}
 try{
  var base='https://itunes.apple.com/search?term='+encodeURIComponent(q)+'&entity=song&media=music&limit=35&country=';
  var values=await Promise.allSettled([
   get(base+'CR'),get(base+'US'),
   get('https://api.audius.co/v1/tracks/search?query='+encodeURIComponent(q)+'&limit=35&app_name=BYAN_BZ_Digital_Hub'),
   get('https://api.openverse.org/v1/audio/?q='+encodeURIComponent(q)+'&license=cc0,by,pdm&category=music&page_size=30'),
   opts.db.from('music_library').select('id,title,artist,path,duration_seconds').order('created_at',{ascending:false}).limit(100)
  ]);
  if(!S||searchAbort!==token||S.catalog!=='all')return;
  var songs=[],seen=new Set();
  function add(t){if(!t||!t.title)return;var key=t.source+'|'+normalizeSong(t.title)+'|'+normalizeSong(t.artist)+'|'+normalizeSong(t.album);if(seen.has(key))return;seen.add(key);songs.push(t)}
  [0,1].forEach(function(n){
   var data=values[n].status==='fulfilled'?values[n].value:{};
   (Array.isArray(data.results)?data.results:[]).filter(function(t){return t&&t.kind==='song'&&t.trackName&&t.artistName}).forEach(function(t){
    add({source:'popular',id:String(t.trackId||''),title:String(t.trackName).slice(0,100),artist:String(t.artistName).slice(0,100),
      album:String(t.collectionName||'').slice(0,100),duration:Math.round(Number(t.trackTimeMillis||0)/1000),
      artwork:String(t.artworkUrl100||'').replace(/^http:/,'https:'),link:safeCatalogLink(t.trackViewUrl||t.collectionViewUrl||'')});
   });
  });
  var audius=values[2].status==='fulfilled'?values[2].value:{};
  (Array.isArray(audius.data)?audius.data:[]).filter(function(t){
   return t&&/^[A-Za-z0-9_-]{2,100}$/.test(String(t.id||''))&&t.is_streamable!==false&&(!t.access||t.access.stream!==false)&&!t.is_delete;
  }).forEach(function(t){add({source:'audius',id:String(t.id),title:String(t.title||'').slice(0,100),
    artist:String(t.user&&t.user.name||'Artista').slice(0,100),duration:Number(t.duration)||0,
    artwork:String(t.artwork&&(t.artwork['150x150']||t.artwork['480x480'])||''),
    link:safeLink(t.permalink||'')})});
  var ov=values[3].status==='fulfilled'?values[3].value:{};
  (Array.isArray(ov.results)?ov.results:[]).filter(function(t){
   return t&&['cc0','by','pdm'].includes(String(t.license||'').toLowerCase())&&safeHTTPS(t.url)&&safeHTTPS(t.foreign_landing_url)&&(!t.category||t.category==='music');
  }).forEach(function(t){
   var raw=Number(t.duration)||0,seconds=raw>7200?Math.round(raw/1000):Math.round(raw),lic=String(t.license).toLowerCase();
   add({source:'openverse',id:String(t.id||''),title:String(t.title||'Audio').slice(0,100),artist:String(t.creator||'Artista').slice(0,100),
    duration:seconds>=5&&seconds<=7200?seconds:0,artwork:String(t.thumbnail||''),audioUrl:safeHTTPS(t.url),link:safeHTTPS(t.foreign_landing_url),
    license:lic,licenseUrl:safeHTTPS(t.license_url),attribution:String(t.attribution||((t.title||'Audio')+' — '+(t.creator||'Artista'))).slice(0,450)});
  });
  if(values[4].status==='fulfilled'&&values[4].value&&!values[4].value.error){
   S.library=(values[4].value.data||[]).map(function(t){return {source:'library',id:t.id,title:t.title,artist:t.artist||'',path:t.path,duration:Number(t.duration_seconds)||0,artwork:''}});
   S.libraryLoaded=true;S.library.forEach(add);
  }
  if(normalizeSong(q).includes('shock the world')&&!songs.some(function(t){return t.source==='popular'&&normalizeSong(t.artist).includes('that boy franco')&&normalizeSong(t.title).includes('shock the world')})){
   add({source:'popular',id:'shock-franco',title:'Shock The World',artist:'That Boy Franco',album:'Shock The World - Single',duration:0,artwork:'',link:'https://music.apple.com/us/album/shock-the-world-single/1856891416'});
  }
  songs.sort(function(a,b){return songSearchScore(b,q)-songSearchScore(a,q)});
  S.results=songs.slice(0,110);S.loading=false;paintResults();
 }catch(e){if(S&&searchAbort===token){S.results=[];S.loading=false;renderSearchMessage('No se pudo completar la búsqueda. Prueba otra vez.')}}
 finally{clearTimeout(timeout)}
}

async function searchPopular(){
 if(!S||S.catalog!=='popular')return;
 if(searchAbort)searchAbort.abort();
 var q=S.searchTerm.trim();if(q.length<2){S.results=[];S.loading=false;paintResults();return}
 var token=searchAbort=new AbortController();
 S.loading=true;paintResults();
 try{
   var url='https://itunes.apple.com/search?term='+encodeURIComponent(q)+'&entity=song&media=music&country=CR&limit=45';
   var response=await fetch(url,{signal:token.signal});
   if(!response.ok)throw Error('Apple Music no respondió (HTTP '+response.status+')');
   var body=await response.json();
   if(token!==searchAbort||!S||S.catalog!=='popular')return;
   if(!Array.isArray(body.results))throw Error('Respuesta musical no reconocida');
   var songs=body.results.filter(function(t){return t&&t.kind==='song'&&t.trackName&&t.artistName});
   if(!songs.length){
      response=await fetch('https://itunes.apple.com/search?term='+encodeURIComponent(q)+'&entity=song&media=music&country=US&limit=35',{signal:token.signal});
      if(response.ok){var alt=await response.json();songs=Array.isArray(alt.results)?alt.results.filter(function(t){return t&&t.kind==='song'&&t.trackName&&t.artistName}):[]}
   }
   if(token!==searchAbort||!S||S.catalog!=='popular')return;
   var seen=new Set();
   S.results=songs.filter(function(t){
     var key=(String(t.trackName)+'|'+String(t.artistName)).toLowerCase();
     if(seen.has(key))return false;seen.add(key);return true;
   }).map(function(t){return {
     source:'popular',provider:'Apple Music',id:String(t.trackId||''),
     title:String(t.trackName).slice(0,140),artist:String(t.artistName).slice(0,100),
     album:String(t.collectionName||'').slice(0,120),duration:Math.round((t.trackTimeMillis||0)/1000),
     artwork:String(t.artworkUrl100||'').replace(/^http:/,'https:'),
     link:safeCatalogLink(t.trackViewUrl||t.collectionViewUrl||'')
   }});
   S.loading=false;paintResults();
 }catch(e){
   if(e.name==='AbortError')return;
   if(token!==searchAbort||!S)return;
   S.loading=false;S.results=[];renderSearchMessage('No se pudo consultar música popular ahora: '+e.message+'. Prueba «Para mi Story» o vuelve a intentarlo.');
 }
}

async function searchOpenverse(){
 if(!S||S.catalog!=='openverse')return;
 if(searchAbort)searchAbort.abort();
 var q=S.searchTerm.trim();if(q.length<2){S.results=[];S.loading=false;paintResults();return}
 var token=searchAbort=new AbortController();S.loading=true;paintResults();
 try{
  var url='https://api.openverse.org/v1/audio/?q='+encodeURIComponent(q)+'&license=cc0,by,pdm&category=music&page_size=30';
  var response=await fetch(url,{signal:token.signal});
  if(!response.ok)throw Error('Openverse temporalmente no disponible (HTTP '+response.status+')');
  var body=await response.json();
  if(token!==searchAbort||!S||S.catalog!=='openverse')return;
  if(!Array.isArray(body.results))throw Error('La respuesta de Openverse no es válida');
  var seen=new Set();
  S.results=body.results.filter(function(t){
    if(!t||!['cc0','by','pdm'].includes(String(t.license||'').toLowerCase()))return false;
    var u=safeHTTPS(t.url),origin=safeHTTPS(t.foreign_landing_url);
    if(!u||!origin||seen.has(u)||t.category&&t.category!=='music')return false;
    seen.add(u);return true;
  }).map(function(t){
    var n=Number(t.duration)||0; /* Openverse supplies milliseconds in the indexed audio API */
    var seconds=n>7200?Math.round(n/1000):Math.round(n);
    var l=String(t.license||'').toLowerCase();
    var licLink=safeHTTPS(t.license_url)||'';
    return {source:'openverse',id:String(t.id||''),title:String(t.title||'Sin título').slice(0,100),
      artist:String(t.creator||'Autor sin identificar').slice(0,100),
      duration:seconds>=5&&seconds<=7200?seconds:0,
      artwork:String(t.thumbnail||''),audioUrl:safeHTTPS(t.url),link:safeHTTPS(t.foreign_landing_url),
      license:l,licenseUrl:licLink,attribution:String(t.attribution||((t.title||'Audio')+' — '+(t.creator||'Autor')+' · '+l.toUpperCase())).slice(0,450)};
  });
  S.loading=false;paintResults();
 }catch(e){
  if(e.name==='AbortError')return;
  if(token!==searchAbort||!S)return;
  S.results=[];S.loading=false;renderSearchMessage('Openverse no está disponible: '+e.message+'. Puedes probar más tarde o usar tu biblioteca.');
 }
}
async function searchAudius(){
 if(!S||S.catalog!=='audius')return;
 if(searchAbort)searchAbort.abort();
 var q=S.searchTerm.trim();
 if(q.length<2){S.results=[];S.loading=false;paintResults();return}
 searchAbort=new AbortController();var token=searchAbort;
 S.loading=true;paintResults();
 try{
  var url='https://api.audius.co/v1/tracks/search?query='+encodeURIComponent(q)+'&limit=35&sort_method=relevant&app_name=BYAN_BZ_Digital_Hub';
  var response=await fetch(url,{signal:token.signal});
  if(!response.ok)throw Error('Servidor musical temporalmente no disponible (HTTP '+response.status+')');
  var json=await response.json();
  if(!S||token!==searchAbort||S.catalog!=='audius')return;
  var tracks=Array.isArray(json.data)?json.data:[];
  var seen=new Set();
  function norm(x){return String(x||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim()}
  var normalized=norm(q),requestedArtist=norm(S.searchArtist);
  var words=normalized.split(/\s+/).filter(function(w){return w.length>1});
  S.results=tracks.filter(function(t){
    if(!t||!/^[A-Za-z0-9_-]{2,100}$/.test(String(t.id||''))||t.is_streamable===false||(t.access&&t.access.stream===false)||t.is_delete)return false;
    if(seen.has(t.id))return false;seen.add(t.id);return true;
  }).map(function(t){
    var title=String(t.title||'Sin título'),artist=String((t.user&&t.user.name)||'Artista');
    var nt=norm(title),na=norm(artist),score=0;
    if(nt===normalized)score+=95;
    if(nt.startsWith(normalized))score+=55;
    if(nt.includes(normalized))score+=35;
    if(na.includes(normalized))score+=25;
    words.forEach(function(w){if(nt.includes(w))score+=8;if(na.includes(w))score+=4});
    if(requestedArtist&&na.includes(requestedArtist))score+=40;
    score+=Math.min(12,Math.log10(Math.max(1,Number(t.play_count)||1))*2);
    return {source:'audius',id:String(t.id),title:title.slice(0,100),
      artist:artist.slice(0,100),duration:Math.max(0,Number(t.duration)||0),score:score,
      artwork:String((t.artwork&&(t.artwork['150x150']||t.artwork['480x480']))||''),
      link:safeLink(t.permalink||'')};
  }).sort(function(a,b){return b.score-a.score}).slice(0,35);
  S.loading=false;paintResults();
 }catch(e){
  if(e.name==='AbortError')return;
  if(!S||token!==searchAbort)return;
  S.results=[];S.loading=false;
  renderSearchMessage('No se pudo buscar en Audius: '+e.message+'. Prueba otra vez o usa Mis audios.');
 }
}
function setSource(source){
 if(!S)return;
 if(searchAbort)searchAbort.abort();
 S.catalog=source;S.results=[];S.loading=false;S.applePreview=null;S.licenseTarget=null;stopAudio();
 setPanel('music');
 if(source==='audius'&&S.searchTerm.length>=2)searchAudius();
 if(source==='popular'&&S.searchTerm.length>=2)searchPopular();
 if(source==='openverse'&&S.searchTerm.length>=2)searchOpenverse();
}
function onSongSelected(i){
 var t=S.searchTerm.trim().length>=2?S.results[i]:S.library[i];if(!t)return;
 if(t.source==='popular'){S.selected=null;S.applePreview=t;S.licenseTarget=t;stopAudio();setPanel('music');return}
 S.selected=t;S.wavePeaks=null;S.waveTrack=null;S.applePreview=null;S.licenseTarget=null;S.start=0;S.clip=Math.min(15,Math.max(5,t.duration||15));S.mode='clip';S.licenseConfirmed=false;stopAudio();setPanel('music');
}
function listen(){
 if(!S||!S.selected)return;
 if(listenAudio){stopAudio();var btn=$('#studio-listen');if(btn)btn.textContent='▶ Escuchar';return}
 var src=fns.url(S.selected);
 if(!src){setError('Esta canción no tiene una fuente reproducible.');return}
 try{
  listenAudio=new Audio(src);listenAudio.preload='metadata';
  var current=listenAudio;
  listenAudio.addEventListener('loadedmetadata',function(){
    if(!S||current!==listenAudio)return;
    var known=Number(S.selected.duration)||0;
    if(!known&&Number.isFinite(current.duration)&&current.duration>0){S.selected.duration=Math.round(current.duration);updateSelectionMarkup()}
    var start=S.mode==='full'?0:S.start;
    try{current.currentTime=Math.min(start,Math.max(0,current.duration-0.5))}catch(e){}
  },{once:true});
  listenAudio.addEventListener('timeupdate',function(){
    if(!S||current!==listenAudio)return;
    showStudioLyrics(current.currentTime);
    if(S.mode==='clip'&&current.currentTime>=listenEndsAt)stopAudio();
  });
  listenAudio.addEventListener('ended',function(){if(current===listenAudio)stopAudio()});
  listenAudio.addEventListener('error',function(){setError('No se pudo reproducir este tema. Prueba otra canción o sube tu audio.');stopAudio()});
  listenEndsAt=S.mode==='full'?Number.POSITIVE_INFINITY:S.start+S.clip;
  listenAudio.play().then(function(){var b=$('#studio-listen');if(b)b.textContent='❚❚ Pausar'}).catch(function(e){setError('El navegador bloqueó o no pudo reproducir esta canción. Selecciona otra.');stopAudio()});
 }catch(e){setError('No se pudo abrir el audio.');stopAudio()}
}
function setError(s){var b=$('#studio-error');if(b)b.textContent=s||''}
function setStatus(s){var b=$('#studio-status');if(b)b.textContent=s||''}
function metadataFromAudio(file){
 return new Promise(function(resolve){
  var temp=URL.createObjectURL(file),a=new Audio();var done=false;
  function finish(v){if(done)return;done=true;a.removeAttribute('src');a.load();URL.revokeObjectURL(temp);resolve(v)}
  a.addEventListener('loadedmetadata',function(){finish(Number.isFinite(a.duration)?Math.round(a.duration):0)},{once:true});
  a.addEventListener('error',function(){finish(0)},{once:true});
  a.preload='metadata';a.src=temp;
  setTimeout(function(){finish(0)},6000);
 });
}
async function uploadMusic(){
 if(!S||S.busy||!opts.isAdmin())return;
 var file=$('#studio-upload-audio')&&$('#studio-upload-audio').files[0];
 var title=($('#studio-upload-title')&&$('#studio-upload-title').value.trim())||file&&file.name.replace(/\.[^.]+$/,'').slice(0,120);
 var artist=($('#studio-upload-artist')&&$('#studio-upload-artist').value.trim())||'Artista';
 var rights=$('#studio-rights')&&$('#studio-rights').checked;
 var basis=$('#studio-rights-basis')&&$('#studio-rights-basis').value||'original';
 var reference=$('#studio-rights-reference')&&$('#studio-rights-reference').value.trim()||'';
 if(!file){setError('Selecciona un archivo de música primero.');return}
 if(!rights){setError('Confirma que tienes permiso para publicar este audio.');return}
 if(!['original','open_license','direct_permission','commercial_license'].includes(basis)){setError('Selecciona el tipo de autorización.');return}
 if(basis!=='original'&&reference.length<6){setError('Anota el enlace, número de licencia o referencia del permiso.');return}
 if(!title){setError('Escribe el nombre de la canción.');return}
 if(file.size>12582912){setError('El audio supera 12 MB. Prueba un MP3 más comprimido.');return}
 var ext=(file.name.match(/\.(mp3|ogg|wav|m4a)$/i)||[])[1];
 if(!ext){setError('Formato no compatible. Usa MP3, WAV, OGG o M4A.');return}
 var mime={mp3:'audio/mpeg',ogg:'audio/ogg',wav:'audio/wav',m4a:'audio/mp4'}[ext.toLowerCase()];
 var blob=file.type===mime?file:file.slice(0,file.size,mime);
 var path='audio/library/'+crypto.randomUUID()+'.'+ext.toLowerCase();
 S.busy=true;setStatus('Guardando canción en tu biblioteca…');setError('');
 try{
  var duration=await metadataFromAudio(blob);
  await opts.uploadFile(path,blob);
  var out=await opts.db.from('music_library').insert({title:title.slice(0,140),artist:artist.slice(0,100),path:path,duration_seconds:duration||null,rights_confirmed:true,rights_basis:basis,rights_reference:reference.slice(0,900)}).select('id,title,artist,path,duration_seconds').single();
  if(out.error){await opts.db.storage.from('byan-stories').remove([path]);throw Error(out.error.message)}
  var r=out.data;
  S.selected={source:'library',id:r.id,title:r.title,artist:r.artist,path:r.path,duration:r.duration_seconds||0};
  S.mode='clip';S.start=0;S.clip=Math.min(15,S.selected.duration||15);
  S.catalog='all';S.searchTerm='';S.results=[];setPanel('music');await loadLibrary();
  setStatus('Canción guardada. Ya puedes elegir fragmento o reproducción completa.');
 }catch(e){setError('Error al guardar canción: '+e.message)}
 finally{if(S)S.busy=false}
}
function attachEvents(){
 var root=$('#studio-root');if(!root)return;
 root.addEventListener('click',function(e){
  var t=e.target.closest('button');if(!t)return;
  if(t.id==='studio-cancel'){opts.removeLayer();return}
  if(t.id==='studio-publish'){publish();return}
  if(t.dataset.studioPanel){setPanel(t.dataset.studioPanel);return}
  if(t.dataset.photoFit){S.fit=t.dataset.photoFit;preview();return}
  if(t.id==='studio-photo-reset'){S.photoX=50;S.photoY=50;S.photoZoom=1;preview();return}
  if(t.dataset.studioFilter){S.filter=t.dataset.studioFilter;setPanel('filters');preview();return}
  if(t.dataset.studioSource){setSource(t.dataset.studioSource);return}
  if(t.dataset.applePlay!==undefined){var chosen=S.results[Number(t.dataset.applePlay)];if(!chosen||chosen.source!=='popular')return;S.applePreview=chosen;showApplePreview();var player=$('#studio-apple-preview');if(player)player.scrollIntoView({block:'nearest',behavior:'smooth'});return}
  if(t.dataset.findCc!==undefined){var free=S.results[Number(t.dataset.findCc)];if(!free)return;S.searchTerm=free.title;S.searchArtist=free.artist;S.applePreview=null;setSource('openverse');return}
  if(t.dataset.studioSong!==undefined){onSongSelected(Number(t.dataset.studioSong));return}
  if(t.dataset.unifiedSong!==undefined){onSongSelected(Number(t.dataset.unifiedSong));return}
  if(t.dataset.licenseHit!==undefined){var track=S.results[Number(t.dataset.licenseHit)];if(!track||track.source!=='popular')return;S.licenseTarget=track;updateLicensePanel();var panel=$('#studio-license-panel');if(panel)panel.scrollIntoView({behavior:'smooth',block:'nearest'});return}
  if(t.dataset.licenseQuery!==undefined){if(!S.searchTerm.trim())return;S.licenseTarget={title:S.searchTerm.trim().slice(0,140),artist:S.searchArtist||'Artista por confirmar',source:'popular'};updateLicensePanel();return}
  if(t.id==='studio-search-hits'){setSource('popular');return}
  if(t.id==='studio-request-license'){var message=licenseRequestText(S.licenseTarget),area=$('#studio-license-request-text');if(navigator.clipboard&&navigator.clipboard.writeText){navigator.clipboard.writeText(message).then(function(){setStatus('Solicitud copiada. Envíala al titular de los derechos.')}).catch(function(){if(area){area.focus();area.select()}setStatus('Selecciona el texto y cópialo.')})}else if(area){area.focus();area.select();setStatus('Selecciona el texto y cópialo.')}return}
  if(t.id==='studio-open-feed'){window.open('https://www.feed.fm/clips','_blank','noopener,noreferrer');return}
  if(t.id==='studio-licensed-import'){var track=S.licenseTarget;if(!track)return;var upload=root.querySelector('.studio-uploads');if(upload){upload.open=true;var ti=$('#studio-upload-title'),ar=$('#studio-upload-artist'),basis=$('#studio-rights-basis');if(ti)ti.value=track.title;if(ar)ar.value=track.artist;if(basis)basis.value='commercial_license';upload.scrollIntoView({behavior:'smooth',block:'center'})}return}
  if(t.dataset.studioSuggest){S.searchTerm=t.dataset.studioSuggest;S.applePreview=null;S.licenseTarget=null;setPanel('music');searchAllMusic();return}
  if(t.dataset.findPlayable!==undefined){var hit=S.results[Number(t.dataset.findPlayable)];if(!hit)return;S.searchTerm=hit.title;S.searchArtist=hit.artist;S.applePreview=null;setSource('audius');return}
  if(t.id==='studio-clear-song'){S.selected=null;S.mode='clip';S.start=0;stopAudio();setPanel('music');return}
  if(t.dataset.studioMode){S.mode=t.dataset.studioMode;S.start=S.mode==='full'?0:S.start;stopAudio();updateSelectionMarkup();return}
  if(t.id==='studio-listen'){listen();return}
  if(t.id==='studio-upload-track'){uploadMusic();return}
  if(t.id==='studio-pixabay-music'){window.open('https://pixabay.com/music/','_blank','noopener,noreferrer');return}
  if(t.id==='studio-mixkit-music'){window.open('https://mixkit.co/free-stock-music/','_blank','noopener,noreferrer');return}
  if(t.id==='studio-my-music'){var details=root.querySelector('.studio-uploads');if(details){details.open=true;details.scrollIntoView({behavior:'smooth',block:'center'})}return}
  if(t.id==='studio-go-music'){setPanel('music');return}
  if(t.id==='studio-stamp-lyric'){
   var secs=listenAudio?listenAudio.currentTime:(S.start||0),mm=Math.floor(secs/60),ss=(secs%60).toFixed(2).padStart(5,'0'),area=$('#studio-lyrics-lrc');if(!area)return;
   var stamp='['+String(mm).padStart(2,'0')+':'+ss+']';
   var at=area.selectionStart||0;area.value=area.value.slice(0,at)+(at&&area.value[at-1]!=='\n'?'\n':'')+stamp+area.value.slice(at);S.lyricsLrc=area.value;area.focus();area.selectionStart=area.selectionEnd=area.value.indexOf(stamp,at)+stamp.length;preview();return;
  }
  if(t.id==='studio-check-lyrics'){
   var count=parseTimedLyrics(S.lyricsLrc).length,info=$('#studio-lyrics-info');if(info)info.textContent=count?count+' frases sincronizadas.':'No se encontraron marcas válidas. Usa [00:05.00]Texto';return;
  }
 });
 root.addEventListener('input',function(e){
  var t=e.target;
  if(t.id==='studio-photo-x')S.photoX=fns.clamp(t.value,0,100);
  if(t.id==='studio-photo-y')S.photoY=fns.clamp(t.value,0,100);
  if(t.id==='studio-photo-zoom')S.photoZoom=fns.clamp(t.value,1,3);
  if(['studio-photo-x','studio-photo-y','studio-photo-zoom'].includes(t.id)){preview();if(t.id==='studio-photo-zoom'){var b=t.closest('label').querySelector('b');if(b)b.textContent=Math.round(S.photoZoom*100)+'%'}return}
  if(t.id==='studio-text-value')S.caption=t.value;
  if(t.id==='studio-text-color')S.captionColor=t.value;
  if(t.id==='studio-text-position')S.captionPosition=t.value;
  if(t.id==='studio-emoji')S.emoji=t.value;
  if(['studio-text-value','studio-text-color','studio-text-position','studio-emoji'].includes(t.id)){preview();return}
  if(t.id==='studio-collection'){S.collection=t.value;S.pinned=!!t.value}if(t.id==='studio-title')S.title=t.value;
  if(t.id==='studio-highlight'){S.pinned=t.checked;if(!t.checked){S.collection='';var c=$('#studio-collection');if(c)c.value=''}}
  if(t.id==='studio-license-confirm')S.licenseConfirmed=t.checked;
  if(t.id==='studio-lyrics-enabled')S.lyricsEnabled=t.checked;
  if(t.id==='studio-lyrics-lrc')S.lyricsLrc=t.value;
  if(t.id==='studio-lyrics-style')S.lyricsStyle=t.value;
  if(['studio-lyrics-enabled','studio-lyrics-lrc','studio-lyrics-style'].includes(t.id)){preview();return}
  if(t.id==='studio-no-music-duration')S.noMusicDuration=fns.clamp(t.value,5,20);
  if(t.id==='studio-search'){
   S.searchTerm=t.value;S.searchArtist='';S.applePreview=null;S.licenseTarget=null;
   updateLicensePanel();showApplePreview();
   if(searchTimer)clearTimeout(searchTimer);
   if(searchAbort){searchAbort.abort();searchAbort=null}
   if(S.searchTerm.trim().length<2){S.results=[];S.loading=false;paintResults()}
   else {S.loading=true;paintResults();searchTimer=setTimeout(searchAllMusic,480)}
   return;
  }
  if(t.id==='studio-start'){S.start=Number(t.value);stopAudio();refreshWave();return}
  if(t.id==='studio-clip'){S.clip=Number(t.value);stopAudio();refreshWave();return}
 });
 root.addEventListener('change',function(e){
   var t=e.target;if(t.id==='studio-photo-file'){setPhoto(t.files[0])}if(t.id==='studio-start'||t.id==='studio-clip'){updateSelectionMarkup()}
 });
 var canvas=$('#studio-canvas'),pointer=null;
 canvas.addEventListener('pointerdown',function(e){if(!S.file&&!S.editing)return;pointer={x:e.clientX,y:e.clientY,sx:S.photoX,sy:S.photoY};try{canvas.setPointerCapture(e.pointerId)}catch(err){}});
 canvas.addEventListener('pointermove',function(e){
  if(!pointer)return;
  S.photoX=fns.clamp(pointer.sx-(e.clientX-pointer.x)*100/(canvas.clientWidth||1),0,100);
  S.photoY=fns.clamp(pointer.sy-(e.clientY-pointer.y)*100/(canvas.clientHeight||1),0,100);preview();
 });
 canvas.addEventListener('pointerup',function(){pointer=null});canvas.addEventListener('pointercancel',function(){pointer=null});
}
function setPhoto(file){
 if(previewURL){URL.revokeObjectURL(previewURL);previewURL=null}
 S.file=file||null;S.videoDuration=0;if(file){previewURL=URL.createObjectURL(file);S.photoX=S.photoY=50;S.photoZoom=1;var crop=$('#studio-crop-controls');if(crop)crop.open=true}preview();
}
function payloadForStory(){
 var t=S.selected;
 var duration=S.noMusicDuration||8;
 if(t){
  if(S.mode==='full'){
   if(!t.duration||t.duration<5||t.duration>3600)throw Error('Para publicar la canción completa necesitamos conocer su duración (de 5 segundos a 60 minutos). Prueba «Elegir segundos».');
   duration=Math.round(t.duration);
  }else duration=Math.round(fns.clamp(S.clip,5,120));
 }
 return {
  title:S.title.trim().slice(0,72),image_filter:S.filter,caption:S.caption.trim().slice(0,280),
  caption_color:S.captionColor,caption_position:S.captionPosition,emoji:S.emoji,
  pinned:!!S.collection,collection_id:S.collection||null,collection_name:((opts.collections||[]).find(function(c){return c.id===S.collection})||{}).name||'',collection_cover:!!(S.editing&&S.editing.collection_cover&&S.editing.collection_id===S.collection&&S.collection),media_type:S.file&&S.file.type.startsWith('video/')||!S.file&&S.editing&&S.editing.media_type==='video'?'video':'image',music_mode:t?S.mode:'clip',music_source:t?t.source:'upload',
  music_track_id:t&&t.source==='audius'?t.id:null,
  music_path:t&&(t.source==='library'||t.source==='upload')?t.path:null,
  music_title:t?t.title.slice(0,100):'',
  music_artist:t?(t.artist||'').slice(0,100):'',
  music_link:t&&t.source==='audius'?safeLink(t.link)||null:null,
  music_external_url:t&&t.source==='openverse'?safeHTTPS(t.audioUrl)||null:null,
  music_license:t&&t.source==='openverse'?String(t.license||'').slice(0,32):'',
  music_license_url:t&&t.source==='openverse'?safeHTTPS(t.licenseUrl)||null:null,
  music_attribution:t&&t.source==='openverse'?String(t.attribution||'').slice(0,450):'',
  music_origin:t&&t.source==='openverse'?safeHTTPS(t.link)||null:null,
  music_track_seconds:t&&t.duration?Math.round(t.duration):null,
  music_start_sec:t&&S.mode==='clip'?Math.round(fns.clamp(S.start,0,7200)):0,
  duration_seconds:duration,
  lyrics_enabled:S.lyricsEnabled,lyrics_lrc:S.lyricsEnabled?S.lyricsLrc:'',lyrics_style:S.lyricsStyle,
  photo_fit:S.fit,photo_x:Math.round(S.photoX*100)/100,photo_y:Math.round(S.photoY*100)/100,
  photo_zoom:Math.round(S.photoZoom*100)/100
 };
}

function verifyAudioBeforePublish(track){
 return new Promise(function(resolve){
   var src=fns.url(track);
   if(!src){resolve({ok:false,message:'La pista no tiene audio reproducible.'});return}
   var media=new Audio(),finished=false;
   var watchdog=setTimeout(function(){done(false,'La fuente no respondió a tiempo. Prueba otro audio.')},10000);
   function done(ok,message){
     if(finished)return;finished=true;clearTimeout(watchdog);
     try{media.pause();media.removeAttribute('src');media.load()}catch(e){}
     resolve({ok:ok,message:message||''});
   }
   media.preload='metadata';
   media.addEventListener('loadedmetadata',function(){
     if(media.readyState>=1){
       if(track.source==='openverse'&&Number.isFinite(media.duration)&&media.duration>0&&media.duration<=7200&&!track.duration)track.duration=Math.round(media.duration);
       done(true,'');
     }
   },{once:true});
   media.addEventListener('error',function(){done(false,'La pista no carga en este navegador. Prueba otra canción o utiliza un audio propio.')},{once:true});
   try{media.src=src;media.load()}catch(e){done(false,'El navegador no puede abrir ese audio.')}
 });
}

async function publish(){
 if(!S||S.busy)return;
 if(!opts.isAdmin()){setError('No tienes permiso para publicar. Inicia sesión como propietario.');return}
 if(!S.file&&!S.editing){setError('Primero elegí una foto o un video con el botón de arriba.');return}
 if(S.selected&&['openverse','audius'].includes(S.selected.source)&&!S.licenseConfirmed){setPanel('music');setError('Antes de publicar, verifica en la fuente original los permisos de sincronización y marca la confirmación debajo de la canción.');return}
 if(S.selected&&S.mode==='clip'&&S.selected.duration && S.start+S.clip>S.selected.duration){
  setPanel('music');setError('El fragmento debe terminar antes que la canción.');return
 }
 if(S.lyricsEnabled&&!parseTimedLyrics(S.lyricsLrc).length){setPanel('lyrics');setError('Añade al menos una frase con tiempo válido [00:05.00]Texto');return}
 var payload;try{payload=payloadForStory()}catch(e){setPanel('music');setError(e.message);return}
 S.busy=true;var btn=$('#studio-publish');btn.disabled=true;btn.textContent='Comprobando audio…';setError('');
 var uploaded=[];
 try{
  if(S.selected){var audioCheck=await verifyAudioBeforePublish(S.selected);if(!audioCheck.ok)throw Error(audioCheck.message)}
  btn.textContent='Publicando…';
  if(S.editing){
    var out=await opts.db.from('stories').update(payload).eq('id',S.editing.id);
    if(out.error)throw Error(out.error.message);
  }else{
    var isVideo=payload.media_type==='video', optimized;
    if(isVideo){if(!['video/mp4','video/webm'].includes(S.file.type)||S.file.size>20971520)throw Error('Usa MP4 o WebM de hasta 20 MB.');optimized=S.file;var v=$('#studio-video-preview');if(v&&Number.isFinite(v.duration)&&!S.selected)payload.duration_seconds=Math.max(5,Math.min(120,Math.ceil(v.duration)));}
    else optimized=await opts.compressPhoto(S.file);
    var extension=isVideo?(optimized.type==='video/mp4'?'mp4':'webm'):optimized.type==='image/webp'?'webp':optimized.type==='image/jpeg'?'jpg':optimized.type==='image/png'?'png':'avif';
    payload.image_path=await opts.uploadFile('images/'+crypto.randomUUID()+'.'+extension,optimized);
    uploaded.push(payload.image_path);
    var created=await opts.db.from('stories').insert(payload).select('id').single();
    if(created.error)throw Error(created.error.message);
  }
  var refreshStories=opts.load;opts.removeLayer();await refreshStories();
 }catch(e){
  setError('No se pudo publicar: '+e.message);
  if(uploaded.length)await opts.db.storage.from('byan-stories').remove(uploaded);
 }finally{if(S){S.busy=false;var b=$('#studio-publish');if(b){b.disabled=false;b.textContent='Publicar'}}}
}
function open(editing,options){
 if(!options.isAdmin())return;
 options.mount('compose',markup());
 opts=options;
 S=initStoryState(editing);
 if(!editing&&options.initialCollection&&(options.collections||[]).some(function(c){return c.id===options.initialCollection})){S.collection=options.initialCollection;S.pinned=true}
 if(editing&&(editing.music_path||editing.music_track_id||editing.music_external_url)){
  S.selected={source:editing.music_source||'upload',
    id:editing.music_track_id||String(editing.music_path||editing.music_external_url||''),
    title:editing.music_title||'Audio',artist:editing.music_artist||'',
    path:editing.music_path||null,link:editing.music_source==='openverse'?(editing.music_origin||''):(editing.music_link||''),
    audioUrl:editing.music_external_url||null,license:editing.music_license||'',licenseUrl:editing.music_license_url||null,attribution:editing.music_attribution||'',
    duration:Number(editing.music_track_seconds)||0};
 }
 var collection=$('#studio-collection');if(collection){(opts.collections||[]).forEach(function(c){var op=document.createElement('option');op.value=c.id;op.textContent=c.name;collection.append(op)});collection.value=S.collection||''}var media=$('.studio-compact-media .studio-file-label');if(media&&editing)media.hidden=true;attachEvents();var crop=$('#studio-crop-controls');if(crop)crop.addEventListener('toggle',syncCropControls);setPanel('music');preview();
}
window.BYAN_STORY_STUDIO={open:open,cleanup:function(){cleanup();S=null;opts=null}};
})();
