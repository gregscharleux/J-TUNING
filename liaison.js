// Ajouté par serveur.py à la page de l'atelier : envoie les images calculées aux deux matrices, en Bluetooth.
{const U=n=>`7b1e000${n}-5f0a-4c1b-9d57-fa07e0110001`,b=document.createElement('div');b.style.cssText='background:#f3f5f0;color:#14211f;padding:10px max(16px,4vw)';
b.innerHTML='<div class="row"><button id="bt">Connecter le fauteuil</button><span id="bts" role="status">Bluetooth : non connecté</span></div><div class="row"><label style="margin:0"><input type="checkbox" id="b0"> Échanger haut et bas</label><label style="margin:0"><input type="checkbox" id="b1"> Retourner la matrice du haut</label><label style="margin:0"><input type="checkbox" id="b2"> Retourner la matrice du bas</label></div>';
document.querySelector('header').after(b);
const $=i=>document.getElementById(i),dit=t=>$('bts').textContent=t,opt=[0,1,2].map(i=>$('b'+i));
try{(JSON.parse(localStorage.getItem('liaison'))||[]).forEach((v,i)=>opt[i].checked=v)}catch{}
opt.forEach(o=>o.onchange=()=>localStorage.setItem('liaison',JSON.stringify(opt.map(o=>o.checked))));
// LED i d'une matrice : colonne i/8, une colonne sur deux à l'envers (réglages mesurés : sens 0, zigzag oui)
function image(dos){const o=new Uint8Array(1024),q=(v,n)=>Math.round(Math.sqrt(Math.max(0,Math.min(1,v)))*n);
 for(let m=0;m<2;m++){const haut=m!=opt[0].checked?1:0,ret=opt[1+haut].checked;
  for(let i=0;i<256;i++){let x=i>>3,y=x&1?7-(i&7):i&7;if(ret){x=31-x;y=7-y}const c=dos[(y+8*haut)*32+x],v=q(c[0],31)<<11|q(c[1],63)<<5|q(c[2],31),k=2*(m*256+i);o[k]=v&255;o[k+1]=v>>8}}return o}
window.liaisonImage=image;
let app=null,ch=null,bloc=177,id=0,attend=-1,quand=0,occupe=false,vues=0,perdues=0;
async function envoie(){if(!ch||occupe)return;if(attend>=0){if(performance.now()-quand<400)return;perdues++}
 occupe=true;const c=ch;try{id=(id+1)%255;attend=id;quand=performance.now();const d=image(out.dos),n=Math.ceil(d.length/bloc),pas=Math.ceil(d.length/n);
  for(let i=0;i<n;i++){const p=d.subarray(i*pas,(i+1)*pas),k=new Uint8Array(3+p.length);k.set([id,i,n]);k.set(p,3);await c.writeValueWithoutResponse(k)}}
 catch(e){if(ch)dit('Envoi interrompu : '+e.message)}occupe=false}
// Garde l'écran du téléphone allumé pendant la connexion, car c'est lui qui calcule les images
let veille=null;async function eveil(){try{if(ch&&!document.hidden)veille=await navigator.wakeLock?.request('screen')}catch{}}
document.addEventListener('visibilitychange',eveil);
function fin(){veille?.release().catch(()=>{});veille=null;ch=null;attend=-1;$('bt').textContent='Connecter le fauteuil';dit('Bluetooth : déconnecté')}
$('bt').onclick=async()=>{if(app?.gatt.connected){app.gatt.disconnect();return}
 if(!navigator.bluetooth)return dit(/iPhone|iPad/.test(navigator.userAgent)?'Sur iPhone, ouvre cette page dans l’app Bluefy.':'Ouvre cette page dans Google Chrome.');
 try{dit('Choisis « J TUNING » dans la liste');app=await navigator.bluetooth.requestDevice({filters:[{services:[U(1)]}]});app.ongattserverdisconnected=fin;dit('Connexion…');
  const s=await(await app.gatt.connect()).getPrimaryService(U(1)),r=await s.getCharacteristic(U(3)),v=await r.readValue();
  bloc=Math.max(20,Math.min(512,v.getUint16(1,true)-3))-3;
  r.oncharacteristicvaluechanged=e=>{const d=e.target.value;if(d.getUint8(0)==1&&d.getUint8(1)==attend){attend=-1;vues++;envoie()}};
  await r.startNotifications();ch=await s.getCharacteristic(U(2));attend=-1;$('bt').textContent='Déconnecter';dit('Connecté');eveil()}
 catch(e){app?.gatt?.disconnect();ch=null;dit(e.name=='NotFoundError'?'Aucun fauteuil choisi':'Échec : '+e.message)}};
setInterval(envoie,20);
setInterval(()=>{if(ch)dit(`Connecté : ${vues/2} images par seconde${perdues?`, ${perdues} sans réponse`:''}`);vues=perdues=0},2000)}
