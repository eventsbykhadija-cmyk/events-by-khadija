import re, os
files=[]
for dp,_,fs in os.walk('src'):
    for f in fs:
        if f.endswith('.jsx'):
            files.append(os.path.join(dp,f))
for fp in files:
    s=open(fp).read()
    orig=s
    s=re.sub(r"\s*whileHover=\{\{[^}]*\}\}\n", "\n", s)
    s=re.sub(r"\s*whileTap=\{\{[^}]*\}\}\n", "\n", s)
    if s!=orig:
        open(fp,'w').write(s)
print("done")
