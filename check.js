
const $=id=>document.getElementById(id),audio=$('audio');let tracks=[],urls=[],idx=-1,shuffle=false,repeat=false,playlistData=[],collectionFilter=null;
const key=f=>f.nativeUri?('android:'+f.nativeUri):(f.name+'|'+f.size);
let metadataCache={};try{metadataCache=JSON.parse(localStorage.getItem('dwm_meta')||'{}')}catch(e){}
function trackMeta(f){return metadataCache[key(f)]||{title:f.name.replace(/\.[^.]+$/,''),artist:'',album:'',cover:''}}
// Reprise de lecture : conserve le morceau et sa position sur cet appareil.
const PLAYBACK_KEY='dwm_last_playback';let lastPlaybackWrite=0;
function savePlaybackState(force=false){if(idx<0||!tracks[idx])return;const now=Date.now();if(!force&&now-lastPlaybackWrite<4000)return;lastPlaybackWrite=now;try{localStorage.setItem(PLAYBACK_KEY,JSON.stringify({track:key(tracks[idx]),position:Number.isFinite(audio.currentTime)?audio.currentTime:0,wasPlaying:!audio.paused,updatedAt:now}))}catch(e){console.warn('Sauvegarde de la reprise impossible',e)}}
function readPlaybackState(){try{return JSON.parse(localStorage.getItem(PLAYBACK_KEY)||'null')}catch(e){return null}}
function saveTextMetadata(){const compact={};for(const [k,v] of Object.entries(metadataCache))compact[k]={title:v.title||'',artist:v.artist||'',album:v.album||''};try{localStorage.setItem('dwm_meta',JSON.stringify(compact));return true}catch(e){return false}}const meta=()=>idx>=0?trackMeta(tracks[idx]).title:'Aucun morceau';
function safe(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function fmt(s){return isFinite(s)?Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0'):'0:00'}
function updateCover(){
 const box=$('nowCover'),m=idx>=0?trackMeta(tracks[idx]):{},src=m.cover||'';
 box.querySelectorAll('img.cover-art').forEach(x=>x.remove());
 $('coverFallback').style.display=src?'none':'block';
 $('coverLabel').style.display=src?'none':'block';
 if(src){const im=document.createElement('img');im.className='cover-art';im.alt='Pochette de '+(m.title||'l’album');im.src=src;box.insertBefore(im,box.firstChild)}
}
// Intégration Media Session : commandes écran verrouillé, casque et notification média.
function updateMediaSession(){
 if(!('mediaSession' in navigator))return;
 const m=idx>=0?trackMeta(tracks[idx]):{};
 try{
  navigator.mediaSession.metadata=new MediaMetadata({
   title:m.title||'DARKWAVE MUSIC', artist:m.artist||'Fichier local', album:m.album||'DARKWAVE MUSIC',
   artwork:m.cover?[{src:m.cover,sizes:'512x512'}]:[]
  });
  navigator.mediaSession.playbackState=audio.paused?'paused':'playing';
  if(audio.duration&&isFinite(audio.duration)&&navigator.mediaSession.setPositionState){
   navigator.mediaSession.setPositionState({duration:audio.duration,playbackRate:audio.playbackRate,position:Math.min(audio.currentTime,audio.duration)});
  }
 }catch(e){console.debug('Media Session indisponible',e)}
}
if('mediaSession' in navigator){
 const actions={
  play:()=>audio.play().catch(()=>{}), pause:()=>audio.pause(),
  previoustrack:()=>{if(audio.currentTime>3)audio.currentTime=0;else load(idx-1)},
  nexttrack:()=>next(),
  seekbackward:d=>{audio.currentTime=Math.max(0,audio.currentTime-(d.seekOffset||10))},
  seekforward:d=>{audio.currentTime=Math.min(audio.duration||audio.currentTime,audio.currentTime+(d.seekOffset||10))},
  seekto:d=>{if(Number.isFinite(d.seekTime))audio.currentTime=d.seekTime}
 };
 for(const [name,handler] of Object.entries(actions)){try{navigator.mediaSession.setActionHandler(name,handler)}catch(e){}}
}
function load(i,autoplay=true){
 if(!tracks.length)return;
 if(idx>=0)savePlaybackState(true);
 idx=(i+tracks.length)%tracks.length;
 audio.pause();audio.src=urls[idx];audio.load();
 $('nowTitle').textContent=meta();
 let tm=trackMeta(tracks[idx]);
 $('nowArtist').textContent=(tm.artist||'Fichier local')+(tm.album?' · '+tm.album:'');
 updateCover();render();updateMediaSession();try{localStorage.setItem(PLAYBACK_KEY,JSON.stringify({track:key(tracks[idx]),position:0,wasPlaying:!!autoplay,updatedAt:Date.now()}))}catch(e){}
 if(autoplay){const p=audio.play();if(p&&p.catch)p.catch(err=>{$('scanStatus').textContent='Lecture bloquée : appuie à nouveau si Android refuse le démarrage.';console.warn(err)})}
}
async function addFiles(fs){
 const accepted=[...fs].filter(f=>f.type.startsWith('audio/')||/\.(mp3|flac|wav|m4a|ogg|aac)$/i.test(f.name));
 for(const f of accepted){
  const k=key(f);
  if(tracks.some(x=>key(x)===k))continue;
  tracks.push(f);urls.push(URL.createObjectURL(f));
  try{await saveAudioFile(f)}catch(e){console.warn('Sauvegarde locale impossible',e)}
 }
 if(idx<0&&tracks.length)load(0,false);
 render();
 $('count').textContent=tracks.length+' morceau(x)';
}
function makeSong(i){let f=tracks[i],m=trackMeta(f),cover=m.cover||'',d=document.createElement('div');d.className='song';d.innerHTML='<div class="thumb">'+(cover?'<img src="'+cover+'" style="width:100%;height:100%;object-fit:contain;background:#090610;border-radius:10px">':'♫')+'</div><div class="songinfo"><div class="songname">'+safe(m.title)+'</div><div class="songmeta">'+safe(m.artist||'Audio local')+(m.album?' · '+safe(m.album):'')+'</div></div><button class="mini fav">♡</button><button class="mini edit">✎</button><button class="mini addpl">＋</button>';d.querySelector('.songinfo').onclick=()=>load(i);d.querySelector('.fav').onclick=()=>{let a=JSON.parse(localStorage.getItem('dwm_favs')||'[]'),k=key(f);a=a.includes(k)?a.filter(x=>x!==k):[...a,k];localStorage.setItem('dwm_favs',JSON.stringify(a));render()};d.querySelector('.edit').onclick=()=>editTrack(i);d.querySelector('.addpl').onclick=()=>addToPlaylist(i);return d}
function render(){let q=$('search').value.toLowerCase(),list=$('songList');list.innerHTML='';let ids=tracks.map((f,i)=>i).filter(i=>{let m=trackMeta(tracks[i]);let hay=(tracks[i].name+' '+m.title+' '+m.artist+' '+m.album).toLowerCase();if(!hay.includes(q))return false;if(collectionFilter&&String(m[collectionFilter.type]||'').toLowerCase()!==collectionFilter.value.toLowerCase())return false;return true});if(!ids.length)list.innerHTML='<div class="empty">Aucun morceau pour le moment.</div>';ids.forEach(i=>list.appendChild(makeSong(i)));$('count').textContent=tracks.length+' morceau(x)';
let fav=JSON.parse(localStorage.getItem('dwm_favs')||'[]');$('favoriteList').innerHTML='';let fi=tracks.map((f,i)=>i).filter(i=>fav.includes(key(tracks[i])));if(!fi.length)$('favoriteList').innerHTML='<div class="empty">Tes favoris apparaîtront ici.</div>';fi.forEach(i=>$('favoriteList').appendChild(makeSong(i)));
$('playlistCount').textContent=playlistData.length+' playlist(s)';$('playlistList').innerHTML='';if(!playlistData.length)$('playlistList').innerHTML='<div class="empty">Crée une playlist puis ajoute des morceaux avec le bouton ＋.</div>';playlistData.forEach((p,n)=>{let d=document.createElement('div');d.className='song';d.innerHTML='<div class="thumb">▤</div><div class="songinfo"><div class="songname">'+safe(p.name)+'</div><div class="songmeta">'+p.ids.length+' titre(s)</div></div><button class="mini">▶</button>';d.querySelector('button').onclick=()=>{let j=p.ids.find(id=>tracks.findIndex(f=>key(f)===id)>=0);if(j)load(tracks.findIndex(f=>key(f)===j))};$('playlistList').appendChild(d)})}
function showLibraryMode(mode){
 $('trackLibrary').style.display=mode==='tracks'?'block':'none';
 $('collectionList').style.display=(mode==='albums'||mode==='artists')?'block':'none';
 $('collectionHeading').style.display=(mode==='albums'||mode==='artists')?'flex':'none';
 $('libTracks').classList.toggle('primary',mode==='tracks');$('libAlbums').classList.toggle('primary',mode==='albums');$('libArtists').classList.toggle('primary',mode==='artists');
 if(mode==='tracks'){collectionFilter=null;$('collectionHeading').style.display='none';render();}
 else renderCollections(mode);
}
function renderCollections(mode){
 const field=mode==='albums'?'album':'artist',groups=new Map();
 tracks.forEach((f,i)=>{const m=trackMeta(f),name=(m[field]||'Inconnu').trim()||'Inconnu';if(!groups.has(name))groups.set(name,[]);groups.get(name).push(i)});
 const list=$('collectionList');list.innerHTML='';
 $('collectionTitle').textContent=mode==='albums'?'Tous les albums':'Tous les artistes';
 if(!groups.size){list.innerHTML='<div class="empty">Aucune '+(mode==='albums'?'information d’album':'information d’artiste')+' trouvée. Lance un Scan ou modifie les informations des morceaux.</div>';return}
 [...groups.entries()].sort((a,b)=>a[0].localeCompare(b[0],'fr')).forEach(([name,ids])=>{
  const d=document.createElement('div');d.className='song';
  const first=trackMeta(tracks[ids[0]]),cover=first.cover||'';
  d.innerHTML='<div class="thumb">'+(cover?'<img src="'+cover+'" style="width:100%;height:100%;object-fit:contain;background:#090610;border-radius:10px">':(mode==='albums'?'▣':'♟'))+'</div><div class="songinfo"><div class="songname">'+safe(name)+'</div><div class="songmeta">'+ids.length+' morceau(x)</div></div><button class="mini">Voir</button>';
  d.querySelector('button').onclick=()=>{collectionFilter={type:field,value:name};$('search').value='';$('collectionList').style.display='none';$('collectionHeading').style.display='flex';$('collectionTitle').textContent=name;$('trackLibrary').style.display='block';$('showAllTracks').style.display='inline-block';render()};
  d.querySelector('.songinfo').onclick=d.querySelector('button').onclick;
  list.appendChild(d);
 });
}
$('libTracks').onclick=()=>showLibraryMode('tracks');
$('libAlbums').onclick=()=>showLibraryMode('albums');
$('libArtists').onclick=()=>showLibraryMode('artists');
$('showAllTracks').onclick=()=>{collectionFilter=null;$('collectionList').style.display='none';$('collectionHeading').style.display='none';$('trackLibrary').style.display='block';$('libTracks').classList.add('primary');$('libAlbums').classList.remove('primary');$('libArtists').classList.remove('primary');render()};
let editingIndex=-1;
function editTrack(i){
 if(!tracks[i])return;
 editingIndex=i;const f=tracks[i],m=trackMeta(f);
 $('editTitle').value=m.title||f.name.replace(/\.[^.]+$/,'');
 $('editArtist').value=m.artist||'';$('editAlbum').value=m.album||'';
 $('editStatus').textContent='';
 $('editModal').classList.remove('hidden');$('editModal').style.display='flex';
}
function closeEdit(){ $('editModal').classList.add('hidden');$('editModal').style.display='none';editingIndex=-1; }
$('closeEdit').onclick=closeEdit;
$('saveEdit').onclick=()=>{
 if(editingIndex<0||!tracks[editingIndex])return;
 const f=tracks[editingIndex],k=key(f),previous=trackMeta(f);
 metadataCache[k]={...previous,title:$('editTitle').value.trim()||f.name.replace(/\.[^.]+$/,''),artist:$('editArtist').value.trim(),album:$('editAlbum').value.trim()};
 saveTextMetadata();saveTrackMetadata(k,metadataCache[k]).catch(e=>console.warn(e));
 if(editingIndex===idx){$('nowTitle').textContent=metadataCache[k].title;$('nowArtist').textContent=(metadataCache[k].artist||'Fichier local')+(metadataCache[k].album?' · '+metadataCache[k].album:'');updateCover();}
 render();$('editStatus').textContent='Modifications enregistrées !';setTimeout(closeEdit,500);
};
function addToPlaylist(i){if(!playlistData.length){alert('Crée d’abord une playlist dans l’onglet Playlists.');return}let choice=prompt('Numéro de playlist :\\n'+playlistData.map((p,n)=>(n+1)+'. '+p.name).join('\\n'),'1');let n=Number(choice)-1;if(!Number.isInteger(n)||!playlistData[n])return;let k=key(tracks[i]);if(!playlistData[n].ids.includes(k))playlistData[n].ids.push(k);localStorage.setItem('dwm_playlists',JSON.stringify(playlistData));render()}
$('createPlaylist').onclick=()=>{let n=$('playlistName').value.trim();if(!n)return;playlistData.push({name:n,ids:[]});$('playlistName').value='';localStorage.setItem('dwm_playlists',JSON.stringify(playlistData));render()};
$('addMusic').onclick=$('browse').onclick=()=>$('audioFiles').click();$('importWallpaper').onclick=()=>$('wallpaperFile').click();$('audioFiles').onchange=e=>addFiles(e.target.files);$('scanMusic').onclick=()=>{if(window.AndroidAudio){$('scanStatus').textContent='Recherche des fichiers audio du téléphone…';window.AndroidAudio.requestAudioPermission()}else{$('scanStatus').textContent='Sur le site web, choisis un dossier audio : le navigateur ne peut pas explorer tout le téléphone sans autorisation.';$('scanFiles').click()}};$('scanFiles').onchange=e=>scanAudioFiles(e.target.files);$('search').oninput=render;
$('play').onclick=()=>{
 if(idx<0){if(!tracks.length){$('audioFiles').click();return;}idx=0;audio.src=urls[idx];$('nowTitle').textContent=meta();const tm=trackMeta(tracks[idx]);$('nowArtist').textContent=(tm.artist||'Fichier local')+(tm.album?' · '+tm.album:'');updateCover();render();}
 if(audio.paused){const p=audio.play();if(p&&p.catch)p.catch(err=>{console.warn('Lecture impossible',err);$('scanStatus').textContent='Lecture impossible : vérifie que le fichier est accessible.'})}else audio.pause();
};audio.onplay=()=>{$('play').textContent='Ⅱ';updateMediaSession();savePlaybackState(true);setupVisualizer();if(visualCtx&&visualCtx.state==='suspended')visualCtx.resume().catch(()=>{})};audio.onpause=()=>{$('play').textContent='▶';updateMediaSession();savePlaybackState(true)};audio.onloadedmetadata=()=>{updateMediaSession();const pending=audio.dataset.resumePosition;if(pending!==undefined){delete audio.dataset.resumePosition;const pos=Number(pending);if(Number.isFinite(pos)&&pos>0&&(!audio.duration||pos<audio.duration-1))audio.currentTime=pos;savePlaybackState(true)}};audio.onratechange=updateMediaSession;

let visualCtx=null,visualAnalyser=null,visualSource=null,visualFrame=0,eqNodes=[],boostNode=null,limiterNode=null;
const eqFrequencies=[31,62,125,250,500,1000,2000,4000,8000,16000];
const waveCanvas=$('waveform'),waveCtx=waveCanvas.getContext('2d');
function setupVisualizer(){
 try{
  if(!visualCtx){
   visualCtx=new (window.AudioContext||window.webkitAudioContext)();
   visualAnalyser=visualCtx.createAnalyser();visualAnalyser.fftSize=128;
   visualSource=visualCtx.createMediaElementSource(audio);
   eqNodes=eqFrequencies.map((frequency,i)=>{const f=visualCtx.createBiquadFilter();f.type='peaking';f.frequency.value=frequency;f.Q.value=1;f.gain.value=Number(settings.eq[i]||0);return f});
   eqNodes.reduce((previous,node)=>{previous.connect(node);return node},visualSource);
   boostNode=visualCtx.createGain();limiterNode=visualCtx.createDynamicsCompressor();
   limiterNode.threshold.value=-5;limiterNode.knee.value=6;limiterNode.ratio.value=12;limiterNode.attack.value=0.003;limiterNode.release.value=0.22;
   eqNodes[eqNodes.length-1].connect(boostNode);boostNode.connect(limiterNode);limiterNode.connect(visualAnalyser);visualAnalyser.connect(visualCtx.destination);
   applyAudioEffects();
  }
  if(visualCtx.state==='suspended')visualCtx.resume();
 }catch(e){visualAnalyser=null}
}
function drawWave(){
 const w=waveCanvas.clientWidth,h=waveCanvas.clientHeight,dpr=window.devicePixelRatio||1;
 if(waveCanvas.width!==Math.round(w*dpr)||waveCanvas.height!==Math.round(h*dpr)){waveCanvas.width=Math.round(w*dpr);waveCanvas.height=Math.round(h*dpr)}
 waveCtx.setTransform(dpr,0,0,dpr,0,0);waveCtx.clearRect(0,0,w,h);
 const bars=42,gap=3,bw=Math.max(2,(w-gap*(bars-1))/bars);
 let data=new Uint8Array(visualAnalyser?visualAnalyser.frequencyBinCount:bars);
 if(visualAnalyser&& !audio.paused)visualAnalyser.getByteFrequencyData(data);
 const active=!audio.paused;
 for(let i=0;i<bars;i++){
  const v=visualAnalyser?(data[Math.floor(i*data.length/bars)]/255):(active?(0.25+Math.abs(Math.sin(Date.now()/180+i*.7))*.45):.12);
  const bh=Math.max(3,v*(h-5));
  const x=i*(bw+gap),y=(h-bh)/2;
  const grad=waveCtx.createLinearGradient(0,y,0,y+bh);grad.addColorStop(0,'#f0abfc');grad.addColorStop(1,'#7e22ce');
  waveCtx.fillStyle=grad;waveCtx.shadowColor='#a855f7';waveCtx.shadowBlur=active?8:2;
  waveCtx.beginPath();waveCtx.roundRect(x,y,bw,bh,bw/2);waveCtx.fill();
 }
 waveCtx.shadowBlur=0;
 const pct=audio.duration?audio.currentTime/audio.duration:0;
 document.querySelector('.hero').style.setProperty('--spark-x',(pct*100)+'%');
 document.querySelector('.hero').style.setProperty('--spark-y','82%');
 document.querySelector('.hero').style.setProperty('--spark-opacity',active?'1':'0');
 visualFrame=requestAnimationFrame(drawWave);
}
drawWave();

audio.ontimeupdate=()=>{$('elapsed').textContent=fmt(audio.currentTime);$('duration').textContent=fmt(audio.duration);if(audio.duration)$('seek').value=audio.currentTime/audio.duration*1000;savePlaybackState();if('mediaSession' in navigator&&audio.duration&&isFinite(audio.duration)&&navigator.mediaSession.setPositionState){try{navigator.mediaSession.setPositionState({duration:audio.duration,playbackRate:audio.playbackRate,position:Math.min(audio.currentTime,audio.duration)})}catch(e){}}};$('seek').oninput=e=>{if(audio.duration)audio.currentTime=e.target.value/1000*audio.duration};
function next(){if(!tracks.length)return;if(audio.ended){try{localStorage.setItem(PLAYBACK_KEY,JSON.stringify({track:key(tracks[idx]),position:0,wasPlaying:false,updatedAt:Date.now()}))}catch(e){}}load(shuffle?Math.floor(Math.random()*tracks.length):idx+1)}$('next').onclick=next;$('prev').onclick=()=>{if(audio.currentTime>3)audio.currentTime=0;else load(idx-1)};audio.onended=()=>repeat?(audio.currentTime=0,audio.play()):(settings.autoplay?next():null);$('shuffle').onclick=()=>{shuffle=!shuffle;$('shuffle').style.color=shuffle?'#e879f9':''};$('repeat').onclick=()=>{repeat=!repeat;$('repeat').style.color=repeat?'#e879f9':''};
function tab(t){['library','playlists','favorites','wallpaper','settings'].forEach(x=>$(x+'View').classList.toggle('hidden',x!==t));document.querySelectorAll('.tabs [data-tab]').forEach(b=>b.classList.toggle('active',b.dataset.tab===t))}


document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>tab(b.dataset.tab));
const playerBar=$('playerBar'),expandPlayer=$('expandPlayer');
function toggleExpandedPlayer(force){const on=typeof force==='boolean'?force:!playerBar.classList.contains('expanded');playerBar.classList.toggle('expanded',on);expandPlayer.textContent=on?'⌄':'⤢';}
expandPlayer.onclick=e=>{e.stopPropagation();toggleExpandedPlayer()};
$('nowCover').onclick=()=>toggleExpandedPlayer(true);
$('nowCover').onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();toggleExpandedPlayer(true)}};
document.addEventListener('keydown',e=>{if(e.key==='Escape')toggleExpandedPlayer(false)});

const flatEQ=[0,0,0,0,0,0,0,0,0,0];
const eqPresets={flat:flatEQ,bass:[6,8,7,4,1,0,0,1,2,2],rock:[5,4,2,-1,-2,1,4,5,5,4],pop:[-1,2,4,5,3,0,2,3,2,1],electronic:[6,5,2,0,-2,2,1,4,5,5],vocal:[-3,-2,-1,1,4,5,4,2,0,-1],classical:[4,3,2,1,-1,-1,0,2,3,4]};
const defaultSettings={volume:100,speed:1,autoplay:true,wave:true,accent:'purple',eq:[...flatEQ],eqPreset:'flat',boost:0};
let settings={...defaultSettings};try{settings={...defaultSettings,...JSON.parse(localStorage.getItem('dwm_settings')||'{}')};if(!Array.isArray(settings.eq)||settings.eq.length!==10)settings.eq=[...flatEQ]}catch(e){}
const accentColors={purple:'#a855f7',pink:'#ec4899',blue:'#3b82f6',green:'#22c55e'};
function saveSettings(){try{localStorage.setItem('dwm_settings',JSON.stringify(settings));$('settingsStatus').textContent='✓ Paramètres enregistrés sur cet appareil.'}catch(e){$('settingsStatus').textContent='Impossible d’enregistrer les paramètres.'}}
function applyAudioEffects(){if(eqNodes.length)eqNodes.forEach((node,i)=>node.gain.setTargetAtTime(Number(settings.eq[i]||0),visualCtx.currentTime,.015));if(boostNode)boostNode.gain.setTargetAtTime(1+Math.max(0,Math.min(200,Number(settings.boost)||0))/100,visualCtx.currentTime,.025)}
function applySettings(){audio.volume=Math.max(0,Math.min(1,Number(settings.volume)/100));audio.playbackRate=Number(settings.speed)||1;$('volumeSetting').value=settings.volume;$('volumeValue').textContent=settings.volume+' %';$('speedSetting').value=String(settings.speed);$('autoplaySetting').checked=!!settings.autoplay;$('waveSetting').checked=!!settings.wave;$('accentSetting').value=settings.accent in accentColors?settings.accent:'purple';document.documentElement.style.setProperty('--accent',accentColors[settings.accent]||accentColors.purple);$('waveform').style.display=settings.wave?'block':'none';$('play').style.background='linear-gradient(135deg,'+(accentColors[settings.accent]||accentColors.purple)+',#54206e)';$('seek').style.accentColor=accentColors[settings.accent]||accentColors.purple;$('boostSetting').value=settings.boost;$('boostValue').textContent='+'+settings.boost+' %';$('eqPreset').value=settings.eqPreset||'custom';document.querySelectorAll('[data-eq]').forEach(el=>el.value=settings.eq[Number(el.dataset.eq)]??0);applyAudioEffects()}
$('volumeSetting').oninput=e=>{settings.volume=Number(e.target.value);applySettings();saveSettings()};
$('speedSetting').onchange=e=>{settings.speed=Number(e.target.value);applySettings();saveSettings()};
$('autoplaySetting').onchange=e=>{settings.autoplay=e.target.checked;saveSettings()};
$('waveSetting').onchange=e=>{settings.wave=e.target.checked;applySettings();saveSettings()};
$('accentSetting').onchange=e=>{settings.accent=e.target.value;applySettings();saveSettings()};
$('eqPreset').onchange=e=>{const preset=e.target.value;settings.eqPreset=preset;settings.eq=[...(eqPresets[preset]||settings.eq)];applySettings();saveSettings()};
document.querySelectorAll('[data-eq]').forEach(el=>el.oninput=e=>{const i=Number(e.target.dataset.eq);settings.eq[i]=Number(e.target.value);settings.eqPreset='custom';applySettings();saveSettings()});
$('boostSetting').oninput=e=>{settings.boost=Number(e.target.value);applySettings();saveSettings()};
$('resetSettings').onclick=()=>{if(!confirm('Réinitialiser uniquement les paramètres ? Tes morceaux et playlists seront conservés.'))return;settings={...defaultSettings};applySettings();saveSettings();$('settingsStatus').textContent='Paramètres réinitialisés. Ta musique est intacte.'};
applySettings();

$('wallpaperFile').onchange=e=>{
 const f=e.target.files&&e.target.files[0];if(!f)return;
 if(!f.type.startsWith('image/')){$('wallpaperStatus').textContent='Choisis une image valide.';e.target.value='';return;}
 const reader=new FileReader();
 reader.onload=()=>{
  const img=new Image();
  img.onload=()=>{
   const canvas=document.createElement('canvas'),max=1800,scale=Math.min(1,max/Math.max(img.width,img.height));
   canvas.width=Math.round(img.width*scale);canvas.height=Math.round(img.height*scale);
   canvas.getContext('2d').drawImage(img,0,0,canvas.width,canvas.height);
   let data=canvas.toDataURL('image/jpeg',0.84);
   try{localStorage.setItem('dwm_wallpaper',data);applyWallpaper();$('wallpaperStatus').textContent='✓ Fond enregistré et appliqué !';}
   catch(err){$('wallpaperStatus').textContent='Espace de stockage insuffisant dans le navigateur. Essaie une image plus petite.';}
   e.target.value='';
  };
  img.onerror=()=>{$('wallpaperStatus').textContent='Impossible de lire cette image.';e.target.value='';};
  img.src=reader.result;
 };
 reader.onerror=()=>{$('wallpaperStatus').textContent='Erreur lors de la lecture de l’image.';};
 reader.readAsDataURL(f);
};
function applyWallpaper(){let w=localStorage.getItem('dwm_wallpaper');if(w){document.body.classList.add('custombg');document.body.style.setProperty('--wallpaper','url("'+w+'")')}else{document.body.classList.remove('custombg');document.body.style.removeProperty('--wallpaper')}}$('removeWallpaper').onclick=()=>{localStorage.removeItem('dwm_wallpaper');applyWallpaper();$('wallpaperStatus').textContent='Fond personnalisé retiré.'};
try{playlistData=JSON.parse(localStorage.getItem('dwm_playlists')||'[]')}catch(e){}
// Lecture des métadonnées ID3 (MP3) directement dans le fichier, sans envoyer la musique sur Internet.
function decodeTextFrame(bytes){if(!bytes.length)return '';let enc=bytes[0],data=bytes.slice(1);try{if(enc===0)return new TextDecoder('windows-1252').decode(data).replace(/\0.*$/s,'').trim();if(enc===3)return new TextDecoder('utf-8').decode(data).replace(/\0.*$/s,'').trim();if(enc===1||enc===2){let little=enc===1&&data[0]===0xff&&data[1]===0xfe;return new TextDecoder(little?'utf-16le':'utf-16be').decode(data).replace(/^\uFEFF/,'').replace(/\0.*$/s,'').trim()}}catch(e){}return ''}
function syncSafe(b){return (b[0]<<21)|(b[1]<<14)|(b[2]<<7)|b[3]}
async function readAudioTags(file){let out={title:file.name.replace(/\.[^.]+$/,''),artist:'',album:'',cover:''};if(!/\.mp3$/i.test(file.name))return out;let buf=await file.slice(0,Math.min(file.size,8*1024*1024)).arrayBuffer(),b=new Uint8Array(buf);if(b.length<10||String.fromCharCode(...b.slice(0,3))!=='ID3')return out;let ver=b[3],pos=10,end=Math.min(b.length,10+(ver===4?syncSafe(b.slice(6,10)):((b[6]<<24)|(b[7]<<16)|(b[8]<<8)|b[9])));while(pos+10<end){let id=String.fromCharCode(...b.slice(pos,pos+4));if(!id.trim()||id.charCodeAt(0)===0)break;let size=ver===4?syncSafe(b.slice(pos+4,pos+8)):((b[pos+4]<<24)|(b[pos+5]<<16)|(b[pos+6]<<8)|b[pos+7]);if(size<=0||pos+10+size>end)break;let frame=b.slice(pos+10,pos+10+size);if(['TIT2','TPE1','TALB'].includes(id)){let val=decodeTextFrame(frame);if(id==='TIT2'&&val)out.title=val;if(id==='TPE1')out.artist=val;if(id==='TALB')out.album=val}else if(id==='APIC'&&frame.length>10){let enc=frame[0],i=1;while(i<frame.length&&frame[i]!==0)i++;let mime=new TextDecoder().decode(frame.slice(1,i));i++;i+=1; if(enc===1||enc===2){while(i+1<frame.length&&!(frame[i]===0&&frame[i+1]===0))i+=2;i+=2}else{while(i<frame.length&&frame[i]!==0)i++;i++}let pic=frame.slice(i);if(pic.length&&pic.length<1500000){let bin='';for(let j=0;j<pic.length;j+=0x8000)bin+=String.fromCharCode(...pic.subarray(j,j+0x8000));out.cover='data:'+(mime||'image/jpeg')+';base64,'+btoa(bin)}}pos+=10+size}return out}
async function scanAudioFiles(fileList){
 const files=[...fileList].filter(f=>f.type.startsWith('audio/')||/\.(mp3|flac|wav|m4a|ogg|aac)$/i.test(f.name));
 if(!files.length){$('scanStatus').textContent='Aucun fichier audio trouvé dans cette sélection.';return}
 let added=0,updated=0,withCover=0,failed=0;$('scanStatus').textContent='Scan en cours…';
 for(let n=0;n<files.length;n++){
  const f=files[n],k=key(f),existing=tracks.findIndex(x=>key(x)===k);$('scanStatus').textContent='Analyse '+(n+1)+' / '+files.length+' : '+f.name;
  let tags={};if(!f.nativeUri){try{tags=await readAudioTags(f)}catch(err){console.warn(err)}}
  const previous=trackMeta(f),fallback=f.name.replace(/\.[^.]+$/,'');
  const merged={...previous,title:(tags.title&&tags.title!==fallback?tags.title:(previous.title||fallback)),artist:tags.artist||previous.artist||'',album:tags.album||previous.album||'',cover:tags.cover||previous.cover||''};
  metadataCache[k]=merged;if(merged.cover)withCover++;
  try{await saveTrackMetadata(k,merged)}catch(err){failed++;console.warn(err)}
  if(existing>=0)updated++;else{tracks.push(f);urls.push(f.nativeUri||URL.createObjectURL(f));if(!f.nativeUri){try{await saveAudioFile(f)}catch(err){console.warn(err)}}added++}
 }
 saveTextMetadata();if(idx>=0)updateCover();render();
 $('scanStatus').textContent='Scan terminé : '+added+' ajouté(s), '+updated+' actualisé(s), '+withCover+' pochette(s) trouvée(s). Stockage local des pochettes.'+(failed?' '+failed+' erreur(s) de sauvegarde.':'');
}
// Scan natif Android : MediaStore repère automatiquement les fichiers audio accessibles.
function scanNativeAudioLibrary(){
 if(!window.AndroidAudio)return false;
 try{
  const raw=window.AndroidAudio.scanAudioLibrary();
  const items=JSON.parse(raw||'[]');let added=0,updated=0;
  for(const item of items){
   if(!item.uri||!item.name)continue;
   const f={nativeUri:item.uri,name:item.name,size:Number(item.size)||0,lastModified:(Number(item.dateModified)||0)*1000,type:item.mimeType||'audio/*',title:item.title||'',artist:item.artist||'',album:item.album||''};
   const k=key(f),existing=tracks.findIndex(x=>key(x)===k);
   metadataCache[k]={...(metadataCache[k]||{}),title:f.title||f.name.replace(/\.[^.]+$/,''),artist:f.artist||'',album:f.album||''};
   if(existing>=0){tracks[existing]=f;urls[existing]=f.nativeUri;updated++}
   else{tracks.push(f);urls.push(f.nativeUri);added++}
  }
  saveTextMetadata();render();if(idx>=0)updateCover();
  $('scanStatus').textContent='Scan automatique terminé : '+added+' nouveau(x) morceau(x), '+updated+' actualisé(s), '+items.length+' fichier(s) audio détecté(s).';
  if(tracks.length){const saved=readPlaybackState();let i=saved?.track?tracks.findIndex(f=>key(f)===saved.track):-1;if(i>=0&&i!==idx){load(i,false)}else if(idx<0){i=0;load(i,false)}if(i>=0&&saved?.track===key(tracks[i])&&Number(saved.position)>0){audio.dataset.resumePosition=String(saved.position);if(audio.readyState>=1){delete audio.dataset.resumePosition;if(!audio.duration||saved.position<audio.duration-1)audio.currentTime=saved.position}}}
  return true;
 }catch(e){console.warn('Scan Android impossible',e);$('scanStatus').textContent='Impossible de scanner les fichiers audio : '+(e.message||e);return false}
}
window.onNativeAudioPermissionResult=function(granted){if(granted)scanNativeAudioLibrary();else $('scanStatus').textContent='Autorisation audio refusée. Tu peux toujours ajouter des morceaux manuellement.'};
window.onNativeAppResume=function(){if(window.AndroidAudio&&window.AndroidAudio.hasAudioPermission())scanNativeAudioLibrary()};

// Bibliothèque audio persistante : les fichiers restent dans IndexedDB entre les ouvertures.
let audioDBPromise=null;
function openAudioDB(){
 if(!('indexedDB' in window))return Promise.reject(Error('IndexedDB indisponible'));
 if(!audioDBPromise)audioDBPromise=new Promise((resolve,reject)=>{
  const req=indexedDB.open('DARKWAVE_MUSIC_LIBRARY',2);
  req.onupgradeneeded=()=>{const db=req.result;if(!db.objectStoreNames.contains('tracks'))db.createObjectStore('tracks',{keyPath:'id'});if(!db.objectStoreNames.contains('metadata'))db.createObjectStore('metadata',{keyPath:'id'})};
  req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
 });
 return audioDBPromise;
}
async function saveTrackMetadata(id,data){const db=await openAudioDB();return new Promise((resolve,reject)=>{const tx=db.transaction('metadata','readwrite');tx.objectStore('metadata').put({id,data});tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error)})}
async function restoreTrackMetadata(){try{const db=await openAudioDB();const items=await new Promise((resolve,reject)=>{const tx=db.transaction('metadata','readonly'),req=tx.objectStore('metadata').getAll();req.onsuccess=()=>resolve(req.result||[]);req.onerror=()=>reject(req.error)});for(const item of items)metadataCache[item.id]={...(metadataCache[item.id]||{}),...(item.data||{})};render();if(idx>=0)updateCover()}catch(e){console.warn('Restauration métadonnées impossible',e)}}
async function saveAudioFile(file){
 const db=await openAudioDB();
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('tracks','readwrite');
  tx.objectStore('tracks').put({id:key(file),name:file.name,type:file.type,size:file.size,lastModified:file.lastModified,blob:file});
  tx.oncomplete=resolve;tx.onerror=()=>reject(tx.error);
 });
}
async function restoreAudioLibrary(){
 try{
  const db=await openAudioDB();
  const items=await new Promise((resolve,reject)=>{
   const tx=db.transaction('tracks','readonly'),req=tx.objectStore('tracks').getAll();
   req.onsuccess=()=>resolve(req.result||[]);req.onerror=()=>reject(req.error);
  });
  for(const item of items){
   if(tracks.some(f=>key(f)===item.id))continue;
   const file=new File([item.blob],item.name,{type:item.type||'audio/mpeg',lastModified:item.lastModified||Date.now()});
   tracks.push(file);urls.push(URL.createObjectURL(file));
  }
  render();
  const saved=readPlaybackState();
  if(idx<0&&tracks.length){let restoreIndex=saved?.track?tracks.findIndex(f=>key(f)===saved.track):-1;if(restoreIndex<0)restoreIndex=0;const restorePosition=restoreIndex>=0&&saved?.track===key(tracks[restoreIndex])?Number(saved.position)||0:0;load(restoreIndex,false);if(restorePosition>0){audio.dataset.resumePosition=String(restorePosition);if(audio.readyState>=1){delete audio.dataset.resumePosition;if(!audio.duration||restorePosition<audio.duration-1)audio.currentTime=restorePosition;savePlaybackState(true)}}}
  $('count').textContent=tracks.length+' morceau(x)';
 }catch(e){console.warn('Restauration de bibliothèque impossible',e)}
}

let deferredInstallPrompt=null;
const installButton=$('installApp');
window.addEventListener('beforeinstallprompt',event=>{event.preventDefault();deferredInstallPrompt=event;installButton.classList.remove('hidden')});
installButton.onclick=async()=>{if(!deferredInstallPrompt)return;deferredInstallPrompt.prompt();await deferredInstallPrompt.userChoice;deferredInstallPrompt=null;installButton.classList.add('hidden')};
window.addEventListener('appinstalled',()=>{installButton.classList.add('hidden');$('scanStatus').textContent='DARKWAVE MUSIC est installé sur ton téléphone.'});
if('serviceWorker' in navigator && (location.protocol==='https:' || location.hostname==='localhost')){window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(err=>console.warn('Service worker indisponible',err)))}
window.addEventListener('pagehide',()=>savePlaybackState(true));document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')savePlaybackState(true)});applyWallpaper();render();updateCover();restoreTrackMetadata();restoreAudioLibrary().then(()=>{if(window.AndroidAudio){$('scanStatus').textContent='Recherche automatique des musiques du téléphone…';window.AndroidAudio.requestAudioPermission()}});
