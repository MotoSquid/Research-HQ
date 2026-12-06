import os,pty,fcntl,termios,struct,subprocess,select,time,re,signal,sys,tempfile
esc=b'\x1b'
m,s=pty.openpty()
fcntl.ioctl(s,termios.TIOCSWINSZ,struct.pack('HHHH',36,90,0,0))
tmp=tempfile.TemporaryDirectory();open(os.path.join(tmp.name,'sample.js'),'w').write('sample metadata only');p=subprocess.Popen(['node','uplink.js','--no-color','--project',tmp.name]+sys.argv[1:],stdin=s,stdout=s,stderr=s,env={**os.environ,'TERM':'xterm-256color'})
os.close(s)
buf=b'';seen=b''
def read_frame(expect,timeout=3):
 global buf,seen
 until=time.monotonic()+timeout
 while time.monotonic()<until:
  a=buf.find(esc+b'[H');b=buf.find(esc+b'[J',a+3) if a>=0 else -1
  if b>=0:
   raw=buf[a+3:b];buf=buf[b+3:]
   t=re.sub(rb'\x1b\[[0-?]*[ -/]*[@-~]',b'',raw).decode('utf-8','replace').replace('\r','')
   if any(expect in line for line in t.splitlines()[:2]):return t
   continue
  if select.select([m],[],[],.1)[0]:
   try:d=os.read(m,65536)
   except OSError:break
   buf+=d;seen+=d
 raise AssertionError(('frame timeout',expect,buf[-300:]))
def button(frame,label,fragment=False):
 for row,line in enumerate(frame.splitlines(),1):
  if label in line:
   x=line.index(label)+3
   packet=esc+f'[<0;{x};{row}M'.encode()
   if fragment:os.write(m,packet[:5]);time.sleep(.02);os.write(m,packet[5:])
   else:os.write(m,packet)
   os.write(m,esc+f'[<0;{x};{row}m'.encode())
   return
 raise AssertionError('button missing '+label)
try:
 frame=read_frame('PROJECT WEB   1x HUB')
 os.write(m,b'p');frame=read_frame('PAUSED   PROJECT WEB   1x HUB')
 os.write(m,b'c');frame=read_frame('CLASSIC')
 os.write(m,b'c');frame=read_frame('CONSTELLATION')
 os.write(m,b'c');frame=read_frame('HUB')
 # Tap the displayed filename rather than assuming a hardcoded position.
 for row,line in enumerate(frame.splitlines(),1):
  if 'sample.js' in line and row>5:
   x=line.index('sample.js')+3
   os.write(m,esc+f'[<0;{x};{row}M'.encode()+esc+f'[<0;{x};{row}m'.encode())
   break
 else:raise AssertionError('sample label not displayed')
 frame=read_frame('NODE INSPECTOR');assert 'Path: sample.js' in frame and 'Size: 20 bytes' in frame and 'None observed while connected' in frame
 button(frame,'[ CLOSE ]');frame=read_frame('PAUSED   PROJECT WEB   1x HUB')
 os.write(m,b'q')
 deadline=time.monotonic()+3
 while time.monotonic()<deadline and esc+b'[?1049l' not in seen:
  if select.select([m],[],[],.1)[0]:
   try:seen+=os.read(m,65536)
   except OSError:break
 assert p.wait(timeout=2)==0
 assert esc+b'[?1002l' in seen and esc+b'[?1006l' in seen and esc+b'[?1049l' in seen
 print('Inspector PTY PASS: classic/constellation switch, real filename tap, metadata and close restore map')
finally:
 if p.poll() is None:p.terminate();p.wait(timeout=2)
 os.close(m)
