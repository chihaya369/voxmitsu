// 三方向の輪郭からボクセルを生成し、接続と投影を検査
"use strict";

// X to the right, Y away from viewer, Z up. A one-cell empty border prevents wraparound.
function build(maps,N,join,tune,feet=false,frontCost=1){
 const L=N+2,P=L*L,V=L*P,S=N*N,steps=[1,-1,L,-L,P,-P],a=new Uint8Array(V),seen=maps.map(()=>new Uint8Array(S)),idx=(x,y,z)=>x+1+(y+1)*L+(z+1)*P;
 function each(fn){for(let z=0;z<N;z++)for(let y=0;y<N;y++)for(let x=0;x<N;x++)fn(idx(x,y,z),x,y,z,(N-1-z)*N+x,(N-1-z)*N+y,(N-1-y)*N+x)}
 function put(i,f,r,t){a[i]=1;seen[0][f]=seen[1][r]=seen[2][t]=1}
 each((i,x,y,z,f,r,t)=>{if(maps[0][f]&&maps[1][r]&&maps[2][t])put(i,f,r,t)});
 if(tune){
 // Repair missing rays while charging for newly introduced silhouette pixels.
 for(let pass=0;pass<2;pass++)for(let k=0;k<3;k++)for(let j=0;j<S;j++){
 if(!maps[k][j]||seen[k][j])continue;
 let u=j%N,v=N-1-(j/N|0),best=pass?.05:1.1,arg=null;
 for(let l=0;l<N;l++){
 let x=k==1?l:u,y=k==0?l:k==1?u:v,z=k==2?l:v,i=idx(x,y,z),p=[(N-1-z)*N+x,(N-1-z)*N+y,(N-1-y)*N+x];
 let score=0;for(let d=0;d<3;d++)if(!seen[d][p[d]])score+=maps[d][p[d]]?1:(d===0?-frontCost:-1);
 if(score<0)continue;
 let adj=0;for(let b=0;b<6;b++)adj+=a[i+steps[b]];
 score+=.12*adj-.02*l/N;if(score>best){best=score;arg=[i,...p]}
 }if(arg)put(...arg)
 }}
 const q=new Int32Array(V),label=new Int32Array(V);
 function components(){label.fill(0);let count=0;
 for(let i=0;i<V;i++)if(a[i]&&!label[i]){count++;let h=0,t=1;q[0]=i;label[i]=count;while(h<t){let u=q[h++];for(let b=0;b<6;b++){let w=u+steps[b];if(a[w]&&!label[w]){label[w]=count;q[t++]=w}}}}
 return count}
 let initial=components(),added=0,fixed=0;
 if(initial>1&&join){
 // Simultaneous shortest paths, merging disjoint sets at the wavefront.
 let root=Int32Array.from({length:initial+1},(_,i)=>i),parent=new Int32Array(V),count=initial,h=0,t=0;
 function group(x){while(x!=root[x])x=root[x]=root[root[x]];return x}
 function bridge(u){while(!a[u]){a[u]=1;added++;u=parent[u]}}
 for(let i=0;i<V;i++)if(a[i])q[t++]=i;
 while(h<t&&count>1){let u=q[h++];for(let b=0;b<6;b++){let w=u+steps[b];
 if(!label[w]){if(w%L==0||w%L==L-1||w%P<L||w%P>=P-L||w<P||w>=V-P)continue;parent[w]=u;label[w]=label[u];q[t++]=w}
 else{let x=group(label[u]),y=group(label[w]);if(x!=y){bridge(u);bridge(w);root[y]=x;count--}}}}
 }
 // Pick low, wide landing areas within the overhead silhouette.
 let legs=0;
 if(feet&&initial){
 let low=new Int16Array(S).fill(N),floor=N;
 each((i,x,y,z)=>{if(a[i]){low[x+N*y]=Math.min(low[x+N*y],z);floor=Math.min(floor,z)}});
 let w=Math.max(2,Math.round(N*.055));
 for(let X of [.22,.78])for(let Y of [.22,.78]){
 let pick=1e9,xx=0,yy=0,h=0;
 for(let y=0;y<=N-w;y++)for(let x=0;x<=N-w;x++){
 let dist=Math.hypot(x+w/2-N*X,y+w/2-N*Y);if(dist>pick)continue;
 let z=N,c=0;for(let j=0;j<w;j++)for(let k=0;k<w;k++){let b=low[x+k+(y+j)*N];z=Math.min(b,z);if(b<N)c++}
 if(z==N)continue;
 let cost=dist+.32*(z-floor)+(w*w-c)*2;
 if(cost<pick){pick=cost;xx=x;yy=y;h=z}
 }
 for(let y=yy;y<yy+w;y++)for(let x=xx;x<xx+w;x++)for(let z=floor;z<=Math.min(N-1,h+1);z++){
 let i=idx(x,y,z);if(!a[i]){a[i]=1;legs++}
 }
 }}
 // Remove edge-only and corner-only contacts (including diagonal air pockets).
 let offsets=[0,1,L,L+1,P,P+1,P+L,P+L+1],ambiguous=0;
 function repair(doIt){
 let hits=0;
 function fill(i){hits++;if(doIt&&!a[i]){a[i]=1;fixed++}}
 function face(i,b,c){if(a[i]==a[i+b+c]&&a[i+b]==a[i+c]&&a[i]!=a[i+b])fill(a[i]?i+b:i)}
 for(let z=0;z<=N;z++)for(let y=0;y<=N;y++)for(let x=0;x<=N;x++){
 let i=x+y*L+z*P;face(i,1,L);face(i,1,P);face(i,L,P);
 let m=a[i]+2*a[i+1]+4*a[i+L]+8*a[i+L+1]+16*a[i+P]+32*a[i+P+1]+64*a[i+P+L]+128*a[i+P+L+1];
 if(m==129||m==66||m==36||m==24){let b=m==129?0:m==66?1:m==36?2:3;fill(i+offsets[b^1]);fill(i+offsets[b^3])}
 if(m==126||m==189||m==219||m==231){let b=m==126?0:m==189?1:m==219?2:3;let j=i+offsets[b];if(j%L>0&&j%L<=N&&j%P>=L&&j%P<P-L&&j>=P&&j<V-P)fill(j)}
 }return hits}
 if(join)for(let j=0;j<24&&repair(true);j++){}
 ambiguous=repair(false);
 const support=[],center=[0,0,0];const parts=components(),projs=maps.map(()=>new Uint32Array(S)),bbox=[N,N,N,-1,-1,-1],faces=[];
 let blocks=0,thin=0,down=0,base=0;
 each((i,x,y,z)=>{if(!a[i])return;blocks++;
 bbox[0]=Math.min(bbox[0],x);bbox[1]=Math.min(bbox[1],y);bbox[2]=Math.min(bbox[2],z);bbox[3]=Math.max(bbox[3],x);bbox[4]=Math.max(bbox[4],y);bbox[5]=Math.max(bbox[5],z)});
 let dim=[0,1,2].map(i=>bbox[i+3]-bbox[i]+1),max=Math.max(...dim);
 each((i,x,y,z,f,r,t)=>{if(!a[i])return;
 let rgb=[maps[1][r]||0x1b8b6bc,maps[0][f]||0x1b8b6bc,maps[2][t]||0x1b8b6bc];
 projs[0][f]=rgb[1];projs[1][r]=rgb[0];projs[2][t]=rgb[2];
 center[0]+=x+.5;center[1]+=y+.5;center[2]+=z+.5;if(z===bbox[2]){base++;support.push([x,y],[x+1,y],[x+1,y+1],[x,y+1])}else if(!a[i-P])down++;
 if((!a[i+1]&&!a[i-1])+(!a[i+L]&&!a[i-L])+(!a[i+P]&&!a[i-P])>=2)thin++;
 for(let d=0;d<6;d++)if(!a[i+steps[d]])faces.push([x-bbox[0],y-bbox[1],z-bbox[2],d,rgb[d>>1]&0xffffff])
 });
 let scores=projs.map((arr,k)=>{let u=0,m=0;for(let j=0;j<S;j++){if(arr[j]||maps[k][j])u++;if(arr[j]&&maps[k][j])m++}return u?100*m/u:0});
 return {grid:a,origin:bbox.slice(0,3),maps,margin:stability(support,center.map(x=>x/blocks)),legs,faces,blocks,projs,scores,dim,max,initial,parts,added,fixed,ambiguous,thin,down,base}
}
