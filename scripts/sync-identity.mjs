import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve,join,dirname} from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
const repo='theroyatlas/builder-context',digest=s=>createHash('sha256').update(s).digest('hex');
const site='https://theroyatlas.github.io/portfolio-astro';
const targets={'generated/public.json':['src/data/identity.json','public/identity.json'],'generated/resume.html':['public/resume.html'],'AI_CONTEXT.md':['public/ai-context.md'],'generated/introductions.md':['public/introductions.md']};
// The canonical source repository is private, so links into it are 404 for visitors.
// The committed snapshot keeps every fact but drops those links.
const privateUrl=/https:\/\/github\.com\/theroyatlas\/builder-context[^\s)"'<]*/g;
export function publicize(source,text){
  if(source==='generated/public.json'){
    const bundle=JSON.parse(text);
    if(bundle.profile?.links)delete bundle.profile.links.context;
    for(const e of bundle.evidence??[])if(typeof e.url==='string'&&e.url.match(privateUrl))e.url=null;
    return JSON.stringify(bundle,null,2)+'\n';
  }
  return text
    .replace(/<a href="https:\/\/github\.com\/theroyatlas\/builder-context[^"]*">[^<]*<\/a>/g,`<a href="${site}/identity/">${site.replace('https://','')}/identity/</a>`)
    .replace(/\[([^\]]+)\]\(https:\/\/github\.com\/theroyatlas\/builder-context[^)]*\)/g,'$1')
    .replace(privateUrl,`${site}/identity.json`);
}
export async function verifySnapshot(root){
  const receipt=JSON.parse(await readFile(join(root,'public/identity-source.json'),'utf8'));
  for(const [source,paths]of Object.entries(targets))for(const path of paths)if(digest(await readFile(join(root,path),'utf8'))!==receipt.files[source])throw Error(`Stale/mixed offline snapshot: ${path}`);
  return receipt;
}
// Default: verify the snapshot committed in this repository (no network, no token).
// Refresh it from a local checkout: IDENTITY_SOURCE_DIR=<path to builder-context> npm run sync:identity
// Fetch from GitHub instead (only works while builder-context is public): IDENTITY_ONLINE=1
export async function syncIdentity({root=fileURLToPath(new URL('../',import.meta.url)),local=process.env.IDENTITY_SOURCE_DIR,commit=process.env.IDENTITY_SOURCE_COMMIT,offline=process.env.IDENTITY_ONLINE!=='1'}={}){
  if(offline&&!local)return verifySnapshot(root);
  let sha=commit;
  if(!local&&!sha){const r=await fetch(`https://api.github.com/repos/${repo}/commits/main`,{headers:process.env.GH_TOKEN?{Authorization:`Bearer ${process.env.GH_TOKEN}`}:{},signal:AbortSignal.timeout(30000)});if(!r.ok)throw Error(`Source lookup: ${r.status}`);sha=(await r.json()).sha;}
  if(!local&&!/^[a-f0-9]{40}$/.test(sha))throw Error('Immutable source commit required');
  async function get(path){if(local)return readFile(join(local,path),'utf8');const r=await fetch(`https://raw.githubusercontent.com/${repo}/${sha}/${path}`,{signal:AbortSignal.timeout(30000)});if(!r.ok)throw Error(`Source ${path}: ${r.status}`);return r.text();}
  const manifest=JSON.parse(await get('generated/export-manifest.json')),contents=new Map();
  for(const path of Object.keys(targets)){const value=await get(path);if(digest(value)!==manifest.files[path])throw Error(`Export hash mismatch: ${path}`);contents.set(path,value);}
  const bundle=JSON.parse(contents.get('generated/public.json')),{revision,...payload}=bundle;
  if(bundle.schemaVersion!==1||digest(JSON.stringify(payload))!==revision||manifest.revision!==revision)throw Error('Bundle content revision mismatch');
  const accepted=['owner-confirmed','published-baseline','owner-attested'];
  if(bundle.profile?.github!=='theroyatlas'||[bundle.profile,...bundle.projects,...bundle.competitions].some(p=>p.visibility!=='public'||!accepted.includes(p.review?.state))||bundle.evidence.some(e=>e.visibility!=='public'))throw Error('Private or proposed material rejected');
  if(!contents.get('generated/resume.html').includes(revision)||!contents.get('AI_CONTEXT.md').includes(revision))throw Error('Mixed export revisions');
  async function put(path,value){await mkdir(dirname(join(root,path)),{recursive:true});await writeFile(join(root,path),value);}
  const files={};
  for(const [source,paths]of Object.entries(targets)){const value=publicize(source,contents.get(source));files[source]=digest(value);for(const path of paths)await put(path,value);}
  const receipt={repository:repo,commit:sha??'local-checkout',revision,snapshot:'public: links into the private source repository removed',sourceFiles:manifest.files,files};
  await put('public/identity-source.json',JSON.stringify(receipt,null,2)+'\n');
  await put('public/llms.txt',`# Roy Wang\nContext: ${site}/ai-context.md\nFacts: ${site}/identity.json\nIntroductions: ${site}/introductions.md\nRevision: ${revision}\nNew facts require Roy’s personal review. No inferred awards, roles or traction.\n`);
  return receipt;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)console.log(await syncIdentity());
