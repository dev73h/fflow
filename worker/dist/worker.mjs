import{spawn as Ve}from"node:child_process";import{webcrypto as at}from"node:crypto";var ae=new TextEncoder,Ze={appstream2:"appstream",cloudhsmv2:"cloudhsm",email:"ses",marketplace:"aws-marketplace",mobile:"AWSMobileHubService",pinpoint:"mobiletargeting",queue:"sqs","git-codecommit":"codecommit","mturk-requester-sandbox":"mturk-requester","personalize-runtime":"personalize"},et=new Set(["authorization","content-type","content-length","user-agent","presigned-expires","expect","x-amzn-trace-id","range","connection"]),D=class{constructor({accessKeyId:t,secretAccessKey:a,sessionToken:s,service:o,region:r,cache:n,retries:i,initRetryMs:m}){if(t==null)throw new TypeError("accessKeyId is a required option");if(a==null)throw new TypeError("secretAccessKey is a required option");this.accessKeyId=t,this.secretAccessKey=a,this.sessionToken=s,this.service=o,this.region=r,this.cache=n||new Map,this.retries=i??10,this.initRetryMs=m||50}async sign(t,a){if(t instanceof Request){let{method:r,url:n,headers:i,body:m}=t;a=Object.assign({method:r,url:n,headers:i},a),a.body==null&&i.has("Content-Type")&&(a.body=m!=null&&i.has("X-Amz-Content-Sha256")?m:await t.clone().arrayBuffer()),t=n}let s=new oe(Object.assign({url:t.toString()},a,this,a&&a.aws)),o=Object.assign({},a,await s.sign());delete o.aws;try{return new Request(o.url.toString(),o)}catch(r){if(r instanceof TypeError)return new Request(o.url.toString(),Object.assign({duplex:"half"},o));throw r}}async fetch(t,a){for(let s=0;s<=this.retries;s++){let o=fetch(await this.sign(t,a));if(s===this.retries)return o;let r=await o;if(r.status<500&&r.status!==429)return r;await new Promise(n=>setTimeout(n,Math.random()*this.initRetryMs*Math.pow(2,s)))}throw new Error("An unknown error occurred, ensure retries is not negative")}},oe=class{constructor({method:t,url:a,headers:s,body:o,accessKeyId:r,secretAccessKey:n,sessionToken:i,service:m,region:p,cache:d,datetime:_,signQuery:c,appendSessionToken:f,allHeaders:l,singleEncode:h}){if(a==null)throw new TypeError("url is a required option");if(r==null)throw new TypeError("accessKeyId is a required option");if(n==null)throw new TypeError("secretAccessKey is a required option");this.method=t||(o?"POST":"GET"),this.url=new URL(a),this.headers=new Headers(s||{}),this.body=o,this.accessKeyId=r,this.secretAccessKey=n,this.sessionToken=i;let y,g;(!m||!p)&&([y,g]=tt(this.url,this.headers)),this.service=m||y||"",this.region=p||g||"us-east-1",this.cache=d||new Map,this.datetime=_||new Date().toISOString().replace(/[:-]|\.\d{3}/g,""),this.signQuery=c,this.appendSessionToken=f||this.service==="iotdevicegateway",this.headers.delete("Host"),this.service==="s3"&&!this.signQuery&&!this.headers.has("X-Amz-Content-Sha256")&&this.headers.set("X-Amz-Content-Sha256","UNSIGNED-PAYLOAD");let b=this.signQuery?this.url.searchParams:this.headers;if(b.set("X-Amz-Date",this.datetime),this.sessionToken&&!this.appendSessionToken&&b.set("X-Amz-Security-Token",this.sessionToken),this.signableHeaders=["host",...this.headers.keys()].filter(u=>l||!et.has(u)).sort(),this.signedHeaders=this.signableHeaders.join(";"),this.canonicalHeaders=this.signableHeaders.map(u=>u+":"+(u==="host"?this.url.host:(this.headers.get(u)||"").replace(/\s+/g," "))).join(`
`),this.credentialString=[this.datetime.slice(0,8),this.region,this.service,"aws4_request"].join("/"),this.signQuery&&(this.service==="s3"&&!b.has("X-Amz-Expires")&&b.set("X-Amz-Expires","86400"),b.set("X-Amz-Algorithm","AWS4-HMAC-SHA256"),b.set("X-Amz-Credential",this.accessKeyId+"/"+this.credentialString),b.set("X-Amz-SignedHeaders",this.signedHeaders)),this.service==="s3")try{this.encodedPath=decodeURIComponent(this.url.pathname.replace(/\+/g," "))}catch{this.encodedPath=this.url.pathname}else this.encodedPath=this.url.pathname.replace(/\/+/g,"/");h||(this.encodedPath=encodeURIComponent(this.encodedPath).replace(/%2F/g,"/")),this.encodedPath=pe(this.encodedPath);let x=new Set;this.encodedSearch=[...this.url.searchParams].filter(([u])=>{if(!u)return!1;if(this.service==="s3"){if(x.has(u))return!1;x.add(u)}return!0}).map(u=>u.map(S=>pe(encodeURIComponent(S)))).sort(([u,S],[q,k])=>u<q?-1:u>q?1:S<k?-1:S>k?1:0).map(u=>u.join("=")).join("&")}async sign(){return this.signQuery?(this.url.searchParams.set("X-Amz-Signature",await this.signature()),this.sessionToken&&this.appendSessionToken&&this.url.searchParams.set("X-Amz-Security-Token",this.sessionToken)):this.headers.set("Authorization",await this.authHeader()),{method:this.method,url:this.url,headers:this.headers,body:this.body}}async authHeader(){return["AWS4-HMAC-SHA256 Credential="+this.accessKeyId+"/"+this.credentialString,"SignedHeaders="+this.signedHeaders,"Signature="+await this.signature()].join(", ")}async signature(){let t=this.datetime.slice(0,8),a=[this.secretAccessKey,t,this.region,this.service].join(),s=this.cache.get(a);if(!s){let o=await U("AWS4"+this.secretAccessKey,t),r=await U(o,this.region),n=await U(r,this.service);s=await U(n,"aws4_request"),this.cache.set(a,s)}return te(await U(s,await this.stringToSign()))}async stringToSign(){return["AWS4-HMAC-SHA256",this.datetime,this.credentialString,te(await de(await this.canonicalString()))].join(`
`)}async canonicalString(){return[this.method.toUpperCase(),this.encodedPath,this.encodedSearch,this.canonicalHeaders+`
`,this.signedHeaders,await this.hexBodyHash()].join(`
`)}async hexBodyHash(){let t=this.headers.get("X-Amz-Content-Sha256")||(this.service==="s3"&&this.signQuery?"UNSIGNED-PAYLOAD":null);if(t==null){if(this.body&&typeof this.body!="string"&&!("byteLength"in this.body))throw new Error("body must be a string, ArrayBuffer or ArrayBufferView, unless you include the X-Amz-Content-Sha256 header");t=te(await de(this.body||""))}return t}};async function U(e,t){let a=await crypto.subtle.importKey("raw",typeof e=="string"?ae.encode(e):e,{name:"HMAC",hash:{name:"SHA-256"}},!1,["sign"]);return crypto.subtle.sign("HMAC",a,ae.encode(t))}async function de(e){return crypto.subtle.digest("SHA-256",typeof e=="string"?ae.encode(e):e)}var ue=["0","1","2","3","4","5","6","7","8","9","a","b","c","d","e","f"];function te(e){let t=new Uint8Array(e),a="";for(let s=0;s<t.length;s++){let o=t[s];a+=ue[o>>>4&15],a+=ue[o&15]}return a}function pe(e){return e.replace(/[!'()*]/g,t=>"%"+t.charCodeAt(0).toString(16).toUpperCase())}function tt(e,t){let{hostname:a,pathname:s}=e;if(a.endsWith(".on.aws")){let i=a.match(/^[^.]{1,63}\.lambda-url\.([^.]{1,63})\.on\.aws$/);return i!=null?["lambda",i[1]||""]:["",""]}if(a.endsWith(".r2.cloudflarestorage.com"))return["s3","auto"];if(a.endsWith(".backblazeb2.com")){let i=a.match(/^(?:[^.]{1,63}\.)?s3\.([^.]{1,63})\.backblazeb2\.com$/);return i!=null?["s3",i[1]||""]:["",""]}let o=a.replace("dualstack.","").match(/([^.]{1,63})\.(?:([^.]{0,63})\.)?amazonaws\.com(?:\.cn)?$/),r=o&&o[1]||"",n=o&&o[2];if(n==="us-gov")n="us-gov-west-1";else if(n==="s3"||n==="s3-accelerate")n="us-east-1",r="s3";else if(r==="iot")a.startsWith("iot.")?r="execute-api":a.startsWith("data.jobs.iot.")?r="iot-jobs-data":r=s==="/mqtt"?"iotdevicegateway":"iotdata";else if(r==="autoscaling"){let i=(t.get("X-Amz-Target")||"").split(".")[0];i==="AnyScaleFrontendService"?r="application-autoscaling":i==="AnyScaleScalingPlannerFrontendService"&&(r="autoscaling-plans")}else n==null&&r.startsWith("s3-")?(n=r.slice(3).replace(/^fips-|^external-1/,""),r="s3"):r.endsWith("-fips")?r=r.slice(0,-5):n&&/-\d$/.test(r)&&!/-\d$/.test(n)&&([r,n]=[n,r]);return[Ze[r]||r,n||""]}globalThis.crypto||(globalThis.crypto=at);var w=process.env,v=(...e)=>console.log(new Date().toISOString(),"[worker]",...e),L=e=>new Promise(t=>setTimeout(t,e)),I=()=>new Date().toISOString();async function he(){let e=w.SSM_PREFIX;if(!e)return;let t="http://169.254.169.254/latest",s={"X-aws-ec2-metadata-token":await(await fetch(`${t}/api/token`,{method:"PUT",headers:{"X-aws-ec2-metadata-token-ttl-seconds":"300"}})).text()},o=(await(await fetch(`${t}/meta-data/iam/security-credentials/`,{headers:s})).text()).trim(),r=await(await fetch(`${t}/meta-data/iam/security-credentials/${o}`,{headers:s})).json(),n=w.AWS_REGION||"us-east-2",i=new D({accessKeyId:r.AccessKeyId,secretAccessKey:r.SecretAccessKey,sessionToken:r.Token,service:"ssm",region:n}),m;do{let p=await i.fetch(`https://ssm.${n}.amazonaws.com/`,{method:"POST",headers:{"Content-Type":"application/x-amz-json-1.1","X-Amz-Target":"AmazonSSM.GetParametersByPath"},body:JSON.stringify({Path:e,WithDecryption:!0,NextToken:m})});if(!p.ok)throw new Error(`SSM ${p.status}: ${await p.text()}`);let d=await p.json();for(let _ of d.Parameters??[])w[_.Name.split("/").pop()]??=_.Value;m=d.NextToken}while(m)}async function A(e,{method:t="GET",body:a,prefer:s="return=representation"}={}){let o=await fetch(`${w.SUPABASE_URL}/rest/v1/${e}`,{method:t,headers:{apikey:w.SUPABASE_SERVICE_ROLE_KEY,Authorization:`Bearer ${w.SUPABASE_SERVICE_ROLE_KEY}`,"Content-Type":"application/json",Prefer:s},body:a?JSON.stringify(a):void 0});if(!o.ok)throw new Error(`Supabase ${t} ${e.split("?")[0]}: ${o.status} ${(await o.text()).slice(0,300)}`);let r=await o.text();return r?JSON.parse(r):null}var R=async(e,t)=>(await A(`${e}?id=eq.${t}&select=*`))?.[0]??null,$=(e,t,a)=>A(`${e}?id=eq.${t}`,{method:"PATCH",body:{...a,...e==="jobs"?{}:{updated_at:I()}}}),P=(e,t)=>A(e,{method:"POST",body:t});async function N(e){let t=await R("jobs",e);return!t||t.status==="canceled"}var fe;function ge(){return fe??=new D({accessKeyId:w.R2_ACCESS_KEY_ID,secretAccessKey:w.R2_SECRET_ACCESS_KEY,service:"s3",region:"auto"}),fe}var we=()=>`https://${w.R2_ACCOUNT_ID}.r2.cloudflarestorage.com/${w.R2_BUCKET}`;async function z(e,t,a){let s=await ge().fetch(`${we()}/${e}`,{method:"PUT",body:t,headers:{"Content-Type":a}});if(!s.ok)throw new Error(`R2 PUT ${e}: ${s.status} ${await s.text()}`)}var E=class extends Error{constructor(){super("cancelado")}};async function _e(e,t){let{createWriteStream:a}=await import("node:fs"),{Readable:s}=await import("node:stream"),{pipeline:o}=await import("node:stream/promises"),r=await ge().fetch(`${we()}/${e}`);if(!r.ok)throw new Error(`R2 GET ${e}: ${r.status}`);await o(s.fromWeb(r.body),a(t))}import{readFile as st,writeFile as rt,rm as ye}from"node:fs/promises";import{spawn as ot}from"node:child_process";function H(e,t){return new Promise((a,s)=>{let o=ot(e,t,{stdio:["ignore","ignore","pipe"]}),r="";o.stderr.on("data",n=>r=(r+n).slice(-4e3)),o.on("error",s),o.on("close",n=>n===0?a():s(new Error(`${e} saiu com ${n}: ${r}`)))})}var se=w.FONT_FILE||"/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf";async function ve(e,{setStatus:t}){let a=`/tmp/${e.id}.mp4`,s=`/tmp/${e.id}.txt`,o=new Date().toLocaleString("pt-BR",{timeZone:"America/Sao_Paulo"});await rt(s,`Gerado na VM
${o}`);let r=[`drawtext=fontfile=${se}:text='TESTE OK':fontcolor=white:fontsize=110:x=(w-text_w)/2:y=h*0.30`,`drawtext=fontfile=${se}:textfile=${s}:fontcolor=0xd4d4d4:fontsize=54:line_spacing=18:x=(w-text_w)/2:y=h*0.45`,`drawtext=fontfile=${se}:text='%{eif\\:10-t\\:d}':fontcolor=0x84CC16:fontsize=220:x=(w-text_w)/2:y=h*0.62`].join(",");await H("ffmpeg",["-y","-f","lavfi","-i","color=c=0x111111:s=1080x1920:d=10:r=30","-f","lavfi","-i","anullsrc=r=44100:cl=stereo","-vf",r,"-t","10","-c:v","libx264","-preset","veryfast","-pix_fmt","yuv420p","-c:a","aac","-shortest","-movflags","+faststart",a]),await ye(s,{force:!0}),await t("uploading");let n=`jobs/${e.id}.mp4`;return await z(n,await st(a),"video/mp4"),await ye(a,{force:!0}),{output_key:n}}var nt=()=>w.OPENROUTER_MODEL_FAST||"deepseek/deepseek-v4-flash",it=()=>w.OPENROUTER_MODEL_WRITER||"google/gemini-2.5-flash",ct=()=>w.GEMINI_MODEL||"gemini-flash-latest",B=()=>w.OPENROUTER_MODEL_VISION||"google/gemini-2.5-flash";function be(e){if(!e)throw new Error("resposta vazia da IA");let t=e.replace(/^```(?:json)?\s*/i,"").replace(/```\s*$/i,"").trim();try{return JSON.parse(t)}catch{let a=t.indexOf("{"),s=t.lastIndexOf("}");if(a>=0&&s>a)return JSON.parse(t.slice(a,s+1));throw new Error(`JSON inv\xE1lido da IA: ${t.slice(0,200)}`)}}async function Se(e,t,a=3){let s;for(let o=0;o<a;o++)try{return await e()}catch(r){s=r,v(`${t} falhou (tentativa ${o+1}):`,r.message.slice(0,200)),await L(2e3*(o+1))}throw s}async function T({system:e,user:t,model:a,writer:s=!1,temperature:o=.4,label:r,tries:n=3}){let i=a||(s?it():nt());return Se(async()=>{let m=await fetch("https://openrouter.ai/api/v1/chat/completions",{method:"POST",headers:{Authorization:`Bearer ${w.OPENROUTER_API_KEY}`,"Content-Type":"application/json","X-Title":"fflow"},body:JSON.stringify({model:i,temperature:o,response_format:{type:"json_object"},messages:[...e?[{role:"system",content:e}]:[],{role:"user",content:t}]}),signal:AbortSignal.timeout(9e5)});if(!m.ok)throw new Error(`OpenRouter ${i}: ${m.status} ${(await m.text()).slice(0,300)}`);let p=await m.json();if(p.error)throw new Error(`OpenRouter ${i}: ${JSON.stringify(p.error).slice(0,300)}`);let d=be(p.choices?.[0]?.message?.content);return Object.defineProperty(d,"__usage",{value:p.usage??{},enumerable:!1}),d},r??`OpenRouter ${i}`,n)}var C={text:e=>({type:"text",text:e}),video:e=>({type:"video_url",video_url:{url:e}}),audio:(e,t="mp3")=>({type:"input_audio",input_audio:{data:e,format:t}}),image:e=>({type:"image_url",image_url:{url:e}})},W=(e,{model:t,temperature:a=.3,label:s="Gemini",tries:o=3}={})=>T({user:e,model:t||B(),temperature:a,label:s,tries:o});async function Ee(e,t){return w.GEMINI_API_KEY?Se(async()=>{let a=await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${ct()}:generateContent`,{method:"POST",headers:{"x-goog-api-key":w.GEMINI_API_KEY,"Content-Type":"application/json"},body:JSON.stringify({contents:[{parts:[{file_data:{file_uri:e}},{text:t}]}],generationConfig:{responseMimeType:"application/json",mediaResolution:"MEDIA_RESOLUTION_LOW"}})});if(!a.ok)throw new Error(`Gemini: ${a.status} ${(await a.text()).slice(0,300)}`);let o=(await a.json()).candidates?.[0]?.content?.parts?.map(r=>r.text??"").join("");return be(o)},"Gemini v\xEDdeo",2):W([C.video(e),C.text(t)],{label:"Gemini YouTube",tries:2})}var xe,lt=0,$e=new Set;function Oe(){return xe??=String(w.SERPER_API_KEYS||w.SERPER_API_KEY||"").split(/[,\s]+/).map(e=>e.trim()).filter(Boolean),xe}var Te=()=>Oe().length>0,Ae=e=>`\u2026${e.slice(-4)}`;async function Y(e,t,a="google.serper.dev"){let s=Oe();if(!s.length)throw new Error("nenhuma chave do Serper configurada");for(let o=0;o<s.length;o++){let r=lt++%s.length,n=s[r];if($e.has(n))continue;let i=await fetch(`https://${a}/${e}`,{method:"POST",headers:{"X-API-KEY":n,"Content-Type":"application/json"},body:JSON.stringify(t),signal:AbortSignal.timeout(2e4)});if(i.ok)return i.json();let m=(await i.text()).slice(0,200);if(i.status===401||i.status===403||/credit|quota|unauthori|invalid api key/i.test(m)){$e.add(n),v(`Serper: chave ${Ae(n)} fora do rod\xEDzio (${i.status} ${m})`);continue}if(i.status===429){v(`Serper: chave ${Ae(n)} limitada (429), tentando a pr\xF3xima`);continue}throw new Error(`Serper ${e}: ${i.status} ${m}`)}throw new Error(`todas as ${s.length} chaves do Serper est\xE3o sem cr\xE9dito ou inv\xE1lidas`)}async function Re(e,{num:t=10,gl:a="br",hl:s="pt-br",minWidth:o=800}={}){return((await Y("images",{q:e,num:t,gl:a,hl:s})).images??[]).filter(n=>n.imageUrl&&(!n.imageWidth||n.imageWidth>=o)).map(n=>({url:n.imageUrl,width:n.imageWidth,height:n.imageHeight,title:n.title,page:n.link,domain:n.domain||n.source}))}var M=e=>{try{return new URL(e).hostname.replace(/^www\./,"")}catch{return""}},ke=(e,t)=>{let a=M(e);return t.some(s=>{let o=s.trim().replace(/^https?:\/\//,"").replace(/^www\./,"").replace(/\/.*$/,"");return o&&(a===o||a.endsWith(`.${o}`))})},mt={pt:{gl:"br",hl:"pt-br"},en:{gl:"us",hl:"en"},es:{gl:"es",hl:"es"},fr:{gl:"fr",hl:"fr"},de:{gl:"de",hl:"de"},it:{gl:"it",hl:"it"}},Ne=e=>mt[String(e||"pt").slice(0,2)]??{hl:String(e).slice(0,2)},dt="Mozilla/5.0 (X11; Linux aarch64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36",ut=e=>e.replace(/&nbsp;/g," ").replace(/&amp;/g,"&").replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'").replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&#(\d+);/g,(t,a)=>String.fromCharCode(Number(a)));function pt(e){let t=e.replace(/<script[\s\S]*?<\/script>/gi," ").replace(/<style[\s\S]*?<\/style>/gi," ").replace(/<(nav|header|footer|aside|form|figure|noscript)[\s\S]*?<\/\1>/gi," "),a=t.match(/<article[\s\S]*?<\/article>/i)?.[0];return a&&a.length>1500&&(t=a),[...t.matchAll(/<(p|h2|h3|li)[^>]*>([\s\S]*?)<\/\1>/gi)].map(o=>ut(o[2].replace(/<[^>]+>/g," ")).replace(/\s+/g," ").trim()).filter(o=>o.length>40).join(`
`)}async function ft(e){try{let t=await fetch(e,{headers:{"User-Agent":dt,"Accept-Language":"pt-BR,pt;q=0.9,en;q=0.8"},signal:AbortSignal.timeout(15e3)});if(t.ok&&(t.headers.get("content-type")??"").includes("html")){let a=pt((await t.text()).slice(0,2e6));if(a.length>=600)return a}}catch{}try{let t=await Y("",{url:e},"scrape.serper.dev");return String(t.text??t.markdown??"")}catch(t){return v("n\xE3o consegui ler",e,t.message.slice(0,120)),""}}async function re(e,{news:t=!1,days:a=7,maxResults:s=6,lang:o="pt",read:r=!0}={}){let n={q:e,num:s,...Ne(o)};t&&a&&(n.tbs=a<=1?"qdr:d":a<=7?"qdr:w":a<=31?"qdr:m":"qdr:y");let i=await Y(t?"news":"search",n),m=(t?i.news:i.organic)??[],p=await Promise.all(m.slice(0,s).map(async(d,_)=>{let c=d.link,f=r?await ft(c):"";return{url:c,title:d.title,outlet:d.source||M(c),published_at:d.date??null,snippet:d.snippet??"",content:(f||d.snippet||"").slice(0,7e3),score:1-_/20,image:d.imageUrl??null}}));return{results:p,images:p.map(d=>d.image).filter(Boolean)}}async function qe(e,t,{news:a,limit:s=12}){let o=new Set,r=[],n=[];for(let p of e){let d=p.q??p;try{let{results:_,images:c}=await re(d,{news:a,lang:p.lang});n.push(...c);for(let f of _)o.has(f.url)||ke(f.url,t.blocked_sources??[])||!f.content||f.content.length<400||(o.add(f.url),r.push({...f,preferred:ke(f.url,t.preferred_sources??[])}))}catch(_){v("busca falhou:",d,_.message)}}r.sort((p,d)=>Number(d.preferred)-Number(p.preferred)||d.score-p.score);let i={};return{articles:r.filter(p=>(i[p.outlet]=(i[p.outlet]??0)+1)<=3).slice(0,s),images:[...new Set(n)].slice(0,30)}}var ht=(e="")=>{let t=String(e).split(":").map(Number);return t.some(Number.isNaN)?0:t.reduce((a,s)=>a*60+s,0)};async function F(e,{recentDays:t,maxDurationMin:a=45,lang:s="pt"}={}){let o={q:`${e} site:youtube.com`,num:10,...Ne(s)};return t&&(o.tbs=t<=7?"qdr:w":t<=31?"qdr:m":"qdr:y"),((await Y("videos",o)).videos??[]).filter(n=>/youtube\.com\/watch|youtu\.be\//.test(n.link??"")).map((n,i)=>{let m=n.link.match(/[?&]v=([\w-]{11})/)?.[1]??n.link.match(/youtu\.be\/([\w-]{11})/)?.[1];return{id:m,url:`https://www.youtube.com/watch?v=${m}`,title:n.title,channel:n.channel||n.source||"YouTube",published_at:n.date??null,views:null,rank:i,duration_s:ht(n.duration)}}).filter(n=>n.id&&(!n.duration_s||n.duration_s>=60&&n.duration_s<=a*60))}async function Pe(e,t=20){let a=w.YOUTUBE_API_KEY||w.GEMINI_API_KEY;if(!a)return[];let s=new URLSearchParams({part:"snippet",videoId:e,maxResults:String(t),order:"relevance",textFormat:"plainText",key:a}),o=await fetch(`https://www.googleapis.com/youtube/v3/commentThreads?${s}`).catch(()=>null);return o?.ok?((await o.json()).items??[]).map(r=>({text:r.snippet.topLevelComment.snippet.textDisplay.slice(0,300),likes:r.snippet.topLevelComment.snippet.likeCount})):[]}var Ce={noticias:{label:"Not\xEDcias / atualidades",news:!0,recentDays:7,structure:"gancho com o fato mais forte \u2192 contexto r\xE1pido \u2192 o que aconteceu (fatos confirmados) \u2192 como cada lado/ve\xEDculo est\xE1 contando \u2192 o que ningu\xE9m est\xE1 dizendo (\xE2ngulo pr\xF3prio) \u2192 o que pode acontecer agora \u2192 fechamento",rules:["Use apenas fatos confirmados por pelo menos 2 fontes independentes; o que s\xF3 uma fonte diz deve ser dito como 'segundo [ve\xEDculo]'.","Priorize not\xEDcias dos \xFAltimos dias; deixe claro quando algo \xE9 antigo ou contexto.","Compare como ve\xEDculos de pa\xEDses/linhas editoriais diferentes cobrem o mesmo fato e aponte contradi\xE7\xF5es.","Nunca invente n\xFAmeros, datas, nomes ou falas. Na d\xFAvida, n\xE3o afirme.","Separe fato de an\xE1lise: an\xE1lise sempre sinalizada ('isso pode indicar', 'a leitura de especialistas \xE9').","Cite a fonte na narra\xE7\xE3o quando o dado for forte ou pol\xEAmico."]},explicativo:{label:"Explicativo / educacional",news:!1,structure:"pergunta-gancho \u2192 por que isso importa \u2192 explica\xE7\xE3o em camadas (do simples ao profundo) \u2192 exemplos concretos e analogias \u2192 erro comum / mito \u2192 resumo memor\xE1vel \u2192 fechamento",rules:["Toda afirma\xE7\xE3o t\xE9cnica precisa estar apoiada nas fontes pesquisadas.","Explique como para um p\xFAblico leigo e curioso: analogias do dia a dia, sem jarg\xE3o sem explica\xE7\xE3o.","Traga pelo menos um mito ou erro comum e corrija com base nas fontes.","Prefira fontes de refer\xEAncia (universidades, \xF3rg\xE3os oficiais, publica\xE7\xF5es especializadas)."]},analise:{label:"An\xE1lise / opini\xE3o (esportes, mercado, cultura)",news:!0,recentDays:14,structure:"gancho com a tese \u2192 contexto e n\xFAmeros \u2192 o que a maioria est\xE1 dizendo \u2192 contraponto com dados \u2192 a tese do canal defendida com evid\xEAncias \u2192 o que observar daqui pra frente \u2192 fechamento",rules:["Opini\xE3o sempre apoiada em dados e fatos das fontes; deixe claro o que \xE9 opini\xE3o.","Apresente o argumento mais forte do lado contr\xE1rio antes de defender a tese.","N\xFAmeros (estat\xEDsticas, valores, placares) s\xF3 se estiverem nas fontes."]},narrativa:{label:"Narrativa / hist\xF3rias (terror, mist\xE9rio, casos)",news:!1,structure:"abertura imersiva no meio da a\xE7\xE3o \u2192 apresenta\xE7\xE3o do cen\xE1rio e personagens \u2192 escalada de tens\xE3o \u2192 reviravolta \u2192 cl\xEDmax \u2192 desfecho que fica na cabe\xE7a",rules:["O roteiro \xE9 100% original: a pesquisa serve s\xF3 para inspira\xE7\xE3o, ambienta\xE7\xE3o e detalhes veross\xEDmeis.","N\xE3o copie enredos, nomes ou falas de hist\xF3rias existentes.","Se for baseado em caso real, separe claramente o que \xE9 registrado do que \xE9 dramatiza\xE7\xE3o.","Escreva para ser ouvido: frases curtas, ritmo, suspense, descri\xE7\xF5es sensoriais."]},lista:{label:"Lista / curiosidades / top N",news:!1,structure:"gancho com o item mais surpreendente (sem revelar tudo) \u2192 itens em ordem crescente de impacto \u2192 o melhor por \xFAltimo \u2192 fechamento",rules:["Cada item precisa de pelo menos uma fonte que confirme a curiosidade.","Evite itens \xF3bvios ou repetidos em outros v\xEDdeos; traga o detalhe que surpreende."]},tutorial:{label:"Tutorial / receita / passo a passo",news:!1,structure:"resultado final primeiro (o que a pessoa vai conseguir) \u2192 o que precisa \u2192 passo a passo numerado \u2192 erros comuns e dicas \u2192 fechamento",rules:["Passos na ordem correta, com quantidades/medidas quando houver, confirmadas nas fontes.","Avise sobre riscos e cuidados quando existirem."]}},j=e=>Ce[e.content_type]??Ce.explicativo,V=e=>{let t=j(e);return[`Canal: ${e.name}`,`Nicho: ${e.niche||"(geral)"}`,e.description?`O que o canal quer: ${e.description}`:"",`Tipo de conte\xFAdo: ${t.label}`,`Tom de voz: ${e.tone||"envolvente, claro e direto"}`,"Idioma do v\xEDdeo: portugu\xEAs do Brasil",`Regras do tipo:
- ${t.rules.join(`
- `)}`,e.rules?`Regras extras do canal:
${e.rules}`:"",e.skill_md?`SKILL DO CANAL (manual aprendido dos v\xEDdeos de inspira\xE7\xE3o \u2014 tem prioridade sobre as regras gen\xE9ricas do tipo; siga \xE0 risca):
${e.skill_md.slice(0,12e3)}`:""].filter(Boolean).join(`
`)};function Ie(e,t,a){let s=j(e);return{system:"Voc\xEA \xE9 um produtor de pesquisa de um canal de v\xEDdeos. Planeja buscas que cobrem o tema por v\xE1rios \xE2ngulos e fontes. Responda s\xF3 JSON.",user:`${V(e)}

Tema do v\xEDdeo: ${t}
${a?`Pedido de ajuste do editor (considere na pesquisa): ${a}
`:""}
Crie as buscas:
- "web": 5 a 7 buscas para a web. Cubra \xE2ngulos diferentes (fatos, contexto/hist\xF3rico, dados, opini\xF5es divergentes, desdobramentos). ${s.news?"Como \xE9 not\xEDcia/atualidade, inclua buscas em ingl\xEAs e em outros idiomas relevantes ao tema para pegar ve\xEDculos internacionais.":"Inclua pelo menos 1 busca em ingl\xEAs para fontes de refer\xEAncia."}
- "youtube": 2 buscas para encontrar os v\xEDdeos mais relevantes sobre o tema no YouTube (em portugu\xEAs e ingl\xEAs).

Para cada busca, "lang" \xE9 o idioma da busca (pt, en, es, fr, de, it...).
JSON: {"web": [{"q": "...", "lang": "pt"}], "youtube": [{"q": "...", "lang": "pt"}]}`}}function Me(e){return`Voc\xEA est\xE1 analisando um v\xEDdeo do YouTube sobre o tema "${e}" para um produtor que vai fazer um v\xEDdeo pr\xF3prio sobre o mesmo assunto.
Responda em portugu\xEAs, s\xF3 JSON:
{
 "resumo": "o que o v\xEDdeo diz, em 3-5 frases",
 "lado_abordado": "qual a posi\xE7\xE3o, vi\xE9s ou recorte do v\xEDdeo",
 "argumentos": ["principais afirma\xE7\xF5es/argumentos, com n\xFAmeros se houver"],
 "omissoes": ["o que o v\xEDdeo N\xC3O cobriu, simplificou demais ou pode estar errado"],
 "ganchos": ["como o v\xEDdeo prende a aten\xE7\xE3o (abertura, perguntas, ritmo)"],
 "formato": "estilo visual e de narra\xE7\xE3o"
}`}function je(e,t,a,s,o){let r=a.map((i,m)=>`[A${m+1}] ${i.title} \u2014 ${i.outlet}${i.published_at?` (${i.published_at})`:""}
URL: ${i.url}
${i.content}`).join(`

---

`),n=s.map((i,m)=>`[V${m+1}] "${i.title}" \u2014 canal ${i.channel}${i.views?`, ${i.views.toLocaleString("pt-BR")} views`:""}
URL: ${i.url}
An\xE1lise: ${JSON.stringify(i.analysis)}
Coment\xE1rios mais relevantes: ${i.comments.slice(0,12).map(p=>p.text).join(" | ")}`).join(`

`);return{system:"Voc\xEA \xE9 um editor-chefe de pesquisa rigoroso. Cruza fontes, separa fato de opini\xE3o, encontra contradi\xE7\xF5es e lacunas. Nunca inventa nada que n\xE3o esteja nas fontes. Responda s\xF3 JSON.",user:`${V(e)}

Tema: ${t}
${o?`Pedido de ajuste do editor: ${o}
`:""}
FONTES DA WEB:
${r||"(nenhuma)"}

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
"confirmado" = true s\xF3 se 2+ fontes independentes dizem o mesmo.`}}function ze(e,t,a,s){let o=j(e),r=e.target_minutes||10,n=Number(e.library?.roteiro?.narracao?.palavras_por_minuto)||150,i=Math.round(r*n),m=e.library?.roteiro;return{system:"Voc\xEA \xE9 um roteirista profissional de YouTube que escreve narra\xE7\xE3o para ser OUVIDA (voz em off). Texto natural, ritmo bom, sem enrola\xE7\xE3o. Segue as regras do canal \xE0 risca e s\xF3 usa fatos do dossi\xEA. Responda s\xF3 JSON.",user:`${V(e)}

Tema: ${t}
Dura\xE7\xE3o-alvo: ${r} minutos (~${i} palavras de narra\xE7\xE3o no total, somando todas as cenas).
Estrutura: ${m?.estrutura?.length?`a do canal (skill) \u2014 ${m.estrutura.map(p=>`${p.parte} ~${p.duracao_pct}%`).join(" \u2192 ")}`:o.structure}
${m?`Aplique as t\xE9cnicas de reten\xE7\xE3o da skill: f\xF3rmula da intro, ganchos na frequ\xEAncia indicada, loops de curiosidade abertos e fechados, potes de ouro at\xE9 a grande recompensa, chamadas nos momentos indicados.
`:""}
${s?`Pedido de ajuste do editor (prioridade m\xE1xima): ${s}
`:""}
DOSSI\xCA:
${JSON.stringify(a)}

Escreva o roteiro dividido em cenas${m?' (o "visual" de cada cena deve seguir os tipos de cena, ritmo de cortes, c\xE2mera e transi\xE7\xF5es da skill)':" de 15 a 40 segundos"}. Para cada cena diga quais materiais visuais ela precisa:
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
}`}}function Ue(e,t,a,s){return{system:"Voc\xEA \xE9 o editor de pauta de um canal de v\xEDdeos. Escolhe temas com potencial de audi\xEAncia e que o canal consegue cobrir bem. Responda s\xF3 JSON.",user:`${V(e)}

O QUE EST\xC1 EM ALTA NA WEB:
${t.map(o=>`- ${o.title} (${o.outlet}) ${o.url}`).join(`
`)||"(nada)"}

V\xCDDEOS RECENTES NO YOUTUBE SOBRE O NICHO:
${a.map(o=>`- "${o.title}" \u2014 ${o.channel}${o.views?`, ${o.views.toLocaleString("pt-BR")} views`:""} ${o.url}`).join(`
`)||"(nada)"}

Temas que o canal j\xE1 fez recentemente (n\xE3o repita): ${s.join("; ")||"(nenhum)"}

Sugira 6 pautas. JSON: {"pautas": [{"titulo": "tema do v\xEDdeo em uma frase", "motivo": "por que agora e por que vai funcionar", "refs": ["url"]}]}`}}async function De(e){let{project_id:t,feedback:a}=e.payload??{},s=await R("projects",t);if(!s)throw new Error("projeto n\xE3o encontrado");let o=await R("channel_profiles",s.profile_id);if(!o)throw new Error("perfil do canal n\xE3o encontrado");let r=j(o),n=async i=>{if(await N(e.id))throw new E;v(t,i),await $("projects",t,{status:"pesquisando",progress:i,error:null})};try{await n("Planejando a pesquisa");let i=await T(Ie(o,s.topic,a)),m=(i.web??[]).slice(0,7),p=(i.youtube??[]).slice(0,2);await n(`Lendo mat\xE9rias (${m.length} buscas)`);let{articles:d,images:_}=await qe(m.length?m:[s.topic],o,{news:r.news,limit:12});if(!d.length)throw new Error("nenhuma mat\xE9ria encontrada para o tema \u2014 tente reformular");let c=[];if(o.use_youtube&&p.length){await n("Procurando v\xEDdeos no YouTube");let g=new Map;for(let x of p)try{let u=typeof x=="string"?{q:x}:x;for(let S of await F(u.q,{recentDays:r.news?30:void 0,lang:u.lang}))g.has(S.id)||g.set(S.id,S)}catch(u){v("youtube busca:",u.message)}let b=[...g.values()].sort((x,u)=>(u.views??0)-(x.views??0)||x.rank-u.rank).slice(0,3);for(let[x,u]of b.entries()){await n(`Assistindo v\xEDdeo ${x+1}/${b.length}: ${u.title.slice(0,60)}`);try{let[S,q]=await Promise.all([Ee(u.url,Me(s.topic)),Pe(u.id)]);c.push({...u,analysis:S,comments:q})}catch(S){v("v\xEDdeo falhou:",u.url,S.message)}}}await n("Cruzando fontes e montando o dossi\xEA");let f=await T({...je(o,s.topic,d,c,a),writer:!0,temperature:.2});f.imagens_encontradas=_,await n("Escrevendo o roteiro");let l=await T({...ze(o,s.topic,f,a),writer:!0,model:o.writer_model||void 0,temperature:.7});if(l.palavras=(l.cenas??[]).reduce((g,b)=>g+String(b.narracao??"").split(/\s+/).length,0),l.duracao_estimada_s=Math.round(l.palavras/150*60),await N(e.id))throw new E;await A(`sources?project_id=eq.${t}`,{method:"DELETE",prefer:"return=minimal"});let h=g=>(f.angulos_existentes??[]).find(b=>b.url===g)?.angulo??null,y=[...d.map(g=>({project_id:t,kind:"artigo",url:g.url,title:g.title,outlet:g.outlet,published_at:g.published_at,summary:g.snippet?.slice(0,600)??null,angle:h(g.url),data:{preferred:g.preferred}})),...c.map(g=>({project_id:t,kind:"youtube",url:g.url,title:g.title,outlet:g.channel,published_at:g.published_at,summary:g.analysis?.resumo??null,angle:g.analysis?.lado_abordado??null,data:{views:g.views,duration_s:g.duration_s,analysis:g.analysis,comments:g.comments.slice(0,10)}}))];return y.length&&await P("sources",y),await $("projects",t,{status:"aguardando_aprovacao",progress:`Roteiro pronto \u2014 ${d.length} mat\xE9rias e ${c.length} v\xEDdeos analisados`,dossier:f,script:l}),{}}catch(i){throw i instanceof E?await $("projects",t,{status:"cancelado",progress:"Cancelado"}).catch(()=>{}):await $("projects",t,{status:"erro",error:String(i.message).slice(0,1e3)}).catch(()=>{}),i}}async function Le(e){let{profile_id:t}=e.payload??{},a=await R("channel_profiles",t);if(!a)throw new Error("perfil do canal n\xE3o encontrado");let s=j(a),o=a.niche||a.name,r=[];for(let[d,_]of[[`${o} not\xEDcias`,"pt"],[`${o} news`,"en"]])try{let{results:c}=await re(d,{news:!0,days:s.news?3:14,maxResults:8,lang:_,read:!1});r.push(...c)}catch(c){v("sugest\xE3o busca:",c.message)}let n=[];if(a.use_youtube)try{n=(await F(o,{recentDays:7,maxDurationMin:90})).slice(0,10)}catch(d){v("sugest\xE3o youtube:",d.message)}let i=await A(`projects?profile_id=eq.${t}&select=topic&order=created_at.desc&limit=30`),p=((await T({...Ue(a,r.slice(0,16),n,(i??[]).map(d=>d.topic)),temperature:.8})).pautas??[]).slice(0,8).map(d=>({profile_id:t,title:String(d.titulo??"").slice(0,300),reason:d.motivo??null,refs:Array.isArray(d.refs)?d.refs:[]})).filter(d=>d.title);if(!p.length)throw new Error("a IA n\xE3o devolveu pautas");return await P("topic_suggestions",p),{}}var gt=25,wt="fflow/1.0 (coleta de materiais para v\xEDdeos; contato: painel fflow)",ne="Mozilla/5.0 (X11; Linux aarch64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36",_t=(e="")=>e.includes("png")?"png":e.includes("webp")?"webp":"jpg",yt=(e="")=>e.replace(/<[^>]+>/g,"").replace(/\s+/g," ").trim();async function vt(e,t,a){let s=[...e];await Promise.all(Array.from({length:t},async()=>{for(;s.length;)await a(s.shift())}))}async function X(e){let t=await fetch(e,{headers:{"User-Agent":ne},signal:AbortSignal.timeout(2e4)});if(!t.ok)throw new Error(`download ${t.status}`);let a=t.headers.get("content-type")??"";if(!a.startsWith("image/"))throw new Error(`n\xE3o \xE9 imagem (${a})`);let s=Buffer.from(await t.arrayBuffer());if(s.length<8e3||s.length>15e6)throw new Error(`tamanho estranho (${s.length})`);return{buf:s,ct:a}}async function bt(e){let t=await fetch(e,{headers:{"User-Agent":ne},signal:AbortSignal.timeout(15e3)});if(!t.ok)return null;let a=(await t.text()).slice(0,3e5),s=a.match(/<meta[^>]+property=["']og:image(?::secure_url)?["'][^>]+content=["']([^"']+)["']/i)??a.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i)??a.match(/<meta[^>]+name=["']twitter:image["'][^>]+content=["']([^"']+)["']/i);return s?new URL(s[1].replace(/&amp;/g,"&"),e).href:null}async function St(e){let t=new URLSearchParams({action:"query",format:"json",generator:"search",gsrsearch:`filetype:bitmap ${e}`,gsrnamespace:"6",gsrlimit:"8",prop:"imageinfo",iiprop:"url|extmetadata|mime|size",iiurlwidth:"1920"}),a=await fetch(`https://commons.wikimedia.org/w/api.php?${t}`,{headers:{"User-Agent":wt}});if(!a.ok)return null;let s=Object.values((await a.json()).query?.pages??{}).sort((o,r)=>(o.index??0)-(r.index??0));for(let o of s){let r=o.imageinfo?.[0];if(!r||!/jpe?g|png/.test(r.mime)||r.width<800)continue;let n=r.extmetadata??{};return{url:r.thumburl||r.url,page:r.descriptionurl,credit:`${yt(n.Artist?.value)||"Autor desconhecido"} / Wikimedia Commons (${n.LicenseShortName?.value??"licen\xE7a livre"})`}}return null}var J;async function Et(){return J??=import("playwright").then(({chromium:e})=>e.launch({args:["--no-sandbox","--disable-dev-shm-usage"]})),J}var xt=/^(aceitar|aceito|aceitar todos|aceitar tudo|concordo|accept|accept all|i agree|agree|ok|entendi|got it|allow all|permitir todos)$/i;async function $t(e){let a=await(await Et()).newContext({viewport:{width:1280,height:900},deviceScaleFactor:1.5,userAgent:ne,locale:"pt-BR"});try{let s=await a.newPage();await s.goto(e,{waitUntil:"domcontentloaded",timeout:3e4}),await s.waitForTimeout(2500);for(let p of s.frames()){let d=await p.$$("button, a[role=button], [role=button]").catch(()=>[]);for(let _ of d.slice(0,200)){let c=(await _.innerText().catch(()=>"")||"").trim();if(xt.test(c)){await _.click({timeout:2e3}).catch(()=>{});break}}}await s.waitForTimeout(800);let o=await s.$eval('meta[property="og:image"]',p=>p.content).catch(()=>null);await s.evaluate(()=>{for(let p of document.querySelectorAll("body *")){let d=getComputedStyle(p).position;(d==="fixed"||d==="sticky")&&p.style.setProperty("display","none","important")}document.documentElement.style.overflow="auto",document.body.style.overflow="auto"});let r=await s.$("article h1, main h1, h1"),n={x:0,y:0,width:1280,height:720};if(r){await r.scrollIntoViewIfNeeded().catch(()=>{});let p=await r.boundingBox();if(p){let d=await s.evaluate(()=>window.scrollY),_=Math.max(0,p.y+d-80),c=Math.max(0,Math.min(p.x-40,380));n={x:c,y:_,width:Math.min(1280-c,Math.max(900,p.width+80)),height:720}}}let i=await s.screenshot({clip:n,fullPage:!0,type:"png"}),m=await s.title();return{buf:i,og:o?new URL(o,e).href:null,title:m}}finally{await a.close().catch(()=>{})}}async function He(e){let{project_id:t}=e.payload??{},a=await R("projects",t);if(!a?.script)throw new Error("projeto sem roteiro");let s=a.script.cenas??[],o=async r=>{if(await N(e.id))throw new E;await $("projects",t,{status:"coletando",progress:r,error:null})};try{await o("Organizando a lista de materiais"),await A(`assets?project_id=eq.${t}`,{method:"DELETE",prefer:"return=minimal"});let r=[],n=new Set;for(let l of s)for(let h of l.materiais??[]){let y=h.tipo,g=typeof h.url=="string"&&h.url.startsWith("http")?h.url:null;if(y==="manchete"&&g){if(n.has(`m:${g}`))continue;n.add(`m:${g}`)}r.push({scene:l.n,tipo:y,url:g,descricao:h.descricao??""})}let i=r.filter(l=>l.tipo!=="grafico").slice(0,gt),m=r.filter(l=>l.tipo==="grafico"),p=i.filter(l=>l.tipo==="imagem"&&!l.url),d={};if(p.length){let l=await T({system:"Voc\xEA transforma descri\xE7\xF5es de imagens em termos curtos de busca em ingl\xEAs para o Wikimedia Commons. Responda s\xF3 JSON.",user:`Para cada item, 2 a 4 palavras em ingl\xEAs (nomes pr\xF3prios, lugares, objetos). JSON: {"termos": ["...", ...]} na mesma ordem.
${p.map((h,y)=>`${y+1}. ${h.descricao}`).join(`
`)}`,temperature:0}).catch(()=>({termos:[]}));p.forEach((h,y)=>d[r.indexOf(h)]=l.termos?.[y]||h.descricao)}let _=0,c=0,f=async(l,h,y)=>{let g=`projects/${t}/assets/${String(l.scene??0).padStart(2,"0")}-${l.kind}-${Date.now()}-${Math.random().toString(36).slice(2,6)}.${_t(y)}`;await z(g,h,y),await P("assets",[{project_id:t,...l,r2_key:g}]),c++};return await vt(i,3,async l=>{try{if(l.tipo==="manchete"){let h=await $t(l.url);if(await f({scene:l.scene,kind:"manchete",source_url:l.url,credit:M(l.url),license:"editorial",description:h.title||l.descricao},h.buf,"image/png"),h.og){let y=await X(h.og).catch(()=>null);y&&await f({scene:l.scene,kind:"imagem",source_url:l.url,credit:M(l.url),license:"editorial",description:`Imagem da mat\xE9ria: ${h.title||l.descricao}`,meta:{image_url:h.og}},y.buf,y.ct)}}else if(l.tipo==="imagem"&&l.url){let h=await bt(l.url);if(!h)throw new Error("mat\xE9ria sem imagem principal");let y=await X(h);await f({scene:l.scene,kind:"imagem",source_url:l.url,credit:M(l.url),license:"editorial",description:l.descricao,meta:{image_url:h}},y.buf,y.ct)}else if(l.tipo==="imagem"){let h=d[r.indexOf(l)]||l.descricao,y=0,g=await St(h).catch(()=>null);if(g){let b=await X(g.url).catch(()=>null);b&&(await f({scene:l.scene,kind:"imagem",source_url:g.page,credit:g.credit,license:"livre",description:l.descricao,meta:{image_url:g.url,busca:h,fonte:"wikimedia"}},b.buf,b.ct),y++)}if(Te()){let b=l.descricao.slice(0,120),x=await Re(b).catch(u=>(v("Google Imagens:",u.message.slice(0,160)),[]));for(let u of x.slice(0,4)){let S=await X(u.url).catch(()=>null);if(S){await f({scene:l.scene,kind:"imagem",source_url:u.page??u.url,credit:u.domain??M(u.page??u.url),license:"editorial",description:l.descricao,meta:{image_url:u.url,busca:b,fonte:"google",verificar_direitos:!0,titulo:u.title}},S.buf,S.ct),y++;break}}}if(!y)throw new Error(`nenhuma imagem encontrada para "${h}"`)}}catch(h){if(h instanceof E)throw h;v("material falhou:",l.tipo,l.url??l.descricao,h.message.slice(0,160)),await P("assets",[{project_id:t,scene:l.scene,kind:l.tipo==="manchete"?"manchete":"imagem",source_url:l.url,license:"editorial",description:l.descricao,meta:{falhou:!0,erro:h.message.slice(0,300)}}]).catch(()=>{})}_++,await o(`Coletando materiais ${_}/${i.length}`)}),m.length&&await P("assets",m.map(l=>({project_id:t,scene:l.scene,kind:"grafico",license:"livre",description:l.descricao,meta:{pendente:!0}}))),await $("projects",t,{status:"materiais_prontos",progress:`${c} materiais coletados${m.length?`, ${m.length} gr\xE1ficos para gerar`:""}`}),{}}catch(r){throw r instanceof E?await $("projects",t,{status:"cancelado",progress:"Cancelado"}).catch(()=>{}):await $("projects",t,{status:"erro",error:String(r.message).slice(0,1e3)}).catch(()=>{}),r}finally{if(J){let r=await J.catch(()=>null);J=void 0,await r?.close().catch(()=>{})}}}import{spawn as Tt}from"node:child_process";import{mkdir as Rt,readFile as Q,readdir as kt,rm as ie,writeFile as Nt}from"node:fs/promises";var At=e=>{let t=Math.floor(e/60);return`${t}:${(e-t*60).toFixed(2).padStart(5,"0")}`};function Ye(e,t,a){let s=t.shots.map(o=>{let r=Math.max(0,o.start_frame-t.start_frame),n=Math.min(t.frames,o.end_frame-t.start_frame+1);return`Plano ${o.n}: segundos ${r}\u2013${n} deste v\xEDdeo (${o.frames} frames, ${o.dur_s.toFixed(2)}s reais, come\xE7a em ${At(o.start_s)} do original) \xB7 c\xE2mera medida: ${o.camera.movimentos.join("+")}${o.camera.movimentos[0]!=="parado"?` (zoom ${o.camera.zoom_total}, pan x ${o.camera.pan_x}, y ${o.camera.pan_y}, ${o.camera.easing})`:""} \xB7 movimento dos elementos ${o.movimento_elementos}`}).join(`
`);return`Voc\xEA \xE9 um diretor de arte e editor de v\xEDdeo analisando FRAME A FRAME um trecho de um v\xEDdeo de refer\xEAncia do canal "${e.name}" (nicho: ${e.niche||"geral"}).
O objetivo \xE9 documentar a linguagem visual para recriar o ESTILO (n\xE3o copiar o conte\xFAdo).

IMPORTANTE: este trecho foi "esticado": cada segundo deste v\xEDdeo \xE9 UM frame do original (o original roda a ${Math.round(a)} fps). Ent\xE3o voc\xEA est\xE1 vendo TODOS os frames, um por um. Movimentos que aqui parecem lentos acontecem ${Math.round(a)}\xD7 mais r\xE1pido no original \u2014 descreva como eles s\xE3o no original (ex.: 12 frames = ${(12/a).toFixed(2)}s).

Os planos abaixo foram detectados por medi\xE7\xE3o autom\xE1tica de todos os frames (cortes e n\xFAmeros de c\xE2mera s\xE3o exatos; use-os como verdade e descreva o que os n\xFAmeros n\xE3o mostram):
${s}

Para CADA plano, responda em portugu\xEAs:
- enquadramento: plano (detalhe, close, m\xE9dio, aberto, plano geral, tela cheia de gr\xE1fico/texto...)
- camera: como a c\xE2mera se move e como esse movimento \xE9 sentido (suave, brusco, parallax, c\xE2mera virtual 2.5D...)
- animacao: como os elementos/personagens se movem \u2014 quadros-chave, squash & stretch, se a anima\xE7\xE3o \xE9 em 1s/2s/3s (quantos frames repetem), entradas e sa\xEDdas, timing em frames
- textura: acabamento visual (flat, papel, gr\xE3o, 3D, foto real, recorte, pintura, glow, sombra...)
- profundidade: camadas (fundo, meio, frente), desfoque, parallax, ilumina\xE7\xE3o
- elementos: lista do que comp\xF5e a cena
- texto_na_tela: textos/legendas/n\xFAmeros e como aparecem (fonte, cor, anima\xE7\xE3o de entrada, em quantos frames)
- transicao_entrada: como este plano come\xE7a (corte seco, corte no movimento, fade, dissolve, wipe, zoom-through, whip pan, match cut, morph, glitch...) e quantos frames dura
- cores: cores dominantes e inten\xE7\xE3o (contraste, destaque)
- funcao: para que serve o plano na narrativa (mostrar dado, emo\xE7\xE3o, contexto, revela\xE7\xE3o, transi\xE7\xE3o...)

JSON: {"planos": [{"n": 1, "enquadramento": "", "camera": "", "animacao": "", "textura": "", "profundidade": "", "elementos": [], "texto_na_tela": "", "transicao_entrada": "", "cores": "", "funcao": ""}]}
Inclua TODOS os planos listados (${t.shots.map(o=>o.n).join(", ")}).`}function Je(e){return`Voc\xEA \xE9 um roteirista especialista em reten\xE7\xE3o no YouTube. Assista/ou\xE7a o v\xEDdeo inteiro do canal de refer\xEAncia "${e.name}" (nicho: ${e.niche||"geral"}) e destrinche o roteiro para aprender as T\xC9CNICAS (n\xE3o para copiar o conte\xFAdo).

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
}`}function Ke(e,t,a,s){return{system:"Voc\xEA \xE9 diretor criativo e roteirista-chefe. Transforma an\xE1lises de v\xEDdeos de refer\xEAncia em um manual de estilo preciso e acion\xE1vel para uma equipe (e para IAs) produzir v\xEDdeos novos com a mesma linguagem, sem copiar conte\xFAdo. Usa os n\xFAmeros medidos como regra. Responda s\xF3 JSON.",user:`Canal: ${e.name}
Nicho: ${e.niche||"(geral)"}
Descri\xE7\xE3o do que o dono quer: ${e.description||"(n\xE3o informada)"}

ESTAT\xCDSTICAS MEDIDAS EM TODOS OS FRAMES DOS V\xCDDEOS DE REFER\xCANCIA (verdade, use os n\xFAmeros):
${JSON.stringify(t)}

AN\xC1LISE VISUAL POR PLANO (amostra):
${JSON.stringify(a)}

ROTEIROS DESTRINCHADOS:
${JSON.stringify(s)}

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
`;var K=Number(w.STUDY_CHUNK_FRAMES||300),qt=Number(w.STUDY_CONCURRENCY||3),ce=()=>w.OPENROUTER_MODEL_STUDY||B(),Pt=()=>w.OPENROUTER_MODEL_SYNTH||w.OPENROUTER_MODEL_STUDY||B(),Z=e=>{if(!e.length)return 0;let t=[...e].sort((s,o)=>s-o),a=Math.floor(t.length/2);return t.length%2?t[a]:(t[a-1]+t[a])/2},ee=(e,t)=>{if(!e.length)return 0;let a=[...e].sort((s,o)=>s-o);return a[Math.min(a.length-1,Math.floor(t/100*a.length))]},O=e=>Math.round(e*1e3)/1e3;async function Be(e,t,a){let s=e.map((r,n)=>[r,n]),o=[];return await Promise.all(Array.from({length:t},async()=>{for(;s.length;){let[r,n]=s.shift();o[n]=await a(r,n)}})),o}function Ct(e,t,a,s,o){return new Promise((r,n)=>{let i=Tt("python3",[e,t,a,s],{stdio:["ignore","pipe","pipe"]}),m="",p="";i.stdout.on("data",d=>{p+=d;let _=p.split(`
`);p=_.pop();for(let c of _)c.startsWith("PROGRESS")&&o(c.split(" ").slice(1))}),i.stderr.on("data",d=>m=(m+d).slice(-3e3)),i.on("error",n),i.on("close",d=>d===0?r():n(new Error(`medi\xE7\xE3o falhou (${d}): ${m}`)))})}function It(e,t){let a=[],s=null,o=()=>s&&a.push(s)&&(s=null);for(let r of e){if(r.frames>K){o();for(let n=0;n<r.frames;n+=K){let i=r.start_s+n/t,m=r.start_s+Math.min(r.frames,n+K)/t;a.push({start_s:i,end_s:m,start_frame:r.start_frame+n,frames:Math.min(K,r.frames-n),shots:[r]})}continue}s&&s.frames+r.frames>K&&o(),s??={start_s:r.start_s,end_s:r.start_s,start_frame:r.start_frame,frames:0,shots:[]},s.shots.push(r),s.frames+=r.frames,s.end_s=r.start_s+r.dur_s}return o(),a}function Mt(e){let t=new Map;for(let a of e)for(let s of a?.planos??[]){let o=t.get(s.n);if(!o)t.set(s.n,{...s});else for(let[r,n]of Object.entries(s))r==="n"||!n||(Array.isArray(n)?o[r]=[...new Set([...o[r]??[],...n])]:String(o[r]??"")!==String(n)&&(o[r]=o[r]?`${o[r]} | ${n}`:n))}return[...t.values()].sort((a,s)=>a.n-s.n)}async function jt(e,t,a,s,o){let r=`/tmp/study/${a.id}`;await ie(r,{recursive:!0,force:!0}),await Rt(`${r}/thumbs`,{recursive:!0});let n=`${r}/source.mp4`;try{await o("baixando o v\xEDdeo"),await _e(a.r2_key,n);let i=0;await Ct(s,n,`${r}/metrics.json`,`${r}/thumbs`,([u,S])=>{Date.now()-i<8e3||(i=Date.now(),o(u==="thumbs"?"salvando miniaturas dos planos":`medindo frames ${u}/${S}`).catch(()=>{}))});let m=JSON.parse(await Q(`${r}/metrics.json`,"utf8"));if(await N(e.id))throw new E;await o(`subindo ${m.shots.length} miniaturas`);let p=`channels/${t.id}/videos/${a.id}/shots`,d=new Set(await kt(`${r}/thumbs`));await Be(m.shots.filter(u=>u.thumb&&d.has(u.thumb)),6,async u=>{await z(`${p}/${u.thumb}`,await Q(`${r}/thumbs/${u.thumb}`),"image/jpeg"),u.thumb_key=`${p}/${u.thumb}`}),await $("inspiration_videos",a.id,{metrics:m,duration_s:m.duration_s,fps:m.fps,frames:m.frames,progress:`${m.frames} frames medidos, ${m.shots.length} planos`});let _=It(m.shots,m.fps),c=0,f=0,l=await Be(_,qt,async(u,S)=>{if(await N(e.id))throw new E;let q=`${r}/chunk-${S}.mp4`;try{await H("ffmpeg",["-y","-ss",(u.start_frame/m.fps).toFixed(4),"-i",n,"-frames:v",String(u.frames),"-an","-vf","scale=-2:'min(480,ih)',setpts=N/TB","-r","1","-c:v","libx264","-preset","veryfast","-crf","27","-pix_fmt","yuv420p",q]);let k=(await Q(q)).toString("base64"),me=await W([C.text(Ye(t,u,m.fps)),C.video(`data:video/mp4;base64,${k}`)],{model:ce(),label:"Gemini visual"});return f+=me.__usage?.prompt_tokens??0,me}catch(k){if(k instanceof E)throw k;return v("trecho falhou:",u.start_s,k.message.slice(0,200)),{planos:[],erro:k.message.slice(0,200)}}finally{await ie(q,{force:!0}),c++,await o(`Gemini vendo frame a frame: trecho ${c}/${_.length}`).catch(()=>{})}}),h=Mt(l),y=l.filter(u=>u.erro).length,g={todos_os_frames:!0,fps_original:m.fps,trechos:_.length,trechos_com_falha:y,tokens:f,modelo:ce(),planos:h};if(h.length===0)throw new Error(`o Gemini n\xE3o conseguiu analisar os frames (${l.find(u=>u.erro)?.erro??"?"})`);await $("inspiration_videos",a.id,{visual:g}),await o("destrinchando o roteiro e as t\xE9cnicas de reten\xE7\xE3o");let b;if(a.youtube_url)b=C.video(a.youtube_url);else{let u=`${r}/audio.mp3`,S=m.duration_s>2400?"16k":"32k";await H("ffmpeg",["-y","-i",n,"-vn","-ac","1","-ar","16000","-b:a",S,u]),b=C.audio((await Q(u)).toString("base64"),"mp3")}let x=await W([C.text(Je(t)),b],{model:ce(),label:"Gemini roteiro"});return await $("inspiration_videos",a.id,{script:x,title:a.title||x.titulo_percebido||null,status:"pronto",error:null,progress:`${m.frames} frames \xB7 ${m.shots.length} planos \xB7 todos os frames vistos pelo Gemini${y?` (${y} trechos falharam)`:""}`}),{...a,metrics:m,visual:g,script:x}}finally{await ie(r,{recursive:!0,force:!0})}}function zt(e){let t=e.flatMap(c=>c.metrics?.shots??[]),a=e.reduce((c,f)=>c+Number(f.metrics?.duration_s??0),0),s=t.map(c=>c.dur_s),o=c=>c.reduce((f,l)=>(f[l]=(f[l]??0)+1,f),{}),r=(c,f)=>Object.fromEntries(Object.entries(c).sort((l,h)=>h[1]-l[1]).map(([l,h])=>[l,Math.round(h/f*100)])),n=o(t.flatMap(c=>c.camera.movimentos)),i=t.filter(c=>c.camera.movimentos[0]!=="parado"),m=t.filter(c=>c.camera.movimentos.some(f=>f.startsWith("zoom"))),p=o(e.flatMap(c=>(c.visual?.planos??[]).map(f=>String(f.transicao_entrada??"").toLowerCase().split(/[,.(;|]/)[0].trim()).filter(Boolean))),d={};for(let c of t)for(let f of c.paleta??[]){let l=parseInt(f.hex.slice(1),16),y=`#${[l>>16&255,l>>8&255,l&255].map(g=>Math.min(255,Math.round(g/24)*24)).map(g=>g.toString(16).padStart(2,"0")).join("")}`;d[y]=(d[y]??0)+f.peso*c.dur_s}let _=Object.values(d).reduce((c,f)=>c+f,0)||1;return{videos:e.map(c=>({titulo:c.title,duracao_s:c.metrics?.duration_s,fps:c.metrics?.fps,frames:c.metrics?.frames,planos:c.metrics?.shots?.length,mediana_plano_s:O(Z((c.metrics?.shots??[]).map(f=>f.dur_s)))})),total_frames_medidos:e.reduce((c,f)=>c+Number(f.metrics?.frames??0),0),total_planos:t.length,duracao_plano_s:{mediana:O(Z(s)),p10:O(ee(s,10)),p25:O(ee(s,25)),p75:O(ee(s,75)),p90:O(ee(s,90))},cortes_por_minuto:O(a?t.length/a*60:0),camera_pct_dos_planos:r(n,t.length||1),zoom_tipico_pct:O(Z(m.map(c=>Math.abs(c.camera.zoom_total-1)*100))),easing_pct_dos_movimentos:r(o(i.map(c=>c.camera.easing)),i.length||1),movimento_elementos_mediana:O(Z(t.map(c=>c.movimento_elementos))),brilho_medio:O(t.reduce((c,f)=>c+f.brilho*f.dur_s,0)/(a||1)),saturacao_media:O(t.reduce((c,f)=>c+f.saturacao*f.dur_s,0)/(a||1)),transicoes_pct:r(p,Object.values(p).reduce((c,f)=>c+f,0)||1),paleta_global:Object.entries(d).sort((c,f)=>f[1]-c[1]).slice(0,10).map(([c,f])=>({hex:c,peso:O(f/_)}))}}function Ut(e,t=160){let a=e.flatMap(o=>{let r=new Map((o.metrics?.shots??[]).map(n=>[n.n,n]));return(o.visual?.planos??[]).map(n=>{let i=r.get(n.n);return{video:o.title?.slice(0,40),t:i?.start_s,dur_s:i?.dur_s,camera_medida:i?`${i.camera.movimentos.join("+")} z${i.camera.zoom_total} ${i.camera.easing}`:void 0,...n}})});if(a.length<=t)return a;let s=a.length/t;return Array.from({length:t},(o,r)=>a[Math.floor(r*s)])}async function We(e){let{profile_id:t}=e.payload??{},a=await R("channel_profiles",t);if(!a)throw new Error("canal n\xE3o encontrado");let s=o=>$("channel_profiles",t,o);try{let o=await A(`inspiration_videos?profile_id=eq.${t}&r2_key=not.is.null&status=neq.aguardando_upload&order=created_at`);if(!o.length)throw new Error("suba pelo menos 1 v\xEDdeo de inspira\xE7\xE3o (MP4) antes de estudar");let r="/tmp/fflow-measure.py";await Nt(r,Ge);let n=[];for(let[_,c]of o.entries()){if(await N(e.id))throw new E;let f=`V\xEDdeo ${_+1}/${o.length}`;if(c.status==="pronto"&&c.metrics&&c.visual&&c.script&&!e.payload?.force){n.push(c);continue}let l=async h=>{await $("inspiration_videos",c.id,{status:"analisando",progress:h,error:null}),await s({study_status:"estudando",study_progress:`${f} \xB7 ${h}`,study_error:null})};try{n.push(await jt(e,a,c,r,l))}catch(h){if(h instanceof E)throw h;v("v\xEDdeo falhou:",c.id,h.message),await $("inspiration_videos",c.id,{status:"erro",error:String(h.message).slice(0,800)})}}if(!n.length)throw new Error("nenhum v\xEDdeo p\xF4de ser analisado \u2014 veja o erro em cada v\xEDdeo");await s({study_status:"estudando",study_progress:"Montando a biblioteca e a skill do canal"});let i=zt(n),m=await T({...Ke(a,i,Ut(n),n.map(_=>_.script)),model:Pt(),label:"s\xEDntese da biblioteca",temperature:.4}),{skill_md:p,...d}=m;return d.estatisticas=i,d.gerado_em=new Date().toISOString(),d.videos_usados=n.map(_=>_.id),await s({library:d,skill_md:String(p??""),study_status:"pronto",study_progress:`Biblioteca pronta \xB7 ${i.total_frames_medidos.toLocaleString("pt-BR")} frames e ${i.total_planos} planos analisados`,study_error:null}),{}}catch(o){throw o instanceof E?await s({study_status:"erro",study_progress:"Cancelado",study_error:"cancelado"}).catch(()=>{}):await s({study_status:"erro",study_error:String(o.message).slice(0,1e3)}).catch(()=>{}),o}}import{writeFile as Dt}from"node:fs/promises";var Lt=["SUPABASE_URL","SUPABASE_SERVICE_ROLE_KEY","R2_ACCOUNT_ID","R2_ACCESS_KEY_ID","R2_SECRET_ACCESS_KEY","R2_BUCKET"],Ht=["OPENROUTER_API_KEY"],Yt={test:ve,research:De,suggest:Le,collect:He,study:We},Jt=w.BUSY_FILE||"/opt/worker/busy",Fe=()=>Dt(Jt,I()).catch(()=>{}),Xe=Number(w.IDLE_MINUTES||5)*6e4,Kt=5e3,Qe=w.DISABLE_SHUTDOWN!=="1",G=e=>A("worker_state?id=eq.1",{method:"PATCH",body:{status:e,last_seen:I(),updated_at:I()}}),le=(e,t)=>A(`jobs?id=eq.${e}&status=neq.canceled`,{method:"PATCH",body:t}),Gt=async()=>(await A("rpc/claim_next_job",{method:"POST",body:{}}))?.[0]??null;async function Bt(e){v("job",e.id,e.kind);let t=Yt[e.kind];Fe();let a=setInterval(Fe,6e4);try{if(!t)throw new Error(`tipo de job desconhecido: ${e.kind}`);if(e.kind!=="test"){let o=Ht.filter(r=>!w[r]);if(e.kind!=="study"&&!w.SERPER_API_KEYS&&!w.SERPER_API_KEY&&o.push("SERPER_API_KEYS"),o.length)throw new Error(`chaves ausentes na VM: ${o.join(", ")}`)}let s=await t(e,{setStatus:o=>le(e.id,{status:o})})??{};await le(e.id,{status:"done",finished_at:I(),...s}),v("ok",e.id)}catch(s){if(s instanceof E)return v("cancelado",e.id);v("erro",e.id,s.message),await le(e.id,{status:"error",error:String(s.message).slice(0,1e3),finished_at:I()}).catch(()=>{})}finally{clearInterval(a)}}async function Wt(){v(`ocioso h\xE1 ${Xe/6e4} min \u2014 desligando`),await G("offline").catch(()=>{}),Qe&&Ve("shutdown",["-h","now"],{stdio:"ignore",detached:!0}),process.exit(0)}async function Ft(){v("iniciando"),await he();for(let a of Lt)if(!w[a])throw new Error(`vari\xE1vel ausente: ${a}`);await A("jobs?status=in.(rendering,uploading)",{method:"PATCH",body:{status:"queued"}}).catch(a=>v(a.message)),await G("online");let e=setInterval(()=>G("online").catch(a=>v("heartbeat",a.message)),3e4),t=Date.now();for(;;){try{let a=await Gt();if(a){await Bt(a),t=Date.now();continue}}catch(a){v("loop",a.message)}if(Date.now()-t>Xe)return clearInterval(e),Wt();await L(Kt)}}process.on("SIGTERM",async()=>{await G("offline").catch(()=>{}),process.exit(0)});Ft().catch(async e=>{v("fatal",e.message),await G("offline").catch(()=>{}),Qe&&(await L(12e4),Ve("shutdown",["-h","now"],{stdio:"ignore",detached:!0})),process.exit(0)});
/*! Bundled license information:

aws4fetch/dist/aws4fetch.esm.mjs:
  (**
   * @license MIT <https://opensource.org/licenses/MIT>
   * @copyright Michael Hart 2024
   *)
*/
