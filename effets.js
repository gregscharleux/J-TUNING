// Moteur des effets, sans DOM ni son : calcul pixel par pixel à partir de l'état S et du temps.
// Convention C++ : PREP.mode(dt) une fois par image, DOS.mode(x,y) pour la matrice 32x16, SOL.mode(x,q) pour les rubans
// (x = 0 arrière ... 29 avant, q = -1 gauche, +1 droite). Couleurs linéaires 0..1. Hasard : entiers uint32.
'use strict';
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),K=[0,0,0];
const mix=(a,b,k)=>[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k,a[2]+(b[2]-a[2])*k],mul=(a,k)=>[a[0]*k,a[1]*k,a[2]*k],add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
// Les LED sont de petits points : un halo coupé net se lit mieux qu'un dégradé jusqu'au noir
const net=(v,s=.3)=>v<s?0:v;
const fract=x=>x-Math.floor(x),gauss=x=>Math.exp(-(x*x)),lerp=(v,c,k)=>v+(c-v)*Math.min(1,k);
const hasard=n=>{n=Math.imul(n^(n>>>15),0x2c1b3c6d)>>>0;n=Math.imul(n^(n>>>12),0x297a2d39)>>>0;return((n^(n>>>15))>>>0)/4294967296};
const Z={sol:[30,1],dossier:[32,16]};

/* ---------- État ---------- */
let S;
function neuf(){S={t:0,bri:1,on:true,qui:-1,fond:null,vus:0,deb:0,pasq:1,choix:-1,mu:0,bat:0,dem:-9,danse:0,danseD:0,danseT:-99,danseS:false,passe:0,throttle:false,hold:0,elan:0,rpm:.12,braking:false,eb:0,last:-9,nb:0,low:0,bands:new Array(16).fill(0),
 stars:0,starT:-9,buts:0,butT:-9,heure:0,bpm:0,sp:null,spT:-9,auto:-9,msg:null,msgT:0,gz:0,ev:'',evT:-9,vif:-9,brakeHeld:false,spinT:-9,spinS:1,musique:false,tempo:135,pos:0,amps:.5,demande:0,att:1,son:null};
 for(const k in M)M[k]=INIT[k]()}
function temps(){S.last=S.t;S.eb=1;S.nb++} // un temps fort de la musique
function evenement(e){S.ev=e;S.evT=S.vif=S.t;if(e=='poussee')S.elan=Math.min(1,S.elan+.45)}
function pivote(s){S.spinT=S.t;S.spinS=s;S.vif=S.t}
// b : 'A' ou 'C', les deux effets du mode en cours ('B' aussi en Techno et en Circulation, à la place du VROUM). L'un interrompt l'autre ; le même est ignoré pendant 1 s.
// Un effet « boucle » tourne jusqu'au prochain appui sur son bouton (S.fond) ; un autre effet passe par-dessus, puis il reprend
function special(b='A'){const p=A();if(!S.on||!p.eff[b]||S.sp==b&&S.t-S.spT<1)return false;if(p.eff[b].boucle){S.vif=S.t;if(S.fond==b){S.fond=S.sp=null;return false}S.fond=b}S.sp=b;S.msg=null;S.spT=S.vif=S.t;if(p.id=='gta'){S.stars=Math.min(5,S.stars+1);S.starT=S.t}if(p.id=='plots'){if(b=='A'){const n=BANDE.length;if(S.choix>=0)S.qui=S.choix;else{const k=S.vus%n;if(!k&&S.vus){S.deb=Math.floor(hasard(Math.floor(S.t*1000))*n);S.pasq=[3,5,7,9,11,13][Math.floor(hasard(Math.floor(S.t*1000)+1)*6)];if(S.deb==S.qui)S.deb=(S.deb+1)%n}S.qui=S.vus<n?k:(S.deb+k*S.pasq)%n;S.vus++}S.choix=-1}}if(p.id=='foot'&&b=='A'){S.buts=S.buts%9+1;S.butT=S.t}if(p.id=='surf')S.heure++;return true}
function message(m){S.msg=m;S.msgT=S.t}
function relache(){const b=S.throttle&&S.hold>.6;S.throttle=false;return b}
// Techno de test : niveaux calculés, sans audio. pos est compté en doubles croches.
function musiqueTest(dt){const len=60/S.tempo/4,a=Math.floor(S.pos/4);S.pos+=dt/len;const beat=Math.floor(S.pos/4)!=a,s=Math.floor(S.pos)%16,f=(S.pos%1)*len,k=Math.exp(-(S.pos%4)*len/.09);
 const ba=s%4?.4*Math.exp(-f/.08):0,h=s%4==2?.75*Math.exp(-f/.05):0,sn=s%8==4?.65*Math.exp(-f/.08):0,b=[];
 for(let i=0;i<16;i++)b.push(Math.max(i<5?k*(1-.13*i):0,i>1&&i<7?ba:0,i>6&&i<13?sn:0,i>11?h:0));niveaux(.95*k,b);S.bpm=S.tempo;if(beat)temps()}
function niveaux(lv,b){S.low+=(lv-S.low)*(lv>S.low?.35:.08);for(let i=0;i<16;i++)S.bands[i]+=(b[i]-S.bands[i])*(b[i]>S.bands[i]?.6:.13)}
let force={};
function avance(dt){S.t+=dt;if(S.brakeHeld){S.ev='frein';S.evT=S.vif=S.t}S.braking=S.ev=='frein'&&S.t-S.evT<.8;S.elan*=Math.exp(-dt/1.4);if('elan'in force)S.elan=force.elan;
 S.hold=S.throttle?Math.min(1,S.hold+dt/1.6):Math.max(0,S.hold-dt/.35);if(S.throttle)S.vif=S.t;
 const r=Math.max(.12+.88*S.hold,.12+.88*S.elan);S.rpm+=(r-S.rpm)*Math.min(1,dt*9);if('rpm'in force)S.rpm=force.rpm;
 const w=(S.t-S.spinT)/1.6;S.gz='gz'in force?force.gz:w>=0&&w<1?S.spinS*260*Math.sin(Math.PI*w):0;
 S.eb*=Math.exp(-dt/.16);if(S.stars>0&&S.t-S.starT>C.gta.oubli)S.stars=0;if(S.buts&&S.t-S.butT>C.foot.oubli)S.buts=0
 if(S.sp&&S.sp!=S.fond&&!A().eff[S.sp].temps&&S.t-S.spT>duree()){S.sp=S.fond;S.spT=S.t}if(S.msg!==null&&S.t-S.msgT>(plain(S.msg).length*8+32)/22)S.msg=null;
 if(S.musique)musiqueTest(dt);S.son=null;
 // Musique entendue, de 0 à 1 ; battement : éclat à chaque temps, ou les basses si aucun tempo n'est trouvé. Communs à tous les modes
 S.mu=lerp(S.mu,S.bpm>0||S.low>.05?1:0,clamp(dt*3));S.bat=S.bpm>0?S.eb:S.low;
 // Commun aux modes de conduite : distance parcourue, vitesse et virage lissés
 const m=M.route,p=Math.max(S.elan,S.hold,'rpm'in force?S.rpm:0);m.vit=lerp(m.vit,S.braking?0:Math.max(A().id=='gta'?.12+.09*S.stars:.12,.12+.88*p),dt*(S.braking?6:3));m.dist=(m.dist+dt*(2.6*m.vit*(A().id=='gta'&&S.throttle?1+.22*M.gta.g:1)+(A().id=='gta'&&!S.braking?1.6*S.mu*S.bat:0)))%840;m.vir=lerp(m.vir,clamp(S.gz/200,-1,1),dt*4);
 PREP[A().id]?.(dt)}

/* ---------- Texte, gros caractères 6x10 ---------- */
const F=Object.fromEntries('A25755B65656C34443D65556E74647F74644G34553H55755I72227J11152K55655L44447M57755N65555O25552P65644Q25563R65655S34216T72222U55557V55552W55775X55255Y55222Z71247!22202?71202-00700 00000'.match(/\D\d{5}/g).map(s=>[s[0],s.slice(1)]));
Object.assign(F,{0:'75557',1:'26227',2:'71747',3:'71717',4:'55711',5:'74717',6:'74757',7:'71122',8:'75757',9:'75717'});
const plain=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase();
function text(s,x,y,off){const X=Math.floor((x+off)/2),Y=Math.floor((y-3)/2);if(X<0||Y<0||Y>4)return 0;const c=F[s[X>>2]]||'00000';if(X%4==3||(X>>2)>=s.length)return 0;return+c[Y]>>(2-X%4)&1}
const sprite=(l,n,X,Y)=>X>=0&&X<n&&Y>=0&&Y<l.length&&(l[Y]>>(n-1-X)&1);
const wob=(x,t)=>.5+.5*Math.sin(x*1.7+t*3.1)*Math.sin(x*.9-t*2.3+1);

/* ---------- Réglages (C) puis mémoire (M) ---------- */
const C={
 gta:{virage:6,force:.5,rayon:4.6,oubli:30} /* retour à zéro étoile 30 s après le dernier effet */,
 tuning:{repos:6.5,fond:17,frein:3}, // hauteur des flammes, en pixels
 surf:{force:.3,houle:1.7},
 foot:{ballon:.3,oubli:30}, // la tribune se calme et le score repart à zéro 30 s après le dernier but
 plots:{orange:[1,.2,0],blanc:.42,force:.42},
 techno:{couleurs:[[0,.8,1],[1,0,.6],[.35,.1,1]]}};
const INIT={route:()=>({dist:0,vit:0,vir:0}),tuning:()=>({h:6,ph:0,vir:0}),surf:()=>({t:0,h:1,gros:0}),plots:()=>({van:0,vol:0,tt:0,feu:0,jet:0,sol:0}),gta:()=>({soleil:6.4,osc:0,g:0,rev:.1,cut:0}),techno:()=>({fl:-9,b:0,b0:0,te:0,bpm:120,vl:7,pl:0,nv:0,e:0,rate:0,vb:-9,spT:-9,mu:0,pic:Array(8).fill(0)}),circu:()=>({a:0,v:-9})};
const M={route:0,plots:0,gta:0,tuning:0,surf:0,techno:0,circu:0},PREP={},DOS={},SOL={},SPDOS={},SPSOL={};
const passage=(t,d,v=4)=>clamp(t*v)*clamp((d-t)*v); // entrée et sortie douces d'un effet spécial
const tirets=(x,n,p)=>fract((x+n)/10+p);

/* ========== GTA 6 : route au couchant ; Effet : hélico et étoiles de recherche ========== */
const PALMIER=[0b0110110,0b1111111,0b1011101,0b0011000,0b0011000,0b0001100,0b0001100,0b0001100];
// Boîte 5 vitesses pour le son : le régime monte, retombe à chaque rapport ; S.passe compte les changements
PREP.gta=dt=>{const m=M.gta;m.soleil=lerp(m.soleil,S.stars?4.6:6.4,dt*4);if(S.throttle){m.cut-=dt;if(m.cut<=0){m.rev=Math.min(1,m.rev+dt*[1.5,1.15,.8,.55,.4][m.g]);if(m.rev>=1){if(m.g<4){m.g++;m.rev=.55;m.cut=.09;S.passe++}else m.rev=.96}}}
 else{m.g=0;m.rev=lerp(m.rev,.1+.6*S.elan,dt*(S.elan>m.rev?8:3.5))}m.osc=lerp(m.osc,S.throttle?1.2+1.3*(m.g+m.rev)/5:1.2*S.elan,dt*4);S.son=m.rev};
// Palmiers fixes : le tronc reste planté, la cime se balance d'autant plus que le moteur monte (2,5 pixels au plus)
const palmier=(x,y)=>{if(y>7)return null;const h=(7-y)/7,d=M.gta.osc*Math.sin(S.t*9+(x<16?0:.6))*h**1.3,X=Math.round((x<16?x-1:30-x)-(x<16?d:-d));return sprite(PALMIER,7,X,y)?mul([0,.8,.5],C.gta.force*.6):null};
const gyro=()=>Math.sin(S.t*(3+1.2*S.stars)); // de 0,5 à 1,4 alternance par seconde selon les étoiles
DOS.gta=(x,y)=>{const m=M.route,o=C.gta,n=S.stars;
 if(y<3&&x>5&&x<25){const i=(x-6)>>2,X=(x-6)&3;if(i<n&&X<3&&(X==1||y==1)){const neuve=i==n-1&&S.t-S.starT<6.5?.55+.45*Math.sin((S.t-S.starT)*8):1;return mul([1,.6,.02],.8*neuve)}if(i<n)return K}
 const pa=palmier(x,y);if(pa)return pa;
 if(y<8){const d=Math.hypot(x-15.5-m.vir*5,y-7);
  const R=M.gta.soleil+1.1*S.mu*S.bat;if(d<R)return mul(mix([1,.55-.09*n,0],[1,.02,.35-.05*n],(y-1)/6),o.force*clamp(R-d+.3)*(y==5?.12:1));
  if(n>1){const g=gyro()*(x<16?1:-1);if(g>0)return y>2?mul(x<16?[0,.1,1]:[1,0,.05],net(g,.35)*.035*n):K}return y==7?mul([.6,0,.6],.3):K}
 const p=y-6.4,cx=15.5-m.vir*o.virage*((15-y)/7)**2,dx=Math.abs(x-cx),w=1+p*1.45,bord=clamp(1.2+.05*p-Math.abs(dx-w));
 const tiret=fract(m.dist+5.4/p)<.5?clamp(.75+.13*p-dx):0;const ecl=1+.7*S.mu*S.bat;if(tiret>0)return mul([1,.75,.3],o.force*tiret*ecl);
 if(bord>0)return mul(S.braking?[1,.05,0]:[0,.75,1],o.force*bord*ecl);return K};
SOL.gta=(x,q)=>{const n=S.stars,g=n>2&&!S.braking?gyro()*-q:0;if(g>.1)return mul(q<0?[0,.1,1]:[1,0,.03],g*(n-1)*.17*gauss((x-14.5)/12));const c=tirets(x,0,M.route.dist)<.4;return S.braking?[.4,.02,0]:mul(c?[1,.05,.5]:[0,.5,.8],c?.5+.4*S.mu*S.bat:.06)};
const STAR=[0b00100,0b01110,0b11111,0b01110,0b01010];
const spot=t=>[15.5+12*Math.sin(t*1.9-1.4),7.5+3*Math.sin(t*2.6)];
// Deux gyrophares aux coins bas du dossier : faisceaux tournants, bleu à gauche, rouge à droite
const feux=(x,y,t)=>{let c=K;for(const q of[-1,1]){const dx=x-15.5-q*13.5,dy=y-14,r=Math.hypot(dx,dy),e=Math.max(0,Math.cos(Math.atan2(dy,dx)-q*t*9-(q>0?0:3.14)))**5,l=clamp(2.6-r)*(.35+.65*Math.max(0,Math.sin(t*9*q)))+net(e*clamp(1.15-r/17),.35)*.5;c=add(c,mul(q<0?[0,.12,1]:[1,0,.04],l))}return c};
SPDOS.gtaA=(x,y,t,c)=>{const o=C.gta,[sx,sy]=spot(t),d=Math.hypot(x-sx,y-sy),l=clamp((o.rayon-d)*.7+.5)*(t<3.7?1:clamp(4.1-t)*2.5);
 const i=Math.floor((x-1)/6),st=x>0&&i<5&&sprite(STAR,5,(x-1)%6,y-5),fin=st&&i<S.stars?clamp((t-3.5-i*.12)*3):0;
 const v=(y+5)/(sy+5),ax=15.5+(sx-15.5)*v,cone=v<1?(Math.abs(x-ax)<o.rayon*v+.3?.09:0):0;
 let r=add(mul([.75,.9,1],(st?.12:1)*l*.34+cone*(1-l)*(t<3.7?1:0)),mul(feux(x,y,t),(1-l)*(1-fin)));if(st)r=add(r,mul([1,.55,0],Math.max(l,fin)*.75));return mix(c,r,passage(t,5,3))};
// Au sol : deux éclats qui courent d'arrière en avant, couleurs échangées à chaque demi-tour
SPSOL.gtaA=(x,q,t,c)=>{const b=Math.sin(t*9)*q>0,k=fract(x/15-t*1.8);return mix(c,mul(b?[0,.12,1]:[1,0,.04],k<.5?.8*Math.abs(Math.sin(t*9))+.1:.04),passage(t,5,3))};

// Braquage : la porte du coffre tourne, s'ouvre en deux, puis pluie de dollars
const DOLLAR=[0b0001000,0b0111110,0b1101011,0b1100000,0b0111110,0b0000011,0b1101011,0b0111110,0b0001000];
const dollars=(x,y,t)=>{const i=x>>3,X=x&7,yy=y-t*(8+[0,1.8,.9,2.6][i])+[3,11,7,0][i]+140,Y=Math.floor(yy)%13;return sprite(DOLLAR,7,X,Y)&&y<t*14?mul(i&1?[.6,.75,0]:[0,1,.2],.6):K};
const TON=[[1,.65,0],[0,1,.2],[1,0,.6]];
const rayons=(x,y,t)=>Math.sin(Math.atan2(y-7.5,x-15.5)*6+t*5)>.35?1:0;
SPDOS.gtaC=(x,y,t,c)=>{const n=Math.floor(t*5),r=Math.hypot(x-15.5,y-7.5);
 if(t>=5){const X=x-(x>21?22:x>10?12:2),on=sprite(DOLLAR,7,X,y-3);return n&1?(on?K:mul(TON[(n>>1)%2],.45)):on?mul(TON[(n>>1)%2],1):K} // trois dollars géants qui clignotent en négatif
 const fond=()=>{const g=net(gauss((r-(t-1.4)*26)/2.2))*(t>1.4?1:0),d=dollars(x,y,t-1.4);return add(d==K?mul(TON[n%3],.16*rayons(x,y,t)):mul(d,1.5),mul([1,.9,.6],g))};if(t>=1.9)return fond();
 const o=Math.max(0,t-1.4)*34,X=x<16?x+o:x-o;if(o&&(x<16?X>15:X<16))return fond();
 const dx=X-15.5,dy=y-7.5,R=Math.hypot(dx,dy),a=Math.atan2(dy,dx)-3*Math.min(t,1.2)**2,al=Math.sin(t*15)>0;if(R>8.2)return al?[.8,0,.02]:K;if(R>6.6)return[.35,.37,.4];if(R<1.6)return[1,.6,.05];return R<5.4&&Math.abs(Math.sin(a*1.5))<.75/R+.06?[.8,.48,.04]:K};
SPSOL.gtaC=(x,q,t,c)=>t<1.4?(Math.sin(t*15)*q>0?[1,0,.02]:K):t<1.7?mul([1,.9,.6],1-(t-1.4)*2.5):mul(TON[((Math.floor((x+(q>0?5:0))/5-t*7)%3)+3)%3],fract((x+(q>0?5:0))/5-t*7)<.6?.9:.05);

/* ========== Tuning : compte-tours, flammes, néon sous caisse ; Effet : klaxon « La Cucaracha » ========== */
const flamme=(x,y,s)=>{const h=15.6-y,top=s*(.55+.6*wob(x*.8,S.t));return h<top?mul(mix([1,.55,0],[1,.06,0],h/top),.5*(1-.4*h/top)):K};
// Bruit doux (interpolé entre points tirés au hasard) : sert aux flammes et aux braises
const lisse=(a,b)=>{const i=Math.floor(a),j=Math.floor(b),u=a-i,v=b-j,U=u*u*(3-2*u),V=v*v*(3-2*v),q=(p,r)=>hasard((p&63)+(r&63)*64);return lerp(lerp(q(i,j),q(i+1,j),U),lerp(q(i,j+1),q(i+1,j+1),U),V)};
const braise=c=>c<=0?K:c<.3?mul([.75,.03,0],c/.3):c<.7?mix([.75,.03,0],[1,.3,0],(c-.3)/.4):mix([1,.3,0],[1,.62,.1],clamp((c-.7)/.4));
// Musique entendue : les flammes montent et accélèrent à chaque temps, moins pendant un VROUM
const pousseM=()=>S.mu*(1-.6*S.hold),hautM=()=>1+pousseM()*(.75*S.bat-.15);
PREP.tuning=dt=>{const m=M.tuning,p=Math.max(S.hold,.35*S.elan);m.h=lerp(m.h,S.braking?C.tuning.frein:lerp(C.tuning.repos,C.tuning.fond,p),clamp(dt*(S.throttle?3:5)));m.ph+=dt*(3+9*p+7*pousseM()*S.bat);m.vir=lerp(m.vir,clamp(S.gz/150,-1,1),clamp(dt*4))};
DOS.tuning=(x,y)=>{const m=M.tuning,h=15.5-y,H=h*(.5-.3*S.hold),X=x+m.vir*h*.45,n=.68*lisse(X*.3,(H-m.ph)*.62)+.32*lisse(X*.62+9,(H-m.ph*1.5)*.9),q=braise(1.12-.3*S.hold-h/(m.h*hautM())+(n-.5)*(1.5+1.3*S.hold));
 return mul(h<4?mix(q,[.02,.15,1],.95*S.hold*(1-h/4)):q,.75)}; // pied de flamme bleu à fond
SOL.tuning=(x,q)=>{if(S.braking)return[.4,0,0];if(S.gz*-q>60)return tirets(x,0,-S.t*2.4)<.45?[.8,.35,0]:K;const m=M.tuning;return mul(braise(.22+.5*S.hold+.35*pousseM()*S.bat+.75*(lisse(x*.3+m.ph*.9,q>0?7:21)-.3)),.7)};
// Néons : un trait franc au cœur clair, sans halo large. d = distance au tube
const neon=(c,d)=>add(mul(c,net(gauss(d/1.15))),mul([1,1,1],.16*gauss(d/.6))),VIOLET=[.62,0,1],CYAN=[0,.6,1],ROSE=[1,0,.42];
// Tubes et Ondes : anciens effets A et C, plus utilisés depuis le 27 décembre 2026, gardés au cas où
// Tubes : trois cadres s'allument de l'extérieur vers le centre avec un raté de vieux néon, une onde les parcourt, puis ils s'éteignent
SPDOS.tubes=(x,y,t,c)=>{const dx=Math.max(0,Math.abs(x-15.5)-8.5),dy=Math.abs(y-7.5),r=Math.max(dx,dy,dx+dy-1.6);let q=K;for(let i=0;i<3;i++){const T=t-.35-i*.45;if(T<0)continue;const a=T<.09?.7:T<.2?.1:clamp(.3+(T-.2)*3),o=.6+.4*Math.sin(t*3.4-i*1.5),e=clamp((4.9-t-(2-i)*.25)*4);q=add(q,mul(neon([VIOLET,CYAN,ROSE][i],r-(6.9-i*2.4)),a*o*e))}return add(mul(c,1-passage(t,5,3)),q)};
SPSOL.tubes=(x,q,t,c)=>{const e=clamp((t-.3)*1.6)*clamp((4.9-t)*3),d=Math.abs(x-14.5);return add(mul(c,1-passage(t,5,3)),mul(mix(VIOLET,CYAN,.5+.5*Math.sin(d*.25-t*3.4)),d<e*16?.35+.35*Math.sin(d*.35-t*3.4):0))};
// Ondes : deux fils de néon s'enroulent l'un autour de l'autre
SPDOS.ondes=(x,y,t,c)=>{const k=passage(t,6,1.6),a=5*k*(.75+.25*Math.sin(t*1.1)),p=x*.3-t*3.2,l=clamp(t*40-x)*clamp((6-t)*40-(31-x)),z=Math.cos(p);const f=(s,col)=>{const pente=Math.hypot(1,a*.3*Math.cos(p));return mul(neon(col,(y-7.5-s*a*Math.sin(p))/pente),l*(.72+.28*s*z))};return add(mul(c,1-k),add(f(1,ROSE),f(-1,CYAN)))};
SPSOL.ondes=(x,q,t,c)=>{const k=passage(t,6,1.6);return add(mul(c,1-k),mul(q>0?ROSE:CYAN,k*(.12+.65*(.5+.5*Math.sin(x*.42+t*4+(q>0?0:Math.PI)))**3)))};

// Néons sans aucune forme : de la lumière en mouvement, dans l'esprit des flammes. Deux matières, une couleur franche par bouton
const DN=6,ROSEN=[1,0,.4],BLEUN=[0,.35,1],VERTN=[.15,1,0],VIOLN=[.6,0,1],BLANCN=[1,1,1];
const neonsD=f=>(x,y,t,c)=>{const k=passage(t,DN,4);return k<1?add(mul(c,1-k),mul(f(x,y,t),k)):f(x,y,t)};
const neonsS=f=>(x,q,t,c)=>mix(c,f(x,q,t),passage(t,DN,4));
// Traînées : des filets de lumière filent à toute allure, chacun à sa vitesse, tête blanche et queue colorée ; à chaque coup, une vague balaie tout
const filet=(x,l,t,col)=>{const v=16+24*hasard(l*7+1),n=9+11*hasard(l*13+5),P=46,X=(t*v+P*hasard(l*31+2))%P-4,d=X-x;return d<0||d>n?K:d<1.6?mix(col,BLANCN,.55):mul(col,(1-d/n)**1.4)};
const vague=(x,t,p,col)=>{const d=(t%p)*70-x;return d<0||d>9?K:d<2?mix(col,BLANCN,.6):mul(col,.9*(1-d/9))};
const trainees=cl=>(x,y,t)=>{const col=cl(y),a=filet(x,y,t,col),b=vague(x+3*Math.sin(y*.5),t,1.5,col);return b[0]+b[1]+b[2]>a[0]+a[1]+a[2]?b:a};
const traineesS=cl=>(x,q,t)=>{const col=cl(q>0?3:9),a=filet(x,q>0?40:41,t*1.1,col),b=vague(x,t,1.5,col);return b[0]+b[1]+b[2]>a[0]+a[1]+a[2]?b:a};
// Nitro : du feu néon jaillit des deux côtés vers le centre puis se retire ; trois paliers d'une seule couleur, presque pas de blanc : il coûte trop de courant et ressort gris
const jet=t=>{const p=(t%1.5)/1.5;return 3+14*Math.min(1,p*6)*(1-p)**1.3}; // longueur des flammes, en pixels
const feuN=(v,col)=>v<.42?K:v<.62?mul(col,.22):v<.9?mul(col,.5):v<1.35?col:mix(col,BLANCN,.45);
const nitro=col=>(x,y,t)=>{const g=x<16,h=g?x:31-x,n=.66*lisse(h*.24-t*7+200,y*.34+(g?3:33))+.34*lisse(h*.5-t*11+300,y*.7+(g?9:49));return feuN(1.12-h/jet(t)+(n-.5)*2.1,col)};
const nitroS=col=>(x,q,t)=>feuN(1.05-x/(1.9*jet(t))+(lisse(x*.3-t*7+200,q>0?7:27)-.5)*1.3,col);
// A et C : deux murs de flammes qui restent allumés, symétriques autour du centre. Chaque ambiance a son grain et sa silhouette :
// orange = flammes moyennes et irrégulières ; rose = grosses langues lentes, en dôme ; bleu = aiguilles fines et rapides, plus hautes sur les bords
const ROSEF=[[.42,0,.85],[1,0,.3],[1,.1,.42]],BLEUF=[[0,.06,.9],[0,.3,1],[.08,.62,1]]; // pointe, corps, cœur
const feuC=(v,p)=>v<=.1?K:v<.34?mul(p[0],.4+1.6*(v-.1)):v<.72?mix(p[0],p[1],clamp((v-.34)/.16)):mix(p[1],p[2],clamp((v-.72)/.4));
const mur=(p,o)=>(x,y,t,c)=>{const T=M.tuning,k=S.hold,h=15.5-y,m=Math.abs(x-15.5+T.vir*h*.45),H=(o.h+o.hv*k)*o.forme(m)*(S.braking?.45:1)*clamp(t*2.2,.1)*hautM(),q=T.ph*o.vite;
 const n=.7*lisse(m*o.gx+o.g,h*o.gy*(1-.35*k)-q+500)+.3*lisse(m*o.gx*2.1+o.g+17,h*o.gy*1.9-q*1.5+700);return mul(feuC(1.08-.34*k-h/H+(n-.5)*(o.amp+1.3*k),p),.8)};
const murS=(p,o)=>(x,q,t,c)=>mix(c,S.braking?[.5,0,0]:mul(feuC(.3+.5*S.hold+.35*pousseM()*S.bat+.8*(lisse(x*o.gx+M.tuning.ph*.9,q>0?7:21)-.3),p),.7),clamp(t*4));
const DOME={gx:.2,gy:.17,vite:.34,amp:1.5,g:3,h:9.5,hv:10,forme:m=>1.12-.024*m},AIGUILLES={gx:.95,gy:.1,vite:.62,amp:1.9,g:43,h:8.5,hv:11,forme:m=>.72+.042*m};
SPDOS.tuningA=mur(ROSEF,DOME);SPSOL.tuningA=murS(ROSEF,DOME);SPDOS.tuningC=mur(BLEUF,AIGUILLES);SPSOL.tuningC=murS(BLEUF,AIGUILLES);
SPDOS.tuningX=neonsD(trainees(()=>VERTN));SPSOL.tuningX=neonsS(traineesS(()=>VERTN));
SPDOS.tuningY=neonsD(nitro(VIOLN));SPSOL.tuningY=neonsS(nitroS(VIOLN));
const MULTI=l=>[ROSEN,BLEUN,VERTN,VIOLN][Math.floor(l)&3];SPDOS.tuningZ=neonsD(trainees(MULTI));SPSOL.tuningZ=neonsS(traineesS(MULTI));

/* ========== Surf : houle au couchant et surfeur ; Effet : passage dans le tube ========== */
const SURFEUR=[0b00110000,0b00110000,0b01111110,0b00111000,0b00011000,0b01101100,0b11111111];
PREP.surf=dt=>{const m=M.surf,p=Math.max(S.elan,S.hold);m.t+=dt*(S.braking?.4:1+1.4*p);m.h=lerp(m.h,S.braking?.3:1+.8*S.elan,dt*2);m.gros=lerp(m.gros,S.throttle?1:0,dt*(S.throttle?1.8:1.1))};
// Moment de la journée : avance à chaque effet (0 couchant, 1 nuit, 2 matin)
const CIEL=[{a:[.9,.12,.25],l:.008,s:[1,.35,.05],m:1},{a:[.05,.1,.5],l:.006,s:[.7,.8,1],m:1.25},{a:[.05,.45,.8],l:.014,s:[1,.75,.1],m:1}];
const houle=x=>{const m=M.surf;return 9.5-(C.surf.houle*m.h*Math.sin(x*.2-m.t*1.1)+.6*Math.sin(x*.43-m.t*1.7))*(1-.6*m.gros)+m.gros*(3-13*clamp((x-9)/19)**1.6)};
const surfeur=(x,y,cx,cy)=>{const X=Math.round(x-cx+3.5-(cy-y)*M.route.vir*.6),Y=Math.round(y-cy+6);if(!sprite(SURFEUR,8,X,Y))return null;return Y==6?[.9,.1,.05]:[.8,.6,.35]};
DOS.surf=(x,y)=>{const o=C.surf,m=M.surf,J=CIEL[S.heure%3],sx=11+3*Math.sin(m.t*.35)+M.route.vir*6+m.gros*(4+3.5*Math.sin(S.t*2.6)),s=surfeur(x,y,sx,houle(sx)-.6);if(s)return mul(s,.8);
 const d=y-houle(x),d2=y-13.2+1.1*Math.sin(x*.27+m.t*.8)-3*m.gros;if(m.gros>.3&&d<0&&d>-3.5&&(x>sx-9&&x<sx-3||x>24)&&hasard(x*7+y*3+Math.floor(S.t*14)*17)>.72)return mul([.6,.9,1],.5*m.gros);if(d2>=0)return mul([0,.25,.6],o.force*(d2<1?1.2:.35));if(d>=0)return d<1.1?mul(S.heure%3==1?[.1,1,.85]:[.6,.95,1],o.force*1.5*J.m):mul(mix([0,.8,.7],[0,.2,.8],clamp(d/(5+6*m.gros))),o.force*(S.heure%3==1?.35:.65));
 const n=S.heure%3,r=Math.hypot(x-24.5,y-(n==2?3.5:n?4:5.5)),R=n==1?2.9:4.4;if(r<R)return n==0?mul(mix([1,.6,.05],[1,.12,.15],(y-1)/8),.5*clamp(4.4-r+.3)):mul(J.s,.45*clamp(R-r+.3));
 if(n==1&&hasard(x*13+y*57)>.95)return mul([.8,.85,1],.25+.2*Math.sin(S.t*2+x));return mul(J.a,J.l*(n==2?9:y+(n?3:0)))};
SOL.surf=(x,q)=>mul(mix([0,.2,.8],[.1,.9,.75],.5+.5*Math.sin(x*.3-M.surf.t*1.2+q*.6)),.08+.3*(.5+.5*Math.sin(x*.3-M.surf.t*1.2+q*.6))**2);
// Rouleau vu de côté : mur d'eau à droite, lèvre qui s'enroule par-dessus et retombe en écume. o : 0 vague levée, 1 tube formé
const rouleau=(x,y,t,o)=>{const dx=x-14.5,dy=8.7-y,e=Math.hypot(dx/11.5,dy/6.2),fin=.5+2.45*o;let a=Math.atan2(dy/6.2,dx/11.5);if(a<-1.57)a+=6.283;
 const X=14.5+12.6*Math.cos(fin),Y=8.7-7.3*Math.sin(fin),g=Math.hypot(x-X,y-Y);if(g<1.9+.4*Math.sin(t*9+x))return[.8,.95,1]; // écume au bout de la lèvre
 if(o>.75&&Math.abs(x-X)<1.7&&y>Y&&hasard(x*7+Math.floor(y-t*22)*13)>.35)return mul([.6,.85,1],(o-.75)*3);
 if(y>13.6+.4*Math.sin(x*.7+t*6))return[0,.3,.55];
 if(e>=1&&a<fin&&(dx>9||e<1.42-.1*a)){if(e<1.09)return[.35,.9,.9];const s=.5+.5*Math.sin(a*9-t*9+e*7);return mix([0,.12,.6],[0,.5,.7],s)}
 return e<1&&dx>0&&a<fin?mul([0,.35,.5],.3*clamp(dx/11)*(1+Math.sin(a*8-t*9))):K};
SPDOS.surfA=(x,y,t,c)=>{const k=passage(t,5,2),o=clamp((t-.3)/1.5)*(1-clamp((t-4)/.8)),q=surfeur(x,y,13+2*Math.sin(t*1.7),13)||rouleau(x,y,t,o);return mix(c,mul(q,.7),k)};
SPSOL.surfA=(x,q,t,c)=>mix(c,mul([.3,.9,1],.6*gauss(((x+40-t*14)%30-15)/5)),passage(t,5,2));

// Feu de camp : nuit sur la plage, deux copains, lune et étoile filante
const ASSIS=(u,v)=>{if(Math.hypot(u,v-5.2)<1.6)return v>5.8?BRUN:PEAU;if(Math.abs(u)<1.6&&v>1&&v<4)return[.1,.25,.6];if(u>-1.6&&u<3.6&&v>=-.4&&v<1.2)return[.12,.12,.25];return null};
SPDOS.surfC=(x,y,t,c)=>{const k=passage(t,11,1.2),v=.8+.12*Math.sin(t*13)+.08*Math.sin(t*29),dx=x-15.5;let q=null;
 if(y>13)q=mul([.6,.3,.08],.12+.4*gauss(dx/9)*v);else if(y==13&&Math.abs(dx)<4)q=[.3,.1,.02];
 else{const f=Math.abs(dx)<4.2?(8.5*(1-Math.abs(dx)/4.6))*(.72+.4*wob(x*.9,t*1.6)):0,h2=13.5-y;if(f>h2)q=mix([1,.75,.2],[1,.12,0],clamp(h2/f));
  if(!q)for(const s of[-1,1]){const a=ASSIS((x-15.5-s*8)*-s,13.5-y);if(a){q=mul(a,v);break}}
  if(!q&&x<8&&y>1&&y<10&&x>0&&PALMIER[Math.min(7,y-2)]>>(7-x)&1)q=mul([.05,.5,.2],.35*v);
  if(!q&&Math.hypot(x-26,y-3)<2.4&&Math.hypot(x-27.3,y-2.4)>2)q=[.6,.65,.75];
  if(!q){const T=fract(t/3.4)*3.4-1,a=x-(4+T*34),b=y-(1+T*7);if(T>0&&T<.8&&Math.abs(b-a*.2)<.8&&a<0&&a>-6)q=mul([.8,.9,1],1+a/6)}
  if(!q)q=y<9&&hasard(x*13+y*57)>.955?mul([.8,.85,1],.3+.25*Math.sin(t*2+x)):mul([1,.3,.03],.1*gauss(Math.hypot(dx,y-11)/8)*v)}
 return mix(c,q,k)};
SPSOL.surfC=(x,q,t,c)=>mix(c,mul(mix([1,.12,0],[1,.45,.05],hasard(x+Math.floor(t*9)*31)),.12+.45*gauss((x-15)/8)*(.8+.2*Math.sin(t*13+q))),passage(t,11,1.2));

/* ========== Football : ballon qui roule avec l'élan ; Effet : BUT ! puis score ========== */
const ballon=(x,y,cx,cy,R,rot)=>{const u=(x-cx)/R,v=(y-cy)/R,r=Math.hypot(u,v),a=clamp((1-r)*R+.5);if(!a)return null;const w=C.foot.ballon,A2=Math.atan2(v,u)-rot;
 let n=clamp((.34-r)*R+.5);const s=fract(A2/(2*Math.PI)*5)-.5,qx=r*Math.cos(s*1.2566)-.98,qy=r*Math.sin(s*1.2566);n=Math.max(n,clamp((.32-Math.hypot(qx,qy))*R+.5));return mul([w,w,w],a*(1-.97*n))};
const NOIR=[.09,.1,.16],PEAU=[.75,.36,.17],BRUN=[.16,.06,.02],BLOND=[.8,.45,.08],JEAN=[.05,.16,.5];
const BLEU=[0,.1,1],BLANC=[.75,.75,.75],ROUGE=[1,.02,.03],TRI=[BLEU,BLANC,ROUGE];
const JOUEUR={cv:BRUN,co:'court',h:[0,.08,.9],b:[.6,.6,.6],s:1};
const confettis=(x,y,t)=>{const l=x>>1,p=hasard(l*7+3),Y=y-t*(5+6*p)-p*40+Math.sin(t*4+l),n=Math.floor(Y/7);return Y-n*7<1.7&&hasard(l*31+n*17)>.35?TRI[Math.floor(hasard(l+n*13)*3)]:null};
// Tribune : elle se remplit et saute de plus en plus à chaque but
const tribune=(x,y,n)=>{const l=x>>1,Y=y+Math.round((.5+.25*n)*Math.sin(S.t*(4+n)+l*1.3));return Y<0||Y>3?K:mul(TRI[Math.floor(hasard(l*5+(Y>>1)*77)*3)],hasard(l+(Y>>1)*41)<.35+.13*n?.1+.09*n:.02)};
DOS.foot=(x,y)=>{const m=M.route,n=Math.min(5,S.buts),bande=fract(x/16+m.dist*.6)<.5,p=S.throttle||S.hold>.05;
 if(p){const f=S.t*17,q=bonhomme(JOUEUR,(x-10-1.5*S.hold-(15-y)*.12)/.88,(15-y-Math.abs(Math.sin(f))*1.1)/.88,7+5*Math.sin(f),7-5*Math.sin(f),f*.5);if(q)return mul(q,.85);
  const b=ballon(x,y,23+2*Math.sin(S.t*6),11.6-2.2*Math.abs(Math.sin(S.t*6)),3.1,S.t*13);if(b)return mul(b,1.4);if(y>4&&y<14&&(y*5+Math.floor(S.t*18))%7==0&&fract(x/18+S.t*2.4+hasard(y))<.45)return mul([.5,.8,1],.45*S.hold)}
 else{const j=S.ev=='poussee'?S.t-S.evT:9,saut=j<.5?28*j*(1-2*j):0,b=ballon(x,y,15.5+m.vir*8,8.5-saut,6,m.dist*2.4);if(b)return b}
 if(y==14||y==15)return mul([1,1,1],y==14?.14:.05);return y<4&&n+(p?1:0)?tribune(x,y,Math.max(n,p?1+2*S.hold:0)):mul([.02,1,.12],bande?.07:.025)};
SOL.foot=(x,q)=>S.braking?[.4,0,0]:mul(TRI[Math.floor(x/10+M.route.dist)%3],.4+.1*Math.min(4,S.buts)*Math.max(0,Math.sin(S.t*8)));
// But : frappe enroulée, filet qui tremble, BUT! tricolore sous les confettis, puis le score
SPDOS.footA=(x,y,t,c)=>{if(t<1.5){const k=clamp(t/.9),f=t>.9?Math.sin((t-.9)*18)*1.2*(1.5-t):0,b=ballon(x,y,2+20*k,13-7*k-5*Math.sin(k*3.14),5.5-2.8*k,t*9);if(b)return mul(b,1.5);
  if((y==2||y==3)&&x>2&&x<29||(x>2&&x<5||x>26&&x<29)&&y>3)return[.5,.5,.5];return x>4&&x<27&&y>3?((x+Math.round(f))%4==0||(y+Math.round(f))%4==0?[.05,.06,.06]:K):mul([.02,1,.12],.02)}
 const X=x+1;if(t<3.8){const V=t-1.5;if(text('BUT!',X-1,y+(V<.35?Math.floor(V*24)&1:0),-1))return V<.15||fract(V*2)<.2?[1,1,1]:TRI[[0,1,1,2][x>>3]]}else if(text(S.buts+'-0',x,y,-4))return[.95,.65,0];const d=y<3||y>12?confettis(x,y,t):null;return d?mul(d,.4):K};
SPSOL.footA=(x,q,t,c)=>t<.9?mix(c,mul([1,1,1],.6*gauss((x-t*32)/3)),1):mul(TRI[((Math.floor(x/5-t*7+(q>0?1:0))%3)+3)%3],.75);
// La Coupe : elle monte devant le drapeau, confettis et feux d'artifice
SPDOS.footC=(x,y,t,c)=>{const u=Math.abs(x-15.5),v=15.2-y+14*(1-clamp(t/.9))**2,k=passage(t,7,3),w=v>=8&&v<14.6?2.6+(v-8)**.6*.75:v>=4&&v<8?1.1:v>=.8&&v<4?3.6-(v-.8)*.5:0,anse=Math.abs(Math.hypot(u-5.2,v-11.6)-2.1)<.75&&u>4.6;let q;
 if(w&&u<w||anse){const l=gauss((x-15.5+v*.4-10+fract(t/1.7)*30)/1.2);q=add(mul([1,.6,.04],.45+.4*clamp(1-Math.abs(x-13.5)/5)),mul([1,1,.8],.7*l));if(v>=1.8&&v<3)q=[.02,.4,.1]}
 else{let e=0,C2=K;[[1.3,6,5],[1.9,26,4],[2.6,5,9],[3.2,26,9],[3.9,7,4],[4.5,25,6],[5.2,6,7],[5.6,26,5]].forEach(([a,X,Y],i)=>{const z=eclats(x,y,X,Y,(t-a)*.8,7);if(z>e){e=z;C2=TRI[i%3]}});
  const d=confettis(x,y,t),f=x+1.2*Math.sin(y*.5+t*4);q=e>.15?mul(C2,e*1.2):d?mul(d,.55):mul(f<10.7?BLEU:f<21.3?BLANC:ROUGE,f>=10.7&&f<21.3?.09:.16)}return mix(c,q,k)};
SPSOL.footC=(x,q,t,c)=>mix(c,add(mul(TRI[Math.min(2,Math.floor(x/10))],.4),mul([1,.75,.3],hasard(x+Math.floor(t*12)*31+(q>0?700:0))>.85?.9:0)),passage(t,7,3));

/* ========== Les plots : trois cônes de chantier vivants ; Effet : une roue les renverse, ils se relèvent ========== */
// Le plot divin : immobile et net, il irradie une aura dorée. Cœur clair, puis rayons à bords francs qui tournent à peine et s'allongent chacun à son rythme.
// Dès que le micro entend de la musique, elle gonfle à chaque temps et un rayon sur deux jaillit, chacun son tour ; sans tempo trouvé, elle suit les basses
const aura=(x,y,z,t)=>{const dx=(x-15.5-M.route.vir*2)*.8,dy=y-8.8,r=Math.hypot(dx,dy),a=Math.atan2(dy,dx)+t*.07,k=a*14/6.2832,i=((Math.round(k)%14)+14)%14,bord=Math.abs(k-Math.round(k));
 const mu=S.mu,bat=S.bat,f=S.braking?.5:1,C0=5.5+lerp(.35*Math.sin(t*1.6),1.5*bat-.3,mu)+.8*z,L=(i&1?8.6:11)+lerp(1.4*Math.sin(t*1.25+i*2.4),((S.nb+i)&1?4.5:1)*bat-1,mu)+4*z,u=(r-C0)/(L-C0);
 if(r<C0)return mul([1,.6,.15],(.44+.1*z+.25*mu*bat)*f);return u<1&&bord<.4*(1-u)+.09?mul([1,.48,.07],(u<.45?.38:.23)*(1+.5*z+.6*mu*bat)*f):K}; // rayons larges à la base, pointus au bout
DOS.plots=(x,y)=>{const o=C.plots,m=M.route,z=M.plots.feu,h=(15.2-y)/.72,u=(x-15.5-m.vir*2+m.vir*-.3*h)/.74,w=h<2?8.2:6.8-h*.45;
 if(h>-.4&&h<13.2&&Math.abs(u)<w){const b=h>3.6&&h<6||h>8&&h<10.2,omb=.5+.5*clamp(1-Math.abs(u+w*.35)/w);return mul(add(mul(b?[.66,.6,.5]:o.orange,omb),K),.85)}
 if(h>-.4&&h<15&&Math.abs(u)<w+1.2)return K; // liseré noir : le plot se détache de l'aura
 return aura(x,y,z,S.t)};
SOL.plots=(x,q)=>{if(S.braking)return[.4,0,0];const z=M.plots.feu,l=.5+.5*Math.sin(x*.42-M.plots.jet*5+(q>0?0:.9));return mul(mix([1,.42,.04],[1,.75,.35],l),.14+.3*l*l+.4*z)};
// La bande : silhouettes dessinées par couleurs et accessoires. e : action, tenue : couleurs portées pendant l'action
const BANDE=[
{n:'CLEO',d:'Teuffeuse',cv:BRUN,co:'frange',h:NOIR,b:[.35,.05,.6],s:1,e:'teuf',tenue:{h:[.1,1,0],b:[.7,0,1]}},
{n:'ODILON',d:'Attaque de plantes',cv:[.07,.05,.06],co:'boucle',h:NOIR,b:NOIR,a:'moustache',e:'plantes'},
{n:'GREG',d:'Commando, façon GI Joe',cv:BLOND,co:'court',h:[.6,.6,.6],b:[.03,.06,.35],s:1,logo:1,e:'commando',tenue:{h:[.08,.3,.03],b:[.12,.2,.04],s:0,logo:0}},
{n:'TITOU',d:'Jongleur',cv:BRUN,co:'court',h:NOIR,b:JEAN,e:'jongle'},
{n:'EVA',d:'Salsa',cv:BRUN,co:'chignon',h:NOIR,b:[.25,.4,.65],e:'salsa',tenue:{h:[.9,.02,.05],robe:[.9,.02,.05],b:PEAU}},
{n:'ARTHUR',d:'Docteur à la rescousse',cv:BRUN,co:'court',h:[.02,.08,.9],b:[.08,.09,.2],e:'docteur',tenue:{h:[.6,.65,.7],b:[.6,.65,.7],croix:1}},
{n:'PAUL',d:'Backflip',cv:BRUN,co:'boucle',h:[.3,.1,.05],b:[.25,.4,.65],s:1,e:'backflip'},
{n:'FRANCOIS',d:'Explosion',cv:BRUN,co:'court',h:[.6,.55,.5],b:[.3,.25,.18],s:1,a:'casquette',e:'explosion'},
{n:'GALI',d:'Gamer',cv:BRUN,co:'court',h:NOIR,b:[.5,.45,.28],a:'moustache',e:'gamer',tenue:{audio:[0,1,.8]}},
{n:'MAX',d:'DJ',cv:BRUN,co:'court',h:NOIR,b:[.35,.28,.18],s:1,e:'dj',tenue:{audio:[1,0,.5]}},
{n:'MARION',d:'Sur un dauphin',cv:[.4,.08,.02],co:'long',h:[.35,.2,.15],b:NOIR,s:1,a:'lunettes',e:'dauphin'},
{n:'INES',d:'Princesse badass',cv:[.25,.09,.03],co:'long',h:[.04,.06,.25],b:JEAN,e:'princesse',tenue:{h:[1,.05,.45],robe:[1,.05,.45],b:PEAU,couronne:1}},
{n:'AUDREY',d:'Pilote de course',cv:[.2,.07,.02],co:'boucle',h:[.8,.02,.02],b:[.8,.02,.02],e:'course'},
{n:'CAPUCHE',d:'Pose de ninja',chien:1,h:[.3,.09,.03],e:'ninja'},
{n:'JULES',d:'Surfeur',cv:BLOND,co:'court',h:[.03,.16,.4],b:[.12,.1,.16],e:'surf',tenue:{h:[0,.35,.7],b:[.9,.35,0],s:1}},
{n:'GUILLAUME',d:'Moto en roue arrière',cv:BRUN,co:'court',h:[.6,.6,.6],b:JEAN,muscle:1,taille:.86,e:'moto'}];
const CHIEN_N=13,nom=i=>plain(NOMS[i]||BANDE[i].n),NOMS=[];
const seg=(x,y,a,b,c,d)=>{const u=c-a,v=d-b,k=clamp(((x-a)*u+(y-b)*v)/(u*u+v*v));return Math.hypot(x-a-k*u,y-b-k*v)};
const CHIEN=[0b01000000000110,0b10000000001111,0b11111111111111,0b01111111111100,0b01111111111000,0b01100000110000,0b01000000100000];
// u : pixels depuis le centre, v : hauteur depuis les pieds, g et d : hauteur des mains gauche et droite (0 à 14)
function bonhomme(p,u,v,g=4,d=4,pas=0){if(p.chien){const X=Math.round(u+6.5),Y=Math.round(6-v);if(Y==2&&X>10&&X<19||Y==1&&X>15&&X<20)return[.8,.5,.15];if(Y>4&&sprite(CHIEN,14,X+(Math.round(pas)&1),Y)||Y<5&&sprite(CHIEN,14,X,Y))return X>9?[.75,.28,.05]:X<2?[.7,.4,.15]:p.h;return null}
 const a=Math.abs(u);
 if(p.a=='chapeau'&&v>=13&&v<14.2&&a<4.6)return[.3,.1,.5];if(p.a=='chapeau'&&v>=14&&a<2.4)return[.2,.06,.35];
 if(p.a=='casquette'&&v>=13&&v<15.2&&(a<2.8||u>0&&u<4.6&&v<14))return[.03,.1,.6];
 const r=Math.hypot(u,(v-12)*.95);
 if(p.couronne&&v>=13.6&&a<2.8&&(v<14.6||Math.round(a)%2==0))return[1,.7,.05];
 if(p.audio&&(Math.hypot(a-3,v-12)<1.3||r>2.4&&r<3.5&&v>13))return p.audio;
 if(p.robe&&v>=2&&v<8.5&&a<1.6+(8.5-v)*.5)return p.robe;
 if(p.croix&&v>5&&v<9.4&&(a<.7||a<2&&Math.abs(v-7.3)<.8))return[1,0,.02];
 if(p.co=='boucle'&&r<3.9&&v>12.6)return mul(p.cv,1.6);if(p.co=='chignon'&&Math.hypot(u,v-15)<1.2)return mul(p.cv,1.6);
 if(p.co=='long'&&a>1.7&&a<3.4&&v>8&&v<14)return mul(p.cv,1.6);
 if(r<2.9){if(v>13.2)return p.co=='frange'&&u<0?BLOND:mul(p.cv,1.6);if(p.a=='lunettes'&&v>=11.5&&v<13)return[.02,.02,.05];if(p.a=='moustache'&&v>=10.4&&v<11.4&&a<1.8)return[.03,.01,0];if(p.a=='casquette'&&v<11)return BRUN;return PEAU}
 if(p.muscle){if(r<3.7)return null;if(seg(u,v,-3.7,8.7,-5.2,g)<1.35||seg(u,v,3.7,8.7,5.2,d)<1.35)return PEAU;if(v>=5&&v<9.8&&a<2.3+(v-5)*.38)return v>8.6&&a>2?PEAU:p.h}
 if(seg(u,v,-2.6,8.6,-4,g)<.8||seg(u,v,2.6,8.6,4,d)<.8)return PEAU;
 if(v>=5&&v<9.8&&a<2.9)return p.logo&&a<1.2&&v>6&&v<8.6?[1,.05,.02]:p.h;
 if(v>=-.5&&v<5.2){const l=Math.abs(a-1.6-(v<3?.4*Math.abs(Math.sin(pas)):0));if(l<1.1)return v<1?[.5,.5,.5]:p.s&&v<3?PEAU:p.b}return null}
// Pose un bonhomme : o.x centre, o.h hauteur des pieds, o.g et o.d mains, o.w largeur (tour sur soi), o.s échelle, o.rot rotation
const pose=(p,x,y,o={})=>{let w=o.w??1;if(Math.abs(w)<.25)w=.25*(w<0?-1:1);const z=(o.s||1)*(p.taille||1);let u=(x-(o.x??15.5))/z,v=(15-y-(o.h||0))/z;if(o.rot){const c=Math.cos(o.rot),q=Math.sin(o.rot),V=v-7;[u,v]=[u*c+V*q,V*c-u*q+7]}return bonhomme(p,u/w,v,o.g??5,o.d??5,o.pas||0)};
const disque=(x,y,a,b,r)=>clamp(r-Math.hypot(x-a,y-b)+.5);
const eclats=(x,y,a,b,t,n=8)=>{if(t<0||t>.5)return 0;const r=Math.hypot(x-a,y-b);return Math.cos(Math.atan2(y-b,x-a)*n)>0?gauss((r-t*22)/1.6)*(1-t*2):0};
function chienNinja(u,v){const t=S.t;if(v>=12.4&&v<13.6&&(Math.abs(u)<2.9||u<0&&u>-7&&Math.abs(v-13+.8*Math.sin(u+t*9))<.8))return[1,.02,.02];if(Math.hypot(u-1.3,v-11.4)<.75)return[1,1,1];if(v>10.6&&v<12.4&&Math.abs(u)<2.8)return[.03,.03,.1];
 if(Math.hypot(u,v-11)<2.8||Math.hypot(u-3,v-10)<1.4)return[.75,.28,.05];if(Math.hypot(Math.abs(u)-2.1,v-14.2)<1.1)return[.4,.12,.03];
 if(seg(u,v,1.5,7.5,5.5,10.5)<.95||seg(u,v,-1.5,7.5,-5.5,6.5)<.95||seg(u,v,-1,4,-3.5,.5)<1||seg(u,v,1,4,3.5,.5)<1)return[.4,.13,.04];if(seg(u,v,0,8,0,4.5)<2.2)return[.35,.1,.03];if(seg(u,v,-2,4.5,-6,3)<.8)return[.7,.4,.15];return null}
function dauphin(u,v){const w=v+.022*u*u,B=[0,.3,1];if(Math.abs(u)<8){const e=2.1*Math.sqrt(1-(u/8)**2)*(u<0?1+u/16:1);if(Math.abs(w)<e)return Math.hypot(u-5,w-.3)<.6?K:w<-.45?[.6,.75,.85]:B} // corps, ventre clair, œil
 if(seg(u,w,7,-.3,10.5,-.5)<.75)return B;if(u>-4.2&&u<-1.2&&w>1&&w<1+(u+4.2)*-.9+3)return[0,.2,.75];if(seg(u,w,-7,0,-10.5,2.6)<.85||seg(u,w,-7,0,-10.5,-1.8)<.8)return B;return seg(u,w,2.5,-1.6,.5,-3.6)<.75?[0,.2,.75]:null}
function bolide(u,v,p){for(const w of[-6,6.5]){const r=Math.hypot(u-w,v-1.8);if(r<.9)return[.6,.6,.6];if(r<2.4)return[.06,.06,.08]}if(u<-7&&u>-10&&v>4.5&&v<6||Math.abs(u+8.5)<.7&&v>2&&v<5)return[.7,.7,.7];if(v>1&&v<4&&u>-9&&u<10.5-(v-1)*2.2)return v>2&&v<3?[.9,.9,.9]:[1,.03,.02];
 const q=Math.hypot(u+1.5,v-6.4);if(q<1.7)return u>-1.8&&v<7?PEAU:mul(p.cv,1.8);return q<3&&v>4&&Math.sin(Math.atan2(v-6.4,u+1.5)*8)>-.3?mul(p.cv,1.8):null}
// Moto vue de côté, pilote compris. u, v : repère de la moto, roue arrière en (0,0), roue avant en (10.6,0) ; rot : rotation des roues
const VERTM=[.12,1,0];
function moto(u,v,p,rot){for(const w of[0,10.6]){const r=Math.hypot(u-w,v);if(r<.8)return[.6,.6,.6];if(r<2.6)return r>1.6?[.3,.32,.45]:Math.cos((Math.atan2(v,u-w)+rot)*3)>.6?[.12,.12,.18]:K}
 const tete=Math.hypot(u-5,v-8.9);if(tete<1.95)return v-8.9>.5-.2*(u-5)||u<4?mul(p.cv,1.8):PEAU;if(tete<2.6)return null; // cheveux courts, visage vers l'avant, filet noir autour
 if(seg(u,v,4.6,5.9,8,5.3)<.85)return PEAU; // bras épais jusqu'au guidon
 if(seg(u,v,2.2,4.3,3.7,5.7)<1.5)return p.h; // torse large, couché vers l'avant
 if(seg(u,v,2.6,2.8,5,2.2)<.75||seg(u,v,5,2.2,4,.2)<.7)return p.b; // jambe
 if(Math.hypot(u-10.6,v-4)<.95)return[1,.85,.3]; // phare
 if(seg(u,v,-1.6,4.1,1.6,2.7)<.8||seg(u,v,6,3.1,8.9,3.6)<1.35||seg(u,v,3,1.4,7,1.2)<.6)return VERTM;
 return seg(u,v,10.6,0,9.2,4)<.6?[.5,.5,.55]:null}
const planche=(u,v,c=[1,.75,.1])=>Math.abs(u)<6&&Math.abs(v+.4-.02*u*u)<.8?c:null;

// Actions : image complète à l'instant t
const ACTIONS={
 teuf:{t:3.2,r:2.05,f(x,y,t,p){const b=t*170/60,k=1-fract(b),n=Math.floor(b);for(const c of[3.5,27.5])if(Math.abs(x-c)<4){for(const m of[4,11]){const r=Math.hypot(x-c,y-m);if(r<1)return[.9,.9,.9];if(r<2+k*1.4)return mul(DISCO[(n+(m>5?1:0))&3],.35+.5*k)}return[.05,.05,.07]}return pose(p,x,y,{h:2.5*Math.sin(Math.PI*fract(b)),g:14,d:n&1?14:10,pas:b*3})||mul(DISCO[n&3],.22*k*(((x+y+n)>>1)&1))}},
 plantes:{t:3.4,r:2.45,f(x,y,t,p){const q=pose(p,x,y,{x:5,g:9,d:10});if(q)return q;if(t>.4&&x>8){const l=8+(t-.4)*26;for(const s of[-1,1])if(x<l&&Math.abs(y-7-s*3*Math.sin(x*.45-t*7))<1.1)return[.02,.55,.05]}
   for(let i=0;i<5;i++){const T=fract(t*1.1+i*.2),cx=8+T*26,cy=3+i*2.6+Math.sin(T*9+i)*1.5,a=T*12+i,u=(x-cx)*Math.cos(a)+(y-cy)*Math.sin(a),v=(y-cy)*Math.cos(a)-(x-cx)*Math.sin(a);if(t>.7&&(u/2.2)**2+(v/1)**2<1)return[.25,1,.05]}
   const e=t-2.3,a=Math.atan2(y-7,x-25),r=Math.hypot(x-25,y-7);if(e>0&&r<clamp(e*3)*(4.5+2.5*Math.cos(a*5+t*3)))return r<2?[1,.8,.05]:[1,.05,.4];return y>14?[.02,.25,.02]:K}},
 commando:{t:3.4,r:2.55,x:.4,f(x,y,t,p){const a=clamp(t/1.2),ht=12*(1-a),cx=6;if(t<1.25){const r=Math.hypot(x-cx,(y-(1-ht*.9+4))*1.3);if(y<5-ht*.9+1&&r<6.5)return((x+1)>>1)%2?[.1,.4,.05]:[.3,.45,.1]}
   const recul=t>1.4&&t<2.7&&Math.floor(t*14)&1,q=pose(p,x,y,{x:cx-(recul?.6:0),h:ht,g:t<1.2?13:8,d:t<1.2?13:8});if(q)return q;
   if(t>1.3&&y>=7&&y<9&&x>9&&x<15)return[.25,.25,.3];if(recul&&Math.hypot(x-16,y-7.5)<2)return[1,.8,.2];if(t>1.4&&t<2.8&&(y==7||y==8)&&x>16&&fract(x/7-t*6)<.4)return[1,.55,.05];
   const e=t-2.5;if(e>0){const r=Math.hypot(x-26,y-8);if(r<8*Math.sin(Math.PI*clamp(e/.9))+Math.sin(Math.atan2(y-8,x-26)*7))return mix([1,.9,.3],[1,.12,0],clamp(r/6))}return y>14?[.08,.12,.02]:K}},
 jongle:{t:3.6,r:2.1,f(x,y,t,p){for(let i=0;i<5;i++){const T=t*1.05+i/5,s=Math.floor(T)&1?1:-1,k=fract(T),cx=15.5+s*(-8+16*k),cy=11-10.5*4*k*(1-k);if(Math.hypot(x-cx,y-cy)<1.8)return[[1,.05,.05],[.1,.4,1],[.2,1,.1],[1,.7,0],[1,.05,.7]][i]}return pose(p,x,y,{h:-3,g:5+2*Math.sin(t*13),d:5-2*Math.sin(t*13)})||K}},
 salsa:{t:3.6,r:1.6,x:.6,f(x,y,t,p){const b=t*3.2,tour=t>1.2&&t<2.4?Math.cos((t-1.2)*15.7):1,q=pose(p,x,y,{x:15.5+5*Math.sin(b*1.57),w:tour,h:Math.abs(Math.sin(b*3.14))*1.2,g:Math.floor(b)&1?14:6,d:Math.floor(b)&1?6:14,pas:b*3});if(q)return q;
   const r=Math.hypot(x-15.5,(y-8)*1.4),f=fract(Math.atan2(y-8,x-15.5)/6.283*2+r*.07-t*.9);return r>7&&f<.22?mix([1,.45,0],[1,0,.25],clamp(r/18)):K}},
 docteur:{t:3.6,r:2.25,f(x,y,t,p){const q=pose(p,x,y,{x:t<1?-5+13*t:8,g:t>1.2?12:7,d:7,pas:t<1?t*20:0});if(q)return q;if(t<1.2&&Math.abs(y-8)<1)return x>12?[.5,0,0]:K;
   const bat=1+.18*Math.max(0,Math.sin(t*9)),dx=Math.abs(x-24)/bat,dy=Math.abs(y-7.5)/bat;if(t>2.2&&(dx<2&&dy<6||dy<2&&dx<6))return[1,.02,.04];
   if(t>=1.2&&t<2.2){const f=fract((x-12)/14-.0),bip=f<.3?0:f<.4?-3:f<.5?6:f<.6?-5:0,l=12+(t-1.2)*24;return x>12&&x<l&&Math.abs(y-8+bip)<1.6?[.1,1,.2]:K}return K}},
 backflip:{t:3,r:0.95,x:.7,f(x,y,t,p){const k=clamp((t-.7)/.95),v=t<.7,q=pose(p,x,y,v?{x:-4+t*20,pas:t*22,g:8,d:8}:{x:10+k*6,h:k<1?26*k*(1-k):0,rot:k<1?-6.283*k:0,s:k>0&&k<1?.85:1,g:k<1?12:14,d:k<1?12:14});if(q)return q;const e=t-1.65;if(e>0&&y>11)return mul([1,.6,.15],gauss((Math.abs(x-16)-e*28)/1.8));return !v&&k<1&&Math.abs(Math.hypot(x-15,y-6)-8)<.9&&fract(Math.atan2(y-6,x-15)/2.1+t*2)<.35?[.2,.5,1]:K}},
 explosion:{t:3,r:1.1,f(x,y,t,p){const q=pose(p,x,y,{h:t>1&&t<1.5?3*Math.sin((t-1)*6.28):0,g:t<.9?5:12,d:t<.9?5:12});if(q)return t>1&&t<1.45?mul(q,.25):q;
   if(t<1){const m=(1-t)*13;return Math.hypot(x-16-m,y-14+m*.35)<1.3+Math.sin(t*60)*.5?[1,.9,.4]:y==14&&x>15&&x<16+m?[.3,.2,.1]:K}
   const T=t-1,a=Math.atan2(y-9,x-15.5),r=Math.hypot(x-15.5,y-9),R=(20*(1-Math.exp(-T*5))+1.5*Math.sin(a*7+T*4))*clamp((1.9-T)*1.4),o=gauss((r-T*34)/1.6)*clamp(1-T);if(r<R)return mix(mix([1,.95,.6],[1,.45,.02],clamp(r/R*1.6)),[.5,.03,0],clamp(T*1.1-.4+.3*hasard((x>>1)*5+(y>>1)*31)));
   for(let k=0;k<6;k++){const b=k*1.05+.3,d=T*20;if(Math.hypot(x-15.5-d*Math.cos(b),y-9-d*.6*Math.sin(b)-T*T*7)<1.1)return[1,.5,.05]}return mul([1,.8,.5],o)}},
 gamer:{t:3.8,r:2.6,x:.55,f(x,y,t,p){if(y>=8&&y<11&&x>1&&x<11)return x>2&&x<5&&y==9?[1,.1,.1]:x>7&&x<10&&y==9?[.1,1,.3]:[.35,.35,.45];const q=pose(p,x,y,{x:6,h:.6*(Math.floor(t*8)&1),g:7,d:7});if(q)return q;
   for(let i=0;i<3;i++){const cy=2+i*5,m=.9+i*.8,cx=26-(Math.floor(t*3+i)&1);if(t<m){const X=x-cx+3,Y=y-cy+1;if(sprite([0b0100010,0b1111111,0b1101011,0b1010101],7,X,Y))return[[1,.05,.6],[.1,1,.2],[1,.6,0]][i];if(t>m-.3&&(y==cy||y==cy+1)&&Math.abs(x-13-(t-m+.3)*40)<2)return[.4,.9,1]}else{const e=eclats(x,y,26,cy,t-m,6);if(e>.1)return mul([1,.8,.2],e)}}
   if(t>3)return text('GG',x,y,-15)?[1,.8,0]:K;return K}},
 dj:{t:3.8,r:1.9,f(x,y,t,p){const b=t*128/60,k=1-fract(b),n=Math.floor(b),casque=n%8>4,sc=Math.sin(t*15)*(n&1?1:.25); // derrière la table : une main scratche, l'autre tient le casque ou le second plateau
   const P=(c,rot)=>{const dx=x-c,dy=(y-12.6)*1.75,r=Math.hypot(dx,dy);if(r>5.4)return null;const a=Math.atan2(dy,dx)-rot;return r<1.3?[1,.5,0]:Math.cos(a)>.86?[.9,.9,1]:r>4.5?[.45,.45,.55]:[.1,.02,.2]};
   const gx=8+1.8*sc,gy=12+.7*sc,dx2=casque?18.6:23.5-1.2*Math.sin(t*4),dy2=casque?4.5:12;
   if(seg(x,y,12.6,8,gx,gy)<1.05||seg(x,y,18.4,8,dx2,dy2)<1.05)return PEAU;
   const q=P(6.5,sc*1.6)||P(24.5,t*5);if(q)return q;
   if(y>=10){if(y==10)return mul(DISCO[n&3],.35+.5*k);return Math.abs(x-15.5)<2.2&&y>11&&15.5-y<(1.5+3*hasard(x*5+n*7))*(.4+.6*k)?[0,1,.3]:[.04,.04,.06]}
   const m=pose(p,x,y,{h:-1.2-.8*(1-k),g:7,d:7});if(m&&Math.abs(x-15.5)<4)return m;
   for(let i=0;i<4;i++){const a=(i<2?-1:1)*(.55+.75*hasard(n*4+i)),d=Math.abs((x-15.5)*Math.cos(a)-(11-y)*Math.sin(a));if(d<.8&&(x-15.5)*a>0)return mul(DISCO[(i+n)&3],.15+.45*k)}return K}},
 dauphin:{t:3.6,r:1.55,f(x,y,t,p){const T=t,k=T/3.6,cx=-9+50*k,cy=17-8.4*Math.sin(Math.PI*k),a=.6*Math.cos(Math.PI*k),dx=x-cx,dy=cy-y,u=dx*Math.cos(a)+dy*Math.sin(a),v=dy*Math.cos(a)-dx*Math.sin(a);
   const mer=y-13.4+Math.sin(x*.5-t*5)*.6;if(mer>1)return[0,.12,.45];const q=v>1.3?bonhomme(p,(u+.5)/.55,(v+.5)/.55,13,8,0):null;if(q)return q;const d=dauphin(u,v);if(d)return d;if(mer>0)return[.4,.8,.9];const e=eclats(x,y,28,13,T-2.85,9)+eclats(x,y,4,13,T-.6,9);return e>.1?mul([.6,.9,1],e):y<6&&Math.hypot(x-26,y-4)<3?[.7,.35,.03]:K}},
 princesse:{t:3.6,r:1.45,f(x,y,t,p){const c=t<.8?0:Math.floor((t-.8)/.55),k=fract((t-.8)/.55),att=t>.8&&t<3,a=att?(c&1?-1:1)*(1.3-2.9*clamp(k*2.2)):1.1,hx=13,hy=7,q=pose(p,x,y,{x:10,g:9,d:8});if(q)return q;
   const ex=hx+11*Math.cos(a),ey=hy-9*Math.sin(a),l=seg(x,y,hx,hy,ex,ey);if(l<.95)return[.85,.95,1];if(Math.hypot(x-hx,y-hy)<1.8)return[1,.7,.05];
   if(att){const r=Math.hypot(x-hx,(y-hy)*1.2),A=Math.atan2(hy-y,x-hx),s=c&1?-1:1,m=(A*s-(1.3-2.9*clamp(k*2.2)));if(r>7&&r<11.5&&m>0&&m<1.3&&x>hx)return mul([1,.1,.55],(1-m/1.3))}if(t>2.6&&y==Math.round(12-(x-14)*.6)&&x>14)return[1,1,1];return hasard(x*31+y*7+Math.floor(t*7))>.97?[1,.4,.7]:K}},
 course:{t:3.8,r:2.05,f(x,y,t,p){const c=t<.75?-14+t*80:t<1.5?null:t<2.6?-14+29.5*(1-(1-clamp((t-1.5)/.9))**2):15.5;if(c!==null){const q=bolide(x-c,14.8-y,p);if(q)return q;if(t<2.3&&x<c-9&&(y*5+Math.floor(t*20))%4==0&&y>5)return mul([1,.4,.1],.5)}
   if(y>14)return fract(x/6+t*4)<.5?[.35,.35,.35]:K;if(t>2.4&&y<6)return(((x+Math.round(Math.sin(y*.6+t*8)))>>1)+(y>>1))&1?[.55,.55,.55]:K;if(t>=.75&&t<1.5)return y>9&&hasard(x*3+y+Math.floor(t*12))>.6?mul([.4,.4,.45],1.5-t):K;return K}},
 ninja:{t:3.8,r:1.75,f(x,y,t,p){const r=Math.hypot(x-15.5,y-7.5);if(t<.9){const f=clamp(10*Math.sin(Math.PI*clamp(t/1.1))-r+1.5*Math.sin(Math.atan2(y-7.5,x-15.5)*5+t*4));if(f>0)return mul([.45,.4,.6],f*.6)}if(t>.45){const q=chienNinja(x-15.5,15-y);if(q)return q}
   for(let i=0;i<3;i++){const T=t-1.5-i*.55,cx=i&1?-3+T*45:34-T*45,cy=[4,10,6][i],R=Math.hypot(x-cx,y-cy);if(T>0&&R<2.9&&R<1.2+1.7*Math.abs(Math.cos((Math.atan2(y-cy,x-cx)+t*18)*2)))return[.7,.85,1]}return t>.45&&r<8?[.08,.13,.3]:hasard(x*13+y*57)>.97?[.3,.3,.5]:K}},
 surf:{t:4.7,r:3.6,x:.8,f(x,y,t,p){const vague=(x0)=>13.5-clamp((x-x0)/13)**1.5*12;
   if(t<1.3){const cx=5+t*5.5+2.5*Math.sin(t*4),tilt=.35*Math.cos(t*4),f=vague(12-t*2)+.7*Math.sin(x*.6+t*6),py=Math.min(13.5,13.5-clamp((cx-12+t*2)/13)**1.5*12)-.5,u=(x-cx)*Math.cos(tilt)+(py-y)*Math.sin(tilt),v=(py-y)*Math.cos(tilt)-(x-cx)*Math.sin(tilt);
     const q=planche(u,v)||bonhomme(p,u/.8,v/.8,9.5,9.5,1.5);if(q)return q;const d=y-f;if(d>0)return d<1.3?[.6,.9,1]:mix([0,.6,.6],[0,.1,.5],clamp(d/7));if(d>-4&&x<cx-3&&x>cx-9&&hasard(x*7+y*3+Math.floor(t*15))>.7)return[.5,.8,.9];return Math.hypot(x-6,y-3)<2.6?[.8,.4,.03]:K}
   if(t<3.3){const cx=12+3*Math.sin((t-1.3)*2.4),u=x-cx,v=13.2-y;return planche(u*1.25,v)||bonhomme(p,u/.6,(v-.3)/.6,10,8,1.5)||rouleau(x,y,t,clamp((t-1.3)/1.1))}
   const T=t-3.3,k=clamp(T/1.05),q=(()=>{const cy=14.5-6*k*(1-k),rot=k<1?6.283*k:0,dx=x-16,dy=cy-6-y,u=dx*Math.cos(rot)+dy*Math.sin(rot),v=dy*Math.cos(rot)-dx*Math.sin(rot)+6;return planche(u,v)||bonhomme(p,u/.8,v/.8,k<1?10:14,k<1?10:14,1.5)})();if(q)return q;
   if(y>13)return[0,.4,.7];const e=eclats(x,y,16,13,T,9);return e>.1?mul([.6,.9,1],e):Math.hypot(x-26,y-4)<2.6?[.8,.4,.03]:K}},
 // Il déboule déjà en roue arrière, ralentit au centre, puis cabre encore plus au moment fort
 moto:{t:3.4,r:2,x:.6,f(x,y,t,p){const k=clamp(t/1.25),cx=-15+25*(1-(1-k)**2)+.8*Math.max(0,t-1.25),h=clamp((t-1.75)/.6),a=.5+.07*Math.sin(t*7)*(1-h)+.36*h*h*(3-2*h),X=x-cx,Y=11.7-y,c=Math.cos(a),s=Math.sin(a),q=moto(X*c+Y*s,Y*c-X*s,p,-t*14);if(q)return q;
   if(y>14)return fract(x/8+t*(4-2*k))<.5?[.4,.4,.4]:K; // route
   const d=-2.2-X;if(d>0&&d<9&&y>8){const g=(14.5-y)/(1.2+d*.55),n=hasard(x*5+y*11+Math.floor(t*16)*17);if(g<1&&n>.3+d*.06)return t>1.7?mix([1,.6,.05],[1,.1,0],d/8):[.22,.22,.28]} // fumée du pneu, puis étincelles
   return t<1.5&&x<cx-3&&y<9&&(y*5+Math.floor(t*20))%7==0?mul(VERTM,.35):K}}};
// Noms affichés d'un coup, sans défilement, jusqu'à 8 lettres. La lettre se resserre selon la longueur : 6, 5, 4 ou 3 LED de large, toujours 10 de haut
const FIXE=8,COLS={6:[0,0,1,1,2,2],5:[0,0,1,2,2],4:[0,1,1,2],3:[0,1,2]},NETTES={...F,O:'75557',S:'74717',J:'11157'},
 FINES={4:{M:'9ff9999999',N:'9ddbbb9999',W:'999999fff9',A:'6999ff9999',O:'6999999996',U:'9999999996',R:'e999eea999'},6:{M:[51,63,63,63,51,51,51,51,51,51],N:[51,59,59,63,63,55,55,51,51,51]}};
// 9 lettres et plus : I sur 1 LED, L sur 2, M sur 4, les autres sur 3, si tout tient dans 32
const large=c=>c=='I'?1:c=='L'?2:c=='M'?4:3,serre=n=>[...n].reduce((s,c)=>s+large(c)+1,-1),tient=n=>n.length<=FIXE||serre(n)<=32;
const texteN=(n,x,y)=>{if(n.length>FIXE){let X=x-Math.floor((32-serre(n))/2),Y=y-3;if(X<0||Y<0||Y>9)return 0;for(const c of n){const l=large(c);if(X<l)return c=='I'?1:c=='L'?+(X==0||Y>7):c=='M'?parseInt(FINES[4].M[Y],16)>>(3-X)&1:+(NETTES[c]||'00000')[Y>>1]>>(2-X)&1;X-=l+1;if(X<0)return 0}return 0}
 const L=n.length,l=L<5?6:L<6?5:L<7?4:3,e=l>5?2:1,p=l+e,X=x-Math.floor((33-L*p+e-1)/2),k=Math.floor(X/p),c=X-k*p,Y=y-3;if(X<0||k>=L||c>=l||Y<0||Y>9)return 0;
 const f=FINES[l]?.[n[k]];if(f)return(l==4?parseInt(f[Y],16):f[Y])>>(l-1-c)&1;return+(NETTES[n[k]]||'00000')[Y>>1]>>(2-COLS[l][c])&1};
// Ralenti : au moment fort r, l'action tombe en 0,1 s à une vitesse lente et constante (4 fois moins vite en général), puis se fige sur sa dernière image (r + x) ; le gong enchaîne RAL secondes après r
const RAL=1.9,portee=f=>f.x||.5,finA=f=>f.r+RAL,auRalenti=(t,f)=>{if(t<f.r)return t;const k=Math.min(t-f.r,RAL),v=(portee(f)-.12)/(RAL-.295),u=Math.max(0,k-RAL+.35);return f.r+v*(k-u*u/.7)+(1-v)*.12*(1-Math.exp(-k/.12))};
const POSE=1.4; // durée de la pose de combat : le gong claque au début, le nom arrive à la fin
const acte=()=>ACTIONS[BANDE[S.qui].e],duree=()=>{const e=A().eff[S.sp];return e.duree||finA(acte())+POSE+(tient(nom(S.qui))?2.7:(nom(S.qui).length*8+32)/26)};
SPDOS.plotsA=(x,y,t,c)=>{const p=BANDE[S.qui],o=p.act??={...p,...p.tenue},f=acte(),d=finA(f);if(t<d){const lent=t>=f.r,c=f.f(x,y,auRalenti(t,f),o);if(!lent)return mul(c,.85);
  const k=t-f.r,bat=k<1.5?Math.max(0,Math.sin(k*7.4))**4:0;if(y<1||y>14)return mul([1,0,.02],.25+.55*bat);return mul(c,.8+.25*bat)} // bandes rouges et battement de cœur
 const T=t-d;if(T<.15){const q=p.chien?chienNinja(x-15.5,15-y):pose(o,x,y,{g:13,d:8});return q?K:[.8,.024,.016]} // silhouette noire
 if(T<POSE){const q=p.chien?chienNinja(x-15.5,15-y):pose(o,x,y,{g:Math.sin(t*20)>0?13:8,d:Math.sin(t*20)>0?8:13});if(q)return q;
  const a=Math.atan2(y-8,x-15.5);return Math.hypot(x-15.5,y-8)>7.5&&hasard(Math.floor((a+3.2)*6)+Math.floor(t*9)*50)>.6?[.54,.06,.03]:K}
 const n=nom(S.qui),V=T-POSE,X=x+(V<.35?(Math.floor(V*24)&1?1:-1):0),on=tient(n)?texteN(n,X,y):text(n,X,y,Math.floor(V*26)-32);if(on)return V<.18?[1,1,1]:mix([1,.85,.15],[1,.12,0],clamp((y-3)/9));return y>13||y<2?mul(flamme(x,y<2?15-y:y,3.5),1.2):K};
SPSOL.plotsA=(x,q,t,c)=>{const e=BANDE[S.qui].e,f=acte(),d=finA(f);if(t>=f.r&&t<d)return mul([1,0,.02],.08+(t-f.r<1.5?.8*Math.max(0,Math.sin((t-f.r)*7.4))**4:0));if(t>d)return mul([1,.55,.03],.6*Math.max(0,Math.sin(t*16)));const n=Math.floor(t*(e=='teuf'?170:128)/60);
 switch(e){case'teuf':case'dj':return mul(DISCO[(n+(x>>3))&3],(n&1)==(q>0?1:0)?.9*(1-fract(t*(e=='teuf'?170:128)/60)):.05);case'plantes':return mul([.05,1,.05],.6*Math.max(0,Math.sin(x*.5-t*6)));case'docteur':return Math.sin(t*9)*q>0?[.1,.2,1]:[.5,0,.02];case'salsa':return tirets(x,q>0?5:0,-t)<.5?[1,.05,.1]:[1,.5,0];
 case'moto':return mul(VERTM,.8*gauss((((x-t*30)%30+30)%30-15)/4));case'dauphin':case'surf':return mix([0,.1,.6],[.2,.9,.8],.5+.5*Math.sin(x*.4-t*5+q));case'princesse':return mul([1,.05,.5],.7*gauss(((x+30-t*22)%30-15)/5));case'gamer':return tirets(x,0,-t*2)<.4?[0,1,.5]:[.2,0,.5];case'ninja':return mul([.4,.2,.9],.12+.5*gauss((x-15-14*Math.sin(t*5)*q)/3));case'jongle':return mul(hue(x/30+t*.4),.45);default:return mul([1,.3,.02],.8*gauss((((x-t*22)%40+40)%40-20)/4))}};
// Danse : quatre à la fois, un groupe tous les 8 temps. Suit la musique si elle est détectée, sinon 124 BPM.
const temps8=()=>S.danse;
// Passe de 124 à la musique, et retour, sans repartir du premier groupe : au plus un temps sauté
const prepDanse=dt=>{if(S.danseT!=S.spT){S.danseT=S.spT;S.danse=0;S.danseS=false}
 if(S.bpm>0){const f=clamp((S.t-S.last)*S.bpm/60,0,.99);if(!S.danseS){S.danseS=true;S.danseD=Math.ceil(S.danse-f)-S.nb}S.danse=Math.max(S.danse,S.nb+S.danseD+f)}else{S.danseS=false;S.danse+=dt*124/60}};
const hue=h=>[0,2/3,1/3].map(o=>clamp(Math.abs(fract(h+o)*6-3)-1));
const DISCO=[[0,.6,1],[1,0,.5],[1,.6,0],[.3,1,0]];
// Danse : le courant est limité, donc le contraste fait le spectacle. À chaque temps, un danseur sur deux s'allume en couleurs vives, les autres passent
// en silhouette noire devant un panneau néon ; puis on inverse. Anneau à chaque nouveau groupe, dalles au sol
SPDOS.plotsC=(x,y,t,c)=>{if(M.plots.van>0)return c; // B : le van passe devant, la danse reprend après
 const b=temps8(t),n=Math.floor(b),f=b-n,g=Math.floor(n/8)%4,F=(1-f)**3,z=.8,saut=2.2*Math.sin(Math.PI*f);let q,s,i=x>>3;
 if(g<3){s=(n+i)&1;q=bonhomme(BANDE[g*4+i],((x&7)-3.5+(s?.5:-.5))/z,(14.6-y-saut*(s?1:.3))/z,s?14:5,s?5:14,b*3.14)}
 else{const m=n&1,co=x>9&&x<22;s=co?m:1-m;i=co?1:x<16?0:3;q=co?bonhomme(BANDE[CHIEN_N],x-15.5+(m?1:-1),14.6-y-saut*1.5):bonhomme(BANDE[x<16?(Math.floor(n/32)&1?15:12):14],(x-(x<16?4:27))/z,(14.6-y-saut*(s?1:.3))/z,s?14:5,s?5:14,b*3.14)}
 const neon=DISCO[(n+i)&3];
 if(n%8==0&&f<.7&&Math.abs(Math.hypot(x-15.5,(y-8)*1.3)-f*26)<1.1)return[1,1,1]; // nouveau groupe : anneau
 if(q)return s?mix(q,mul(neon,1),.75*F):K;
 if(y==15)return((x>>1)+n)&1?hue(((x>>2)+n*3)/8):K; // dalles
 return s?K:mul(neon,.3+.5*F)};
SPSOL.plotsC=(x,q,t,c)=>{if(M.plots.van>.3)return c;const b=temps8(t),n=Math.floor(b),f=b-n,F=(1-f)**2,o=(n&1)==(q>0?1:0);if(!o)return x%6==n%6?mul(hue(x/30+n*.25),.5):K;return add(mul(hue(x/30+n*.25+(q>0?.5:0)),.06+.5*F),mul([1,1,1],.9*gauss((x-f*32)/1.3)))};

// Van bleu : il arrive avec le VROUM, roule, puis décolle en navette si on maintient plus de 1,6 s
// Le van ne vient que sur B ; une simple poussée du fauteuil allume le plot
PREP.plots=dt=>{const m=M.plots,oui=S.throttle;m.feu=lerp(m.feu,m.van>0?0:clamp(S.elan*1.6),clamp(dt*7));m.jet+=dt*(.4+1.6*m.feu);m.sol=lerp(m.sol,S.braking?1:0,clamp(dt*(S.braking?9:1.6)));m.tt=oui?m.tt+dt:0;m.van=oui?Math.min(1,m.van+dt*2.2):Math.max(0,m.van-dt*.9);m.vol=lerp(m.vol,m.tt>1.6?1:0,dt*2.5);if(S.sp=='C')prepDanse(dt)};
const van=(x,y)=>{const m=M.plots,e=1-m.van,cx=15.5-30*e*(S.throttle?1:-1),z=m.vol,u=x-cx+(z>.5?.6*Math.sin(S.t*31):0),v=14.5-y-3.2*z-.5*Math.abs(Math.sin(M.route.dist*9))-z*u*.12;
 if(z>.3&&u<-10.5&&u>-22){const l=(-10.5-u)/(5+3*Math.sin(S.t*37));if(Math.abs(v-4.5)<2.6*(1-l*.7)&&l<1)return mix([1,.9,.6],[1,.15,0],l)} // réacteur
 for(const w of[-6.5,6.5]){const r=Math.hypot(u-w,v-1.6);if(z<.6){if(r<1)return[.5,.5,.5];if(r<2.3)return[.05,.05,.06]}else if(Math.abs(u-w)<2.2&&v>0&&v<1.6)return[0,.8,1]} // roues, puis coussins lumineux
 if(z>.6&&u>-10&&u<-4&&v>=10.5&&v<10.5+(-4-u)*.6)return[1,.2,.02]; // aileron
 if(v<1.6||v>11||Math.abs(u)>10.8||u>8&&v>7&&u-8>(11-v)*.8)return null;
 {const a=(u+1)/4.4,b=(v-4.9)/2.6;if(a*a+b*b<1+.12*Math.sin(Math.atan2(b,a)*7))return Math.abs(v-4.9-.9*Math.sin(u*1.5))<.5?[.55,.02,.2]:[1,.16,.45]} // le cerveau, en tache rose
 if(v>6.6&&v<9.6&&(u>-9.5&&u<-4.5||u>-3.5&&u<1.5||u>2.8&&u<8.6))return[.55,.75,.8];
 if(u>9.3&&v>3&&v<5)return[1,.85,.3];return[0,.13,.85]};
{const f=DOS.plots,g=SOL.plots;DOS.plots=(x,y)=>{const m=M.plots;if(m.van<=0)return f(x,y);const q=van(x,y);if(q)return mul(q,.65);const z=m.vol;
  if(z>.05){const l=y*37,p=fract(hasard(l)+S.t*(1.2+hasard(l+1)));return y%3==1&&Math.abs(x-(1-p)*40+4)<2.5?mul([.6,.7,1],.5*z):K}return y==15?mul([1,1,1],tirets(x,0,M.route.dist)<.5?.25:.02):K};
 SOL.plots=(x,q)=>{const m=M.plots;return m.van>.3&&!S.braking?mix(mul(tirets(x,0,-M.route.dist)<.5?[0,.15,1]:[.6,.6,.6],.5),mul([1,.3,0],.3+.6*hasard(x+Math.floor(S.t*14)*31+(q>0?500:0))),m.vol):g(x)}}

/* ========== Techno : barres de son ; Effets : drop, strobe, boule disco ========== */
// Horloge des drops : m.b compte les temps sans jamais reculer, m.te = temps écoulés depuis le début de l'effet.
// Chaque temps entendu recale l'horloge en douceur ; un coup isolé hors du rythme est ignoré ; si la musique se tait, le dernier tempo continue (120 au départ).
// Tempo ramené entre 82 et 178 BPM (moitié ou double, au plus près du précédent). Strobe : deux éclairs par temps,
// choix confirmé par l'utilisateur le 30 décembre 2026 après avertissement (épilepsie photosensible). .14 : jamais plus de sept par seconde, même quand l'horloge se recale
const horloge=dt=>{const m=M.techno;let g=1;if(S.bpm){let b=0,q=9;for(const k of[.25,.5,1,2,4]){const v=S.bpm*k,e=Math.abs(Math.log(v/m.bpm))+(k==1?0:.25);if(v>=82&&v<=178&&e<q){q=e;b=v;g=Math.min(1,k)}}if(b)m.bpm=b}
 if(S.nb!=m.nbv){m.nbv=S.nb;const d=Math.round(m.b/g)*g-m.b,neuf=S.t-m.vb>2.5;m.vb=S.t;if(Math.abs(d)<.2*g){m.e=d;m.rate=0}else if(neuf||++m.rate>3){m.rate=0;if(S.sp)m.e=d;else{m.b+=d;m.e=0}}}
 const pas=dt*m.bpm/60,c=clamp(m.e*dt*5,-.3*pas,.3*pas);m.b+=pas+c;m.e-=c;
 if(S.sp){if(m.spT!=S.spT){m.spT=S.spT;m.b0=Math.round(m.b);m.fl=-9}m.te=Math.max(0,m.b-m.b0); // départ immédiat, calé sur le temps le plus proche
  const T=A().eff[S.sp].temps;while(T&&m.te>=T){m.b0+=T;m.te-=T}const n=Math.floor(m.te*2);if(S.sp=='B'&&n>=8&&n!=m.nf&&S.t-m.fl>=.14)m.fl=S.t;m.nf=n}};
const saute=t=>Math.floor(t)+1-(1-fract(t))**4,frappe=t=>Math.exp(-3.5*fract(t)); // avance d'un cran à chaque temps ; éclat qui retombe après le temps
PREP.techno=dt=>{horloge(dt);const m=M.techno;if(m.spT!=m.sC){m.sC=m.spT;m.pl=0}m.nv=lerp(m.nv,S.bpm?S.low:.25,dt*1.2);m.vl=lerp(m.vl,(S.bpm?m.bpm:100)/120*(3.5+11*m.nv),dt*1.2);m.pl+=m.vl*dt;
 const fort=Math.max(...S.bands);m.mu=lerp(m.mu,fort>.02?1:0,dt*(fort>.02?5:.8)); // y a-t-il du son ? Sans rapport avec le tempo
 for(let i=0;i<8;i++)m.pic[i]=Math.max(m.pic[i]-dt*.45,barre(i))};
// Écran de base : huit barres pleines, en dégradé dont les teintes glissent. Un trait blanc coiffe chaque barre, reste au dernier sommet et redescend.
// Dès qu'il y a du son, les barres suivent la musique, tempo trouvé ou non ; dans le calme, une vague lente
const teinteB=u=>hue(.76+.3*u+S.t/36); // un tiers de l'arc-en-ciel d'un bord à l'autre, qui glisse : tour complet en 36 s
const barre=i=>{const b=Math.max(S.bands[2*i],S.bands[2*i+1]),r=.42+.2*Math.sin(S.t*1.9+i*1.3)+.16*Math.sin(S.t*3.1-i*.8);return clamp(lerp(r,.06+.9*b+(S.bpm>0?.12*S.eb*(1-i/9):0),M.techno.mu))};
const barres=(x,y)=>{const c=x&3,l=15-y;if(c==3)return K;const i=x>>2,k=clamp(barre(i)*16-l);
 if(l==Math.min(15,Math.max(1,Math.round(M.techno.pic[i]*16))))return[.8,.75,.8]; // toujours visible, même posé sur la barre
 return k<.25?K:mul(teinteB(i/7),(.35+.65*k)*(.45+.4*l/15))}; // plus vif vers le haut
// Au sol, les deux côtés battent à chaque temps : au plus 178 par minute, donc moins de trois éclairs par seconde
SOL.techno=(x,q)=>S.bpm>0?mul(C.techno.couleurs[S.nb%3],.9*S.eb*clamp(1.3-Math.abs(x-14.5)/15)+.04):mul(teinteB(x/29),.12+.3*(.5+.5*Math.sin(S.t*1.9+x*.35))**2);
DOS.techno=barres;
// A et B : quatre temps de montée, explosion sur le cinquième. t vient de l'horloge des temps
SPDOS.technoA=(x,y)=>{const t=M.techno.te;if(t<4)return 1-(y+.5)/16<t/4&&(fract(t*(t<3?1:2))<.5||x+y&1)?mul(mix([0,.3,.6],[1,0,.5],1-y/15),.8):K; // le battement éteint une LED sur deux
 const a=Math.atan2(y-7.5,x-15.5),r=Math.hypot(x-15.5,y-7.5),k=(t-4)/4,f=fract(t);return add(mul([1,1,1],t<5?.9*net(gauss((r-f*17)/1.8)):.45*(1-.6*k)*net(gauss((r-f*17)/1.1))),mul(C.techno.couleurs[Math.floor(t)%3],Math.sin(a*8+saute(t)*2.6)>.55&&r>2?(.25+.5*frappe(t))*(1-.6*k):0))};
SPSOL.technoA=(x,q)=>{const t=M.techno.te;return t<4?(x/30<t/4?[.35,0,.3]:K):mul(C.techno.couleurs[(Math.floor(t)+(q>0?1:0))%3],(.15+.75*frappe(t))*(1-.6*(t-4)/4))};

// B, Strobe : barres blanches qui sautent de plus en plus vite, un noir, puis éclairs plein écran. Le blanc coûte cher :
// deux colonnes, ou une LED sur huit pour l'éclair, restent éclatantes sous 2 A ; l'écran entier en blanc sortirait gris
const sautB=t=>Math.floor(t<2?2*t:t<4?4*t-4:4*t-6),colB=n=>(n*7+3*(n>>4))%16; // deux sauts par temps, puis quatre ; les 16 places passent toutes avant de revenir
SPDOS.technoB=(x,y)=>{const t=M.techno.te,f=S.t-M.techno.fl;if(t>=3.5&&t<4)return K;if(t>=4){if(f<.09)return(x+2*(y&3))%8==0?[1,1,1]:K;if(f<.14)return K}return x>>1==colB(sautB(t))?[1,1,1]:K};
SPSOL.technoB=(x,q)=>{const t=M.techno.te;if(t>=3.5&&t<4)return K;if(t>=4&&S.t-M.techno.fl<.09)return x%10==5?[1,1,1]:K;const d=x-2*((sautB(t)*4+(q>0?7:0))%15);return d==0||d==1?[1,1,1]:K};
// C, Boule disco : elle descend au bout de son fil, puis ses reflets de couleur tournent sur tout le fond, jusqu'au prochain appui
// La boule descend et tourne à son allure, sans lien avec la musique. Seule la vitesse des lumières suit le son :
// elle augmente avec le tempo et le volume (m.vl, lissée sur une seconde environ ; m.pl, distance parcourue)
const yB=t=>7.6-15*(1-clamp(t/2))**2;
// Couleurs franches, sans vert ni jaune : le vert reste sous 60 % du canal le plus fort (80 % dans les éclats blancs), pour ne pas virer au vert, même sombre
const TEINTESB=[[1,0,.5],[.4,0,1],[0,.2,1],[1,.02,.12],[0,.55,1],[1,.25,0]];
const facette=(i,j,t)=>{i=((i%12)+12)%12;const h=hasard(i*31+j*7),n=(i*5+j*2)%6;return mix(mul(TEINTESB[n],h<.25?.1:.4+.6*h),[1,.78,.9],clamp(14*Math.sin(t*1.7+h*40)-13))}; // une facette sur quatre presque noire ; les éclats blancs montent et retombent doucement
const reflet=(d,w)=>clamp(Math.min(d+1,1+w)-Math.max(d,1)); // part de la LED couverte : le mouvement glisse d'une LED à l'autre
SPDOS.technoC=(x,y,t)=>{const m=M.techno,R=5.6,u=(x-15.5)/R,v=(y-yB(t))/R,r=Math.hypot(u,v),bord=clamp((1-r)*R+.5);
 if(bord>0){const la=Math.asin(clamp(v,-1,1)),lo=(Math.asin(clamp(u/Math.max(.05,Math.cos(la)),-1,1))-t*.8)/.5236+40,j=Math.floor(la/.4+8),i=Math.floor(lo);
  return mul(mix(facette(i,j,t),facette(i+1,j,t),clamp((lo-i-.65)/.35)),bord*(1.1-.45*Math.min(1,r)))}
 if(r<1.25)return K;if(Math.abs(x-15.5)<1&&v<0)return x==15?[.12,.05,.14]:K; // fil
 const a=clamp((t-1.6)*1.5);if(!a)return K;const j=y>>2,X=x-m.pl*(1+.15*(j&1))+4000+j*3.7,i=Math.floor(X/6.4),d=X-i*6.4;
 return(y&3)==3||(y&3)==0?K:mul(TEINTESB[(i*5+j*3)%6],reflet(d,2.4)*a*.7)};
SPSOL.technoC=(x,q,t)=>{const X=x-M.techno.pl*q+4002,i=Math.floor(X/6),d=X-i*6;return mul(TEINTESB[(i*5)%6],.5*clamp(t)*reflet(d,2.4))};

/* ========== Circulation : plot au J et signature lumineuse ; A et C : clignotants défilants, B : warning, un second appui les éteint ========== */
const PERIODE=.75,ORANGEC=[1,.27,0]; // 80 clignotements par minute, comme une voiture
const allume=t=>{const f=fract(t/PERIODE)/.62;return f<1?f:-1}; // 0 à 1 pendant la phase allumée, -1 éteint
PREP.circu=dt=>{const m=M.circu;if(S.t-m.v>.3)m.a=0;m.v=S.t;m.a+=dt}; // temps depuis l'entrée dans le mode, pour l'accueil
// Plot simple et plein, sommet plat, J blanc détouré de noir : le futur logo
const LEJ=['..##','..##','..##','..##','..##','#.##','####','.##.'],enJ=(x,y)=>LEJ[y-5]?.[x-14]=='#';
const plotJ=(x,y,k=1)=>{const u=Math.abs(x-15.5);if(enJ(x,y))return mul([1,.8,.6],k);
 if(enJ(x-1,y)||enJ(x+1,y)||enJ(x,y-1)||enJ(x,y+1))return K;return y>=14?u<10.6?mul(C.plots.orange,.9*k):K:y>0&&u<1.8+y*.45?mul(C.plots.orange,.75*k):K};
// Signature des feux arrière : un crochet fin de chaque côté, qui s'épaissit au frein
const crochet=(x,y,e)=>{const X=Math.min(x,31-x),v=Math.min(y,15-y);return X<e&&v>0||v<=e&&v>0&&X<3+2*e&&X+v>1};
DOS.circu=(x,y)=>{const a=M.circu.a,X=Math.min(x,31-x);if(S.braking)return X<4||y<2&&X>5?[1,0,0]:plotJ(x,y,.3);
 if(a<1.1&&15-y>a*22)return K;if(X<5&&(crochet(x,y,1)))return a<.5&&X<4?K:[.8,0,0];return plotJ(x,y,a<.75?.4:1)};
SOL.circu=(x,q)=>{const a=M.circu.a*34;if(S.braking)return x<18?[1,0,0]:K;if(Math.abs(x-14.5)>a)return K;return x<8?[.6*(1-x/10),0,0]:x>23?[.3,.27,.22]:K}; // rouge à l'arrière, blanc à l'avant
// Clignotant défilant : des chevrons s'allument l'un après l'autre du centre vers le bord, restent pleins, puis s'éteignent d'un coup
const chevrons=(X,y,f,n)=>{if(f<0)return K;const s=X-Math.abs(y-7.5)*.7+6,i=Math.floor(s/6),d=s-i*6;if(d>=3||X>=n||s<0)return K;const av=f/.5*(n/6+1.4)-(n+6)/6+1+i;return av<0?K:mul(ORANGEC,av<1&&f<.55?1:.75)};
const virageD=(X,y,t,c)=>X>26?c:chevrons(X,y,allume(t),21);
const virageS=(x,cote,t,c)=>{if(!cote)return c;const f=allume(t);return f>=0&&x<=f*62&&x%5<3?ORANGEC:K}; // blocs de trois LED qui remontent vers l'avant
SPDOS.circuA=(x,y,t,c)=>virageD(x,y,t,c);SPDOS.circuC=(x,y,t,c)=>virageD(31-x,y,t,c);
SPSOL.circuA=(x,q,t,c)=>virageS(x,q<0,t,c);SPSOL.circuC=(x,q,t,c)=>virageS(x,q>0,t,c);
// Warning : triangle rouge fixe au centre, chevrons qui s'ouvrent des deux côtés à la fois
SPDOS.circuB=(x,y,t)=>{const X=Math.min(x,31-x),l=(y-1.5)*.56,u=Math.abs(x-15.5);
 if(u<1&&(y>=6&&y<=9||y==11))return[1,.75,.5];if(y>1&&y<15&&u<=l+.6&&(u>l-1.1||y>13||S.braking&&u>=1))return[1,0,0];
 return X<9&&u>l+2?chevrons(X,y,allume(t),9):K};
SPSOL.circuB=(x,q,t)=>virageS(x,1,t,K);

// Mêmes messages sur X, Y et Z dans tous les modes (demandé le 27 décembre 2026)
const MSG=['DANS LE BUENOO','PLOT LIFE','DEVINE'];
// Anciens effets X, Y et Z de Tuning, mis de côté : les remettre dans eff suffit à les réactiver
const RESERVE={X:{nom:'Traînées vertes',duree:DN,e:'des filets de lumière verts filent à toute allure, une vague balaie tout toutes les 1,5 s'},Y:{nom:'Nitro violet',duree:DN,e:'du feu néon violet jaillit des deux côtés vers le centre, toutes les 1,5 s'},Z:{nom:'Traînées mélangées',duree:DN,e:'comme X, toutes les couleurs à la fois'}};
const AMB=[
{id:'tuning',nom:'Tuning',moteur:'v8',d:'Le mode par défaut. Des flammes basses et calmes ; elles montent jusqu’en haut du dossier avec le VROUM, le pied devient bleu. Elles se couchent en virage et se tassent au frein. A et C remplacent les flammes par un mur de feu néon permanent ; le VROUM le fait alors monter jusqu’en haut, avec son propre son. Quand le micro entend de la musique, les flammes bondissent à chaque temps.',eff:{A:{nom:'Feu rose',boucle:1,duree:DN,e:'mur de grosses flammes roses et violettes, lentes, en dôme. Il reste allumé ; un autre appui ramène les flammes orange'},C:{nom:'Feu bleu',boucle:1,duree:DN,e:'mur de flammes bleues fines et rapides, plus hautes sur les bords. Il reste allumé aussi'}},msg:MSG},
{id:'gta',nom:'GTA 6',moteur:'sport',d:'Route au couchant : elle défile avec l’élan, tourne avec le fauteuil, s’arrête au frein. Chaque effet ajoute une étoile de recherche. À partir de deux étoiles, le ciel clignote bleu et rouge ; à partir de trois, le sol aussi. Retour à zéro étoile 30 s après le dernier effet. Au VROUM, les palmiers se balancent de plus en plus fort et la route accélère. Quand le micro entend de la musique, le soleil gonfle et la route bondit à chaque temps.',
 eff:{A:{nom:'Hélico',duree:5,e:'projecteur, étoiles, gyrophares tournants au dossier et au sol'},C:{nom:'Braquage',duree:6.4,e:'alarme, le coffre explose, pluie de dollars sur rayons tournants, trois dollars géants pour finir'}},msg:MSG},
{id:'plots',nom:'Les plots',moteur:'van',d:'Le plot divin : il irradie une aura dorée, dont les rayons vivent doucement. À chaque poussée, l’aura grandit et s’illumine ; il se penche en virage, et l’aura baisse au frein. Avec le bouton B seulement, le van bleu arrive ; maintenu plus de 1,6 s, il décolle en navette spatiale. Quand le micro entend de la musique, l’aura bat au rythme.',eff:{A:{nom:'Entrée',e:'le suivant de la bande arrive avec son action, prend la pose, puis son nom s’affiche. Une fois tout le monde passé, l’ordre est mélangé à chaque tour'},C:{nom:'Danse',boucle:1,duree:16,e:'toute la bande danse, quatre par quatre, une moitié allumée, l’autre en silhouette sur néon, en alternance au rythme de la musique : le fauteuil se tait alors. Sans musique, il joue la sienne à 124 BPM, avec deux temps de silence sur seize pour écouter la pièce. Un appui lance la danse, un autre l’arrête'}},msg:MSG},
{id:'techno',nom:'Techno',moteur:'aucun',d:'Le seul mode calé sur le tempo. Il ne joue aucun son, à part les messages : le micro écoute la musique autour. Des barres de son bougent avec la musique, un trait blanc marque leur dernier sommet ; elles ondulent doucement sans elle. Le sol bat à chaque temps. A, B et C tournent en boucle : un autre appui, ou un message, les arrête.',eff:{A:{nom:'Drop',boucle:1,temps:8,e:'montée sur quatre temps, puis explosion de rayons qui frappe à chaque temps'},B:{nom:'Strobe',boucle:1,temps:8,e:'des barres blanches sautent deux puis quatre fois par temps, noir, puis quatre temps d’éclairs blancs plein écran, deux par temps. Attention : clignotement rapide, jusqu’à six par seconde'},C:{nom:'Boule disco',boucle:1,duree:1,e:'une boule à facettes roses, violettes, bleues et orange descend et tourne doucement ; ses reflets de couleur défilent plus vite quand la musique est rapide ou forte'}},msg:MSG},
{id:'circu',nom:'Circulation',moteur:'aucun',d:'Pour être vu et se faire comprendre. Un plot au J entre deux fines signatures rouges, comme les feux d’une voiture récente ; elles s’allument en s’ouvrant à l’arrivée dans le mode. Rouge à l’arrière des rubans, blanc à l’avant. Au frein, les feux s’épaississent et une barre stop s’allume en haut. Pas de VROUM dans ce mode.',eff:{A:{nom:'Clignotant gauche',boucle:1,e:'des chevrons orange défilent vers la gauche, le ruban gauche se remplit vers l’avant. Un autre appui l’éteint'},B:{nom:'Warning',boucle:1,e:'triangle rouge au centre, chevrons qui s’ouvrent des deux côtés, les deux rubans défilent ensemble. Un autre appui l’éteint'},C:{nom:'Clignotant droit',boucle:1,e:'des chevrons orange défilent vers la droite, le ruban droit se remplit vers l’avant. Un autre appui l’éteint'}},msg:MSG}];
// Surf et Football, archivés le 25 décembre 2026 : pour les remettre, déplacer ces lignes dans AMB, avant Les plots
const ARCHIVE=[
{id:'surf',nom:'Surf',moteur:'vagues',d:'Surfeur sur la houle, bruit de mer. Au VROUM, une vague énorme se lève et il la dévale. Chaque effet fait avancer la journée : couchant, nuit avec mer fluorescente, matin.',eff:{A:{nom:'Tube',duree:5,e:'la vague se referme, le surfeur passe dans le tube'},C:{nom:'Feu de camp',duree:11,e:'nuit sur la plage, feu qui crépite, étoile filante et petite mélodie'}},msg:['ALOHA','MODE AVION','ON EST BIEN LÀ']},
{id:'foot',nom:'Football',moteur:'foule',d:'Le ballon roule avec le fauteuil et saute à chaque poussée, sol bleu blanc rouge. Au VROUM, un joueur des Bleus sprinte balle au pied. La tribune s’enflamme à chaque but ; tout repart à zéro 30 s après le dernier.',eff:{A:{nom:'But',duree:5.3,e:'frappe enroulée, filet, BUT! tricolore, confettis, puis le score'},C:{nom:'La Coupe',duree:7,e:'le trophée monte devant le drapeau, feux d’artifice et début de La Marseillaise'}},msg:['ALLEZ LES BLEUS','HORS-JEU','CARTON ROUGE']}];
let cur=0;const A=()=>AMB[cur];

/* ---------- Rendu et limite de courant, comme dans le simulateur ---------- */
// Dernière passe, à reprendre telle quelle en C++ : une LED sous 8/255 s'éteint (sinon ses couleurs s'arrondissent et virent),
// et les jaunes sombres perdent du vert, sinon ils paraissent verts. Le seuil suit le réglage de luminosité
const SEUIL=8/255,propre=c=>{const m=Math.max(c[0],c[1],c[2]);if(m<SEUIL*Math.min(1,S.bri))return K;if(c[0]<c[1]||c[1]<=c[2]||c[0]>.16)return c;const v=c[0]*(.4+.6*clamp((c[0]-SEUIL)/(.16-SEUIL)));return c[1]>v?[c[0],v,Math.min(c[2],v)]:c};
// Allumage : les points du mode tombent un par un et s'empilent, un reflet passe, un trait de lumière remonte les deux rubans. s : secondes depuis l'allumage
const DEM=2.9,demarre=s=>{for(let y=0;y<16;y++)for(let x=0;x<32;x++){const i=y*32+x,c=out.dos[i],reste=.3+(15-y)*.095+fract(Math.sin(x*12.99+y*78.23)*437.58)*.28-s;
  if(reste>0){out.dos[i]=K;const h=y-Math.ceil(reste*42);if(h>=0)out.dos[h*32+x]=c}else if(c[0]+c[1]+c[2]>0){const d=Math.abs(x+y*.6-(s-2.15)*75);if(d<3)out.dos[i]=mix(c,[1,1,1],(1-d/3)*.7)}}
 for(const l of[out.g,out.d])for(let i=0;i<30;i++){const d=(s-.3)*24-i,k=d<0?0:Math.exp(-d/5),r=s<1.5?0:Math.min(1,(s-1.5)/.6);l[i]=add(mul(l[i],r),mul([1,70/255,0],k)).map(v=>Math.min(1,v))}};
const out={g:Array(30).fill(K),d:Array(30).fill(K),dos:Array(512).fill(K)};
function rendu(){const k=A().id,t=S.t-S.spT,sec=S.ev=='secousse'?Math.max(0,1-(S.t-S.evT)*3):0;const met=(l,i,c)=>{l[i]=c};
 for(let y=0;y<16;y++)for(let x=0;x<32;x++){let c=K;if(S.on){if(S.msg!==null)c=text(plain(S.msg),x,y,Math.floor((S.t-S.msgT)*22)-32)?[1,.75,.2]:K;else{const Y=sec?Math.min(15,y+Math.round(sec*2)):y;c=DOS[k](x,Y);if(k=='tuning'&&S.fond&&S.sp!=S.fond)c=SPDOS[k+S.fond](x,Y,9,c);if(S.sp)c=SPDOS[k+S.sp](x,Y,t,c)}}met(out.dos,y*32+x,c)}
 for(let x=0;x<30;x++)for(const q of[-1,1]){let c=K;if(S.on){c=SOL[k](x,q);if(k=='tuning'&&S.fond&&S.sp!=S.fond)c=SPSOL[k+S.fond](x,q,9,c);if(S.sp)c=SPSOL[k+S.sp](x,q,t,c)}met(q<0?out.g:out.d,x,c)}
 if(S.on&&S.t-S.dem<DEM)demarre(S.t-S.dem);let sum=0;for(const k in out)for(const c of out[k])sum+=c[0]+c[1]+c[2];
 const led=sum*.02*S.bri;S.att=led>1.5?1.5/led:1;const s=S.att*S.bri;for(const k in out)for(let i=0;i<out[k].length;i++)out[k][i]=propre(mul(out[k][i],s));S.demande=.5+led;S.amps=.5+Math.min(led,1.5)}

/* ---------- Mesure des flashs ----------
 Un flash = une montée d'au moins 20 % et 0,01 (pleine échelle 1) après une baisse équivalente, sur le canal le plus fort ou sur le rouge saturé.
 Fréquence d'un pixel = 3 / durée de ses 3 dernières périodes. Résultat : fréquence atteinte par au moins 25 % d'une zone au même moment. */
class Flashs{
 constructor(n){this.n=n;this.e=new Float32Array(2*n);this.m=new Uint8Array(2*n);this.t=new Float64Array(8*n).fill(-99);this.max=0;this.aire=0}
 lit(l,o,t){for(let i=0;i<l.length;i++){const c=l[i];this.un(2*(i+o),Math.max(c[0],c[1],c[2]),t);this.un(2*(i+o)+1,Math.max(0,c[0]-c[1]-c[2]),t)}}
 un(j,v,t){const e=this.e[j];if(this.m[j]){if(v>e)this.e[j]=v;else if(e-v>=Math.max(.01,.2*e)){this.m[j]=0;this.e[j]=v}}else if(v<e)this.e[j]=v;else if(v-e>=Math.max(.01,.2*v)){this.m[j]=1;this.e[j]=v;const T=this.t,q=4*j;T[q]=T[q+1];T[q+1]=T[q+2];T[q+2]=T[q+3];T[q+3]=t}}
 bilan(t){const r=[];let n3=0;for(let i=0;i<this.n;i++){let f=0;for(let j=2*i;j<2*i+2;j++){const q=4*j;if(t-this.t[q+3]<1&&this.t[q]>-9)f=Math.max(f,3/(this.t[q+3]-this.t[q]))}r.push(f);if(f>=3)n3++}r.sort((a,b)=>b-a);const f=r[Math.ceil(this.n*.25)-1];this.max=Math.max(this.max,f);this.aire=Math.max(this.aire,n3/this.n);return f}}
// Essais courts : dt fixe, 30 s par scénario
const SCEN={repos:()=>{},
 conduite:(t,k)=>{if(k%42==0)evenement('poussee');S.brakeHeld=t%7>6;if(k%300==60)pivote(1);if(k%300==210)pivote(-1);if(k%200==0)evenement('secousse')},
 vroum:(t,k)=>{if(t%9<4)S.throttle=true;else if(k%24==0)S.throttle=true;else if(k%24==14&&relache()){S.ev='relache';S.evT=t}},
 effet:(t,k)=>{if(k%60==0){const l=Object.keys(A().eff);special(l[k/60%l.length])}},'musique 135':()=>{S.musique=true;S.tempo=135},'musique 170':()=>{S.musique=true;S.tempo=170}};
function mesure(i,sc,dur=30){const g=[S,cur,force,{...M}];cur=i;force={};neuf();const a=new Flashs(512),b=new Flashs(30),c=new Flashs(30);let d=0,m=0,at=1;const n=dur*60;
 for(let k=0;k<n;k++){SCEN[sc](S.t,k);avance(1/60);rendu();a.lit(out.dos,0,S.t);b.lit(out.g,0,S.t);c.lit(out.d,0,S.t);d=Math.max(d,S.demande);at=Math.min(at,S.att);m+=S.amps;if(k%6==0){a.bilan(S.t);b.bilan(S.t);c.bilan(S.t)}}
 S=g[0];cur=g[1];force=g[2];Object.assign(M,g[3]);return{dos:a.max,sol:Math.max(b.max,c.max),demande:d,moyen:m/n,att:at}}
neuf();
if(typeof module!='undefined')module.exports={AMB,SCEN,mesure};
