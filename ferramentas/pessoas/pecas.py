import os;exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'monta.py')).read())
D=os.path.dirname(os.path.abspath(__file__))+'/'
from PIL import Image,ImageFilter,ImageDraw,ImageFont
# ombros menos quadrados: o tronco estreita um pouco em cima e o ombro cai
_t=tronco
def tronco(p):
    q=_t(p);x=np.abs(q[...,0]);y=q[...,1]
    a=np.clip((y-1.25)/.12,0,1);a=a*a*(3-2*a)*np.clip((1.50-y)/.03,0,1);b=np.clip((x-.06)/.14,0,1);b=b*b*(3-2*b)
    q[...,0]*=1-.07*a*b;q[...,1]-=.020*a*b
    return q
LZ=JN[X['olho']+1];OLHO=LZ
P=carrega('body_male1591');R=carrega('outfit_male_casualsuit04');O=carrega('eyes_low-poly')
def grande(a,W):
    L=max(np.linalg.norm(a[i]-a[(i+1)%4]) for i in range(4));cab=a[:,1].mean()>1.56
    return L>(.0135 if cab else .036)
Q=divide(P,grande)
_,bi=cKDTree(base[:13380]).query(Q.p)
def ombreia(q):
    p=q.p;s=np.sign(p[:,0]);w=q.W[:,[3,5,X['ombro'],X['ombro']+1,X['clav'],X['clav']+1]].sum(1);d=np.abs(p[:,0])-.185
    k=np.clip((p[:,1]-1.20)/.12,0,1)*w;p[:,0]-=s*np.maximum(d,0)*.24*k;p[:,1]-=.012*k*np.clip(d/.03,0,1)
Q.p=encaixa(Q.p,Q.W);R.p=encaixa(R.p,R.W);ombreia(Q);ombreia(R);O.p=encaixa(O.p,O.W)
apaga=np.zeros(19158,bool);apaga[R.apaga]=True
CORTE=.435
# ---- roupa: separa camisa e calca pelo desenho (v>.6 = camisa)
def solta(q): # so os pontos usados
    k=sorted({i for f in q.f for i in f});d={a:b for b,a in enumerate(k)};q.p=q.p[k];q.W=q.W[k];q.f=[[d[i] for i in f] for f in q.f];return q
import copy
Ca=copy.deepcopy(R);Ca.tira(lambda i,f:R.uv[R.u[i]][:,1].mean()>.6);solta(Ca)
Sh=copy.deepcopy(R);Sh.tira(lambda i,f:R.uv[R.u[i]][:,1].mean()<=.6);solta(Sh)
n=normais(Ca.p,Ca.f);y=Ca.p[:,1];br=Ca.W[:,[3,5,X['ombro'],X['ombro']+1]].sum(1)
barra=np.clip((1.30-y)/.35,0,1)
Ca.p+=n*(.003+.013*barra*(1-br)+.006*br*np.clip((1.36-y)/.12,0,1))[:,None]
# corta a calca: vira bermuda
def corta(q,y0):
    p=list(q.p);W=list(q.W);uv=list(q.uv);F=[];U=[];me={};mu={};beira=set()
    for f,u in zip(q.f,q.u):
        a=[];b=[]
        for i in range(len(f)):
            s,t=f[i],f[(i+1)%len(f)];us,ut=u[i],u[(i+1)%len(f)]
            if p[s][1]>=y0: a.append(s);b.append(us)
            if (p[s][1]>=y0)!=(p[t][1]>=y0):
                k=(min(s,t),max(s,t));e=(y0-p[k[0]][1])/(p[k[1]][1]-p[k[0]][1])
                if k not in me: me[k]=len(p);p.append(p[k[0]]*(1-e)+p[k[1]]*e);W.append(W[k[0]]*(1-e)+W[k[1]]*e);beira.add(me[k])
                ku=(min(us,ut),max(us,ut));
                if ku not in mu:
                    g=e if (us<ut)==(s<t) else 1-e; mu[ku]=len(uv);uv.append(uv[ku[0]]*(1-g)+uv[ku[1]]*g)
                a.append(me[k]);b.append(mu[ku])
        if len(a)>2: F.append(a);U.append(b)
    r=Peca(p,W,F,U,uv);r.beira=beira;return r
Sh=corta(Sh,CORTE)
n=normais(Sh.p,Sh.f);y=Sh.p[:,1]
t=np.clip((.86-y)/(.86-CORTE),0,1)
eixo=np.sign(Sh.p[:,0])*.098
d=np.stack([Sh.p[:,0]-eixo,0*y,Sh.p[:,2]],1);d/=np.linalg.norm(d,axis=1,keepdims=True)+1e-9
dentro=np.clip(-(Sh.p[:,0]*np.sign(eixo)-.03)/.03,0,1) # do lado de dentro abre menos
Sh.p+=d*(.004+.024*t**.8*(1-.65*dentro))[:,None]*np.clip(t*8,0.25,1)[:,None]
# o lado de dentro nao passa do meio
s=np.sign(eixo);per=t>.12;Sh.p[per,0]=np.where(Sh.p[per,0]*s[per]<.006,.006*s[per],Sh.p[per,0])
# ---- pele que a roupa e o bone escondem sai
def some(q):
    return apaga[bi[q]]
esc=apaga[bi]&(Q.p[:,1]>CORTE+.03)&(Q.p[:,1]<1.44)
# manga: guarda a pele perto da boca da manga
bocas=[]
esc&=~((Q.W[:,[3,4,5,6]].sum(1)>.5)&(Q.p[:,1]<1.24))
BONE_Y=lambda p:OLHO[1]+.046+.10*np.clip(-(p[:,2]-.02),0,.1)*-1
esc|=(Q.p[:,1]>OLHO[1]+.062)&(Q.p[:,2]<.015)
Q.tira(lambda i,f:not all(esc[f]));solta(Q)
ex_=np.sign(Q.p[:,0])*.094;pr=(Q.W[:,[7,8,9,10]].sum(1)>.4)&(Q.p[:,1]>CORTE-.03)&(Q.p[:,1]<CORTE+.09);en=np.where(pr,.2*np.clip((Q.p[:,1]-(CORTE-.03))/.035,0,1),0);Q.p[:,0]=ex_+(Q.p[:,0]-ex_)*(1-en);Q.p[:,2]*=1-en
print('pele',sum(len(f)-2 for f in Q.f),'camisa',sum(len(f)-2 for f in Ca.f),'bermuda',sum(len(f)-2 for f in Sh.f),'pe min',Q.p[:,1].min(),'olho',OLHO,'topo',encaixa(base[:13380],WB[:13380])[:,1].max())
