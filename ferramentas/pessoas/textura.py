import os;exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'extras.py')).read())
from scipy.ndimage import gaussian_filter as gf, map_coordinates, distance_transform_edt
TX=__import__('os').environ.get('FONTES','fontes')+'/npm/ara3d-data/package/assets/web/textures/'
N=2048
im=lambda n:np.asarray(Image.open(n).convert('RGB').transpose(0) if 0 else Image.open(n).convert('RGB'),float)/255
rng=np.random.default_rng(7)
def ruido(h,w,s): 
    a=gf(rng.standard_normal((h,w)),s,mode='wrap');return a/a.std()
# ---- lugares na imagem: (origem em px 1024 de cima para baixo, destino, escala)
HX0,HY0,HE=640,176,1.88
LUG={'roupa':lambda u:np.stack([u[:,0]*1024,(1-u[:,1])*1024],1),
 'cab':lambda u:np.stack([1030+(u[:,0]*1024-HX0)*HE,2+((1-u[:,1])*1024-HY0)*HE],1),
 'pele':lambda u:np.stack([u[:,0]*1024,1024+(1-u[:,1])*1024],1)}
def ret(x,y,w,h): return lambda u:np.stack([x+2+u[:,0]*(w-4),y+2+(1-u[:,1])*(h-4)],1)
LUG['bone']=ret(1030,1360,640,300);LUG['olho']=ret(1024,1668,256,256);LUG['sola']=ret(1288,1668,256,256);LUG['metal']=ret(1552,1668,200,200);LUG['cor']=ret(1552,1870,480,24);LUG['tira']=ret(1756,1668,60,120);LUG['fita']=ret(1820,1668,60,60);LUG['escuro']=ret(1756,1800,40,40)
# a pele e dividida: ilha da cabeca e o resto
_pai=list(range(len(Q.uv)))
def acha(i):
    while _pai[i]!=i: _pai[i]=_pai[_pai[i]];i=_pai[i]
    return i
for u in Q.u:
    for k in u[1:]: _pai[acha(k)]=acha(u[0])
import collections
_g=collections.defaultdict(list)
for i,u in enumerate(Q.u): _g[acha(u[0])].append(i)
cabf=[i for l in _g.values() if np.mean([Q.p[Q.f[i]][:,1].mean() for i in l])>1.5 and Q.uv[[k for i in l for k in Q.u[i]]][:,0].min()>.6 for i in l]
cs=set(cabf);Qc=copy.deepcopy(Q);Qc.tira(lambda i,f:i in cs);Qr=copy.deepcopy(Q);Qr.tira(lambda i,f:i not in cs)
GRAUS=8
PEC=[('cab',Qc),('pele',Qr),('roupa',Ca),('roupa',Sh),('olho',O),('bone',Bo),('sola',Sola),('tira',Tira),('cor',Cor),('metal',Med),('fita',Fit),('metal',Bri),('escuro',Bar)]
for n,q in PEC:
    q.px=LUG[n](q.uv)
    print(n,len(q.f),q.px.min(0).round(),q.px.max(0).round())
# ---- mapa de lugar e de luz (texel -> ponto do corpo)
pos=np.full((N,N,3),np.nan,np.float32);nor=np.zeros((N,N,3),np.float32);quem=np.zeros((N,N),np.uint8)
def pinta(k,q):
    nn=normais(q.p,q.f)
    for f,u in zip(q.f,q.u):
        for i in range(1,len(f)-1):
            t=q.px[[u[0],u[i],u[i+1]]];P3=q.p[[f[0],f[i],f[i+1]]];n3=nn[[f[0],f[i],f[i+1]]]
            x0,y0=np.floor(t.min(0)-1).astype(int);x1,y1=np.ceil(t.max(0)+1).astype(int);x0=max(x0,0);y0=max(y0,0);x1=min(x1,N-1);y1=min(y1,N-1)
            if x1<x0 or y1<y0: continue
            Y,X_=np.mgrid[y0:y1+1,x0:x1+1];X_=X_+.5;Y=Y+.5
            d=(t[1,1]-t[2,1])*(t[0,0]-t[2,0])+(t[2,0]-t[1,0])*(t[0,1]-t[2,1])
            if abs(d)<1e-9: continue
            a=((t[1,1]-t[2,1])*(X_-t[2,0])+(t[2,0]-t[1,0])*(Y-t[2,1]))/d;b=((t[2,1]-t[0,1])*(X_-t[2,0])+(t[0,0]-t[2,0])*(Y-t[2,1]))/d;c=1-a-b
            e=-.6/max(1,np.sqrt(abs(d)));m=(a>=e)&(b>=e)&(c>=e)
            if not m.any(): continue
            w=np.stack([a,b,c],-1)[m];pos[y0:y1+1,x0:x1+1][m]=w@P3;nor[y0:y1+1,x0:x1+1][m]=w@n3;quem[y0:y1+1,x0:x1+1][m]=k
for k,(n,q) in enumerate(PEC,1): pinta(k,q)
tem=quem>0
T_=np.zeros((N,N,3))
# ================================================= PELE
sk=lambda n:im(TX+n)
af,afb,cb=sk('skin_young_african_male.jpg'),sk('skin_young_african_male_bare.jpg'),sk('skin_young_caucasian_male_bare.jpg')
TOM=.36
def lin(a): return a**2.2
def mista(a,b,k): return np.exp(np.log(lin(a)+.002)*k+np.log(lin(b)+.002)*(1-k))**(1/2.2)
cbl=cb.copy() # menos rosa
g=cbl.mean(2,keepdims=True);cbl=g+(cbl-g)*.85
pele=mista(afb,cbl,TOM)
cabelo=np.clip((afb.mean(2)-af.mean(2))/.16,0,1)
def leva(img,e,x0,y0,w,h,ox=0,oy=0,o=3):
    Y,X_=np.mgrid[0:h,0:w];c=[(Y+.5)/e+oy-.5,(X_+.5)/e+ox-.5]
    if img.ndim==2: return map_coordinates(img,c,order=o,mode='nearest')
    return np.stack([map_coordinates(img[...,k],c,order=o,mode='nearest') for k in range(3)],-1)
Hh=int(712*HE);Hw=int(384*HE)
hp=leva(pele,HE,0,0,Hw,Hh,HX0,HY0);hc=np.clip(leva(cabelo,HE,0,0,Hw,Hh,HX0,HY0),0,1)
T_[1024:2048,:1024]=pele
T_[2:2+Hh,1030:1030+Hw][:N,:N]=hp[:,:N-1030]
hcab=np.zeros((N,N));hcab[2:2+Hh,1030:1030+Hw]=hc[:,:N-1030]
ehc=quem==1;ehp=(quem==1)|(quem==2)
x,y,z=[np.nan_to_num(pos[...,i],nan=9.) for i in range(3)];ax=np.abs(x)
OX,OY,OZ=OLHO
# poros, manchas e um pouco de barba por fazer
gr=ruido(N,N,.8);mg=ruido(N,N,7.);fino=ruido(N,N,.45)
T_*=(1+.022*gr*ehp+.022*mg*ehp)[...,None]
def mistura(c,m,k=1.): 
    global T_
    m=np.clip(m*k,0,1)[...,None];T_=T_*(1-m)+C(c)*m
sm=lambda a,b,t:(lambda q:q*q*(3-2*q))(np.clip((t-a)/(b-a),0,1))
wB=lambda n:W0[:13380,nm.index(n)]
ptb=cab.p
def cen(n):
    w=wB(n);return (ptb*w[:,None]).sum(0)/w.sum()
labS=cen('oris05');labI=cen('oris01');BOCA=(labS+labI)/2;CANT=cen('oris07.L')
nariz=ptb[np.argmax(ptb[:,2]*(ptb[:,1]>1.5))]
qx=ptb[(np.abs(ptb[:,0])<.004)&(ptb[:,1]>1.5)&(ptb[:,1]<BOCA[1]-.012)&(ptb[:,2]>.05)];QUE=qx[np.argmax(qx[:,2]-.3*qx[:,1])]
print('boca',BOCA,labS,labI,'canto',CANT,'nariz',nariz,'queixo',QUE,'sobr',JN[X['sobr']+1])
frente=ehc&(z>.02)
# corado: nariz, bochecha e orelha um pouco mais quentes; olheira leve
G_=lambda px,py,sx,sy:np.exp(-((ax-px)/sx)**2-((y-py)/sy)**2)*frente
T_*=1+(G_(.0,nariz[1],.018,.016)*.5+G_(.040,OY-.032,.020,.018)*.45)[...,None]*C([.10,-.02,-.05])
T_*=1-(G_(OX,OY-.013,.016,.006)*.10)[...,None]
# cabelo raspado dos lados (aparece embaixo do bone)
CAB=C([.055,.042,.036])
fio=np.clip(.55+.45*gf(rng.standard_normal((N,N)),(1.6,.6))*3,0,1)
lat=hcab*ehc
mistura(CAB,lat*(.55+.45*fio),.95)
# sobrancelhas: arco de fios
by=JN[X['sobr']+1][1];
def sobr():
    t=np.clip((ax-.010)/.043,0,1)
    meio=OY+.0160+.0052*np.sin(np.pi*np.clip(t*.95,0,1)**1.4)-.0060*np.clip(t-.62,0,1)/.38
    larg=.0048*(1-.62*t**1.6)+.0004
    d=np.abs(y-meio)/larg
    m=(1-sm(.55,1.15,d+.18*fino))*sm(.0085,.0125,ax)*(1-sm(.049,.054,ax))*frente
    risco=1-(1-sm(.0009,.0016,np.abs((x-.0395)-(y-meio)*.35)))*(x>0)
    return m*risco
mistura(CAB*.9,sobr()*(.72+.28*fio),.93)
# bigode fino e cavanhaque
bs=BOCA
top=lambda q:labS[1]+.0062
def barba():
    m=np.zeros((N,N))
    # bigode: faixa entre o nariz e o labio, descendo no canto
    yb=labS[1]+.0092-.0062*(ax/.028)**2
    d=np.abs(y-yb)/(.0032-.0008*np.clip(ax/.03,0,1));m=np.maximum(m,(1-sm(.5,1.2,d+.2*fino))*(1-sm(.027,.031,ax))*(.35+.65*sm(.0015,.005,ax))*.92)
    # desce fino pelo canto ate o queixo
    # mosca
    d=np.hypot(ax/.0062,(y-(labI[1]-.0125))/.0058);m=np.maximum(m,1-sm(.6,1.1,d+.2*fino))
    # queixo
    cy=QUE[1]-.004;d=np.hypot(ax/.0235,(y-cy)/np.where(y>cy,.0135,.020))
    m=np.maximum(m,1-sm(.72,1.06,d+.12*fino))
    d=np.abs(ax-(.0275-.0035*np.clip((labS[1]-y)/.03,0,1)))/.0026
    m=np.maximum(m,(1-sm(.4,1.3,d+.35*fino))*.45*(y<labS[1]+.004)*(y>cy))
    return m*frente*(z>.03)
mistura(CAB,barba()*(.74+.26*fio),.95)
# barba por fazer na mandibula
jaw=ehc*sm(.045,.06,np.hypot(ax*.6,z-.02))*(1-sm(BOCA[1]+.004,BOCA[1]+.03,y+ .25*(.07-ax)))*sm(QUE[1]-.055,QUE[1]-.02,y)
mistura(CAB*1.5,jaw*np.clip(.5+.8*fino,0,1),.13)
# cilios e linha dos olhos
# ================================================= ROUPA
rt=im(TX+'outfit_male_casualsuit04.jpg');rn=im(TX+'outfit_male_casualsuit04_normal.jpg')*2-1
jeans=rt.copy()
luz=1+.55*(rn[...,1]*.8-rn[...,0]*.35);jeans*=np.clip(luz,.55,1.4)[...,None]
jeans=np.clip(jeans*C([.86,.92,1.03])*.95,0,1)
T_[:1024,:1024]=jeans
cam_=quem==3;be_=quem==4
# malha da camisa: trama fina + dobras pintadas
L=rt.mean(2);tram=L-gf(L,6);tram[:392,418:722]=0;tram[60:360,440:700]=tram[60:360,55:315];tram=np.pad(tram,((0,1024),(0,1024)))
yy,xx=np.mgrid[0:N,0:N]
trama=((xx//2+yy//2)%2-.5)*.02
VERDE=C([.055,.42,.155]);BR=C([.90,.90,.87])
T_[cam_]=VERDE
nb=nor/(np.linalg.norm(nor,axis=2,keepdims=True)+1e-9)
# faixas brancas: boca das mangas, gola e lado
mg_=cam_&(yy<400)&(xx>735)
uvx=lambda:None
dorig=np.pad(np.where((rt[...,0]>.75)&(rt[...,2]<.35),1.,0),((0,1024),(0,1024)));dgola=np.pad(np.where((rt[...,2]>.38)&(rt[...,0]<.12)&(rt[...,1]<.30),1.,0),((0,1024),(0,1024)))
ombro_=(yy<66)&(xx<330)
mistura(BR,gf(dgola,.7)*cam_*1.4)
mistura(BR,np.clip(gf(dorig*(~ombro_)*((xx>735)&(yy>160)),.6)*1.2,0,1)*cam_)
# lado do corpo: faixa branca fina
bra=Ca.W[:,[3,5]].sum(1)
lad=cam_&(xx<730)
mistura(BR,lad*(1-sm(.010,.0125,np.abs(z-(-.004))))*(ax>.10)*(y<1.24)*(np.abs(nb[...,0])>.45))
# letras: projetadas de frente e de costas
FT=ImageFont.truetype
import glob
ft=[f for f in glob.glob('/usr/share/fonts/**/*.ttf',recursive=True) if 'Bold' in f and 'Sans' in f and 'Obl' not in f and 'Mono' not in f and 'Italic' not in f];print(ft[:3])
def carimbo(txt,larg,alt,esp=0,desenho=None,e=6000):
    w,h=int(larg*e),int(alt*e);i=Image.new('L',(w,h),0);d=ImageDraw.Draw(i)
    if desenho: desenho(d,w,h)
    else:
        f=FT(ft[0],400);bb=d.textbbox((0,0),txt,font=f);t=Image.new('L',(bb[2]-bb[0],bb[3]-bb[1]),0);ImageDraw.Draw(t).text((-bb[0],-bb[1]),txt,font=f,fill=255);i=t.resize((w,h),1)
    return np.asarray(i,float)/255
def poe(car,cx,cy,larg,alt,cor,lado,forca=1.):
    s=1 if lado>0 else -1
    u=((x-cx)*s/larg+.5)*car.shape[1];v_=(.5-(y-cy)/alt)*car.shape[0]
    m=map_coordinates(gf(car,2.5),[np.clip(v_,-5,car.shape[0]+5),np.clip(u,-5,car.shape[1]+5)],order=1,mode='constant')
    mistura(cor,m*cam_*(xx<730)*(nor[...,2]*lado>0.02),forca)
poe(carimbo('REAL',.17,.046),0,1.165,.17,.046,BR,1)
poe(carimbo('10',.15,.135),0,1.235,.15,.135,BR,-1)
# escudo: moldura e coroa
def esc_(d,w,h): d.polygon([(w*.06,h*.05),(w*.94,h*.05),(w*.94,h*.6),(w*.5,h*.98),(w*.06,h*.6)],fill=255)
def cor_(d,w,h): d.polygon([(0,h),(0,0),(w*.25,h*.5),(w*.5,0),(w*.75,h*.5),(w,0),(w,h)],fill=255)
ex,ey=.072,1.300
for kk,(la,al,c_) in enumerate([(.046,.056,BR),(.038,.047,VERDE*.75)]): poe(carimbo('',la,al,0,esc_),ex,ey,la,al,c_,1)
poe(carimbo('',.022,.015,0,cor_),ex,ey+.006,.022,.015,C([.92,.72,.16]),1)
# dobras do pano: ondas macias saindo da axila e juntando na barra
dobra=np.zeros((N,N))
for a0,fz,fy,am in[(0.,38,26,.5),(1.7,24,-41,.5),(3.1,61,13,.35)]:
    dobra+=am*np.sin(fz*x+fy*y+a0+2.2*np.sin(9*y+a0)+1.6*np.sin(14*z))
baixo=sm(1.30,.98,y) if 0 else np.clip((1.28-y)/.3,0,1)
dobra=np.sign(dobra)*np.abs(dobra)**1.15
fc=1+cam_*(.085*dobra*(.35+.65*baixo))
T_*=np.where(cam_,fc*(1+tram*1.6+trama+.012*gr),1)[...,None]
# desbotado e costuras
T_*=np.where(cam_,1+.05*mg/2,1)[...,None]
# barra da bermuda: costura dobrada
hem=be_*(1-sm(.016,.0175,y-CORTE));T_*=(1-.10*hem)[...,None]
lin_=be_*(1-sm(.0007,.0013,np.abs(y-CORTE-.0165)))*(.6+.4*np.sign(np.sin((np.arctan2(z,ax-.098))*190)));mistura([.72,.55,.32],lin_,.75)
desf=be_*(1-sm(.0,.004,y-CORTE+.0015*fino));mistura([.62,.68,.74],desf,.45)
# ================================================= OLHO, BONE, CHINELO, METAL
def area(n): return LUG[n]
e=np.asarray(Image.open(os.environ.get('FONTES','fontes')+'/makehuman/makehuman/data/eyes/materials/brown_eye.png').convert('RGB').resize((256,256),1),float)/255
g_=e.mean(2,keepdims=True);iris=np.clip((e[...,:1]-e[...,2:])*2.5,0,1)*(g_<.6);e=e*(1-iris)+(g_*C([1.05,.72,.45])*1.15)*iris;T_[1668:1924,1024:1280]=np.clip(e*C([1.,.98,.95])*.90,0,1)
r0=(slice(1360,1660),slice(1030,1670));bm=T_[r0];h,w=bm.shape[:2]
bu_=np.linspace(0,1,w)[None].repeat(h,0);bv_=np.linspace(1,0,h)[:,None].repeat(w,1)
bm[:]=C([.60,.045,.05])
sarj=((np.add.outer(np.arange(h),np.arange(w))//2)%3==0)*.05
bm*=(1-.02+.03*ruido(h,w,.7)-sarj+.04*ruido(h,w,14))[...,None]
gomo=np.abs((bu_*6+.5)%1-.5)/6
cop=bv_>.29
for of in(.006,-.006): bm*=1-(cop*np.exp(-((gomo-abs(of))/.0016)**2)*.25)[...,None]
bm*=1-(cop*np.exp(-(gomo/.0016)**2)*.45)[...,None]
for q in(.03,.06,.09,.12,.15,.18): bm*=1-((~cop)*np.exp(-((bv_-q-.02)/.003)**2)*.22)[...,None]
bm*=1-(np.exp(-((bv_-.345)/.004)**2)*.3)[...,None]
# coroa bordada do lado da aba (atras da cabeca)
tmp=Image.new('L',(120,66),0);cor_(ImageDraw.Draw(tmp),120,54);ImageDraw.Draw(tmp).rectangle([0,58,120,65],fill=255);cr=np.asarray(tmp.resize((74,46),1),float)/255
yy0=int((1-.60)*h)-23;xx0=w//2-37;q=bm[yy0:yy0+46,xx0:xx0+74];lx=.85+.25*np.sin(np.add.outer(np.arange(46)*1.0,np.arange(74)*1.6))
q[:]=q*(1-cr[...,None])+(C([.88,.66,.16])*lx[...,None])*cr[...,None]
r1=(slice(1668,1924),slice(1288,1544));sm_=T_[r1];sm_[:]=C([.86,.70,.10]);vv=np.linspace(1,0,256)[:,None].repeat(256,1);uu=np.linspace(0,1,256)[None].repeat(256,0)
tex=((np.arange(256)[:,None]//3+np.arange(256)[None]//3)%2)*.07;sm_*=(1-tex*(vv>.3)+.03*ruido(256,256,.8))[...,None]
sm_[(vv<.27)&(np.abs(vv-.125)<.02)]=C([.92,.90,.82])
pg=(uu<.5)&(vv>.3);sm_*=1-(pg*np.exp(-((uu-.25)/.13)**2-((vv-.42)/.09)**2)*.22+pg*np.exp(-((uu-.25)/.16)**2-((vv-.80)/.10)**2)*.22)[...,None]
T_[1668:1788,1756:1816]=C([.88,.74,.12])*(1+.03*ruido(120,60,1))[...,None]
T_[1668:1728,1820:1880]=C([.62,.05,.06])*(1+.10*np.sin(np.arange(60)*1.6))[None,:,None]
OU=C([.80,.58,.20]);mt=T_[1668:1868,1552:1752];mt[:]=OU
vv=np.linspace(1,0,200)[:,None].repeat(200,1);uu=np.linspace(0,1,200)[None].repeat(200,0);rr_=np.hypot((uu-.25)/.22,(vv-.64)/.32);an_=np.arctan2(uu-.25,vv-.60)
med=np.where(rr_>.86,1.15,np.where((np.hypot((uu-.25)/.22,(vv-.58)/.32)<.3)&(vv>.58),1.35,np.where((vv>.58)&(np.sin(an_*14)>.2),1.2,np.where((vv<.58)&(np.sin(vv*110)>0),1.1,.62))));mt*=np.where(rr_<1.05,med,1.05)[...,None]
co_=T_[1870:1894,1552:2032];q=np.arange(480)*2*np.pi/(480/110);co_[:]=OU[None,None]*(.95+.42*np.sin(q)[None,:]*np.linspace(.6,1,24)[:,None])[...,None]
T_[1800:1840,1756:1796]=C([.03,.045,.07])
# ================================================= sombra: quanto ceu cada ponto ve
ALLP=[q for n,q in PEC if n!='escuro']
tr=np.concatenate([q.p[tris(q)] for q in ALLP]).astype(np.float32);ctr=tr.mean(1);kt=cKDTree(ctr)
A_,E1,E2=tr[:,0],tr[:,1]-tr[:,0],tr[:,2]-tr[:,0]
ga=(1+5**.5)/2;i_=np.arange(28)+.5;ph=np.arccos(1-i_/28);th=2*np.pi*i_/ga;hs=np.stack([np.sin(ph)*np.cos(th),np.sin(ph)*np.sin(th),np.cos(ph)],1)
def sombra(p,n):
    o=np.zeros(len(p))
    for i in range(len(p)):
        nn=n[i];a=np.cross(nn,[0,1,0] if abs(nn[1])<.9 else [1,0,0]);a/=np.linalg.norm(a)+1e-9;b=np.cross(nn,a);d=(hs[:,:1]*a+hs[:,1:2]*b+hs[:,2:]*nn).astype(np.float32)
        I=kt.query_ball_point(p[i],.11);
        if not I: o[i]=1;continue
        O_=(p[i]+nn*.0015).astype(np.float32);a0,e1,e2=A_[I],E1[I],E2[I]
        h=np.cross(d[:,None],e2[None]);D_=(e1*h).sum(2);ok=np.abs(D_)>1e-12;D_=np.where(ok,D_,1);w=O_-a0;u=(w*h).sum(2)/D_;q=np.cross(w,e1);v=(d@q.T)/D_;t=(e2*q).sum(1)/D_
        hit=ok&(u>=0)&(v>=0)&(u+v<=1)&(t>1e-4)&(t<.11);tt=np.where(hit,t,.11).min(1);cz=hs[:,2];o[i]=(cz*(tt/.11)**.8).sum()/cz.sum()
    return o
import time;t0=time.time()
from multiprocessing import Pool
def _s(a): return sombra(*a)
if __name__=='__main__':
    tar=[]
    for n,q in PEC:
        q.n=normais(q.p,q.f);tar.append((q.p,q.n))
    with Pool() as P_: res=P_.map(_s,tar,1)
    for (n,q),a in zip(PEC,res):
        a=np.clip(a,0,1);q.k=np.clip(.42+.66*a,0,1)*(np.clip(q.k,.12,1) if n=='bone' else 1)
        if n=='olho': q.k=np.full(len(a),.92)
        if n=='escuro': q.k=np.full(len(a),.5)
    print('sombra',round(time.time()-t0,1))
    # preenche em volta das ilhas para nao vazar
    pint=tem.copy();pint[1360:1900,1024:]=True
    T_=np.clip(T_,0,1);idx=distance_transform_edt(~pint,return_distances=False,return_indices=True);T_=T_[idx[0],idx[1]]
    A=Image.fromarray((T_*255).astype(np.uint8));A.save(D+'atlas.png');A.save(D+'atlas.webp',quality=88,method=5)
    import pickle
    pickle.dump(dict(pec=[(n,q.p,q.W,q.f,q.u,q.px/N,q.n,q.k) for n,q in PEC],JN={k:np.asarray(v,float).tolist() for k,v in JN.items()}),open(D+'corpo.pkl','wb'))
    # ---------------- arquivo do jogo
    # os pes do MakeHuman nascem abertos: giram para a frente em volta do tornozelo (os movimentos contam com isso)
    GP=np.radians(-GRAUS)
    for l,sg in((0,-1),(1,1)):
        c0=C([sg*.092,0,-.006]);R_=lambda p,a:np.stack([p[:,0]*np.cos(a)+p[:,2]*np.sin(a),p[:,1],-p[:,0]*np.sin(a)+p[:,2]*np.cos(a)],1)
        for n,q in PEC:
            w=(q.W[:,[11,12][l]]+q.W[:,X['ponta']+l]);k=w>0;a=sg*GP*w[k]
            q.p[k]=R_(q.p[k]-c0,a)+c0;q.n[k]=R_(q.n[k],a)
        b=X['ponta']+l;JN[b]=(R_(C([JN[b]])-c0,np.array([sg*GP]))+c0)[0]
    PO=[];NO=[];UV_=[];SI=[];SW=[];CO=[];IX=[];dic={};nq=0;tris_=[]
    olhoW=lambda n,q:q.W
    for kk,(n,q) in enumerate(PEC):
        for f,u in zip(q.f,q.u):
            ids=[]
            for a,b in zip(f,u):
                k=(kk,a,round(float(q.px[b][0]),2),round(float(q.px[b][1]),2))
                if k not in dic:
                    dic[k]=len(PO);PO.append(q.p[a]);NO.append(q.n[a]);UV_.append(q.px[b]/N);w=q.W[a];o4=np.argsort(-w)[:4];w4=w[o4]/w[o4].sum();wi=np.floor(w4*255).astype(int);wi[0]+=255-wi.sum();SI.append(np.where(wi>0,o4,0));SW.append(wi);CO.append(q.k[a])
                ids.append(dic[k])
            if len(ids)==4 and np.linalg.norm(q.p[f[0]]-q.p[f[2]])>np.linalg.norm(q.p[f[1]]-q.p[f[3]]): ids=ids[1:]+ids[:1]
            for i in range(1,len(ids)-1): (IX if len(ids)==4 else tris_).extend([ids[0],ids[i],ids[i+1]])
    nq=len(IX)//6;IX=IX+tris_;nv=len(PO)
    juntas=[[round(float(c),5) for c in JN[b]] if b in JN else [0,0,0] for b in range(13,NB)]
    ar=[('p',np.clip(np.round(C(PO)/2*32767),-32767,32767).astype('<i2')),('i',C(IX).astype('<u2')),('uv',np.clip(np.round(C(UV_)*65535),0,65535).astype('<u2')),('n',np.round(np.nan_to_num(C(NO))*127).astype('i1')),('si',C(SI).astype('u1')),('sw',C(SW).astype('u1')),('k',np.round(C(CO)*255).astype('u1'))]
    cab_={'vertices':nv,'indices':len(IX),'quadrados':nq,'juntas':juntas}
    b=json.dumps(cab_,separators=(',',':')).encode();b+=b' '*((-len(b)-4)%4)
    open(D+'corpo.bin','wb').write(len(b).to_bytes(4,'little')+b+b''.join(a.tobytes()+b'\0'*((-a.nbytes)%4) for _,a in ar))
    print('vertices',nv,'triangulos',len(IX)//3,'quadrados',nq)
