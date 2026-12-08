import os,pty,fcntl,termios,struct,subprocess,select,time,re,tempfile
from pathlib import Path
def run_test():
 m,s=pty.openpty()
 fcntl.ioctl(s,termios.TIOCSWINSZ,struct.pack('HHHH',36,90,0,0))
 p=subprocess.Popen(['node','uplink.js'],stdin=s,stdout=s,stderr=s,env={**os.environ,'TERM':'xterm-256color'})
 os.close(s)
 buf=b''
 def read_until(needle,timeout=2):
  nonlocal buf
  stop=time.monotonic()+timeout
  while needle not in buf and time.monotonic()<stop:
   if select.select([m],[],[],.1)[0]:
    try:buf+=os.read(m,65536)
    except OSError:break
  assert needle in buf, (needle,buf[-500:])
 try:
  read_until(b'PROJECT WEB')
  assert b'\x1b[?1049h' in buf
  read_until(b'OpenCode')
  assert any(0x2800<=ord(c)<=0x28ff for c in buf.decode('utf-8','replace'))
  os.write(m,b'+');read_until(b'2x')
  os.write(m,b'm');read_until(b'2x HEAT')
  os.write(m,b'3');read_until(b'FOLLOW Grok')
  os.write(m,b'f');read_until(b'1x HEAT')
  os.write(m,b'w');read_until(b'DIRECTORY')
  buf=b'';os.write(m,b'+++++++++');read_until(b'DIRECTORY   10x')
  buf=b'';os.write(m,b'+p');read_until(b'PAUSED   DIRECTORY   10x')
  buf=b'';os.write(m,b'p');read_until(b'LIVE   DIRECTORY   10x')
  buf=b'';os.write(m,b'w+++++++++');read_until(b'PROJECT WEB   10x')
  buf=b'';os.write(m,b'++p');read_until(b'PAUSED   PROJECT WEB   10x')
  buf=b'';os.write(m,b'p');read_until(b'LIVE   PROJECT WEB   10x')

  os.write(m,b'p');read_until(b'PAUSED')
  os.write(m,b'q');read_until(b'\x1b[?1049l')
  assert p.wait(timeout=2)==0
  print('PTY test PASS: live Braille graph, agent roster, zoom, mode switch, pause and alternate-screen cleanup')
 finally:
  if p.poll() is None:p.terminate();p.wait(timeout=2)
  os.close(m)
run_test()
