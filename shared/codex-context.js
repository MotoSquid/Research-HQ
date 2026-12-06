'use strict';
const fs=require('fs'),path=require('path');
const excluded=p=>/(^|[\/])(?:\.git|\.private|private|\.ssh|\.gnupg|\.aws|node_modules|credentials?|secrets?)([\/]|$)/i.test(p)||/(credential|secret|token|\.env|authorization)|\.(pem|key|p12|pfx)$/i.test(path.basename(p));
function within(p,r){const q=path.relative(r,p);return q===''||(!q.startsWith('..'+path.sep)&&q!=='..'&&!path.isAbsolute(q));}
function literalAt(s,i){const quote=s[i],slash=String.fromCharCode(92);if(![34,39,96].includes(s.charCodeAt(i)))return null;let v='';for(let j=i+1;j<s.length;j++){const c=s[j];if(c===quote)return {value:v,end:j+1};if(quote.charCodeAt(0)===96&&c==='$'&&s[j+1]==='{')return null;if(c===slash){const n=s[++j];if(n===undefined)return null;if(n==='n')v+=String.fromCharCode(10);else if(n==='r')v+=String.fromCharCode(13);else if(n==='t')v+=String.fromCharCode(9);else if([92,34,39,96,36].includes(n.charCodeAt(0)))v+=n;else v+=slash+n;}else v+=c;if(v.length>65536)return null;}return null;}
function wrappedCommands(raw){
 if(typeof raw!=='string'||raw.length>131072)return [];
 const out=[];const re=/\btools\.exec_command\s*\(\s*\{\s*cmd\s*:\s*/g;let m;
 while((m=re.exec(raw))&&out.length<8){const l=literalAt(raw,re.lastIndex);if(!l)continue;const rest=raw.slice(l.end);if(!/^\s*[,}]/.test(rest))continue;let wd=null;const w=rest.match(/^\s*,\s*workdir\s*:\s*/);if(w)wd=literalAt(rest,w[0].length)?.value||null;out.push({cmd:l.value,workdir:wd});re.lastIndex=l.end;}
 return out;
}
function commandReference(raw,cwd,roots,wd){
 if(typeof raw!=='string'||!raw||raw.length>65536)return null;
 const base=typeof wd==='string'&&roots.some(r=>within(path.resolve(cwd,wd),r))?path.resolve(cwd,wd):cwd;
 const resolve=(v,from=base)=>{if(typeof v!=='string'||!v||v.length>400||!/^[A-Za-z0-9_./+@ -]+$/.test(v))return null;const p=path.resolve(from,v);if(excluded(p)||!roots.some(r=>within(p,r)))return null;try{const real=fs.realpathSync(p);return !excluded(real)&&roots.some(r=>within(real,r))?p:null;}catch{return null;}};
 // Never parse heredoc bodies, shell substitutions, source code, or tool output.
 const header=raw.split(/<<[-]?\s*['"]?[A-Za-z_][A-Za-z0-9_]*['"]?/)[0];
 let current=base;const hits=[];
 for(const line of header.split('\n').slice(0,12)){
  if(/\$\(|\x60/.test(line))continue;
  const cd=line.match(/^\s*cd\s+(?:"([^"]+)"|'([^']+)'|([A-Za-z0-9_./+@-]+))\s*(?:&&|;|$)/);
  let remaining=line;
  if(cd){const p=resolve(cd[1]||cd[2]||cd[3],current);if(!p)continue;current=p;hits.push(p);remaining=line.slice(cd[0].length);}
  // A path must be a standalone literal token in a recognized command segment.
  // We report a command reference, never infer that it was read or written.
  const parts=remaining.match(/(?:[^'"|;&]+|"[^"]*"|'[^']*')+/g)||[];
  for(let seg of parts){seg=seg.trim().replace(/^rtk\s+(?:proxy\s+)?/,'');const head=seg.match(/^([A-Za-z0-9_-]+)/)?.[1];if(!['cat','read','sed','rg','grep','ls','head','tail','wc','nl','stat','find','git','diff','test','tee','node','python','python3','awk','tar','cp','mv','mkdir','touch','npm'].includes(head))continue;
   const toks=seg.match(/"[^"]*"|'[^']*'|[^\s"'<>]+/g)||[];
   for(let i=1;i<toks.length;i++){let v=toks[i];if(/^['"]/.test(v))v=v.slice(1,-1);if(v.startsWith('-')||(!v.includes('/')&&!/\.[A-Za-z0-9]{1,12}$/.test(v)))continue;const p=resolve(v,current);if(p)hits.push(p);}
  }
 }
 const unique=[...new Set(hits)].filter(p=>!roots.includes(p));if(unique.length){const p=unique.at(-1);return {path:p,mode:'command',reason:unique.length>1?'Multiple literal command references · last listed':'Literal command path reference'};}
 if(current!==cwd&&resolve(current))return {path:current,mode:'command',reason:'Explicit command directory'};
 return null;
}
function codexContext(raw,cwd,roots){const cmds=wrappedCommands(raw);if(cmds.length!==1)return null;return commandReference(cmds[0].cmd,cwd,roots,cmds[0].workdir);}
function resultExit(output){let values=[];if(Array.isArray(output))values=output.filter(v=>v?.type==='input_text'&&typeof v.text==='string'&&v.text.length<1024*1024).map(v=>{try{return JSON.parse(v.text);}catch{return null;}});else if(output&&typeof output==='object')values=[output];else if(typeof output==='string'){try{values=[JSON.parse(output)];}catch{const m=output.match(/^Process exited with code (\d+)$/m);if(m)return Number(m[1]);}}const codes=values.filter(v=>Number.isInteger(v?.exit_code)).map(v=>v.exit_code);return codes.length?(codes.find(v=>v!==0)??0):null;}
module.exports={wrappedCommands,commandReference,codexContext,resultExit};
