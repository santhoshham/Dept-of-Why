import re,subprocess,glob,os
from concurrent.futures import ThreadPoolExecutor
import tempfile;D=tempfile.mkdtemp()
jobs=[]
for p in sorted(glob.glob("content/rust/*.md")):
    for k,b in enumerate(re.findall(r"```rust\n(.*?)```",open(p).read(),re.S)):
        n=os.path.basename(p)[:-3]; jobs.append((n,k,b))
def go(j):
    n,k,b=j; full="fn main()" in b; src=b if full else "#![allow(unused)]\nfn main(){\n"+b+"\n}"
    f=f"{D}/{n}_{k}"; open(f+".rs","w").write(src)
    c=subprocess.run(["rustc","--edition","2021","-A","warnings",f+".rs","-o",f],capture_output=True,text=True)
    if c.returncode: return n,k,"NO COMPILE "+c.stderr.split("\n")[0]
    if not full: return n,k,"compiles (fragment)"
    r=subprocess.run([f],capture_output=True,text=True,timeout=20); return n,k,f"exit {r.returncode} {r.stdout!r}"[:260]
with ThreadPoolExecutor(6) as e:
    for r in e.map(go,jobs): print(*r)
