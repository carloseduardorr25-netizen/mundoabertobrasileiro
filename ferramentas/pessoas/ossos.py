# captura -> giros dos nossos 13 ossos. uso: python3 -I ossos.py
import numpy as np,sys,json
from scipy.spatial.transform import Rotation as Rot
G=__import__('os').environ.get('FONTES','fontes')+'/cmugit/data/'
def bvh(f):
    L=open(G+f).read().split('\n');nome=[];pai=[];off=[];can=[];pil=[];i=0
    while 'MOTION' not in L[i]:
        t=L[i].split()
        if t and t[0] in('ROOT','JOINT','End'): nome.append(t[1] if t[0]!='End' else nome[-1]+'_fim');pai.append(pil[-1] if pil else -1);can.append([]);off.append(None);cur=len(nome)-1
        elif t and t[0]=='{': pil.append(cur)
        elif t and t[0]=='}': pil.pop()
        elif t and t[0]=='OFFSET': off[cur]=[float(x) for x in t[1:4]]
        elif t and t[0]=='CHANNELS': can[cur]=t[2:]
        i+=1
    n=int(L[i+1].split()[1]);dt=float(L[i+2].split()[2]);M=np.array([[float(x) for x in l.split()] for l in L[i+3:i+3+n]])
    q=[None]*len(nome);p=[None]*len(nome);k=0;off=np.array(off)
    for j in range(len(nome)):
        c=can[j];R=Rot.identity(n);T=np.repeat(off[j][None],n,0)
        if c:
            m=M[:,k:k+len(c)];k+=len(c);ps=[a for a in range(len(c)) if 'pos' in c[a]];rs=[a for a in range(len(c)) if 'rot' in c[a]]
            if ps: T=m[:,ps]
            R=Rot.from_euler(''.join(c[a][0] for a in rs),m[:,rs],degrees=True)
        if pai[j]<0: q[j]=R;p[j]=T
        else: q[j]=q[pai[j]]*R;p[j]=p[pai[j]]+q[pai[j]].apply(T)
    return nome,dt,q,np.stack(p,1),off,pai
def gira(a,b):
    a=a/np.linalg.norm(a);b=b/np.linalg.norm(b);c=np.cross(a,b);n=np.linalg.norm(c);return Rot.identity() if n<1e-9 else Rot.from_rotvec(c/n*np.arctan2(n,a@b))

BX=C=np.array([0,-1.,0])
def converte(f):
    nome,dt,q,p,off,pai=bvh(f);n=len(p);J={a:i for i,a in enumerate(nome)}
    D={a:q[J[a]]*q[J[a]][0].inv() for a in nome}
    dr=lambda a,b:p[0,J[b]]-p[0,J[a]]
    # frente de cada quadro: rumo do quadril, bem suave
    lr=p[:,J['LeftUpLeg']]-p[:,J['RightUpLeg']];ls=p[:,J['LeftArm']]-p[:,J['RightArm']];fr=np.cross(lr/np.linalg.norm(lr,axis=1)[:,None]+ls/np.linalg.norm(ls,axis=1)[:,None],[0,1.,0])
    yaw=np.unwrap(np.arctan2(fr[:,0],fr[:,2]));k=int(1.2/dt)|1;ker=np.hanning(k+2)[1:-1];ker/=ker.sum();yaw=np.convolve(np.pad(yaw,k//2,mode='edge'),ker,'valid')
    # (o quadro 0 tem as costas certas em pe, olhando para +z)
    Y=Rot.from_rotvec(np.outer(-yaw,[0,1.,0]))
    W={}
    W['h']=Y*D['Hips'];W['s']=Y*D['Spine1'];W['c']=Y*D['Head']
    for l,s in(('L','Right'),('R','Left')): # nosso L = x negativo
        W['b'+l]=Y*D[s+'Arm']*gira(BX,dr(s+'Arm',s+'ForeArm'));W['a'+l]=Y*D[s+'ForeArm']*gira(BX,dr(s+'ForeArm',s+'Hand'))
        W['x'+l]=Y*D[s+'UpLeg']*gira(BX,dr(s+'UpLeg',s+'Leg'));W['n'+l]=Y*D[s+'Leg']*gira(BX,dr(s+'Leg',s+'Foot'));W['p'+l]=Y*D[s+'Foot']
    o=[W['h'],W['h'].inv()*W['s'],W['s'].inv()*W['c'],W['s'].inv()*W['bL'],W['bL'].inv()*W['aL'],W['s'].inv()*W['bR'],W['bR'].inv()*W['aR'],W['h'].inv()*W['xL'],W['xL'].inv()*W['nL'],W['h'].inv()*W['xR'],W['xR'].inv()*W['nR'],W['nL'].inv()*W['pL'],W['nR'].inv()*W['pR']]
    Q=np.stack([a.as_quat() for a in o],1)
    pn=np.linalg.norm(dr('LeftUpLeg','LeftLeg'))+np.linalg.norm(dr('LeftLeg','LeftFoot'));esc=.82/pn
    raiz=p[:,0]*esc;loc=Y.apply((p-p[:,:1]).reshape(-1,3).reshape(n,-1,3)[:,J['RightFoot']]*esc);locR=Y.apply((p[:,J['LeftFoot']]-p[:,0])*esc)
    return dict(dt=dt,Q=Q,raiz=raiz,peL=loc,peR=locR,yaw=yaw)
ESQ=dict(h=[0,.93,0])
def pes(Q):
    """altura mais baixa dos pes com o quadril em 0,93 (nosso esqueleto)"""
    h=Rot.from_quat(Q[:,0]);b=[]
    for s,a,k,p in((-1,7,8,11),(1,9,10,12)):
        x=h*Rot.from_quat(Q[:,a]);n=x*Rot.from_quat(Q[:,k]);f=n*Rot.from_quat(Q[:,p])
        q=h.apply([s*.092,-.05,0])+x.apply([0,-.41,.004])+n.apply([0,-.41,-.010])
        for z in(-.072,.125): b.append((q+f.apply([0,-.06,z]))[:,1])
    return -np.min(b,0)
def ang(a,b): return 2*np.arccos(np.clip(np.abs((a*b).sum(-1)),0,1))
def cont(Q):
    Q=Q.copy()
    for i in range(1,len(Q)): s=np.sign((Q[i]*Q[i-1]).sum(-1));Q[i]*=np.where(s==0,1,s)[:,None]
    return Q
def ciclo(c,vmin,N=32,tmin=.4,tmax=1.6):
    """o melhor passo completo do clipe, do calcanhar esquerdo ao proximo"""
    dt=c['dt'];n=len(c['Q']);z=c['peL'][:,2];k=max(1,int(.05/dt));z=np.convolve(z,np.ones(k)/k,'same')
    pk=[i for i in range(k+10,n-k-1) if z[i]==z[max(0,i-int(.18/dt)):i+int(.18/dt)].max() and z[i]>.12]
    me=None
    for a in range(len(pk)-1):
        i,j=pk[a],pk[a+1];T=(j-i)*dt
        if not tmin<T<tmax: continue
        d=np.linalg.norm((c['raiz'][j]-c['raiz'][i])[[0,2]]);v=d/T
        if v<vmin or abs(c['yaw'][j]-c['yaw'][i])>.12: continue
        e=ang(c['Q'][i],c['Q'][j]).sum()+2*ang(c['Q'][i],c['Q'][(j+0)]).max()
        if me is None or e<me[0]: me=(e,i,j,d,T)
    if not me: return None
    e,i,j,d,T=me;Q=cont(c['Q'][i:j+1]);m=len(Q)-1;y=c['raiz'][i:j+1,1].copy()
    # emenda: o erro do fim e dividido pelo passo inteiro
    fim=Rot.from_quat(Q[-1]);ini=Rot.from_quat(Q[0]);er=(fim.inv()*ini).as_rotvec()
    R=[ (Rot.from_quat(Q[t])*Rot.from_rotvec(er*(t/m))).as_quat() for t in range(m+1)];R=cont(np.array(R));y+= (y[0]-y[-1])*np.linspace(0,1,m+1)
    # recorta em N quadros com filtro leve
    t=np.arange(N)/N*m;S=np.zeros((N,13,4));ya=np.zeros(N);larg=max(1.,m/N*.8)
    for a in range(N):
        w=0
        for u in range(int(np.floor(t[a]-2*larg)),int(np.ceil(t[a]+2*larg))+1):
            g=np.exp(-((u-t[a])/larg)**2);qq=R[u%m]*np.where((R[u%m]*R[int(t[a])]).sum(-1)<0,-1,1)[:,None];S[a]+=g*qq;ya[a]+=g*y[u%m];w+=g
        ya[a]/=w
    S/=np.linalg.norm(S,axis=2,keepdims=True)
    return dict(Q=S,y=ya,d=d,T=T,e=e,i=i)
def centra(Q):
    """tira o desvio medio de lado do quadril (anda reto) """
    r=Rot.from_quat(Q[:,0]);m=r.mean().as_rotvec();y=Rot.from_rotvec([0,-m[1],0]);Q=Q.copy();Q[:,0]=(y*r).as_quat();return Q
if __name__=='__main__':
    import glob,os
    for f,v in [(x,.7) for x in ['091/91_23','091/91_33','091/91_12','091/91_22','091/91_28','091/91_29','104/104_44','104/104_19','082/82_09','104/104_02']]+[(x,2.5) for x in ['009/09_01','009/09_03','009/09_06','009/09_10','016/16_55','016/16_35','035/35_17','035/35_26','141/141_01','104/104_37','104/104_48']]:
        try:
            c=converte(f+'.bvh');r=ciclo(c,v)
            print(f,len(c['Q'])*c['dt'],r and {k:round(float(r[k]),2) for k in 'dTe'}, r and 'v=%.2f'%(r['d']/r['T']))
        except Exception as e: print(f,repr(e)[:90])
