#!/usr/bin/env python3
"""Copy a linked qt-shim/wasm build with another /app/main.rkt, without relinking (used for the --trace measurement runs).

usage: swap-main.py <cmake-build-dir> <program.rkt> <outdir>
"""
import os
import re
import shutil
import sys

src,prog,dst=sys.argv[1:]
os.makedirs(dst,exist_ok=True)
for f in os.listdir(src):
    if f.startswith('racketqt_wasm.') and f.rsplit('.',1)[1] in('html','wasm') or f in('qtloader.js','qtlogo.svg'): shutil.copy(f'{src}/{f}',dst)
js=open(f'{src}/racketqt_wasm.js').read(); data=open(f'{src}/racketqt_wasm.data','rb').read(); new=open(prog,'rb').read(); n=len(data)
js,a=re.subn(r'\{filename:"/app/main.rkt",start:0,end:\d+\}',f'{{filename:"/app/main.rkt",start:{n},end:{n+len(new)}}}',js)
js,b=re.subn(rf'remote_package_size:{n}\b',f'remote_package_size:{n+len(new)}',js); assert a==b==1
open(f'{dst}/racketqt_wasm.js','w').write(js); open(f'{dst}/racketqt_wasm.data','wb').write(data+new)
