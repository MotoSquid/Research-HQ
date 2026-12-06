import os,pty,fcntl,termios,struct,subprocess,select,time,re,signal,sys
esc=b'\x1b'
m,s=pty.openpty()
fcntl.ioctl(s,termios.TIOCSWINSZ,struct.pack('HHHH',36,90,0,0))
p=subprocess.Popen(['node','uplink.js','--no-color']+sys.argv[1:],stdin=s,stdout=s,stderr=s,env={**os.environ,'TERM':'xterm-256color'})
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
 frame=read_frame('PROJECT WEB   1x');assert esc+b'[?1002h' in seen and esc+b'[?1006h' in seen
 os.write(m,b'p');frame=read_frame('PAUSED   PROJECT WEB   1x')
 button(frame,'[  +  ]',True);frame=read_frame('PAUSED   PROJECT WEB   2x')
 # Verify actual camera coordinates, not merely a changed status line.
 button(frame,'[ RIGHT ]');frame=read_frame('X 0.10 Y 0.00')
 button(frame,'[ LEFT ]');frame=read_frame('X 0.00 Y 0.00')
 # Both rows of pan hit area must pan, never zoom. Test a touch
 # release without press (Termux compatibility) in the lower half.
 row=next(i for i,l in enumerate(frame.splitlines(),1) if '[ LEFT ]' in l)
 x=frame.splitlines()[row-1].index('[ LEFT ]')+3
 assert row>8
 os.write(m,esc+f'[<0;{x};{row+1}m'.encode())
 frame=read_frame('X -0.10 Y 0.00')
 assert '2x' in frame.splitlines()[0]
 button(frame,'[ RIGHT ]');frame=read_frame('X 0.00 Y 0.00')
 # Zoom and pan live on opposite sides of the map, even after resizing.
 assert next(i for i,l in enumerate(frame.splitlines(),1) if '[ LEFT ]' in l)-next(i for i,l in enumerate(frame.splitlines(),1) if '[  -  ]' in l)>5

 button(frame,'[  UP  ]');frame=read_frame('X 0.00 Y -0.10')
 button(frame,'[ DOWN ]');frame=read_frame('X 0.00 Y 0.00')
 before=frame
 os.write(m,esc+b'[<0;40;14M'+esc+b'[<32;46;17M'+esc+b'[<0;46;17m')
 frame=read_frame('PAUSED   PROJECT WEB   2x');assert frame.splitlines()[4:22]!=before.splitlines()[4:22]
 button(frame,'[  +  ]');frame=read_frame('PAUSED   PROJECT WEB   3x')
 for z in range(4,11):
  button(frame,'[  +  ]');frame=read_frame('PAUSED   PROJECT WEB   '+str(z)+'x')
 for z in range(9,2,-1):
  button(frame,'[  -  ]');frame=read_frame('PAUSED   PROJECT WEB   '+str(z)+'x')

 button(frame,'[  -  ]');frame=read_frame('PAUSED   PROJECT WEB   2x')
 # A release-only tap on the second row of the wide touch bar.
 x=frame.splitlines()[2].index('[  -  ]')+3
 os.write(m,esc+f'[<0;{x};4m'.encode());frame=read_frame('PAUSED   PROJECT WEB   1x')

 button(frame,'[ DIR ]');frame=read_frame('PAUSED   DIRECTORY   1x')
 for z in range(2,11):
  button(frame,'[  +  ]');frame=read_frame('PAUSED   DIRECTORY   '+str(z)+'x')
 button(frame,'[ FIT ]');frame=read_frame('PAUSED   DIRECTORY   1x')
 fcntl.ioctl(m,termios.TIOCSWINSZ,struct.pack('HHHH',28,57,0,0));p.send_signal(signal.SIGWINCH)
 frame=read_frame('PAUSED   DIRECTORY   1x');assert len(frame.splitlines())==28
 button(frame,'[  +  ]');frame=read_frame('PAUSED   DIRECTORY   2x')
 os.write(m,b'q')
 deadline=time.monotonic()+3
 while time.monotonic()<deadline and esc+b'[?1049l' not in seen:
  if select.select([m],[],[],.1)[0]:
   try:seen+=os.read(m,65536)
   except OSError:break
 assert p.wait(timeout=2)==0
 assert esc+b'[?1002l' in seen and esc+b'[?1006l' in seen and esc+b'[?1049l' in seen
 print('Touch PTY PASS: actual SGR tap packets, fragmented input, drag changes map, +/-/fit, 10x web and directory, mode toggle, resize hit boxes, mouse cleanup')
finally:
 if p.poll() is None:p.terminate();p.wait(timeout=2)
 os.close(m)
