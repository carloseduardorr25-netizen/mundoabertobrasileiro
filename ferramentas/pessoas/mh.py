import gzip,json,numpy as np
A=__import__('os').environ.get('FONTES','fontes')+'/npm/ara3d-data/package/assets/'
T={'Uint32Array':np.uint32,'Float32Array':np.float32,'Int16Array':np.int16,'Uint16Array':np.uint16,'Uint8Array':np.uint8,'Int32Array':np.int32}
def pack(f):
    b=gzip.decompress(open(A+f,'rb').read()); n=int.from_bytes(b[4:8],'little'); h=json.loads(b[8:8+n].decode()); o=8+n; o+=(-o)%4
    r={a['name']:np.frombuffer(b,T[a['type']],a['length'],o+a['offset']) for a in h['arrays']}
    return h['meta'],r
T0=__import__('os').environ.get('FONTES','fontes')+'/makehuman/makehuman/data/targets/'
def alvo(n):
    i=[];d=[]
    for l in open(T0+n+'.target'):
        l=l.split('#')[0].split()
        if len(l)==4: i.append(int(l[0]));d.append([float(x) for x in l[1:]])
    return np.array(i,int),np.array(d,float).reshape(-1,3)
def corpo(mix):
    m,r=pack('base.pack'); v=r['positions'].reshape(-1,3).astype(float).copy()
    for n,w in mix.items():
        if abs(w)<1e-6: continue
        i,d=alvo(n); v[i]+=d*w
    return m,r,v
def veste(f,v):
    m,r=pack('proxies/'+f+'.pack'); s=np.array([abs(v[a][k]-v[b][k])/d for k,(a,b,d) in enumerate(m['scale'])])
    ref=r['refs'].reshape(-1,3); w=r['weights'].reshape(-1,3)
    p=(v[ref]*w[:,:,None]).sum(1)+r['offsets'].reshape(-1,3)*s
    return m,r,p,ref,w
def faces(r):
    s=r['faceSizes'] if 'faceSizes' in r else None
    fv=r['faceVerts'];fu=r['faceUVs']
    if s is None: return [(tuple(a),tuple(b)) for a,b in zip(fv.reshape(-1,4),fu.reshape(-1,4))]
    o=np.cumsum(np.r_[0,s]); return [(tuple(fv[o[i]:o[i+1]]),tuple(fu[o[i]:o[i+1]])) for i in range(len(s))]
