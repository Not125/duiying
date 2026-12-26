export async function api(path:string,body?:unknown){
 const r=await fetch('/api/'+path,{method:body===undefined?'GET':'POST',headers:{'Content-Type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)})});
 const d=await r.json(); if(!r.ok) throw new Error(d.detail||'本地服务异常'); return d;
}
class Query implements PromiseLike<any>{
 private q:any; private singleRow=false;
 constructor(table:string){this.q={table,op:'select',filters:{}};}
 insert(data:any){this.q.op='insert';this.q.data=data;return this;}
 update(data:any){this.q.op='update';this.q.data=data;return this;}
 select(_fields:string){return this;}
 eq(k:string,v:any){this.q.filters[k]=v;return this;}
 order(_k:string,_opts:any){return this;}
 limit(n:number){this.q.limit=n;return this;}
 single(){this.singleRow=true;return this;}
 then<TResult1=any,TResult2=never>(ok?:((v:any)=>TResult1|PromiseLike<TResult1>)|null,fail?:((e:any)=>TResult2|PromiseLike<TResult2>)|null):PromiseLike<TResult1|TResult2>{return api('records',this.q).then(d=>({data:this.singleRow?d[0]:d,error:null}),error=>({data:null,error})).then(ok,fail);}
}
export const local={from:(table:string)=>new Query(table),functions:{invoke:async (_name:string,{body}:{body:any})=>{try{return {data:await api('reply',body),error:null};}catch(error){return {data:null,error};}}}};
