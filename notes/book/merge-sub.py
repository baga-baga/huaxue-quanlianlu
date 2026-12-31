# 只用过一次，不要再跑：sub-5-12.json 之后逐条人工核过、改过，重跑会把那些改动盖掉。确实要重来，在命令末尾加 --force。
# 把补稿工作流（journal.jsonl）交回来的 map 并成 notes/book/sub-5-12.json，再跑 mkbook.py
import json,sys,re
if '--force' not in sys.argv: sys.exit('sub-5-12.json 已经人工改过，重跑会盖掉；确实要重来就加 --force')
sys.argv.remove('--force')
T=json.load(open(__import__('os').path.dirname(__import__('os').path.abspath(__file__))+'/toc3.json',encoding='utf8'))
out={}
for f in sys.argv[1:]:
    for l in open(f,encoding='utf8'):
        r=json.loads(l)
        if r.get('type')!='result' or not isinstance(r.get('result'),dict): continue
        for m in r['result'].get('map') or []:
            k=re.match(r'\d+\.\d+',m['sec']).group()
            out[k]=[[s['t'],s['n']] for s in m['subs']]
# 10.2 按 2023 版的页码次序排：硼 碳 氮 氧 卤；10.4 拆成 10.4、10.5、10.6
if '10.2' in out:
    o='硼 碳 氮 氧 卤'.split(); out['10.2'].sort(key=lambda x:next(i for i,c in enumerate(o) if x[0].startswith(c)))
json.dump(dict(sorted(out.items(),key=lambda x:[int(a) for a in x[0].split('.')])),open(__import__('os').path.dirname(__import__('os').path.abspath(__file__))+'/sub-5-12.json','w',encoding='utf8'),ensure_ascii=False,indent=1)
print(len(out),'sections:',' '.join(sorted(out,key=lambda x:[int(a) for a in x.split('.')])))
