import sys,json;sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from mh import *
from t1mix import MIX
from scipy.spatial import cKDTree
from scipy.spatial.transform import Rotation as Rot
C=np.array
# ------------------------------------------------ corpo e juntas do MakeHuman, em metros
m,r,v=corpo(MIX); chao=v[:13380,1].min(); base=(v-[0,chao,0])/10
v0=v
J0={k:(v[i].mean(0)-[0,chao,0])/10 for k,i in m['joints'].items()}
hd=lambda n:J0[n+'____head']
nm=[b['name'] for b in m['bones']]
W0=np.zeros((19158,163));o=r['wOff']
for i in range(19158): W0[i,r['wBone'][o[i]:o[i+1]]]=r['wVal'][o[i]:o[i+1]]
# ------------------------------------------------ nosso esqueleto
Jq=dict(quadril=.88,joelho=.47,tornozelo=.06,ombro=1.385,cotovelo=1.105,ombroX=.195,pernaX=.092)
SOLA=.0195
B=13
X=dict(pescoco=B,queixo=B+1,olho=B+2,cima=B+4,baixo=B+6,sobr=B+8,canto=B+10,clav=B+12,mao=B+14,torce=B+16,cotov=B+18,joelho=B+20,viril=B+22,ombro=B+24,ponta=B+26)
dedo=lambda l,d,k:B+28+l*15+d*3+k
NB=B+58
def lado(n): # MakeHuman .L e o x positivo = nosso lado 1
    return 1 if n.endswith('.L') else 0
def mapa(n):
    """osso do MakeHuman -> [(nosso, parte)]"""
    l=lado(n);s=n.split('.')[0]
    br=[3,5][l];an=[4,6][l];co=[7,9][l];ca=[8,10][l];pe=[11,12][l]
    if s=='root' or s=='pelvis' or s=='special': return [(0,1)]
    if s=='spine05': return [(0,.55),(1,.45)]
    if s in('spine04','spine03','spine02','spine01','breast'): return [(1,1)]
    if s=='clavicle': return [(X['clav']+l,.75),(1,.25)]
    if s=='shoulder01': return [(X['clav']+l,.3),(X['ombro']+l,.7)]
    if s in('upperarm01','upperarm02'): return [(br,1)]
    if s=='lowerarm01': return [(an,1)]
    if s=='lowerarm02': return [(X['torce']+l,1)]
    if s=='wrist' or s.startswith('metacarpal'): return [(X['mao']+l,1)]
    if s.startswith('finger'):
        a,b=s[6:].split('-');a=int(a);b=int(b)-1
        return [(dedo(l,4 if a==1 else a-2,b),1)]
    if s.startswith('upperleg'): return [(co,1)]
    if s.startswith('lowerleg'): return [(ca,1)]
    if s=='foot': return [(pe,1)]
    if s.startswith('toe'): return [(X['ponta']+l,1)]
    if s.startswith('neck'): return [(X['pescoco'],1)] if s!='neck01' else [(X['pescoco'],.5),(1,.5)]
    if s in('jaw','special04','oris04','oris03','oris02','oris01') or s.startswith('tongue'): return [(X['queixo'],1)]
    if s=='eye': return [(X['olho']+l,1)]
    if s=='orbicularis03': return [(X['cima']+l,1)]
    if s=='orbicularis04': return [(X['baixo']+l,1)]
    if s=='oculi01': return [(X['sobr']+l,1)]
    if s in('risorius03','oris07'): return [(X['canto']+l,.6),(2,.4)]
    return [(2,1)]
M=np.zeros((163,NB))
for i,n in enumerate(nm):
    for a,q in mapa(n): M[i,a]+=q
def ajuda(W):
    for l in(0,1):
        for a,b,h in[([3,5][l],[4,6][l],X['cotov']+l),([7,9][l],[8,10][l],X['joelho']+l),(0,[7,9][l],X['viril']+l)]:
            q=np.minimum(W[:,a],W[:,b]);W[:,a]-=q;W[:,b]-=q;W[:,h]+=2*q
    return W
WB=ajuda((W0@M)); WB/=np.maximum(WB.sum(1,keepdims=True),1e-9)
# ------------------------------------------------ encaixe: cada parte vai para o lugar do nosso esqueleto, bracos para baixo
def tronco(p):
    p=C(p,float);y=p[...,1];q=p.copy()
    yq,yo=hd('upperleg01.L')[1],hd('upperarm01.L')[1]
    alto=yo+(1.45-1.385)
    dy=np.interp(y,[yq,yo],[Jq['quadril']-yq,Jq['ombro']-yo]);q[...,1]=y+dy
    q[...,2]+=np.interp(y,[yq,yo,hd('neck01')[1],hd('head')[1]+.03],[-hd('upperleg01.L')[2],-hd('upperarm01.L')[2],-.022,-.040])
    return q
class Af:
    def __init__(s,de,para,R=None,e=C([0,1,0]),k=1.): s.de=C(de);s.para=C(para);s.R=R if R is not None else Rot.identity();s.e=e/np.linalg.norm(e);s.k=k
    def __call__(s,p):
        d=p-s.de; d=d+np.outer(d@s.e,s.e)*(s.k-1); return s.R.apply(d)+s.para
    def meio(s): return Af(s.de,s.para,Rot.from_rotvec(s.R.as_rotvec()*.5),s.e,1+(s.k-1)*.5)
def gira(a,b):
    a=a/np.linalg.norm(a);b=b/np.linalg.norm(b);c=np.cross(a,b);n=np.linalg.norm(c)
    return Rot.identity() if n<1e-9 else Rot.from_rotvec(c/n*np.arctan2(n,a@b))
T={}
Tp=[None]*NB
def seg(a0,a1,b0,b1,extra=None):
    a0,a1,b0,b1=map(C,(a0,a1,b0,b1));d=a1-a0;D=b1-b0;R=gira(d,D)
    if extra is not None: R=extra*R
    return Af(a0,b0,R,d,np.linalg.norm(D)/np.linalg.norm(d))
JN={} # juntas dos ossos de ajuda no corpo pronto
for l in(0,1):
    s=1 if l else -1;q='.L' if l else '.R'
    S,E,P=hd('upperarm01'+q),hd('lowerarm01'+q),hd('wrist'+q)
    s1=C([s*.195,1.385,0]);e1=C([s*.201,1.105,0]);p1=C([s*.203,.866,.010])
    br=seg(S,E,s1,e1)
    # torcao: dedao para a frente
    pol=hd('finger2-1'+q)-hd('finger5-1'+q)
    f0=seg(E,P,e1,p1);z=f0.R.apply(pol);z[1]=0
    tw=np.arctan2(z[0],z[2]);tot=Rot.from_rotvec([0,-tw,0])
    met=lambda k:Rot.from_rotvec([0,-tw*k,0])
    an=seg(E,P,e1,p1,met(.35));to=seg(E,P,e1,p1,met(.7))
    # o braco tambem torce um pouco
    br=seg(S,E,s1,e1,met(.12))
    dm=hd('finger3-1'+q)-P
    R=met(1)*f0.R; dv=R.apply(dm);R=gira(dv,C([-s*.02,-1,.06]))*R
    z=R.apply(pol);z[1]=0;R=Rot.from_rotvec([0,-np.arctan2(z[0],z[2])-s*.12,0])*R
    mao=Af(P,p1,R,C([0,1,0]),1.);
    mao_esc=.96
    class Esc:
        def __init__(s,a,k): s.a=a;s.k=k
        def __call__(s,p): return (s.a(p)-s.a.para)*s.k+s.a.para
    mao=Esc(mao,mao_esc)
    H,K,A=hd('upperleg01'+q),hd('lowerleg01'+q),hd('foot'+q)
    h1=C([s*.092,.88,0]);k1=C([s*.092,.47,.004]);a1=C([s*.092,.06+SOLA+.013,-.006])
    cx=seg(H,K,h1,k1);cn=seg(K,A,k1,a1)
    pt=hd('toe2-1'+q)-A;ang=np.arctan2(pt[0],pt[2]);pe=Af(A,a1,Rot.from_rotvec([0,-ang+s*.10,0]))
    # o pe assenta na sola
    Tp[[3,5][l]]=br;Tp[[4,6][l]]=an;Tp[X['torce']+l]=to;Tp[X['mao']+l]=mao;Tp[X['ombro']+l]=br.meio();Tp[X['cotov']+l]=None
    Tp[[7,9][l]]=cx;Tp[[8,10][l]]=cn;Tp[[11,12][l]]=pe;Tp[X['ponta']+l]=pe;Tp[X['viril']+l]=cx.meio()
    for d in range(5):
        for k in range(3): Tp[dedo(l,d,k)]=mao
    def med(a,b): return lambda p,a=a,b=b:(a(p)+b(p))/2
    Tp[X['cotov']+l]=med(br,an);Tp[X['joelho']+l]=med(cx,cn)
    JN[X['clav']+l]=[s*.025,1.405,.0];JN[X['mao']+l]=p1;JN[X['torce']+l]=(e1+p1)/2;JN[X['cotov']+l]=e1;JN[X['joelho']+l]=k1;JN[X['viril']+l]=h1;JN[X['ombro']+l]=s1
    JN[X['ponta']+l]=pe(hd('toe2-1'+q)[None])[0]*[1,0,1]+[0,.018+SOLA,0]
    for d in range(5):
        for k in range(3): JN[dedo(l,d,k)]=mao(hd(f'finger{1 if d==4 else d+2}-{k+1}'+q)[None])[0]
    ol=tronco(hd('eye'+q));JN[X['olho']+l]=JN[X['cima']+l]=JN[X['baixo']+l]=ol
    for n,k in[('oculi01','sobr'),('risorius03','canto')]:
        w=W0[:13380,nm.index(n+q)];JN[X[k]+l]=tronco((base[:13380]*w[:,None]).sum(0)/w.sum())
JN[X['pescoco']]=[0,1.45,-.012];JN[X['queixo']]=tronco(hd('jaw'))
def encaixa(p,W):
    out=np.zeros_like(p);resto=np.ones(len(p))
    for b in range(NB):
        if Tp[b] is None: continue
        i=np.nonzero(W[:,b]>1e-6)[0]
        if len(i): out[i]+=Tp[b](p[i])*W[i,b][:,None];resto[i]-=W[i,b]
    return out+tronco(p)*resto[:,None]
# ------------------------------------------------ malhas
class Peca:
    def __init__(s,p,W,f,u,uv): s.p=C(p,float);s.W=C(W,float);s.f=[list(map(int,x)) for x in f];s.u=[list(map(int,x)) for x in u];s.uv=C(uv,float)
    def tira(s,fica):
        k=[i for i,f in enumerate(s.f) if fica(i,f)];s.f=[s.f[i] for i in k];s.u=[s.u[i] for i in k]
def carrega(n):
    mm,rr,p,ref,w=veste(n,v0);fs=faces(rr);W=(WB[ref]*w[:,:,None]).sum(1);W=np.maximum(W,0);W/=W.sum(1,keepdims=True)
    q=Peca((p-[0,chao,0])/10,W,[a for a,b in fs],[b for a,b in fs],rr['uvs'].reshape(-1,2));q.ref=ref;q.apaga=rr['deleteVerts'] if 'deleteVerts' in rr else [];return q
# triangulos da pele cheia, para a malha leve seguir a forma dela
bf=[a for a,b in faces(r) if max(a)<13380]
tri=C([t for a in bf for t in((a[0],a[1],a[2]),(a[0],a[2],a[3]))]);cen=base[tri].mean(1);tk=cKDTree(cen)
tn=np.cross(base[tri[:,1]]-base[tri[:,0]],base[tri[:,2]]-base[tri[:,0]]);tn/=np.linalg.norm(tn,axis=1,keepdims=True)+1e-12
def perto(p,n,lim):
    _,I=tk.query(p,k=16);best=(1e9,None,None)
    for t in I:
        if tn[t]@n<.35: continue
        a,b,c=base[tri[t]];e0,e1,d=b-a,c-a,p-a
        d00,d01,d11,d20,d21=e0@e0,e0@e1,e1@e1,d@e0,d@e1;de=d00*d11-d01*d01
        if de<1e-14: continue
        y=(d11*d20-d01*d21)/de;z=(d00*d21-d01*d20)/de;w=C([1-y-z,y,z]);w=np.clip(w,0,1);w/=w.sum()
        q=w@base[tri[t]];g=np.linalg.norm(q-p)
        if g<best[0]: best=(g,q,w@WB[tri[t]])
    return (best[1],best[2]) if best[0]<lim else (None,None)
def divide(P,grande):
    """corta em quatro os quadrados grandes, com os pontos novos em cima da pele de verdade"""
    p=list(P.p);W=list(P.W);uv=list(P.uv);nor=np.zeros_like(P.p)
    for f in P.f:
        a=P.p[f];n=np.cross(a[2]-a[0],a[-1]-a[1]);nor[f]+=n
    nor/=np.linalg.norm(nor,axis=1,keepdims=True)+1e-12
    me={};mu={}
    marca=[len(f)==4 and grande(P.p[f],P.W[f]) for f in P.f]
    def meio(a,b):
        k=(min(a,b),max(a,b))
        if k not in me:
            q=(P.p[a]+P.p[b])/2;n=nor[a]+nor[b];n/=np.linalg.norm(n)+1e-12;L=np.linalg.norm(P.p[a]-P.p[b])
            z,w=perto(q,n,L*.3);me[k]=len(p);p.append(q if z is None else z);W.append((P.W[a]+P.W[b])/2 if z is None else w)
        return me[k]
    def meiu(a,b):
        k=(min(a,b),max(a,b))
        if k not in mu: mu[k]=len(uv);uv.append((P.uv[a]+P.uv[b])/2)
        return mu[k]
    F=[];U=[]
    for f,u,g in zip(P.f,P.u,marca):
        if not g: F.append(f);U.append(u);continue
        n=4;mm=[meio(f[i],f[(i+1)%n]) for i in range(n)];mmu=[meiu(u[i],u[(i+1)%n]) for i in range(n)]
        a=P.p[f];nn=np.cross(a[2]-a[0],a[3]-a[1]);nn/=np.linalg.norm(nn)+1e-12;q=a.mean(0);z,w=perto(q,nn,np.linalg.norm(a[0]-a[2])*.3)
        c=len(p);p.append(q if z is None else z);W.append(P.W[f].mean(0) if z is None else w);cu=len(uv);uv.append(P.uv[u].mean(0))
        for i in range(4): F.append([f[i],mm[i],c,mm[i-1]]);U.append([u[i],mmu[i],cu,mmu[i-1]])
    # vizinhos que nao foram cortados ganham o ponto do meio na beirada
    F2=[];U2=[]
    for f,u in zip(F,U):
        a=[];b=[]
        for i in range(len(f)):
            x,y=f[i],f[(i+1)%len(f)];a.append(x);b.append(u[i])
            k=(min(x,y),max(x,y))
            if k in me and len(f)>=3: a.append(me[k]);b.append(meiu(u[i],u[(i+1)%len(f)]))
        F2.append(a);U2.append(b)
    q=Peca(p,W,F2,U2,uv);return q
def normais(p,f):
    n=np.zeros_like(p)
    for a in f:
        q=p[a];c=np.zeros(3)
        for i in range(1,len(a)-1): c+=np.cross(q[i]-q[0],q[i+1]-q[0])
        n[a]+=c
    return n/(np.linalg.norm(n,axis=1,keepdims=True)+1e-12)
