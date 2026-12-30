import os;exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'pecas.py')).read())
# ------------------------------------------------ raios
def tris(q): return C([[f[0],f[i],f[i+1]] for f in q.f for i in range(1,len(f)-1)])
class Raio:
    def __init__(s,*ps): s.t=np.concatenate([q.p[tris(q)] for q in ps])
    def todos(s,o,d):
        a,e1,e2=s.t[:,0],s.t[:,1]-s.t[:,0],s.t[:,2]-s.t[:,0];h=np.cross(d,e2);D=(e1*h).sum(1);ok=np.abs(D)>1e-12
        D=np.where(ok,D,1);w=o-a;u=(w*h).sum(1)/D;q=np.cross(w,e1);v=(q@d)/D;t=(e2*q).sum(1)/D
        return t[ok&(u>=-1e-6)&(v>=-1e-6)&(u+v<=1+1e-6)&(t>1e-6)]
    def longe(s,o,d,alt=None):
        t=s.todos(C(o,float),C(d,float));return t.max() if len(t) else alt
cabeca=Peca(encaixa(base[:13380],WB[:13380]),WB[:13380],bf,bf,np.zeros((13380,2)))
cab=copy.deepcopy(cabeca);cab.tira(lambda i,f:cab.p[f[0]][1]>1.5)
for l in(0,1):
    sg=1 if l else -1;w=Q.W[:,[11,12][l]]+Q.W[:,X['ponta']+l];k=(Q.p[:,0]*sg>0)&(w>.4);z=Q.p[:,2]
    cz=lambda a,b:(lambda q:(q[:,1].min(),q[np.argmin(q[:,1]),2]))(Q.p[k&(z>a)&(z<b)])
    (y0,z0),(y1,z1)=cz(-.1,.01),cz(.09,.16);dy=np.interp(z,[z0,z1],[y0-SOLA+.001,y1-SOLA+.001]);kk=(Q.p[:,0]*sg>0);Q.p[kk,1]-=(dy*np.clip((.10-Q.p[:,1])/.06,0,1))[kk]
    print('pe',y0,y1)
RC=Raio(cab);RCa=Raio(Ca);RQ=Raio(Q)
def um(b,n): w=np.zeros((n,NB));w[:,b]=1;return w
# ------------------------------------------------ bone (o nosso, virado para tras), justo na cabeca nova
bj=json.load(open(D+'bone.json'));bp=C(bj['p']);bk=C(bj['k'])
frente=cab.p[(cab.p[:,1]>OLHO[1]+.035)];zc=(frente[:,2].max()+frente[:,2].min())/2;zr=(frente[:,2].max()-frente[:,2].min())/2;xr=np.abs(cab.p[(cab.p[:,1]>OLHO[1]+.045)][:,0]).max()
print('cabeca',zc,zr,xr)
topo=cab.p[:,1].max()
bp=bp.copy();bp[:,0]*=(xr+.006)/.0825;bp[:,2]=(bp[:,2]+.006)*((zr+.007)/.1055)+zc
Y0=OLHO[1]+.045 # beirada
bp[:,1]=Y0+(bp[:,1]-1.706)*((topo+.018-Y0)/(1.7955-1.706))
# inclina: atras mais baixo
bp[:,1]+=(bp[:,2]-zc)*.13
abas={i for f,g in zip(bj['f'],bj['g']) if g in(53,54,55) for i in f};den={i for f,g in zip(bj['f'],bj['g']) if g in(56,57) or (g==51) for i in f}-{i for f,g in zip(bj['f'],bj['g']) if g==50 for i in f}
cen0=C([0,OLHO[1]+.035,zc]);bv=bp.copy();anel=[i for i in range(24)]
for i in range(len(bp)):
    if i in abas: continue
    d=bp[i]-cen0;L=np.linalg.norm(d);d/=L;t=RC.longe(cen0,d,0);m=t+(.0015 if i in den else .0055)
    M_=m+(.0 if i in den else .006+.012*np.clip((bp[i][1]-Y0)/.05,0,1)*(d[1]<.8));bp[i]=cen0+d*np.clip(L,m,min(M_,m+.013))
for i in abas:
    j=min(anel,key=lambda j:np.linalg.norm(bv[i]-bv[j]));bp[i]+=(bp[j]-bv[j])+[0,.002,.004]
buv=[];bu=[]
for u in bj['u']: bu.append(list(range(len(buv),len(buv)+len(u))));buv+=u
Bo=Peca(bp,um(2,len(bp)),bj['f'],bu,buv);Bo.k=bk;Bo.g=bj['g']
Bo.tira(lambda i,f:Bo.g[i] not in(52,56,57));Bo.g=[g for g in Bo.g if g not in(52,56,57)]
# ------------------------------------------------ chinelo
def rede(l,uvf):
    p=[];ix=[]
    for q in l: ix.append(list(range(len(p),len(p)+len(q))));p+=[list(a) for a in q]
    F=[];U=[];uv=[]
    for i in range(len(l)-1):
        for j in range(len(l[i])-1):
            F.append([ix[i][j],ix[i][j+1],ix[i+1][j+1],ix[i+1][j]]);U.append(list(range(len(uv),len(uv)+4)));uv+=[uvf(i,j),uvf(i,j+1),uvf(i+1,j+1),uvf(i+1,j)]
    return p,F,U,uv
def junta(*ps):
    p=[];W=[];F=[];U=[];uv=[]
    for q in ps:
        a=len(p);b=len(uv);p+=list(q.p);W+=list(q.W);uv+=[list(x) for x in q.uv];F+=[[i+a for i in f] for f in q.f];U+=[[i+b for i in f] for f in q.u]
    return Peca(p,W,F,U,uv)
def faz(l,uvf,w,vira=False):
    p,F,U,uv=rede(l,uvf)
    if vira: F=[f[::-1] for f in F];U=[f[::-1] for f in U]
    W=w(C(p)) if callable(w) else um(w,len(p));q=Peca(p,W,F,U,uv)
    # tira quadrados que viraram triangulos
    for i,f in enumerate(q.f):
        k=[j for j in range(len(f)) if np.linalg.norm(q.p[f[j]]-q.p[f[j-1]])>1e-7];q.f[i]=[f[j] for j in k];q.u[i]=[q.u[i][j] for j in k]
    k=[i for i,f in enumerate(q.f) if len(f)>2];q.f=[q.f[i] for i in k];q.u=[q.u[i] for i in k];return q
sol=[];tir=[]
for l in(0,1):
    s=1 if l else -1;pe=[11,12][l];pt=X['ponta']+l
    pts=Q.p[(Q.p[:,0]*s>0)&(Q.p[:,1]<.05)]
    zs=np.linspace(pts[:,2].min()-.006,pts[:,2].max()+.007,9);a=[];b=[]
    for z in zs:
        k=pts[np.abs(pts[:,2]-z)<.02];a.append(k[:,0].min()-.004);b.append(k[:,0].max()+.004)
    a=C(a);b=C(b);a[1:-1]=(a[:-2]+2*a[1:-1]+a[2:])/4;b[1:-1]=(b[:-2]+2*b[1:-1]+b[2:])/4
    m=(a+b)/2
    for e,q in((0,.55),(-1,.62)): a[e]=m[e]+(a[e]-m[e])*q;b[e]=m[e]+(b[e]-m[e])*q
    cont=[[a[i],zs[i]] for i in range(9)]+[[b[i],zs[i]] for i in range(8,-1,-1)];cont.append(cont[0])
    ck=[sum(np.hypot(cont[i+1][0]-cont[i][0],cont[i+1][1]-cont[i][1]) for i in range(j)) for j in range(19)]
    gp=lambda p:(lambda t:np.eye(NB)[pe]*(1-t)[:,None]+np.eye(NB)[pt]*t[:,None])(np.clip((p[:,2]-JN[pt][2]+.03)/.05,0,1))
    top=lambda x,y,z:[x,y,z]
    lad=[[[x+(m0-x)*.03 if y==0 else x,y,z] for (x,z),m0 in zip(cont,np.r_[m,m[::-1],m[0]])] for y in(0,SOLA*.5,SOLA)]
    v=s<0
    sol.append(faz(lad,lambda i,j:[ck[j]/ck[-1],[0,.12,.25][i]],gp,vira=False))
    cima=[[[a[i]+(b[i]-a[i])*t,SOLA,zs[i]] for t in(0,.33,.67,1)] for i in range(9)]
    U=lambda i,j:[.02+.46*j/3,.3+.68*i/8]
    sol.append(faz(cima,U,gp,vira=True))
    sol.append(faz([[[x,0,z] for x,_,z in q] for q in cima],lambda i,j:[.52+.46*j/3,.3+.68*i/8],gp))
    # tiras em V, por cima do pe
    RP=Raio(Q)
    def cimaDoPe(x,z):
        t=RP.todos(C([x,.2,z]),C([0.,-1,0]));t=t[t<.2];return .2-t.min() if len(t) else SOLA
    d1=JN[X['ponta']+l];z0=pts[:,2].max()-.036
    vao=min(np.linspace(m[-2]-s*.032,m[-2]-s*.006,14),key=lambda x:cimaDoPe(x,z0))
    for e in(-1,1):
        zf=JN[pe][2]+.0 if pe in JN else .03
        bx=(a if e<0 else b);z1=zs[4]-.004;x1=np.interp(z1,zs,bx)+(-e*.002)
        cam=[]
        for t in np.linspace(0,1,8):
            z=z0+(z1-z0)*t;x=vao+(x1-vao)*t**.9;yy=cimaDoPe(x,z)+.0025
            if t==0: yy=cimaDoPe(x,z)+.004
            if t==1: yy=SOLA+.002
            cam.append(C([x,yy,z]))
        cam=C(cam);cam[1:-1,1]=np.maximum(cam[1:-1,1],(cam[:-2,1]+cam[2:,1])/2)
        f=[]
        for i in range(8):
            tg=cam[min(7,i+1)]-cam[max(0,i-1)];tg/=np.linalg.norm(tg);nn=C([(cam[i][0]-m[4])*3*(i/7),1.,0]);nn/=np.linalg.norm(nn);bb=np.cross(nn,tg);bb/=np.linalg.norm(bb);wd=.0056+.004*np.sin(np.pi*i/7)
            f.append([cam[i]-bb*wd-nn*.002,cam[i]-bb*wd*.55+nn*.0018,cam[i]+bb*wd*.55+nn*.0018,cam[i]+bb*wd-nn*.002])
        tir+=[faz(f,lambda i,j:[j/3,i/7],gp,vira=v_) for v_ in(False,True)]
Sola=junta(*sol);Tira=junta(*tir)
def conserta(q,centro):
    """vira a peca se a maior parte olha para dentro"""
    return q
# ------------------------------------------------ corrente, medalha, fita e brinco
def frenteDe(x,y,k=.0035):
    t=RCa.todos(C([x,y,.5]),C([0,0,-1.]));return C([x,y,.5-t.min()+k]) if len(t) else None
linha=[[.0,1.262],[.018,1.284],[.036,1.314],[.052,1.348],[.063,1.378],[.070,1.402],[.073,1.420],[.0735,1.434]]
dir_=[frenteDe(x,y) for x,y in linha];dir_=[p for p in dir_ if p is not None]
print('corrente ate',dir_[-1])
# termina entrando por baixo da gola
f1=dir_[-1]+C([-.004,.010,-.012]);dir_.append(f1)
cam=[p*[-1,1,1] for p in dir_[:0:-1]]+dir_
f=[]
for i in range(len(cam)):
    tg=cam[min(len(cam)-1,i+1)]-cam[max(0,i-1)];tg/=np.linalg.norm(tg);nn=C([cam[i][0]*2,.1,.12]);nn-=tg*(nn@tg);nn/=np.linalg.norm(nn);bb=np.cross(nn,tg)
    f.append([cam[i]+(bb*np.cos(a)+nn*np.sin(a))*.0021 for a in np.arange(5)*np.pi/2])
co=np.r_[0,np.cumsum([np.linalg.norm(cam[i+1]-cam[i]) for i in range(len(cam)-1)])]
Cor=faz(f,lambda i,j:[co[i]/co[-1],.02+.2*j/4],1)
mc=frenteDe(0,1.246,.004);mc[2]=max(frenteDe(x_,y_,.0025)[2] for x_ in(-.013,0,.013) for y_ in(1.233,1.246,1.259))+.001;N=14
an=lambda q,z:[mc+C([np.sin(a)*.0155*q,np.cos(a)*.0170*q,z]) for a in np.linspace(0,2*np.pi,N+1)]
muv=lambda q:[[.5*.5+.22*np.sin(a)*q,.64+.32*np.cos(a)*q] for a in np.linspace(0,2*np.pi,N+1)]
an_=[an(1,-.003),an(1,.001),an(.86,.0022),an(.8,.0014),an(0,.0014)];uq=[1,1,.86,.8,0]
Med=junta(*[faz(an_,lambda i,j:muv(uq[i])[j],1,vira=v_) for v_ in(False,True)])
ap=Q.p[(np.abs(Q.p[:,1]-.905)<.035)&(Q.p[:,0]>.1)];ce=(ap.min(0)+ap.max(0))/2
RB=Raio(Q)
def pul(y,g): return [C([ce[0]+np.cos(a)*(q:=(lambda r:r if r<.045 else .028)(RB.longe([ce[0],y,ce[2]],[np.cos(a),0,np.sin(a)],.026))+g) ,y,ce[2]+np.sin(a)*q]) for a in np.linspace(0,2*np.pi,13)]
fw=lambda p:um(X['torce']+1,len(p))*.6+um(X['mao']+1,len(p))*.4
Fit=faz([pul(.912,.0004),pul(.910,.0028),pul(.901,.0028),pul(.899,.0004)],lambda i,j:[.55+.4*j/12,.55+.12*i],fw)
Fi2=[]
for d in(-1,1):
    b0=pul(.905,.003)[0];Fi2.append([[b0+C([0,0,-.004+d*.004]),b0+C([0,0,.004+d*.004])],[b0+C([.006,-.022,-.004+d*.009]),b0+C([.006,-.022,.004+d*.009])],[b0+C([.005,-.042,-.005+d*.014]),b0+C([.005,-.042,.003+d*.014])]])
Fit=junta(Fit,*[faz(q,lambda i,j:[.6+.1*j,.6+.1*i],fw,vira=v) for q in Fi2 for v in(0,1)])
el=cab.p[(cab.p[:,0]>.05)&(np.abs(cab.p[:,1]-(OLHO[1]-.043))<.012)&(cab.p[:,2]<.05)];lob=el[np.argmax(el[:,0])]
print('brinco',lob)
br=lambda q,x:[lob+C([x,np.cos(a)*.0042*q,-np.sin(a)*.0042*q]) for a in np.linspace(0,2*np.pi,7)]
Bri=faz([br(1,-.001),br(1,.002),br(0,.0038)],lambda i,j:[.75+.1*np.sin(j)*(1-i/2),.2+.1*np.cos(j)*(1-i/2)],2)
# barra da bermuda: um dedo de pano para dentro, no escuro
be={}
for f in Sh.f:
    for i in range(len(f)):
        a,b=f[i],f[(i+1)%len(f)]
        if Sh.p[a][1]<CORTE+1e-6 and Sh.p[b][1]<CORTE+1e-6: be[b]=a
F=[];p=list(Sh.p);W=list(Sh.W);k0=len(p);nv={}
def novo(i):
    if i not in nv:
        e=np.sign(p[i][0])*.098;q=p[i].copy();q[0]=e+(q[0]-e)*.86;q[2]*=.86;q[1]+=.03;nv[i]=len(p);p.append(q);W.append(W[i])
    return nv[i]
for a,b in be.items(): F.append([a,b,novo(b),novo(a)])
Bar=Peca(p,W,F,[[0,0,0,0]]*len(F),[[.5,.5]])
# o lado de dentro do bone (aparece pela janela da frente)
fo=[f[::-1] for f,g in zip(Bo.f,Bo.g) if g==50 and Bo.p[f][:,2].mean()>-.03]
Fo=Peca(Bo.p.copy(),Bo.W.copy(),fo,[[0]*len(f) for f in fo],[[.5,.5]]);solta(Fo)
Bar=junta(Bar,Fo)
