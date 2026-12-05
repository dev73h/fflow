import{spawn as Ve}from"node:child_process";import{webcrypto as at}from"node:crypto";var Q=new TextEncoder,Ze={appstream2:"appstream",cloudhsmv2:"cloudhsm",email:"ses",marketplace:"aws-marketplace",mobile:"AWSMobileHubService",pinpoint:"mobiletargeting",queue:"sqs","git-codecommit":"codecommit","mturk-requester-sandbox":"mturk-requester","personalize-runtime":"personalize"},et=new Set(["authorization","content-type","content-length","user-agent","presigned-expires","expect","x-amzn-trace-id","range","connection"]),L=class{constructor({accessKeyId:t,secretAccessKey:a,sessionToken:r,service:o,region:s,cache:n,retries:i,initRetryMs:u}){if(t==null)throw new TypeError("accessKeyId is a required option");if(a==null)throw new TypeError("secretAccessKey is a required option");this.accessKeyId=t,this.secretAccessKey=a,this.sessionToken=r,this.service=o,this.region=s,this.cache=n||new Map,this.retries=i??10,this.initRetryMs=u||50}async sign(t,a){if(t instanceof Request){let{method:s,url:n,headers:i,body:u}=t;a=Object.assign({method:s,url:n,headers:i},a),a.body==null&&i.has("Content-Type")&&(a.body=u!=null&&i.has("X-Amz-Content-Sha256")?u:await t.clone().arrayBuffer()),t=n}let r=new Z(Object.assign({url:t.toString()},a,this,a&&a.aws)),o=Object.assign({},a,await r.sign());delete o.aws;try{return new Request(o.url.toString(),o)}catch(s){if(s instanceof TypeError)return new Request(o.url.toString(),Object.assign({duplex:"half"},o));throw s}}async fetch(t,a){for(let r=0;r<=this.retries;r++){let o=fetch(await this.sign(t,a));if(r===this.retries)return o;let s=await o;if(s.status<500&&s.status!==429)return s;await new Promise(n=>setTimeout(n,Math.random()*this.initRetryMs*Math.pow(2,r)))}throw new Error("An unknown error occurred, ensure retries is not negative")}},Z=class{constructor({method:t,url:a,headers:r,body:o,accessKeyId:s,secretAccessKey:n,sessionToken:i,service:u,region:l,cache:m,datetime:_,signQuery:c,appendSessionToken:p,allHeaders:d,singleEncode:f}){if(a==null)throw new TypeError("url is a required option");if(s==null)throw new TypeError("accessKeyId is a required option");if(n==null)throw new TypeError("secretAccessKey is a required option");this.method=t||(o?"POST":"GET"),this.url=new URL(a),this.headers=new Headers(r||{}),this.body=o,this.accessKeyId=s,this.secretAccessKey=n,this.sessionToken=i;let v,h;(!u||!l)&&([v,h]=tt(this.url,this.headers)),this.service=u||v||"",this.region=l||h||"us-east-1",this.cache=m||new Map,this.datetime=_||new Date().toISOString().replace(/[:-]|\.\d{3}/g,""),this.signQuery=c,this.appendSessionToken=p||this.service==="iotdevicegateway",this.headers.delete("Host"),this.service==="s3"&&!this.signQuery&&!this.headers.has("X-Amz-Content-Sha256")&&this.headers.set("X-Amz-Content-Sha256","UNSIGNED-PAYLOAD");let S=this.signQuery?this.url.searchParams:this.headers;if(S.set("X-Amz-Date",this.datetime),this.sessionToken&&!this.appendSessionToken&&S.set("X-Amz-Security-Token",this.sessionToken),this.signableHeaders=["host",...this.headers.keys()].filter(g=>d||!et.has(g)).sort(),this.signedHeaders=this.signableHeaders.join(";"),this.canonicalHeaders=this.signableHeaders.map(g=>g+":"+(g==="host"?this.url.host:(this.headers.get(g)||"").replace(/\s+/g," "))).join(`
`),this.credentialString=[this.datetime.slice(0,8),this.region,this.service,"aws4_request"].join("/"),this.signQuery&&(this.service==="s3"&&!S.has("X-Amz-Expires")&&S.set("X-Amz-Expires","86400"),S.set("X-Amz-Algorithm","AWS4-HMAC-SHA256"),S.set("X-Amz-Credential",this.accessKeyId+"/"+this.credentialString),S.set("X-Amz-SignedHeaders",this.signedHeaders)),this.service==="s3")try{this.encodedPath=decodeURIComponent(this.url.pathname.replace(/\+/g," "))}catch{this.encodedPath=this.url.pathname}else this.encodedPath=this.url.pathname.replace(/\/+/g,"/");f||(this.encodedPath=encodeURIComponent(this.encodedPath).replace(/%2F/g,"/")),this.encodedPath=le(this.encodedPath);let T=new Set;this.encodedSearch=[...this.url.searchParams].filter(([g])=>{if(!g)return!1;if(this.service==="s3"){if(T.has(g))return!1;T.add(g)}return!0}).map(g=>g.map(E=>le(encodeURIComponent(E)))).sort(([g,E],[b,O])=>g<b?-1:g>b?1:E<O?-1:E>O?1:0).map(g=>g.join("=")).join("&")}async sign(){return this.signQuery?(this.url.searchParams.set("X-Amz-Signature",await this.signature()),this.sessionToken&&this.appendSessionToken&&this.url.searchParams.set("X-Amz-Security-Token",this.sessionToken)):this.headers.set("Authorization",await this.authHeader()),{method:this.method,url:this.url,headers:this.headers,body:this.body}}async authHeader(){return["AWS4-HMAC-SHA256 Credential="+this.accessKeyId+"/"+this.credentialString,"SignedHeaders="+this.signedHeaders,"Signature="+await this.signature()].join(", ")}async signature(){let t=this.datetime.slice(0,8),a=[this.secretAccessKey,t,this.region,this.service].join(),r=this.cache.get(a);if(!r){let o=await U("AWS4"+this.secretAccessKey,t),s=await U(o,this.region),n=await U(s,this.service);r=await U(n,"aws4_request"),this.cache.set(a,r)}return X(await U(r,await this.stringToSign()))}async stringToSign(){return["AWS4-HMAC-SHA256",this.datetime,this.credentialString,X(await ie(await this.canonicalString()))].join(`
`)}async canonicalString(){return[this.method.toUpperCase(),this.encodedPath,this.encodedSearch,this.canonicalHeaders+`
`,this.signedHeaders,await this.hexBodyHash()].join(`
`)}async hexBodyHash(){let t=this.headers.get("X-Amz-Content-Sha256")||(this.service==="s3"&&this.signQuery?"UNSIGNED-PAYLOAD":null);if(t==null){if(this.body&&typeof this.body!="string"&&!("byteLength"in this.body))throw new Error("body must be a string, ArrayBuffer or ArrayBufferView, unless you include the X-Amz-Content-Sha256 header");t=X(await ie(this.body||""))}return t}};async function U(e,t){let a=await crypto.subtle.importKey("raw",typeof e=="string"?Q.encode(e):e,{name:"HMAC",hash:{name:"SHA-256"}},!1,["sign"]);return crypto.subtle.sign("HMAC",a,Q.encode(t))}async function ie(e){return crypto.subtle.digest("SHA-256",typeof e=="string"?Q.encode(e):e)}var ce=["0","1","2","3","4","5","6","7","8","9","a","b","c","d","e","f"];function X(e){let t=new Uint8Array(e),a="";for(let r=0;r<t.length;r++){let o=t[r];a+=ce[o>>>4&15],a+=ce[o&15]}return a}function le(e){return e.replace(/[!'()*]/g,t=>"%"+t.charCodeAt(0).toString(16).toUpperCase())}function tt(e,t){let{hostname:a,pathname:r}=e;if(a.endsWith(".on.aws")){let i=a.match(/^[^.]{1,63}\.lambda-url\.([^.]{1,63})\.on\.aws$/);return i!=null?["lambda",i[1]||""]:["",""]}if(a.endsWith(".r2.cloudflarestorage.com"))return["s3","auto"];if(a.endsWith(".backblazeb2.com")){let i=a.match(/^(?:[^.]{1,63}\.)?s3\.([^.]{1,63})\.backblazeb2\.com$/);return i!=null?["s3",i[1]||""]:["",""]}let o=a.replace("dualstack.","").match(/([^.]{1,63})\.(?:([^.]{0,63})\.)?amazonaws\.com(?:\.cn)?$/),s=o&&o[1]||"",n=o&&o[2];if(n==="us-gov")n="us-gov-west-1";else if(n==="s3"||n==="s3-accelerate")n="us-east-1",s="s3";else if(s==="iot")a.startsWith("iot.")?s="execute-api":a.startsWith("data.jobs.iot.")?s="iot-jobs-data":s=r==="/mqtt"?"iotdevicegateway":"iotdata";else if(s==="autoscaling"){let i=(t.get("X-Amz-Target")||"").split(".")[0];i==="AnyScaleFrontendService"?s="application-autoscaling":i==="AnyScaleScalingPlannerFrontendService"&&(s="autoscaling-plans")}else n==null&&s.startsWith("s3-")?(n=s.slice(3).replace(/^fips-|^external-1/,""),s="s3"):s.endsWith("-fips")?s=s.slice(0,-5):n&&/-\d$/.test(s)&&!/-\d$/.test(n)&&([s,n]=[n,s]);return[Ze[s]||s,n||""]}globalThis.crypto||(globalThis.crypto=at);var w=process.env,y=(...e)=>console.log(new Date().toISOString(),"[worker]",...e),z=e=>new Promise(t=>setTimeout(t,e)),I=()=>new Date().toISOString();async function de(){let e=w.SSM_PREFIX;if(!e)return;let t="http://169.254.169.254/latest",r={"X-aws-ec2-metadata-token":await(await fetch(`${t}/api/token`,{method:"PUT",headers:{"X-aws-ec2-metadata-token-ttl-seconds":"300"}})).text()},o=(await(await fetch(`${t}/meta-data/iam/security-credentials/`,{headers:r})).text()).trim(),s=await(await fetch(`${t}/meta-data/iam/security-credentials/${o}`,{headers:r})).json(),n=w.AWS_REGION||"us-east-2",i=new L({accessKeyId:s.AccessKeyId,secretAccessKey:s.SecretAccessKey,sessionToken:s.Token,service:"ssm",region:n}),u;do{let l=await i.fetch(`https://ssm.${n}.amazonaws.com/`,{method:"POST",headers:{"Content-Type":"application/x-amz-json-1.1","X-Amz-Target":"AmazonSSM.GetParametersByPath"},body:JSON.stringify({Path:e,WithDecryption:!0,NextToken:u})});if(!l.ok)throw new Error(`SSM ${l.status}: ${await l.text()}`);let m=await l.json();for(let _ of m.Parameters??[])w[_.Name.split("/").pop()]??=_.Value;u=m.NextToken}while(u)}async function A(e,{method:t="GET",body:a,prefer:r="return=representation"}={}){let o=await fetch(`${w.SUPABASE_URL}/rest/v1/${e}`,{method:t,headers:{apikey:w.SUPABASE_SERVICE_ROLE_KEY,Authorization:`Bearer ${w.SUPABASE_SERVICE_ROLE_KEY}`,"Content-Type":"application/json",Prefer:r},body:a?JSON.stringify(a):void 0});if(!o.ok)throw new Error(`Supabase ${t} ${e.split("?")[0]}: ${o.status} ${(await o.text()).slice(0,300)}`);let s=await o.text();return s?JSON.parse(s):null}var R=async(e,t)=>(await A(`${e}?id=eq.${t}&select=*`))?.[0]??null,x=(e,t,a)=>A(`${e}?id=eq.${t}`,{method:"PATCH",body:{...a,...e==="jobs"?{}:{updated_at:I()}}}),P=(e,t)=>A(e,{method:"POST",body:t});async function N(e){let t=await R("jobs",e);return!t||t.status==="canceled"}var me;function ue(){return me??=new L({accessKeyId:w.R2_ACCESS_KEY_ID,secretAccessKey:w.R2_SECRET_ACCESS_KEY,service:"s3",region:"auto"}),me}var pe=()=>`https://${w.R2_ACCOUNT_ID}.r2.cloudflarestorage.com/${w.R2_BUCKET}`;async function D(e,t,a){let r=await ue().fetch(`${pe()}/${e}`,{method:"PUT",body:t,headers:{"Content-Type":a}});if(!r.ok)throw new Error(`R2 PUT ${e}: ${r.status} ${await r.text()}`)}var $=class extends Error{constructor(){super("cancelado")}};async function fe(e,t){let{createWriteStream:a}=await import("node:fs"),{Readable:r}=await import("node:stream"),{pipeline:o}=await import("node:stream/promises"),s=await ue().fetch(`${pe()}/${e}`);if(!s.ok)throw new Error(`R2 GET ${e}: ${s.status}`);await o(r.fromWeb(s.body),a(t))}import{readFile as st,writeFile as rt,rm as ge}from"node:fs/promises";import{spawn as ot}from"node:child_process";function he(e,t){return new Promise((a,r)=>{let o=ot(e,t,{stdio:["ignore","ignore","pipe"]}),s="";o.stderr.on("data",n=>s=(s+n).slice(-4e3)),o.on("error",r),o.on("close",n=>n===0?a():r(new Error(`${e} saiu com ${n}: ${s}`)))})}var ee=w.FONT_FILE||"/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf";async function we(e,{setStatus:t}){let a=`/tmp/${e.id}.mp4`,r=`/tmp/${e.id}.txt`,o=new Date().toLocaleString("pt-BR",{timeZone:"America/Sao_Paulo"});await rt(r,`Gerado na VM
${o}`);let s=[`drawtext=fontfile=${ee}:text='TESTE OK':fontcolor=white:fontsize=110:x=(w-text_w)/2:y=h*0.30`,`drawtext=fontfile=${ee}:textfile=${r}:fontcolor=0xd4d4d4:fontsize=54:line_spacing=18:x=(w-text_w)/2:y=h*0.45`,`drawtext=fontfile=${ee}:text='%{eif\\:10-t\\:d}':fontcolor=0x84CC16:fontsize=220:x=(w-text_w)/2:y=h*0.62`].join(",");await he("ffmpeg",["-y","-f","lavfi","-i","color=c=0x111111:s=1080x1920:d=10:r=30","-f","lavfi","-i","anullsrc=r=44100:cl=stereo","-vf",s,"-t","10","-c:v","libx264","-preset","veryfast","-pix_fmt","yuv420p","-c:a","aac","-shortest","-movflags","+faststart",a]),await ge(r,{force:!0}),await t("uploading");let n=`jobs/${e.id}.mp4`;return await D(n,await st(a),"video/mp4"),await ge(a,{force:!0}),{output_key:n}}var nt=()=>w.OPENROUTER_MODEL_FAST||"deepseek/deepseek-v4-flash",it=()=>w.OPENROUTER_MODEL_WRITER||"google/gemini-2.5-flash",_e=()=>w.GEMINI_MODEL||"gemini-flash-latest";function te(e){if(!e)throw new Error("resposta vazia da IA");let t=e.replace(/^```(?:json)?\s*/i,"").replace(/```\s*$/i,"").trim();try{return JSON.parse(t)}catch{let a=t.indexOf("{"),r=t.lastIndexOf("}");if(a>=0&&r>a)return JSON.parse(t.slice(a,r+1));throw new Error(`JSON inv\xE1lido da IA: ${t.slice(0,200)}`)}}async function ae(e,t,a=3){let r;for(let o=0;o<a;o++)try{return await e()}catch(s){r=s,y(`${t} falhou (tentativa ${o+1}):`,s.message.slice(0,200)),await z(2e3*(o+1))}throw r}async function C({system:e,user:t,model:a,writer:r=!1,temperature:o=.4}){let s=a||(r?it():nt());return ae(async()=>{let n=await fetch("https://openrouter.ai/api/v1/chat/completions",{method:"POST",headers:{Authorization:`Bearer ${w.OPENROUTER_API_KEY}`,"Content-Type":"application/json","X-Title":"fflow"},body:JSON.stringify({model:s,temperature:o,response_format:{type:"json_object"},messages:[{role:"system",content:e},{role:"user",content:t}]})});if(!n.ok)throw new Error(`OpenRouter ${s}: ${n.status} ${(await n.text()).slice(0,300)}`);let i=await n.json();return te(i.choices?.[0]?.message?.content)},`OpenRouter ${s}`)}async function J(e,{model:t,mediaResolution:a,temperature:r=.3,tries:o=3,label:s="Gemini"}={}){let n=t||_e();return ae(async()=>{let i=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${n}:generateContent`,{method:"POST",headers:{"x-goog-api-key":w.GEMINI_API_KEY,"Content-Type":"application/json"},body:JSON.stringify({contents:[{parts:e}],generationConfig:{responseMimeType:"application/json",temperature:r,...a?{mediaResolution:a}:{}}}),signal:AbortSignal.timeout(9e5)});if(!i.ok)throw new Error(`${s} ${n}: ${i.status} ${(await i.text()).slice(0,400)}`);let u=await i.json(),l=u.candidates?.[0]?.content?.parts?.map(m=>m.text??"").join("");if(!l)throw new Error(`${s}: resposta vazia (${u.candidates?.[0]?.finishReason??u.promptFeedback?.blockReason??"?"})`);return{json:te(l),usage:u.usageMetadata??{}}},s,o)}async function ye(e,t,a){let{stat:r}=await import("node:fs/promises"),{createReadStream:o}=await import("node:fs"),{Readable:s}=await import("node:stream"),n=(await r(e)).size,i=await fetch("https://generativelanguage.googleapis.com/upload/v1beta/files",{method:"POST",headers:{"x-goog-api-key":w.GEMINI_API_KEY,"X-Goog-Upload-Protocol":"resumable","X-Goog-Upload-Command":"start","X-Goog-Upload-Header-Content-Length":String(n),"X-Goog-Upload-Header-Content-Type":t,"Content-Type":"application/json"},body:JSON.stringify({file:{display_name:a}})}),u=i.headers.get("x-goog-upload-url");if(!i.ok||!u)throw new Error(`Gemini upload start: ${i.status} ${(await i.text()).slice(0,300)}`);let l=await fetch(u,{method:"POST",headers:{"Content-Length":String(n),"X-Goog-Upload-Offset":"0","X-Goog-Upload-Command":"upload, finalize"},body:s.toWeb(o(e)),duplex:"half"});if(!l.ok)throw new Error(`Gemini upload: ${l.status} ${(await l.text()).slice(0,300)}`);let m=(await l.json()).file;for(let _=0;_<360&&m.state==="PROCESSING";_++){await z(5e3);let c=await fetch(`https://generativelanguage.googleapis.com/v1beta/${m.name}`,{headers:{"x-goog-api-key":w.GEMINI_API_KEY}});c.ok&&(m=await c.json())}if(m.state!=="ACTIVE")throw new Error(`Gemini n\xE3o processou o v\xEDdeo (estado ${m.state})`);return m}async function ve(e){await fetch(`https://generativelanguage.googleapis.com/v1beta/${e}`,{method:"DELETE",headers:{"x-goog-api-key":w.GEMINI_API_KEY}}).catch(()=>{})}async function be(e,t){return ae(async()=>{let a=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${_e()}:generateContent`,{method:"POST",headers:{"x-goog-api-key":w.GEMINI_API_KEY,"Content-Type":"application/json"},body:JSON.stringify({contents:[{parts:[{file_data:{file_uri:e}},{text:t}]}],generationConfig:{responseMimeType:"application/json",mediaResolution:"MEDIA_RESOLUTION_LOW"}})});if(!a.ok)throw new Error(`Gemini: ${a.status} ${(await a.text()).slice(0,300)}`);let o=(await a.json()).candidates?.[0]?.content?.parts?.map(s=>s.text??"").join("");return te(o)},"Gemini v\xEDdeo",2)}var q=e=>{try{return new URL(e).hostname.replace(/^www\./,"")}catch{return""}},Se=(e,t)=>{let a=q(e);return t.some(r=>{let o=r.trim().replace(/^https?:\/\//,"").replace(/^www\./,"").replace(/\/.*$/,"");return o&&(a===o||a.endsWith(`.${o}`))})};async function oe(e,{news:t=!1,days:a=7,maxResults:r=5}={}){let o=await fetch("https://api.tavily.com/search",{method:"POST",headers:{Authorization:`Bearer ${w.TAVILY_API_KEY}`,"Content-Type":"application/json"},body:JSON.stringify({query:e,search_depth:"basic",topic:t?"news":"general",...t?{days:a}:{},max_results:r,include_raw_content:!0,include_images:!0,include_answer:!1})});if(!o.ok)throw new Error(`Tavily: ${o.status} ${(await o.text()).slice(0,200)}`);let s=await o.json();return{results:(s.results??[]).map(n=>({url:n.url,title:n.title,outlet:q(n.url),published_at:n.published_date??null,snippet:n.content??"",content:(n.raw_content||n.content||"").slice(0,7e3),score:n.score??0})),images:s.images??[]}}async function $e(e,t,{news:a,limit:r=12}){let o=new Set,s=[],n=[];for(let l of e)try{let{results:m,images:_}=await oe(l.q??l,{news:a});n.push(..._.map(c=>typeof c=="string"?c:c.url).filter(Boolean));for(let c of m)o.has(c.url)||Se(c.url,t.blocked_sources??[])||!c.content||c.content.length<400||(o.add(c.url),s.push({...c,preferred:Se(c.url,t.preferred_sources??[])}))}catch(m){y("busca falhou:",l.q??l,m.message)}s.sort((l,m)=>Number(m.preferred)-Number(l.preferred)||m.score-l.score);let i={};return{articles:s.filter(l=>(i[l.outlet]=(i[l.outlet]??0)+1)<=3).slice(0,r),images:[...new Set(n)].slice(0,30)}}var ct=(e="")=>{let t=e.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);return t?Number(t[1]??0)*3600+Number(t[2]??0)*60+Number(t[3]??0):0};async function K(e,{recentDays:t,maxDurationMin:a=45,order:r="relevance",lang:o="pt"}={}){let s=new URLSearchParams({part:"snippet",type:"video",q:e,maxResults:"10",order:r,relevanceLanguage:o,key:w.GEMINI_API_KEY});t&&s.set("publishedAfter",new Date(Date.now()-t*864e5).toISOString());let n=await fetch(`https://www.googleapis.com/youtube/v3/search?${s}`);if(!n.ok)throw new Error(`YouTube search: ${n.status} ${(await n.text()).slice(0,200)}`);let u=((await n.json()).items??[]).map(m=>m.id.videoId).filter(Boolean);if(!u.length)return[];let l=await fetch(`https://www.googleapis.com/youtube/v3/videos?part=statistics,contentDetails,snippet&id=${u.join(",")}&key=${w.GEMINI_API_KEY}`);if(!l.ok)throw new Error(`YouTube videos: ${l.status}`);return((await l.json()).items??[]).map(m=>({id:m.id,url:`https://www.youtube.com/watch?v=${m.id}`,title:m.snippet.title,channel:m.snippet.channelTitle,published_at:m.snippet.publishedAt,views:Number(m.statistics?.viewCount??0),duration_s:ct(m.contentDetails?.duration)})).filter(m=>m.duration_s>=60&&m.duration_s<=a*60)}async function xe(e,t=20){let a=new URLSearchParams({part:"snippet",videoId:e,maxResults:String(t),order:"relevance",textFormat:"plainText",key:w.GEMINI_API_KEY}),r=await fetch(`https://www.googleapis.com/youtube/v3/commentThreads?${a}`);return r.ok?((await r.json()).items??[]).map(o=>({text:o.snippet.topLevelComment.snippet.textDisplay.slice(0,300),likes:o.snippet.topLevelComment.snippet.likeCount})):[]}var Ee={noticias:{label:"Not\xEDcias / atualidades",news:!0,recentDays:7,structure:"gancho com o fato mais forte \u2192 contexto r\xE1pido \u2192 o que aconteceu (fatos confirmados) \u2192 como cada lado/ve\xEDculo est\xE1 contando \u2192 o que ningu\xE9m est\xE1 dizendo (\xE2ngulo pr\xF3prio) \u2192 o que pode acontecer agora \u2192 fechamento",rules:["Use apenas fatos confirmados por pelo menos 2 fontes independentes; o que s\xF3 uma fonte diz deve ser dito como 'segundo [ve\xEDculo]'.","Priorize not\xEDcias dos \xFAltimos dias; deixe claro quando algo \xE9 antigo ou contexto.","Compare como ve\xEDculos de pa\xEDses/linhas editoriais diferentes cobrem o mesmo fato e aponte contradi\xE7\xF5es.","Nunca invente n\xFAmeros, datas, nomes ou falas. Na d\xFAvida, n\xE3o afirme.","Separe fato de an\xE1lise: an\xE1lise sempre sinalizada ('isso pode indicar', 'a leitura de especialistas \xE9').","Cite a fonte na narra\xE7\xE3o quando o dado for forte ou pol\xEAmico."]},explicativo:{label:"Explicativo / educacional",news:!1,structure:"pergunta-gancho \u2192 por que isso importa \u2192 explica\xE7\xE3o em camadas (do simples ao profundo) \u2192 exemplos concretos e analogias \u2192 erro comum / mito \u2192 resumo memor\xE1vel \u2192 fechamento",rules:["Toda afirma\xE7\xE3o t\xE9cnica precisa estar apoiada nas fontes pesquisadas.","Explique como para um p\xFAblico leigo e curioso: analogias do dia a dia, sem jarg\xE3o sem explica\xE7\xE3o.","Traga pelo menos um mito ou erro comum e corrija com base nas fontes.","Prefira fontes de refer\xEAncia (universidades, \xF3rg\xE3os oficiais, publica\xE7\xF5es especializadas)."]},analise:{label:"An\xE1lise / opini\xE3o (esportes, mercado, cultura)",news:!0,recentDays:14,structure:"gancho com a tese \u2192 contexto e n\xFAmeros \u2192 o que a maioria est\xE1 dizendo \u2192 contraponto com dados \u2192 a tese do canal defendida com evid\xEAncias \u2192 o que observar daqui pra frente \u2192 fechamento",rules:["Opini\xE3o sempre apoiada em dados e fatos das fontes; deixe claro o que \xE9 opini\xE3o.","Apresente o argumento mais forte do lado contr\xE1rio antes de defender a tese.","N\xFAmeros (estat\xEDsticas, valores, placares) s\xF3 se estiverem nas fontes."]},narrativa:{label:"Narrativa / hist\xF3rias (terror, mist\xE9rio, casos)",news:!1,structure:"abertura imersiva no meio da a\xE7\xE3o \u2192 apresenta\xE7\xE3o do cen\xE1rio e personagens \u2192 escalada de tens\xE3o \u2192 reviravolta \u2192 cl\xEDmax \u2192 desfecho que fica na cabe\xE7a",rules:["O roteiro \xE9 100% original: a pesquisa serve s\xF3 para inspira\xE7\xE3o, ambienta\xE7\xE3o e detalhes veross\xEDmeis.","N\xE3o copie enredos, nomes ou falas de hist\xF3rias existentes.","Se for baseado em caso real, separe claramente o que \xE9 registrado do que \xE9 dramatiza\xE7\xE3o.","Escreva para ser ouvido: frases curtas, ritmo, suspense, descri\xE7\xF5es sensoriais."]},lista:{label:"Lista / curiosidades / top N",news:!1,structure:"gancho com o item mais surpreendente (sem revelar tudo) \u2192 itens em ordem crescente de impacto \u2192 o melhor por \xFAltimo \u2192 fechamento",rules:["Cada item precisa de pelo menos uma fonte que confirme a curiosidade.","Evite itens \xF3bvios ou repetidos em outros v\xEDdeos; traga o detalhe que surpreende."]},tutorial:{label:"Tutorial / receita / passo a passo",news:!1,structure:"resultado final primeiro (o que a pessoa vai conseguir) \u2192 o que precisa \u2192 passo a passo numerado \u2192 erros comuns e dicas \u2192 fechamento",rules:["Passos na ordem correta, com quantidades/medidas quando houver, confirmadas nas fontes.","Avise sobre riscos e cuidados quando existirem."]}},M=e=>Ee[e.content_type]??Ee.explicativo,W=e=>{let t=M(e);return[`Canal: ${e.name}`,`Nicho: ${e.niche||"(geral)"}`,e.description?`O que o canal quer: ${e.description}`:"",`Tipo de conte\xFAdo: ${t.label}`,`Tom de voz: ${e.tone||"envolvente, claro e direto"}`,"Idioma do v\xEDdeo: portugu\xEAs do Brasil",`Regras do tipo:
- ${t.rules.join(`
- `)}`,e.rules?`Regras extras do canal:
${e.rules}`:"",e.skill_md?`SKILL DO CANAL (manual aprendido dos v\xEDdeos de inspira\xE7\xE3o \u2014 tem prioridade sobre as regras gen\xE9ricas do tipo; siga \xE0 risca):
${e.skill_md.slice(0,12e3)}`:""].filter(Boolean).join(`
`)};function Ae(e,t,a){let r=M(e);return{system:"Voc\xEA \xE9 um produtor de pesquisa de um canal de v\xEDdeos. Planeja buscas que cobrem o tema por v\xE1rios \xE2ngulos e fontes. Responda s\xF3 JSON.",user:`${W(e)}

Tema do v\xEDdeo: ${t}
${a?`Pedido de ajuste do editor (considere na pesquisa): ${a}
`:""}
Crie as buscas:
- "web": 5 a 7 buscas para a web. Cubra \xE2ngulos diferentes (fatos, contexto/hist\xF3rico, dados, opini\xF5es divergentes, desdobramentos). ${r.news?"Como \xE9 not\xEDcia/atualidade, inclua buscas em ingl\xEAs e em outros idiomas relevantes ao tema para pegar ve\xEDculos internacionais.":"Inclua pelo menos 1 busca em ingl\xEAs para fontes de refer\xEAncia."}
- "youtube": 2 buscas para encontrar os v\xEDdeos mais relevantes sobre o tema no YouTube (em portugu\xEAs e ingl\xEAs).

JSON: {"web": [{"q": "..."}], "youtube": ["..."]}`}}function Te(e){return`Voc\xEA est\xE1 analisando um v\xEDdeo do YouTube sobre o tema "${e}" para um produtor que vai fazer um v\xEDdeo pr\xF3prio sobre o mesmo assunto.
Responda em portugu\xEAs, s\xF3 JSON:
{
 "resumo": "o que o v\xEDdeo diz, em 3-5 frases",
 "lado_abordado": "qual a posi\xE7\xE3o, vi\xE9s ou recorte do v\xEDdeo",
 "argumentos": ["principais afirma\xE7\xF5es/argumentos, com n\xFAmeros se houver"],
 "omissoes": ["o que o v\xEDdeo N\xC3O cobriu, simplificou demais ou pode estar errado"],
 "ganchos": ["como o v\xEDdeo prende a aten\xE7\xE3o (abertura, perguntas, ritmo)"],
 "formato": "estilo visual e de narra\xE7\xE3o"
}`}function Oe(e,t,a,r,o){let s=a.map((i,u)=>`[A${u+1}] ${i.title} \u2014 ${i.outlet}${i.published_at?` (${i.published_at})`:""}
URL: ${i.url}
${i.content}`).join(`

---

`),n=r.map((i,u)=>`[V${u+1}] "${i.title}" \u2014 canal ${i.channel}, ${i.views.toLocaleString("pt-BR")} views
URL: ${i.url}
An\xE1lise: ${JSON.stringify(i.analysis)}
Coment\xE1rios mais relevantes: ${i.comments.slice(0,12).map(l=>l.text).join(" | ")}`).join(`

`);return{system:"Voc\xEA \xE9 um editor-chefe de pesquisa rigoroso. Cruza fontes, separa fato de opini\xE3o, encontra contradi\xE7\xF5es e lacunas. Nunca inventa nada que n\xE3o esteja nas fontes. Responda s\xF3 JSON.",user:`${W(e)}

Tema: ${t}
${o?`Pedido de ajuste do editor: ${o}
`:""}
FONTES DA WEB:
${s||"(nenhuma)"}

V\xCDDEOS DE REFER\xCANCIA NO YOUTUBE:
${n||"(nenhum)"}

Monte o dossi\xEA. Use as URLs exatamente como aparecem acima.
JSON:
{
 "resumo": "o tema em 3 frases",
 "fatos": [{"fato": "...", "fontes": ["url", "url"], "confirmado": true}],
 "angulos_existentes": [{"quem": "ve\xEDculo ou canal", "angulo": "como est\xE1 contando", "url": "..."}],
 "contradicoes": [{"ponto": "...", "versoes": ["fonte X diz...", "fonte Y diz..."]}],
 "o_que_o_publico_pergunta": ["d\xFAvidas e opini\xF5es dos coment\xE1rios"],
 "lacunas": ["o que ningu\xE9m est\xE1 explicando bem"],
 "angulo_proposto": "o \xE2ngulo diferente que o NOSSO v\xEDdeo vai ter e por que \xE9 mais interessante",
 "titulos": ["5 op\xE7\xF5es de t\xEDtulo chamativas e honestas, sem clickbait mentiroso"]
}
"confirmado" = true s\xF3 se 2+ fontes independentes dizem o mesmo.`}}function ke(e,t,a,r){let o=M(e),s=e.target_minutes||10,n=Number(e.library?.roteiro?.narracao?.palavras_por_minuto)||150,i=Math.round(s*n),u=e.library?.roteiro;return{system:"Voc\xEA \xE9 um roteirista profissional de YouTube que escreve narra\xE7\xE3o para ser OUVIDA (voz em off). Texto natural, ritmo bom, sem enrola\xE7\xE3o. Segue as regras do canal \xE0 risca e s\xF3 usa fatos do dossi\xEA. Responda s\xF3 JSON.",user:`${W(e)}

Tema: ${t}
Dura\xE7\xE3o-alvo: ${s} minutos (~${i} palavras de narra\xE7\xE3o no total, somando todas as cenas).
Estrutura: ${u?.estrutura?.length?`a do canal (skill) \u2014 ${u.estrutura.map(l=>`${l.parte} ~${l.duracao_pct}%`).join(" \u2192 ")}`:o.structure}
${u?`Aplique as t\xE9cnicas de reten\xE7\xE3o da skill: f\xF3rmula da intro, ganchos na frequ\xEAncia indicada, loops de curiosidade abertos e fechados, potes de ouro at\xE9 a grande recompensa, chamadas nos momentos indicados.
`:""}
${r?`Pedido de ajuste do editor (prioridade m\xE1xima): ${r}
`:""}
DOSSI\xCA:
${JSON.stringify(a)}

Escreva o roteiro dividido em cenas${u?' (o "visual" de cada cena deve seguir os tipos de cena, ritmo de cortes, c\xE2mera e transi\xE7\xF5es da skill)':" de 15 a 40 segundos"}. Para cada cena diga quais materiais visuais ela precisa:
- "manchete": print da manchete de uma mat\xE9ria (informe a URL da mat\xE9ria em "url")
- "imagem": foto/ilustra\xE7\xE3o (descreva o que mostrar em "descricao"; se for de uma mat\xE9ria espec\xEDfica, informe "url")
- "grafico": gr\xE1fico/n\xFAmero na tela (descreva os dados)

JSON:
{
 "titulo": "melhor t\xEDtulo",
 "titulos_alternativos": ["...", "..."],
 "gancho": "primeira frase do v\xEDdeo (os 5 primeiros segundos)",
 "cenas": [
  {
   "n": 1,
   "narracao": "texto exato que ser\xE1 narrado",
   "duracao_s": 25,
   "visual": "o que aparece na tela",
   "fontes": ["url usada nesta cena"],
   "materiais": [{"tipo": "manchete|imagem|grafico", "descricao": "...", "url": "opcional"}]
  }
 ],
 "descricao_youtube": "descri\xE7\xE3o com resumo e lista de fontes",
 "tags": ["..."],
 "aviso_editor": "pontos que o editor deve conferir antes de aprovar (ex.: dado que s\xF3 1 fonte confirmou)"
}`}}function Re(e,t,a,r){return{system:"Voc\xEA \xE9 o editor de pauta de um canal de v\xEDdeos. Escolhe temas com potencial de audi\xEAncia e que o canal consegue cobrir bem. Responda s\xF3 JSON.",user:`${W(e)}

O QUE EST\xC1 EM ALTA NA WEB:
${t.map(o=>`- ${o.title} (${o.outlet}) ${o.url}`).join(`
`)||"(nada)"}

V\xCDDEOS EM ALTA NO YOUTUBE (\xFAltimos dias):
${a.map(o=>`- "${o.title}" \u2014 ${o.channel}, ${o.views.toLocaleString("pt-BR")} views ${o.url}`).join(`
`)||"(nada)"}

Temas que o canal j\xE1 fez recentemente (n\xE3o repita): ${r.join("; ")||"(nenhum)"}

Sugira 6 pautas. JSON: {"pautas": [{"titulo": "tema do v\xEDdeo em uma frase", "motivo": "por que agora e por que vai funcionar", "refs": ["url"]}]}`}}async function Ne(e){let{project_id:t,feedback:a}=e.payload??{},r=await R("projects",t);if(!r)throw new Error("projeto n\xE3o encontrado");let o=await R("channel_profiles",r.profile_id);if(!o)throw new Error("perfil do canal n\xE3o encontrado");let s=M(o),n=async i=>{if(await N(e.id))throw new $;y(t,i),await x("projects",t,{status:"pesquisando",progress:i,error:null})};try{await n("Planejando a pesquisa");let i=await C(Ae(o,r.topic,a)),u=(i.web??[]).slice(0,7),l=(i.youtube??[]).slice(0,2);await n(`Lendo mat\xE9rias (${u.length} buscas)`);let{articles:m,images:_}=await $e(u.length?u:[r.topic],o,{news:s.news,limit:12});if(!m.length)throw new Error("nenhuma mat\xE9ria encontrada para o tema \u2014 tente reformular");let c=[];if(o.use_youtube&&l.length){await n("Procurando v\xEDdeos no YouTube");let h=new Map;for(let T of l)try{for(let g of await K(T,{recentDays:s.news?30:void 0}))h.set(g.id,g)}catch(g){y("youtube busca:",g.message)}let S=[...h.values()].sort((T,g)=>g.views-T.views).slice(0,3);for(let[T,g]of S.entries()){await n(`Assistindo v\xEDdeo ${T+1}/${S.length}: ${g.title.slice(0,60)}`);try{let[E,b]=await Promise.all([be(g.url,Te(r.topic)),xe(g.id)]);c.push({...g,analysis:E,comments:b})}catch(E){y("v\xEDdeo falhou:",g.url,E.message)}}}await n("Cruzando fontes e montando o dossi\xEA");let p=await C({...Oe(o,r.topic,m,c,a),writer:!0,temperature:.2});p.imagens_encontradas=_,await n("Escrevendo o roteiro");let d=await C({...ke(o,r.topic,p,a),writer:!0,model:o.writer_model||void 0,temperature:.7});if(d.palavras=(d.cenas??[]).reduce((h,S)=>h+String(S.narracao??"").split(/\s+/).length,0),d.duracao_estimada_s=Math.round(d.palavras/150*60),await N(e.id))throw new $;await A(`sources?project_id=eq.${t}`,{method:"DELETE",prefer:"return=minimal"});let f=h=>(p.angulos_existentes??[]).find(S=>S.url===h)?.angulo??null,v=[...m.map(h=>({project_id:t,kind:"artigo",url:h.url,title:h.title,outlet:h.outlet,published_at:h.published_at,summary:h.snippet?.slice(0,600)??null,angle:f(h.url),data:{preferred:h.preferred}})),...c.map(h=>({project_id:t,kind:"youtube",url:h.url,title:h.title,outlet:h.channel,published_at:h.published_at,summary:h.analysis?.resumo??null,angle:h.analysis?.lado_abordado??null,data:{views:h.views,duration_s:h.duration_s,analysis:h.analysis,comments:h.comments.slice(0,10)}}))];return v.length&&await P("sources",v),await x("projects",t,{status:"aguardando_aprovacao",progress:`Roteiro pronto \u2014 ${m.length} mat\xE9rias e ${c.length} v\xEDdeos analisados`,dossier:p,script:d}),{}}catch(i){throw i instanceof $?await x("projects",t,{status:"cancelado",progress:"Cancelado"}).catch(()=>{}):await x("projects",t,{status:"erro",error:String(i.message).slice(0,1e3)}).catch(()=>{}),i}}async function Pe(e){let{profile_id:t}=e.payload??{},a=await R("channel_profiles",t);if(!a)throw new Error("perfil do canal n\xE3o encontrado");let r=M(a),o=a.niche||a.name,s=[];for(let m of[`${o} not\xEDcias`,`${o} latest news`])try{let{results:_}=await oe(m,{news:!0,days:r.news?3:14,maxResults:8});s.push(..._)}catch(_){y("sugest\xE3o busca:",_.message)}let n=[];if(a.use_youtube)try{n=(await K(o,{recentDays:7,order:"viewCount",maxDurationMin:90})).slice(0,10)}catch(m){y("sugest\xE3o youtube:",m.message)}let i=await A(`projects?profile_id=eq.${t}&select=topic&order=created_at.desc&limit=30`),l=((await C({...Re(a,s.slice(0,16),n,(i??[]).map(m=>m.topic)),temperature:.8})).pautas??[]).slice(0,8).map(m=>({profile_id:t,title:String(m.titulo??"").slice(0,300),reason:m.motivo??null,refs:Array.isArray(m.refs)?m.refs:[]})).filter(m=>m.title);if(!l.length)throw new Error("a IA n\xE3o devolveu pautas");return await P("topic_suggestions",l),{}}var Ce,lt=0,Ie=new Set;function Me(){return Ce??=String(w.SERPER_API_KEYS||w.SERPER_API_KEY||"").split(/[,\s]+/).map(e=>e.trim()).filter(Boolean),Ce}var je=()=>Me().length>0,qe=e=>`\u2026${e.slice(-4)}`;async function mt(e,t){let a=Me();if(!a.length)throw new Error("nenhuma chave do Serper configurada");for(let r=0;r<a.length;r++){let o=lt++%a.length,s=a[o];if(Ie.has(s))continue;let n=await fetch(`https://google.serper.dev/${e}`,{method:"POST",headers:{"X-API-KEY":s,"Content-Type":"application/json"},body:JSON.stringify(t),signal:AbortSignal.timeout(2e4)});if(n.ok)return n.json();let i=(await n.text()).slice(0,200);if(n.status===401||n.status===403||/credit|quota|unauthori|invalid api key/i.test(i)){Ie.add(s),y(`Serper: chave ${qe(s)} fora do rod\xEDzio (${n.status} ${i})`);continue}if(n.status===429){y(`Serper: chave ${qe(s)} limitada (429), tentando a pr\xF3xima`);continue}throw new Error(`Serper ${e}: ${n.status} ${i}`)}throw new Error(`todas as ${a.length} chaves do Serper est\xE3o sem cr\xE9dito ou inv\xE1lidas`)}async function ze(e,{num:t=10,gl:a="br",hl:r="pt-br",minWidth:o=800}={}){return((await mt("images",{q:e,num:t,gl:a,hl:r})).images??[]).filter(n=>n.imageUrl&&(!n.imageWidth||n.imageWidth>=o)).map(n=>({url:n.imageUrl,width:n.imageWidth,height:n.imageHeight,title:n.title,page:n.link,domain:n.domain||n.source}))}var dt=25,ut="fflow/1.0 (coleta de materiais para v\xEDdeos; contato: painel fflow)",se="Mozilla/5.0 (X11; Linux aarch64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36",pt=(e="")=>e.includes("png")?"png":e.includes("webp")?"webp":"jpg",ft=(e="")=>e.replace(/<[^>]+>/g,"").replace(/\s+/g," ").trim();async function ht(e,t,a){let r=[...e];await Promise.all(Array.from({length:t},async()=>{for(;r.length;)await a(r.shift())}))}async function F(e){let t=await fetch(e,{headers:{"User-Agent":se},signal:AbortSignal.timeout(2e4)});if(!t.ok)throw new Error(`download ${t.status}`);let a=t.headers.get("content-type")??"";if(!a.startsWith("image/"))throw new Error(`n\xE3o \xE9 imagem (${a})`);let r=Buffer.from(await t.arrayBuffer());if(r.length<8e3||r.length>15e6)throw new Error(`tamanho estranho (${r.length})`);return{buf:r,ct:a}}async function gt(e){let t=await fetch(e,{headers:{"User-Agent":se},signal:AbortSignal.timeout(15e3)});if(!t.ok)return null;let a=(await t.text()).slice(0,3e5),r=a.match(/<meta[^>]+property=["']og:image(?::secure_url)?["'][^>]+content=["']([^"']+)["']/i)??a.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i)??a.match(/<meta[^>]+name=["']twitter:image["'][^>]+content=["']([^"']+)["']/i);return r?new URL(r[1].replace(/&amp;/g,"&"),e).href:null}async function wt(e){let t=new URLSearchParams({action:"query",format:"json",generator:"search",gsrsearch:`filetype:bitmap ${e}`,gsrnamespace:"6",gsrlimit:"8",prop:"imageinfo",iiprop:"url|extmetadata|mime|size",iiurlwidth:"1920"}),a=await fetch(`https://commons.wikimedia.org/w/api.php?${t}`,{headers:{"User-Agent":ut}});if(!a.ok)return null;let r=Object.values((await a.json()).query?.pages??{}).sort((o,s)=>(o.index??0)-(s.index??0));for(let o of r){let s=o.imageinfo?.[0];if(!s||!/jpe?g|png/.test(s.mime)||s.width<800)continue;let n=s.extmetadata??{};return{url:s.thumburl||s.url,page:s.descriptionurl,credit:`${ft(n.Artist?.value)||"Autor desconhecido"} / Wikimedia Commons (${n.LicenseShortName?.value??"licen\xE7a livre"})`}}return null}var H;async function _t(){return H??=import("playwright").then(({chromium:e})=>e.launch({args:["--no-sandbox","--disable-dev-shm-usage"]})),H}var yt=/^(aceitar|aceito|aceitar todos|aceitar tudo|concordo|accept|accept all|i agree|agree|ok|entendi|got it|allow all|permitir todos)$/i;async function vt(e){let a=await(await _t()).newContext({viewport:{width:1280,height:900},deviceScaleFactor:1.5,userAgent:se,locale:"pt-BR"});try{let r=await a.newPage();await r.goto(e,{waitUntil:"domcontentloaded",timeout:3e4}),await r.waitForTimeout(2500);for(let l of r.frames()){let m=await l.$$("button, a[role=button], [role=button]").catch(()=>[]);for(let _ of m.slice(0,200)){let c=(await _.innerText().catch(()=>"")||"").trim();if(yt.test(c)){await _.click({timeout:2e3}).catch(()=>{});break}}}await r.waitForTimeout(800);let o=await r.$eval('meta[property="og:image"]',l=>l.content).catch(()=>null);await r.evaluate(()=>{for(let l of document.querySelectorAll("body *")){let m=getComputedStyle(l).position;(m==="fixed"||m==="sticky")&&l.style.setProperty("display","none","important")}document.documentElement.style.overflow="auto",document.body.style.overflow="auto"});let s=await r.$("article h1, main h1, h1"),n={x:0,y:0,width:1280,height:720};if(s){await s.scrollIntoViewIfNeeded().catch(()=>{});let l=await s.boundingBox();if(l){let m=await r.evaluate(()=>window.scrollY),_=Math.max(0,l.y+m-80),c=Math.max(0,Math.min(l.x-40,380));n={x:c,y:_,width:Math.min(1280-c,Math.max(900,l.width+80)),height:720}}}let i=await r.screenshot({clip:n,fullPage:!0,type:"png"}),u=await r.title();return{buf:i,og:o?new URL(o,e).href:null,title:u}}finally{await a.close().catch(()=>{})}}async function De(e){let{project_id:t}=e.payload??{},a=await R("projects",t);if(!a?.script)throw new Error("projeto sem roteiro");let r=a.script.cenas??[],o=async s=>{if(await N(e.id))throw new $;await x("projects",t,{status:"coletando",progress:s,error:null})};try{await o("Organizando a lista de materiais"),await A(`assets?project_id=eq.${t}`,{method:"DELETE",prefer:"return=minimal"});let s=[],n=new Set;for(let d of r)for(let f of d.materiais??[]){let v=f.tipo,h=typeof f.url=="string"&&f.url.startsWith("http")?f.url:null;if(v==="manchete"&&h){if(n.has(`m:${h}`))continue;n.add(`m:${h}`)}s.push({scene:d.n,tipo:v,url:h,descricao:f.descricao??""})}let i=s.filter(d=>d.tipo!=="grafico").slice(0,dt),u=s.filter(d=>d.tipo==="grafico"),l=i.filter(d=>d.tipo==="imagem"&&!d.url),m={};if(l.length){let d=await C({system:"Voc\xEA transforma descri\xE7\xF5es de imagens em termos curtos de busca em ingl\xEAs para o Wikimedia Commons. Responda s\xF3 JSON.",user:`Para cada item, 2 a 4 palavras em ingl\xEAs (nomes pr\xF3prios, lugares, objetos). JSON: {"termos": ["...", ...]} na mesma ordem.
${l.map((f,v)=>`${v+1}. ${f.descricao}`).join(`
`)}`,temperature:0}).catch(()=>({termos:[]}));l.forEach((f,v)=>m[s.indexOf(f)]=d.termos?.[v]||f.descricao)}let _=0,c=0,p=async(d,f,v)=>{let h=`projects/${t}/assets/${String(d.scene??0).padStart(2,"0")}-${d.kind}-${Date.now()}-${Math.random().toString(36).slice(2,6)}.${pt(v)}`;await D(h,f,v),await P("assets",[{project_id:t,...d,r2_key:h}]),c++};return await ht(i,3,async d=>{try{if(d.tipo==="manchete"){let f=await vt(d.url);if(await p({scene:d.scene,kind:"manchete",source_url:d.url,credit:q(d.url),license:"editorial",description:f.title||d.descricao},f.buf,"image/png"),f.og){let v=await F(f.og).catch(()=>null);v&&await p({scene:d.scene,kind:"imagem",source_url:d.url,credit:q(d.url),license:"editorial",description:`Imagem da mat\xE9ria: ${f.title||d.descricao}`,meta:{image_url:f.og}},v.buf,v.ct)}}else if(d.tipo==="imagem"&&d.url){let f=await gt(d.url);if(!f)throw new Error("mat\xE9ria sem imagem principal");let v=await F(f);await p({scene:d.scene,kind:"imagem",source_url:d.url,credit:q(d.url),license:"editorial",description:d.descricao,meta:{image_url:f}},v.buf,v.ct)}else if(d.tipo==="imagem"){let f=m[s.indexOf(d)]||d.descricao,v=0,h=await wt(f).catch(()=>null);if(h){let S=await F(h.url).catch(()=>null);S&&(await p({scene:d.scene,kind:"imagem",source_url:h.page,credit:h.credit,license:"livre",description:d.descricao,meta:{image_url:h.url,busca:f,fonte:"wikimedia"}},S.buf,S.ct),v++)}if(je()){let S=d.descricao.slice(0,120),T=await ze(S).catch(g=>(y("Google Imagens:",g.message.slice(0,160)),[]));for(let g of T.slice(0,4)){let E=await F(g.url).catch(()=>null);if(E){await p({scene:d.scene,kind:"imagem",source_url:g.page??g.url,credit:g.domain??q(g.page??g.url),license:"editorial",description:d.descricao,meta:{image_url:g.url,busca:S,fonte:"google",verificar_direitos:!0,titulo:g.title}},E.buf,E.ct),v++;break}}}if(!v)throw new Error(`nenhuma imagem encontrada para "${f}"`)}}catch(f){if(f instanceof $)throw f;y("material falhou:",d.tipo,d.url??d.descricao,f.message.slice(0,160)),await P("assets",[{project_id:t,scene:d.scene,kind:d.tipo==="manchete"?"manchete":"imagem",source_url:d.url,license:"editorial",description:d.descricao,meta:{falhou:!0,erro:f.message.slice(0,300)}}]).catch(()=>{})}_++,await o(`Coletando materiais ${_}/${i.length}`)}),u.length&&await P("assets",u.map(d=>({project_id:t,scene:d.scene,kind:"grafico",license:"livre",description:d.descricao,meta:{pendente:!0}}))),await x("projects",t,{status:"materiais_prontos",progress:`${c} materiais coletados${u.length?`, ${u.length} gr\xE1ficos para gerar`:""}`}),{}}catch(s){throw s instanceof $?await x("projects",t,{status:"cancelado",progress:"Cancelado"}).catch(()=>{}):await x("projects",t,{status:"erro",error:String(s.message).slice(0,1e3)}).catch(()=>{}),s}finally{if(H){let s=await H.catch(()=>null);H=void 0,await s?.close().catch(()=>{})}}}import{spawn as St}from"node:child_process";import{mkdir as $t,readFile as Je,readdir as xt,rm as Ke,writeFile as Et}from"node:fs/promises";var Ue=e=>{let t=Math.floor(e/60);return`${t}:${(e-t*60).toFixed(2).padStart(5,"0")}`};function Le(e,t,a){let r=t.map(o=>`Plano ${o.n}: ${Ue(o.start_s)} \u2192 ${Ue(o.start_s+o.dur_s)} (${o.frames} frames) \xB7 c\xE2mera medida: ${o.camera.movimentos.join("+")}${o.camera.movimentos[0]!=="parado"?` (zoom ${o.camera.zoom_total}, pan x ${o.camera.pan_x}, y ${o.camera.pan_y}, ${o.camera.easing})`:""} \xB7 movimento dos elementos ${o.movimento_elementos}`).join(`
`);return`Voc\xEA \xE9 um diretor de arte e editor de v\xEDdeo analisando, FRAME A FRAME (${a} fps, todos os frames), um v\xEDdeo de refer\xEAncia do canal "${e.name}" (nicho: ${e.niche||"geral"}).
O objetivo \xE9 documentar a linguagem visual para recriar o ESTILO (n\xE3o copiar o conte\xFAdo).

Os planos abaixo foram detectados por medi\xE7\xE3o autom\xE1tica de todos os frames (os cortes e n\xFAmeros de c\xE2mera s\xE3o exatos; use-os como verdade e descreva o que os n\xFAmeros n\xE3o mostram):
${r}

Para CADA plano, responda em portugu\xEAs:
- enquadramento: plano (detalhe, close, m\xE9dio, aberto, plano geral, tela cheia de gr\xE1fico/texto...)
- camera: como a c\xE2mera se move e como esse movimento \xE9 sentido (suave, brusco, parallax, c\xE2mera virtual 2.5D...)
- animacao: como os elementos/personagens se movem \u2014 quadros-chave, squash & stretch, frame rate da anima\xE7\xE3o (em 1s, 2s, 3s...), entradas e sa\xEDdas, timing
- textura: acabamento visual (flat, papel, gr\xE3o, 3D, foto real, recorte, pintura, glow, sombra...)
- profundidade: camadas (fundo, meio, frente), desfoque, parallax, ilumina\xE7\xE3o
- elementos: lista do que comp\xF5e a cena
- texto_na_tela: textos/legendas/n\xFAmeros e como aparecem (fonte, cor, anima\xE7\xE3o de entrada)
- transicao_entrada: como este plano come\xE7a (corte seco, corte no movimento, fade, dissolve, wipe, zoom-through, whip pan, match cut, morph, glitch...)
- cores: cores dominantes e inten\xE7\xE3o (contraste, destaque)
- funcao: para que serve o plano na narrativa (mostrar dado, emo\xE7\xE3o, contexto, revela\xE7\xE3o, transi\xE7\xE3o...)

JSON: {"planos": [{"n": 1, "enquadramento": "", "camera": "", "animacao": "", "textura": "", "profundidade": "", "elementos": [], "texto_na_tela": "", "transicao_entrada": "", "cores": "", "funcao": ""}]}
Inclua TODOS os planos listados (${t.map(o=>o.n).join(", ")}).`}function He(e){return`Voc\xEA \xE9 um roteirista especialista em reten\xE7\xE3o no YouTube. Assista ao v\xEDdeo inteiro (imagem e \xE1udio) do canal de refer\xEAncia "${e.name}" (nicho: ${e.niche||"geral"}) e destrinche o roteiro para aprender as T\xC9CNICAS (n\xE3o para copiar o conte\xFAdo).

Responda em portugu\xEAs, s\xF3 JSON:
{
 "titulo_percebido": "",
 "duracao_s": 0,
 "palavras_por_minuto": 0,
 "estrutura": [{"inicio_s": 0, "fim_s": 0, "parte": "intro|contexto|desenvolvimento|virada|climax|recompensa|cta|outro", "resumo": "", "objetivo": ""}],
 "intro": {"duracao_s": 0, "tecnica": "como prende nos primeiros segundos", "frases_chave": ["trecho curto falado"], "promessa": "o que promete entregar"},
 "ganchos": [{"t_s": 0, "tipo": "pergunta|mist\xE9rio|amea\xE7a|contradi\xE7\xE3o|n\xFAmero|promessa|teaser|cliffhanger", "como": "", "trecho": "frase curta"}],
 "loops_de_curiosidade": [{"abre_s": 0, "fecha_s": 0, "o_que": ""}],
 "potes_de_ouro": [{"t_s": 0, "entrega": "pequena recompensa entregue ao espectador", "por_que_funciona": ""}],
 "grande_recompensa": {"t_s": 0, "o_que": "", "como_foi_preparada": ""},
 "chamadas": [{"t_s": 0, "tipo": "inscri\xE7\xE3o|like|coment\xE1rio|outro v\xEDdeo|produto", "como": ""}],
 "ritmo": {"tamanho_medio_frase": "", "variacao": "", "pausas": "", "musica_e_efeitos": "como trilha e efeitos sonoros acompanham"},
 "narracao": {"voz": "", "tom": "", "pessoa": "1\xAA/2\xAA/3\xAA", "recursos": ["humor", "suspense", "dados", "analogias"...]},
 "relacao_fala_imagem": "como o que \xE9 falado se conecta com o que aparece (literal, metaf\xF3rico, antecipa, refor\xE7a...)",
 "tecnicas_de_retencao": ["lista das t\xE9cnicas mais fortes, explicadas em 1 frase cada"]
}`}function Ye(e,t,a,r){return{system:"Voc\xEA \xE9 diretor criativo e roteirista-chefe. Transforma an\xE1lises de v\xEDdeos de refer\xEAncia em um manual de estilo preciso e acion\xE1vel para uma equipe (e para IAs) produzir v\xEDdeos novos com a mesma linguagem, sem copiar conte\xFAdo. Usa os n\xFAmeros medidos como regra. Responda s\xF3 JSON.",user:`Canal: ${e.name}
Nicho: ${e.niche||"(geral)"}
Descri\xE7\xE3o do que o dono quer: ${e.description||"(n\xE3o informada)"}

ESTAT\xCDSTICAS MEDIDAS EM TODOS OS FRAMES DOS V\xCDDEOS DE REFER\xCANCIA (verdade, use os n\xFAmeros):
${JSON.stringify(t)}

AN\xC1LISE VISUAL POR PLANO (amostra):
${JSON.stringify(a)}

ROTEIROS DESTRINCHADOS:
${JSON.stringify(r)}

Monte a biblioteca do canal. JSON:
{
 "resumo": "a identidade do canal em 3 frases",
 "visual": {
  "ritmo_de_cortes": {"regra": "", "duracao_plano_s": {"mediana": 0, "min_tipico": 0, "max_tipico": 0}, "cortes_por_minuto": 0, "variacao": "quando acelera / quando segura"},
  "camera": {"regra": "", "movimentos": [{"tipo": "", "frequencia_pct": 0, "intensidade": "", "easing": "", "quando_usar": ""}]},
  "transicoes": [{"tipo": "", "frequencia_pct": 0, "quando_usar": ""}],
  "animacao": {"estilo": "", "timing": "", "como_personagens_se_movem": "", "entradas_saidas": ""},
  "textura_e_acabamento": "",
  "profundidade": "",
  "cores": {"paleta": [{"hex": "#000000", "uso": ""}], "regra": ""},
  "texto_na_tela": {"quando": "", "estilo": "", "animacao": ""},
  "tipos_de_cena": [{"nome": "", "descricao": "", "elementos": [], "quando_usar": ""}],
  "proibido": ["o que N\xC3O combina com o canal"]
 },
 "roteiro": {
  "estrutura": [{"parte": "", "duracao_pct": 0, "objetivo": "", "como": ""}],
  "intro": {"duracao_s": 0, "formula": "", "exemplos_de_padrao": [""]},
  "ganchos": {"frequencia": "a cada X segundos", "tipos": [{"tipo": "", "como": ""}]},
  "loops_de_curiosidade": {"regra": "", "exemplo_de_padrao": ""},
  "potes_de_ouro": {"frequencia": "", "regra": ""},
  "grande_recompensa": {"posicao": "", "como_preparar": ""},
  "chamadas": [{"tipo": "", "momento": "", "como": ""}],
  "narracao": {"palavras_por_minuto": 0, "tom": "", "pessoa": "", "frases": "", "recursos": []},
  "relacao_fala_imagem": ""
 },
 "skill_md": "O MANUAL DO CANAL em Markdown, em portugu\xEAs, com se\xE7\xF5es: # Identidade \xB7 ## Roteiro (estrutura com tempos, f\xF3rmula da intro, ganchos e frequ\xEAncia, loops de curiosidade, potes de ouro, grande recompensa, chamadas, narra\xE7\xE3o) \xB7 ## Visual (ritmo de cortes com n\xFAmeros, c\xE2mera com n\xFAmeros e easing, transi\xE7\xF5es, anima\xE7\xE3o, textura, profundidade, cores com hex, texto na tela, tipos de cena) \xB7 ## Checklist antes de aprovar \xB7 ## Nunca fazer. Regras curtas, imperativas, com n\xFAmeros. \xC9 ele que as IAs v\xE3o seguir em roteiro, busca de imagem, gera\xE7\xE3o, anima\xE7\xE3o e edi\xE7\xE3o."
}`}}var Ge=`#!/usr/bin/env python3
"""Medi\xE7\xE3o frame a frame de um v\xEDdeo (sem IA).

L\xEA TODOS os frames e mede, por frame: diferen\xE7a para o anterior (cortes), movimento de c\xE2mera
(zoom, pan, rota\xE7\xE3o via fluxo \xF3ptico + transforma\xE7\xE3o afim), movimento pr\xF3prio dos elementos
(res\xEDduo do fluxo), brilho e satura\xE7\xE3o. Depois agrupa em planos (entre cortes) e, numa segunda
passada, salva uma miniatura e a paleta de cores de cada plano.

Uso: measure.py video.mp4 saida.json pasta_miniaturas
Progresso: imprime "PROGRESS <frame> <total>" no stdout.
"""
import json
import math
import os
import sys

import cv2
import numpy as np

AREA_MIN = float(os.environ.get("AREA_MIN", "0.12"))
W = 320  # largura usada para medir (r\xE1pido e suficiente para movimento/cor)


def per_frame(path):
    cap = cv2.VideoCapture(path)
    fps = cap.get(cv2.CAP_PROP_FPS) or 30.0
    total = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0)
    prev_gray = prev_hist = None
    recs = []
    i = 0
    while True:
        ok, frame = cap.read()
        if not ok:
            break
        h, w = frame.shape[:2]
        small = cv2.resize(frame, (W, max(2, int(h * W / w))), interpolation=cv2.INTER_AREA)
        gray = cv2.cvtColor(small, cv2.COLOR_BGR2GRAY)
        hsv = cv2.cvtColor(small, cv2.COLOR_BGR2HSV)
        hist = cv2.calcHist([hsv], [0, 1, 2], None, [16, 8, 8], [0, 180, 0, 256, 0, 256])
        cv2.normalize(hist, hist)
        rec = {"b": float(hsv[..., 2].mean() / 255), "s": float(hsv[..., 1].mean() / 255),
               "d": 0.0, "z": 1.0, "x": 0.0, "y": 0.0, "r": 0.0, "m": 0.0, "px": 0.0}
        if prev_gray is not None:
            rec["d"] = float(cv2.compareHist(prev_hist, hist, cv2.HISTCMP_BHATTACHARYYA))
            rec["px"] = float(np.mean(cv2.absdiff(prev_gray, gray)) / 255)
            p0 = cv2.goodFeaturesToTrack(prev_gray, 300, 0.01, 6)
            if p0 is not None and len(p0) >= 10:
                p1, st, _ = cv2.calcOpticalFlowPyrLK(prev_gray, gray, p0, None, winSize=(21, 21), maxLevel=3)
                st = st.reshape(-1) == 1
                g0, g1 = p0.reshape(-1, 2)[st], p1.reshape(-1, 2)[st]
                if len(g0) >= 10:
                    M, inl = cv2.estimateAffinePartial2D(g0, g1, ransacReprojThreshold=1.5)
                    # se os pontos que "concordam" ocupam pouco do quadro, quem se mexe \xE9 um objeto, n\xE3o a c\xE2mera
                    if M is not None and inl is not None:
                        pts = g0[inl.reshape(-1) == 1]
                        area = cv2.contourArea(cv2.convexHull(pts.astype(np.float32))) if len(pts) >= 3 else 0
                        if area < AREA_MIN * W * gray.shape[0]:
                            disp = np.linalg.norm(g1 - g0, axis=1)
                            rec["m"] = float(np.mean(disp) / W * 100)
                            M = None
                    if M is not None:
                        a, b = M[0, 0], M[1, 0]
                        rec["z"] = float(math.hypot(a, b))
                        rec["r"] = float(math.degrees(math.atan2(b, a)))
                        # deslocamento do CENTRO do quadro (um zoom no centro n\xE3o vira pan falso)
                        c = np.array([W / 2, gray.shape[0] / 2])
                        dc = M[:, :2] @ c + M[:, 2] - c
                        rec["x"] = float(dc[0] / W)
                        rec["y"] = float(dc[1] / W)
                        pred = g0 @ M[:, :2].T + M[:, 2]
                        res = np.linalg.norm(g1 - pred, axis=1)
                        # movimento pr\xF3prio dos elementos: m\xE9dia dos pontos que N\xC3O seguem a c\xE2mera
                        out = res[res > 1.5]
                        rec["m"] = float((out.mean() if len(out) else 0.0) / W * 100 * len(out) / max(1, len(res)))
        recs.append(rec)
        prev_gray, prev_hist = gray, hist
        i += 1
        if i % 300 == 0:
            print(f"PROGRESS {i} {total}", flush=True)
    cap.release()
    return fps, recs


def find_cuts(recs, fps):
    d = np.array([r["d"] for r in recs])
    px = np.array([r["px"] for r in recs])
    n = len(d)
    cuts = [0]
    min_len = max(2, int(fps * 0.08))
    win = max(5, int(fps))
    for i in range(1, n):
        lo, hi = max(1, i - win), min(n, i + win)
        local = np.median(d[lo:hi]) if hi > lo else 0
        hard = d[i] > 0.45 or (d[i] > 0.25 and d[i] > 3.5 * max(local, 0.02) and px[i] > 0.04)
        if hard and i - cuts[-1] >= min_len:
            cuts.append(i)
    # fades/dissolves: subida gradual sustentada da diferen\xE7a
    return cuts


def easing(series):
    """Classifica a curva de velocidade de um movimento de c\xE2mera ao longo do plano."""
    s = np.abs(np.array(series))
    if len(s) < 6 or s.sum() < 1e-6:
        return "parado"
    k = max(1, len(s) // 3)
    a, m, z = s[:k].mean(), s[k:-k].mean() if len(s) > 2 * k else s.mean(), s[-k:].mean()
    if m > 1.4 * a and m > 1.4 * z:
        return "ease-in-out"
    if z < 0.55 * a:
        return "ease-out"
    if a < 0.55 * z:
        return "ease-in"
    return "linear"


def shots_from(recs, cuts, fps):
    shots = []
    bounds = cuts + [len(recs)]
    for n in range(len(cuts)):
        s, e = bounds[n], bounds[n + 1]
        seg = recs[s + 1:e] if e - s > 1 else recs[s:e]
        logz = [math.log(max(1e-3, r["z"])) for r in seg]
        xs = [r["x"] for r in seg]
        ys = [r["y"] for r in seg]
        zoom_total = math.exp(sum(logz)) if seg else 1.0
        pan_x, pan_y = sum(xs), sum(ys)
        rot = sum(r["r"] for r in seg)
        shake = float(np.std(xs) + np.std(ys)) if len(seg) > 2 else 0.0
        moves = []
        if abs(zoom_total - 1) >= 0.03:
            moves.append("zoom-in" if zoom_total > 1 else "zoom-out")
        if abs(pan_x) >= 0.05:
            moves.append("pan-esquerda" if pan_x > 0 else "pan-direita")
        if abs(pan_y) >= 0.05:
            moves.append("tilt-cima" if pan_y > 0 else "tilt-baixo")
        if abs(rot) >= 3:
            moves.append("rotacao")
        if shake > 0.01 * math.sqrt(max(1, len(seg))) and not moves:
            moves.append("tremida")
        main = logz if any(m.startswith("zoom") for m in moves) else (xs if abs(pan_x) >= abs(pan_y) else ys)
        # curva do movimento principal, reduzida a at\xE9 16 pontos (posi\xE7\xE3o acumulada 0..1)
        acc = np.cumsum(np.abs(main)) if len(main) else np.array([0.0])
        curve = (acc / acc[-1]).tolist() if acc[-1] > 0 else []
        if len(curve) > 16:
            idx = np.linspace(0, len(curve) - 1, 16).round().astype(int)
            curve = [curve[j] for j in idx]
        motion = float(np.mean([r["m"] for r in seg])) if seg else 0.0
        shots.append({
            "n": n + 1,
            "start_frame": s,
            "end_frame": e - 1,
            "frames": e - s,
            "start_s": round(s / fps, 3),
            "dur_s": round((e - s) / fps, 3),
            "camera": {
                "movimentos": moves or ["parado"],
                "zoom_total": round(zoom_total, 4),
                "pan_x": round(pan_x, 4),
                "pan_y": round(pan_y, 4),
                "rotacao_graus": round(rot, 2),
                "tremida": round(shake, 4),
                "easing": easing(main) if moves and moves != ["tremida"] else "parado",
                "curva": [round(v, 3) for v in curve],
            },
            "movimento_elementos": round(motion, 3),
            "brilho": round(float(np.mean([r["b"] for r in recs[s:e]])), 3),
            "saturacao": round(float(np.mean([r["s"] for r in recs[s:e]])), 3),
            "transicao_entrada": "inicio" if n == 0 else ("corte-seco" if recs[s]["d"] > 0.45 else "corte-suave"),
        })
    return shots


def palette(img, k=5):
    px = cv2.resize(img, (64, 36), interpolation=cv2.INTER_AREA).reshape(-1, 3).astype(np.float32)
    k = min(k, len(px))
    _, labels, centers = cv2.kmeans(px, k, None, (cv2.TERM_CRITERIA_EPS + cv2.TERM_CRITERIA_MAX_ITER, 20, 1.0), 3,
                                    cv2.KMEANS_PP_CENTERS)
    counts = np.bincount(labels.reshape(-1), minlength=k)
    order = np.argsort(-counts)
    return [{"hex": "#%02x%02x%02x" % tuple(int(c) for c in centers[j][::-1]),
             "peso": round(float(counts[j] / counts.sum()), 3)} for j in order]


def thumbs_and_palettes(path, shots, out_dir):
    os.makedirs(out_dir, exist_ok=True)
    want = {}
    for sh in shots:
        want[(sh["start_frame"] + sh["end_frame"]) // 2] = sh
    cap = cv2.VideoCapture(path)
    i = 0
    last = max(want) if want else -1
    while i <= last:
        ok = cap.grab()
        if not ok:
            break
        if i in want:
            ok, frame = cap.retrieve()
            if ok:
                sh = want[i]
                h, w = frame.shape[:2]
                tw = 480
                th = cv2.resize(frame, (tw, int(h * tw / w)), interpolation=cv2.INTER_AREA)
                name = f"{sh['n']:05d}.jpg"
                cv2.imwrite(os.path.join(out_dir, name), th, [cv2.IMWRITE_JPEG_QUALITY, 78])
                sh["thumb"] = name
                sh["paleta"] = palette(frame)
        i += 1
    cap.release()


def main():
    path, out, thumbs = sys.argv[1], sys.argv[2], sys.argv[3]
    fps, recs = per_frame(path)
    if not recs:
        raise SystemExit("v\xEDdeo sem frames leg\xEDveis")
    cuts = find_cuts(recs, fps)
    shots = shots_from(recs, cuts, fps)
    print("PROGRESS thumbs", flush=True)
    thumbs_and_palettes(path, shots, thumbs)
    h, w = None, None
    cap = cv2.VideoCapture(path)
    w, h = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH)), int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    cap.release()
    with open(out, "w") as f:
        json.dump({"fps": fps, "frames": len(recs), "duration_s": round(len(recs) / fps, 3),
                   "width": w, "height": h, "shots": shots}, f)
    print(f"DONE {len(recs)} {len(shots)}", flush=True)


if __name__ == "__main__":
    main()
`;var Y=Number(w.STUDY_CHUNK_FRAMES||600),At=Number(w.STUDY_MAX_FPS||60),Tt=Number(w.STUDY_CONCURRENCY||3),re=()=>w.GEMINI_STUDY_MODEL||w.GEMINI_MODEL||"gemini-flash-latest",B=e=>{if(!e.length)return 0;let t=[...e].sort((r,o)=>r-o),a=Math.floor(t.length/2);return t.length%2?t[a]:(t[a-1]+t[a])/2},V=(e,t)=>{if(!e.length)return 0;let a=[...e].sort((r,o)=>r-o);return a[Math.min(a.length-1,Math.floor(t/100*a.length))]},k=e=>Math.round(e*1e3)/1e3;async function We(e,t,a){let r=e.map((s,n)=>[s,n]),o=[];return await Promise.all(Array.from({length:t},async()=>{for(;r.length;){let[s,n]=r.shift();o[n]=await a(s,n)}})),o}function Ot(e,t,a,r,o){return new Promise((s,n)=>{let i=St("python3",[e,t,a,r],{stdio:["ignore","pipe","pipe"]}),u="",l="";i.stdout.on("data",m=>{l+=m;let _=l.split(`
`);l=_.pop();for(let c of _)c.startsWith("PROGRESS")&&o(c.split(" ").slice(1))}),i.stderr.on("data",m=>u=(u+m).slice(-3e3)),i.on("error",n),i.on("close",m=>m===0?s():n(new Error(`medi\xE7\xE3o falhou (${m}): ${u}`)))})}function kt(e,t){let a=[],r=null,o=()=>r&&a.push(r)&&(r=null);for(let s of e){if(s.frames>Y){o();for(let n=0;n<s.frames;n+=Y){let i=s.start_s+n/t,u=s.start_s+Math.min(s.frames,n+Y)/t;a.push({start_s:i,end_s:u,frames:Math.min(Y,s.frames-n),shots:[s]})}continue}r&&r.frames+s.frames>Y&&o(),r??={start_s:s.start_s,end_s:s.start_s,frames:0,shots:[]},r.shots.push(s),r.frames+=s.frames,r.end_s=s.start_s+s.dur_s}return o(),a}function Rt(e){let t=new Map;for(let a of e)for(let r of a?.planos??[]){let o=t.get(r.n);if(!o)t.set(r.n,{...r});else for(let[s,n]of Object.entries(r))s==="n"||!n||(Array.isArray(n)?o[s]=[...new Set([...o[s]??[],...n])]:String(o[s]??"")!==String(n)&&(o[s]=o[s]?`${o[s]} | ${n}`:n))}return[...t.values()].sort((a,r)=>a.n-r.n)}async function Nt(e,t,a,r,o){let s=`/tmp/study/${a.id}`;await Ke(s,{recursive:!0,force:!0}),await $t(`${s}/thumbs`,{recursive:!0});let n=`${s}/source.mp4`,i;try{await o("baixando o v\xEDdeo"),await fe(a.r2_key,n);let u=0;await Ot(r,n,`${s}/metrics.json`,`${s}/thumbs`,([b,O])=>{Date.now()-u<8e3||(u=Date.now(),o(b==="thumbs"?"salvando miniaturas dos planos":`medindo frames ${b}/${O}`).catch(()=>{}))});let l=JSON.parse(await Je(`${s}/metrics.json`,"utf8"));if(await N(e.id))throw new $;await o(`subindo ${l.shots.length} miniaturas`);let m=`channels/${t.id}/videos/${a.id}/shots`,_=new Set(await xt(`${s}/thumbs`));await We(l.shots.filter(b=>b.thumb&&_.has(b.thumb)),6,async b=>{await D(`${m}/${b.thumb}`,await Je(`${s}/thumbs/${b.thumb}`),"image/jpeg"),b.thumb_key=`${m}/${b.thumb}`}),await x("inspiration_videos",a.id,{metrics:l,duration_s:l.duration_s,fps:l.fps,frames:l.frames,progress:`${l.frames} frames medidos, ${l.shots.length} planos`}),await o("enviando o v\xEDdeo para o Gemini"),i=await ye(n,"video/mp4",`fflow-${a.id}`);let c=kt(l.shots,l.fps),p=Math.min(At,Math.round(l.fps)),d=0,f=0,v=async b=>{for(;;)try{let{json:O,usage:j}=await J([{fileData:{fileUri:i.uri,mimeType:i.mimeType},videoMetadata:{startOffset:`${b.start_s.toFixed(3)}s`,endOffset:`${b.end_s.toFixed(3)}s`,fps:p}},{text:Le(t,b.shots,p)}],{model:re(),label:"Gemini visual",tries:3});return f+=j.totalTokenCount??0,O}catch(O){if(/fps|frame rate|sampling/i.test(O.message)&&p>10){p=p>30?30:p>24?24:10,y("reduzindo fps para",p,O.message.slice(0,120));continue}throw O}},h=await We(c,Tt,async b=>{if(await N(e.id))throw new $;let O=await v(b).catch(j=>{if(j instanceof $)throw j;return y("trecho falhou:",b.start_s,j.message.slice(0,200)),{planos:[],erro:j.message.slice(0,200)}});return d++,await o(`Gemini vendo frame a frame: trecho ${d}/${c.length}`).catch(()=>{}),O}),S=Rt(h),T=h.filter(b=>b.erro).length,g={fps_usado:p,fps_original:l.fps,trechos:c.length,trechos_com_falha:T,tokens:f,planos:S};if(S.length===0)throw new Error(`o Gemini n\xE3o conseguiu analisar os frames (${h.find(b=>b.erro)?.erro??"?"})`);await x("inspiration_videos",a.id,{visual:g}),await o("destrinchando o roteiro e as t\xE9cnicas de reten\xE7\xE3o");let{json:E}=await J([{fileData:{fileUri:i.uri,mimeType:i.mimeType}},{text:He(t)}],{model:re(),mediaResolution:"MEDIA_RESOLUTION_LOW",label:"Gemini roteiro",tries:3});return await x("inspiration_videos",a.id,{script:E,title:a.title||E.titulo_percebido||null,status:"pronto",error:null,progress:`${l.frames} frames \xB7 ${l.shots.length} planos \xB7 Gemini a ${p} fps${T?` (${T} trechos falharam)`:""}`}),{...a,metrics:l,visual:g,script:E}}finally{i&&await ve(i.name),await Ke(s,{recursive:!0,force:!0})}}function Pt(e){let t=e.flatMap(c=>c.metrics?.shots??[]),a=e.reduce((c,p)=>c+Number(p.metrics?.duration_s??0),0),r=t.map(c=>c.dur_s),o=c=>c.reduce((p,d)=>(p[d]=(p[d]??0)+1,p),{}),s=(c,p)=>Object.fromEntries(Object.entries(c).sort((d,f)=>f[1]-d[1]).map(([d,f])=>[d,Math.round(f/p*100)])),n=o(t.flatMap(c=>c.camera.movimentos)),i=t.filter(c=>c.camera.movimentos[0]!=="parado"),u=t.filter(c=>c.camera.movimentos.some(p=>p.startsWith("zoom"))),l=o(e.flatMap(c=>(c.visual?.planos??[]).map(p=>String(p.transicao_entrada??"").toLowerCase().split(/[,.(;|]/)[0].trim()).filter(Boolean))),m={};for(let c of t)for(let p of c.paleta??[]){let d=parseInt(p.hex.slice(1),16),v=`#${[d>>16&255,d>>8&255,d&255].map(h=>Math.min(255,Math.round(h/24)*24)).map(h=>h.toString(16).padStart(2,"0")).join("")}`;m[v]=(m[v]??0)+p.peso*c.dur_s}let _=Object.values(m).reduce((c,p)=>c+p,0)||1;return{videos:e.map(c=>({titulo:c.title,duracao_s:c.metrics?.duration_s,fps:c.metrics?.fps,frames:c.metrics?.frames,planos:c.metrics?.shots?.length,mediana_plano_s:k(B((c.metrics?.shots??[]).map(p=>p.dur_s)))})),total_frames_medidos:e.reduce((c,p)=>c+Number(p.metrics?.frames??0),0),total_planos:t.length,duracao_plano_s:{mediana:k(B(r)),p10:k(V(r,10)),p25:k(V(r,25)),p75:k(V(r,75)),p90:k(V(r,90))},cortes_por_minuto:k(a?t.length/a*60:0),camera_pct_dos_planos:s(n,t.length||1),zoom_tipico_pct:k(B(u.map(c=>Math.abs(c.camera.zoom_total-1)*100))),easing_pct_dos_movimentos:s(o(i.map(c=>c.camera.easing)),i.length||1),movimento_elementos_mediana:k(B(t.map(c=>c.movimento_elementos))),brilho_medio:k(t.reduce((c,p)=>c+p.brilho*p.dur_s,0)/(a||1)),saturacao_media:k(t.reduce((c,p)=>c+p.saturacao*p.dur_s,0)/(a||1)),transicoes_pct:s(l,Object.values(l).reduce((c,p)=>c+p,0)||1),paleta_global:Object.entries(m).sort((c,p)=>p[1]-c[1]).slice(0,10).map(([c,p])=>({hex:c,peso:k(p/_)}))}}function Ct(e,t=160){let a=e.flatMap(o=>{let s=new Map((o.metrics?.shots??[]).map(n=>[n.n,n]));return(o.visual?.planos??[]).map(n=>{let i=s.get(n.n);return{video:o.title?.slice(0,40),t:i?.start_s,dur_s:i?.dur_s,camera_medida:i?`${i.camera.movimentos.join("+")} z${i.camera.zoom_total} ${i.camera.easing}`:void 0,...n}})});if(a.length<=t)return a;let r=a.length/t;return Array.from({length:t},(o,s)=>a[Math.floor(s*r)])}async function Fe(e){let{profile_id:t}=e.payload??{},a=await R("channel_profiles",t);if(!a)throw new Error("canal n\xE3o encontrado");let r=o=>x("channel_profiles",t,o);try{let o=await A(`inspiration_videos?profile_id=eq.${t}&r2_key=not.is.null&status=neq.aguardando_upload&order=created_at`);if(!o.length)throw new Error("suba pelo menos 1 v\xEDdeo de inspira\xE7\xE3o (MP4) antes de estudar");let s="/tmp/fflow-measure.py";await Et(s,Ge);let n=[];for(let[_,c]of o.entries()){if(await N(e.id))throw new $;let p=`V\xEDdeo ${_+1}/${o.length}`;if(c.status==="pronto"&&c.metrics&&c.visual&&c.script&&!e.payload?.force){n.push(c);continue}let d=async f=>{await x("inspiration_videos",c.id,{status:"analisando",progress:f,error:null}),await r({study_status:"estudando",study_progress:`${p} \xB7 ${f}`,study_error:null})};try{n.push(await Nt(e,a,c,s,d))}catch(f){if(f instanceof $)throw f;y("v\xEDdeo falhou:",c.id,f.message),await x("inspiration_videos",c.id,{status:"erro",error:String(f.message).slice(0,800)})}}if(!n.length)throw new Error("nenhum v\xEDdeo p\xF4de ser analisado \u2014 veja o erro em cada v\xEDdeo");await r({study_status:"estudando",study_progress:"Montando a biblioteca e a skill do canal"});let i=Pt(n),{json:u}=await J([{text:(({system:_,user:c})=>`${_}

${c}`)(Ye(a,i,Ct(n),n.map(_=>_.script)))}],{model:re(),label:"Gemini s\xEDntese",temperature:.4}),{skill_md:l,...m}=u;return m.estatisticas=i,m.gerado_em=new Date().toISOString(),m.videos_usados=n.map(_=>_.id),await r({library:m,skill_md:String(l??""),study_status:"pronto",study_progress:`Biblioteca pronta \xB7 ${i.total_frames_medidos.toLocaleString("pt-BR")} frames e ${i.total_planos} planos analisados`,study_error:null}),{}}catch(o){throw o instanceof $?await r({study_status:"erro",study_progress:"Cancelado",study_error:"cancelado"}).catch(()=>{}):await r({study_status:"erro",study_error:String(o.message).slice(0,1e3)}).catch(()=>{}),o}}import{writeFile as It}from"node:fs/promises";var qt=["SUPABASE_URL","SUPABASE_SERVICE_ROLE_KEY","R2_ACCOUNT_ID","R2_ACCESS_KEY_ID","R2_SECRET_ACCESS_KEY","R2_BUCKET"],Mt=["TAVILY_API_KEY","OPENROUTER_API_KEY","GEMINI_API_KEY"],jt={test:we,research:Ne,suggest:Pe,collect:De,study:Fe},zt=w.BUSY_FILE||"/opt/worker/busy",Be=()=>It(zt,I()).catch(()=>{}),Xe=Number(w.IDLE_MINUTES||5)*6e4,Dt=5e3,Qe=w.DISABLE_SHUTDOWN!=="1",G=e=>A("worker_state?id=eq.1",{method:"PATCH",body:{status:e,last_seen:I(),updated_at:I()}}),ne=(e,t)=>A(`jobs?id=eq.${e}&status=neq.canceled`,{method:"PATCH",body:t}),Ut=async()=>(await A("rpc/claim_next_job",{method:"POST",body:{}}))?.[0]??null;async function Lt(e){y("job",e.id,e.kind);let t=jt[e.kind];Be();let a=setInterval(Be,6e4);try{if(!t)throw new Error(`tipo de job desconhecido: ${e.kind}`);if(e.kind!=="test"){let o=Mt.filter(s=>!w[s]);if(o.length)throw new Error(`chaves ausentes na VM: ${o.join(", ")}`)}let r=await t(e,{setStatus:o=>ne(e.id,{status:o})})??{};await ne(e.id,{status:"done",finished_at:I(),...r}),y("ok",e.id)}catch(r){if(r instanceof $)return y("cancelado",e.id);y("erro",e.id,r.message),await ne(e.id,{status:"error",error:String(r.message).slice(0,1e3),finished_at:I()}).catch(()=>{})}finally{clearInterval(a)}}async function Ht(){y(`ocioso h\xE1 ${Xe/6e4} min \u2014 desligando`),await G("offline").catch(()=>{}),Qe&&Ve("shutdown",["-h","now"],{stdio:"ignore",detached:!0}),process.exit(0)}async function Yt(){y("iniciando"),await de();for(let a of qt)if(!w[a])throw new Error(`vari\xE1vel ausente: ${a}`);await A("jobs?status=in.(rendering,uploading)",{method:"PATCH",body:{status:"queued"}}).catch(a=>y(a.message)),await G("online");let e=setInterval(()=>G("online").catch(a=>y("heartbeat",a.message)),3e4),t=Date.now();for(;;){try{let a=await Ut();if(a){await Lt(a),t=Date.now();continue}}catch(a){y("loop",a.message)}if(Date.now()-t>Xe)return clearInterval(e),Ht();await z(Dt)}}process.on("SIGTERM",async()=>{await G("offline").catch(()=>{}),process.exit(0)});Yt().catch(async e=>{y("fatal",e.message),await G("offline").catch(()=>{}),Qe&&(await z(12e4),Ve("shutdown",["-h","now"],{stdio:"ignore",detached:!0})),process.exit(0)});
/*! Bundled license information:

aws4fetch/dist/aws4fetch.esm.mjs:
  (**
   * @license MIT <https://opensource.org/licenses/MIT>
   * @copyright Michael Hart 2024
   *)
*/
