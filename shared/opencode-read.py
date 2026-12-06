"""Bounded read-only metadata adapter for OpenCode session_v2."""
import json, os, pathlib, re, shlex, sqlite3, sys, time

MAX_SESSIONS=32
MAX_PARTS=48
def inside(p,r):
    try:return os.path.commonpath([p,r])==r
    except (ValueError,TypeError):return False
def valid(raw,cwd,roots):
    if not isinstance(raw,str) or not raw or len(raw)>400 or any(ord(c)<32 for c in raw):return None
    p=os.path.abspath(os.path.join(cwd,raw))
    real=os.path.realpath(p)
    for candidate in (p,real):
        if re.search(r'(^|/)(\.git|\.private|private|\.ssh|\.gnupg|\.aws|node_modules|credentials?|secrets?|\.cache|\.venv)(/|$)',candidate,re.I) or re.search(r'credential|secret|token|\.env|authorization|claim\.json|\.(pem|key|p12|pfx)$',os.path.basename(candidate),re.I):return None
    return p if os.path.exists(p) and any(inside(p,r) and inside(real,os.path.realpath(r)) for r in roots) else None
def shell_ref(command,cwd,roots):
    # Literal shell references only. No execution, expansion, script-body parsing
    # or inference that a command actually edited a file.
    if not isinstance(command,str) or len(command)>4096 or any(x in command for x in ('\n','\r','<<','$','\x60',';','|','&','>','<')):return None
    try:tokens=shlex.split(command)
    except ValueError:return None
    if tokens[:2]==['rtk','proxy']:tokens=tokens[2:]
    elif tokens[:1]==['rtk']:tokens=tokens[1:]
    if not tokens or tokens[0] not in ('cat','head','tail','ls','stat','wc','sed','rg','grep','find','git','read','nl','diff'):return None
    hits=[]
    for token in tokens[1:]:
        if token.startswith('-') or not ('/' in token or '.' in token):continue
        p=valid(token,cwd,roots)
        if p and p not in hits:hits.append(p)
    return hits[0] if len(hits)==1 else None
def read(db,roots,now):
    roots=[os.path.abspath(r) for r in roots if isinstance(r,str) and os.path.isabs(r) and r not in ('/',str(pathlib.Path.home()))][:12]
    if not roots:return []
    con=sqlite3.connect(pathlib.Path(db).resolve().as_uri()+'?mode=ro',uri=True,timeout=.15)
    con.execute('PRAGMA query_only=ON')
    deadline=time.monotonic()+.65
    con.set_progress_handler(lambda:int(time.monotonic()>deadline),1000)
    try:
        # Select only session metadata and specific tool fields, not messages,
        # prompts, output, credentials, edit contents, or account information.
        scope=' OR '.join('(directory=? OR substr(directory,1,?)=?)' for _ in roots)
        params=[v for r in roots for v in (r,len(r)+1,r+'/')]
        cols='id,parent_id,directory,agent,time_updated,time_busy,time_idle'
        rows=con.execute('SELECT '+cols+' FROM session_v2 WHERE time_archived IS NULL AND ('+scope+') ORDER BY max(coalesce(time_updated,0),coalesce(time_idle,0),coalesce(time_busy,0)) DESC LIMIT ?',params+[MAX_SESSIONS]).fetchall()
        byid={r[0]:r for r in rows if valid(r[2],r[2],roots)}
        # An older parent may be outside the recent window: fetch by exact ID.
        for r in list(byid.values()):
            parent=r[1]
            for _ in range(5):
                if not parent or parent in byid:break
                p=con.execute('SELECT '+cols+' FROM session_v2 WHERE id=? AND time_archived IS NULL',(parent,)).fetchone()
                if not p or not valid(p[2],p[2],roots):break
                byid[parent]=p;parent=p[1]
        out=[]
        for sid,parent,cwd,role,updated,busy,idle in byid.values():
            updated=int(updated or 0);busy=int(busy or 0);idle=int(idle or 0)
            last=max(updated,busy,idle)
            active=busy>idle and 0<=now-max(updated,busy)<=120000
            target=None
            if last>=now-300000 and last<=now+5000:
                # JSON projection avoids copying giant tool results or source text.
                sql="""SELECT time_updated, json_extract(data,'$.name'), json_extract(data,'$.state.status'),
                  CASE WHEN json_extract(data,'$.name') IN ('read','write','edit','grep','glob')
                  THEN coalesce(json_extract(data,'$.state.input.path'),json_extract(data,'$.state.input.filePath'),json_extract(data,'$.state.input.file_path')) END,
                  CASE WHEN json_extract(data,'$.name')='shell' AND length(json_extract(data,'$.state.input.command'))<=4096
                  THEN json_extract(data,'$.state.input.command') END
                  FROM session_part WHERE session_id=? AND type='tool' AND time_updated>=?
                  ORDER BY time_updated DESC LIMIT ?"""
                for t,name,state,raw,cmd in con.execute(sql,(sid,max(now-300000,busy),MAX_PARTS)):
                    if not isinstance(t,int) or t>now+5000:continue
                    pending=state in ('running','streaming','pending')
                    if state!='completed' and not (pending and active and now-t<=120000):continue
                    if name in ('read','write','edit','grep','glob'):
                        p=valid(raw,cwd,roots);mode='edit' if name in ('write','edit') else 'read'
                    elif name=='shell':
                        p=shell_ref(cmd,cwd,roots);mode='command'
                    else:continue
                    if p:
                        target={'path':p,'t':t,'mode':mode,'kind':'pending' if pending else 'logged'}
                        break
            out.append({'id':sid,'parent':parent,'cwd':cwd,'role':role if isinstance(role,str) and re.fullmatch(r'[A-Za-z0-9_-]{1,40}',role) else 'agent','last':last,'active':active,'target':target})
        return out
    finally:con.close()
if __name__=='__main__':
    try:
        args=json.loads(sys.stdin.read(65536))
        print(json.dumps({'ok':True,'sessions':read(args['db'],args['roots'],args['now'])},separators=(',',':')))
    except (sqlite3.Error,OSError,ValueError,KeyError,TypeError):
        print('{"ok":false,"sessions":[]}')
