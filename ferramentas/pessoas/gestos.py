import sys;sys.path.insert(0,__import__('os').path.dirname(__import__('os').path.abspath(__file__)))
from ossos import *
import os
ESC=sys.argv[1:] # nome=arquivo:tipo
clips=[];dados=[]
def guarda(nome,Q,y,d,T):
    global dados
    Q=cont(Q);clips.append(dict(nome=nome,n=len(Q),d=round(float(d),4),T=round(float(T),4)))
    a=np.concatenate([Q.reshape(len(Q),-1),y[:,None]],1);dados.append(np.round(np.clip(a,-1.2,1.2)*27000).astype('<i2'))
def parado(f,seg=7.,N=70):
    c=converte(f);dt=c['dt'];n=len(c['Q']);w=int(seg/dt);cr=int(.9/dt);v=np.linalg.norm(np.diff(c['raiz'][:,[0,2]],axis=0),axis=1)/dt;v=np.convolve(v,np.ones(9)/9,'same');lv=np.linalg.norm(np.diff(c['peL'],axis=0),axis=1)/dt+np.linalg.norm(np.diff(c['peR'],axis=0),axis=1)/dt
    me=None
    for i in range(int(.3/dt),n-w-cr-2,12):
        e=v[i:i+w+cr].max()*2+lv[i:i+w+cr].max()+ang(c['Q'][i],c['Q'][i+w]).sum()*.4-.0*ang(c['Q'][i],c['Q'][i+w//2]).sum()
        if me is None or e<me[0]: me=(e,i)
    if me is None: print(f,'curto',n*dt);return
    e,i=me;Q=cont(c['Q'][i:i+w+cr]);R=Q[:w].copy()
    for t in range(cr): k=t/cr;k=k*k*(3-2*k);a=Q[w+t]*(1-k)+Q[t]*k;R[t]=a/np.linalg.norm(a,axis=1,keepdims=True)
    # (Q[w+t] continua o fim; no comeco da volta ele vira o comeco)
    S=[];t=np.arange(N)/N*w;s=w/N*.9
    for a in t:
        u=np.arange(int(a-2*s),int(a+2*s)+1);g=np.exp(-((u-a)/s)**2);q=(R[u%w]*g[:,None,None]).sum(0);S.append(q/np.linalg.norm(q,axis=1,keepdims=True))
    S=centra(np.array(S));print(f,'parado em',round(i*dt,1),'erro',round(float(e),2));return S
def alarga(Q,g):
    # passo mais comprido: a coxa e o braco vao mais longe do meio, o resto fica
    Q=Q.copy()
    for b,k in((7,g),(9,g),(3,1+(g-1)*.6),(5,1+(g-1)*.6),(8,1+(g-1)*.35),(10,1+(g-1)*.35)):
        r=Rot.from_quat(Q[:,b]);m=r.mean();Q[:,b]=(m*Rot.from_rotvec((m.inv()*r).as_rotvec()*k)).as_quat()
    # o pe continua plano no chao
    for a,k,p in((7,8,11),(9,10,12)): pass
    return Q
def firma(Q,z=-.012,larg=.13,vira=.5):
    # parado: os pes ficam debaixo do corpo, nem abertos demais nem atras
    Q=Q.copy();h=Rot.from_quat(Q[:,0])
    for s,a,k,p in((-1,7,8,11),(1,9,10,12)):
        x=h*Rot.from_quat(Q[:,a]);n=x*Rot.from_quat(Q[:,k]);f=n*Rot.from_quat(Q[:,p])
        o=x.apply([0,-.41,0])+n.apply([0,-.41,0]);m=o.mean(0);c=Rot.from_euler('x',np.arctan2(m[2],-m[1])-np.arctan2(z,.82))
        x=c*x;n=c*n;al=np.arctan2(s*(larg-.092),.82);la=lambda R:np.arctan2(*(R.apply([0,-1.,0]).mean(0)[:2]*[1,-1]))
        x=Rot.from_euler('z',al-la(x))*x;n=Rot.from_euler('z',al-la(n))*n;y=np.arctan2(*(f.apply([0,0,1.])[:,[0,2]].T)).mean();f=Rot.from_rotvec([0,s*np.radians(5)-y,0])*f
        # joelho quase reto e sola inteira no chao
        fr=lambda R:np.arctan2(R.apply([0,-1.,0]).mean(0)[2],.98)
        x=Rot.from_euler('x',fr(x)-.075)*x;n=Rot.from_euler('x',fr(n)+.095)*n
        m=f.mean();f=Rot.from_rotvec([0,s*np.radians(8),0])*Rot.from_rotvec((f*m.inv()).as_rotvec()*.3)
        Q[:,a]=(h.inv()*x).as_quat();Q[:,k]=(x.inv()*n).as_quat();Q[:,p]=(n.inv()*f).as_quat()
    r=Rot.from_quat(Q[:,2]);m=r.mean();Q[:,2]=Rot.from_rotvec((r.as_rotvec()-m.as_rotvec()*[0,.6,1])*[1,vira,vira]).as_quat()
    return cont(Q)
def postura(Q,tr,cb):
    # a media da inclinacao das costas e da cabeca vai para o valor pedido (graus, para a frente)
    Q=Q.copy();h=Rot.from_quat(Q[:,0]);s=h*Rot.from_quat(Q[:,1]);c=s*Rot.from_quat(Q[:,2])
    pit=lambda R:np.degrees(np.arcsin(-R.apply([0,0,1.])[:,1])).mean()
    s2=Rot.from_euler('x',tr-pit(s),degrees=True)*s;c2=Rot.from_euler('x',cb-pit(c),degrees=True)*c
    Q[:,1]=(h.inv()*s2).as_quat();Q[:,2]=(s2.inv()*c2).as_quat()
    y=np.arctan2(*(c.apply([0,0,1.])[:,[0,2]].T)).mean()
    Q[:,2]=(s2.inv()*Rot.from_rotvec([0,-y,0])*c2).as_quat();return cont(Q)
for a in ESC:
    nome,f=a.split('=')
    if nome.startswith('p'):
        S=parado(f+'.bvh')
        if S is not None: S=firma(postura(S,4,3));guarda(nome,S,pes(S),0,7.)
    else:
        c=converte(f+'.bvh');cor=nome.startswith('c');r=ciclo(c,2.5 if cor else .6);Q=centra(r['Q']);
        if '+' in nome: g=float(nome.split('+')[1]);Q0=Q;Q=alarga(Q,g);r['d']*=g;nome=nome.split('+')[0]
        Q=postura(Q,14 if cor else 9,5);y=pes(Q)
        if cor:
            yo=r['y']-r['y'].mean();ch=np.sort(y-yo);y=yo+np.quantile(ch,.9) # no ar os pes sobem
            y=np.maximum(y,pes(Q))
        guarda(nome,Q,y,r['d'],r['T'])
import json
b=json.dumps(clips,separators=(',',':')).encode();b+=b' '*((-len(b)-4)%4)
open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'gestos.bin'),'wb').write(len(b).to_bytes(4,'little')+b+b''.join(a.tobytes() for a in dados));print(clips,os.path.getsize(os.path.join(os.path.dirname(os.path.abspath(__file__)),'gestos.bin')))
