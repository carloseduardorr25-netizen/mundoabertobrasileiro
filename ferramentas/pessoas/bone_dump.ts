import { bone } from '../../src/player/bone';
import { Modelo } from '../../src/player/quadros';
const m=new Modelo(); bone(m,true);
console.log(JSON.stringify({p:m.p.map(v=>[v.x,v.y,v.z]),k:m.k,f:m.f.map(f=>f.i),u:m.f.map(f=>f.uv),g:m.f.map(f=>f.g)}));
