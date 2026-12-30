"""Turn a reviewed UTF-8 deck into a portable HTML document. Python >= 3.9."""
import argparse
import base64
import csv
import hashlib
import json
import math
from pathlib import Path
import re
import sys

ROOT = Path(__file__).resolve().parents[1]
RESERVED = {"__proto__", "prototype", "constructor", "toString", "valueOf", "hasOwnProperty"}
def require(ok, msg):
    if not ok:
        raise ValueError(msg)

def clean(v, name):
    require(isinstance(v, str) and v.strip(), name+" 应为非空文本")
    return v.strip()

def code(v, name):
    v=clean(v, name)
    require(re.fullmatch(r"[a-zA-Z0-9][a-zA-Z0-9._-]{0,99}", v) and v not in RESERVED, name+" 请用字母、数字、下划线、短横线和点，开头为字母或数字")
    return v

def parts(a):
    if isinstance(a, str):
        a=[a]
    require(isinstance(a,list) and a, "answer 不能为空")
    return [clean(v, "answer") for v in a]

def token(s):
    return hashlib.sha256(s.encode("utf-8")).hexdigest()[:20]

def load(path):
    if path.suffix.lower() in {".csv",".tsv"}:
        with path.open(encoding="utf-8-sig",newline="") as f:
            rows=csv.DictReader(f,delimiter="\t" if path.suffix.lower()==".tsv" else ",")
            names={"题目":"question","问题":"question","答案":"answer","章节":"chapter","来源":"source","题型":"kind","编号":"id","背景":"context","图片":"image"}
            items=[]
            for n,row in enumerate(rows,2):
                require(None not in row, "第 %d 行列数不符，请检查引号"%n)
                item={names.get(k.strip(),k.strip()):v.strip() for k,v in row.items() if v and v.strip()}
                if not item:continue
                if "answer" in item:item["answer"]=item["answer"].split("||")
                items.append(item)
            return {"title":path.stem,"cards":items}
    return json.loads(path.read_text(encoding="utf-8-sig"))

def rectangle(r):
    require(isinstance(r,list) and len(r)==4 and all(type(k) in (float,int) and math.isfinite(k) for k in r), "box 格式应为 [左,上,宽,高]")
    x,y,w,h=r
    require(min(x,y)>=0 and min(w,h)>0 and x+w<=100.00001 and y+h<=100.00001, "遮挡框超出图片或宽高为零，使用 0–100 百分比")
    return r

def deck(path, title=None, deck_id=None):
    obj=load(path)
    require(type(obj) is dict, "题库需要 title 和 cards")
    name=clean(title or obj.get("title"),"title")
    key=code(deck_id or obj.get("deck_id","deck-"+token(name)),"deck_id")
    items=obj.get("cards")
    require(isinstance(items,list) and items, "没有可生成的题目")
    base=path.resolve().parent
    images=[]
    refs={}
    limit=0
    def asset(file):
        nonlocal limit
        if file in refs:return refs[file]
        if file=="@triangle":
            raw=(ROOT/"assets"/"triangle.svg").read_bytes()
            mime="svg+xml"
        else:
            require(not re.search(r"[:\\]|(?:^|/)\.\.(?:/|$)",file) and not file.startswith("/"),"图片请用题库目录内的相对路径和正斜线")
            f=(base/file).resolve()
            require(f.is_relative_to(base) and f.is_file(),"图片不存在或不在题库目录内")
            require(f.stat().st_size<=16*1024*1024,"单图超过 16 MiB，请先缩小")
            raw=f.read_bytes()
            if raw.startswith(b"\xff\xd8\xff") and raw.endswith(b"\xff\xd9"):mime="jpeg"
            elif raw.startswith(b"\x89PNG\r\n\x1a\n") and b"IEND" in raw[-20:]:mime="png"
            elif raw[:4]==b"RIFF" and raw[8:12]==b"WEBP":mime="webp"
            else:raise ValueError("需要有效的 PNG、JPEG 或 WebP 图片")
        limit+=len(raw)
        require(limit<=72*1024*1024, "图片合计超过 72 MiB，请按章分册或压缩图片")
        refs[file]=len(images)
        images.append("data:image/"+mime+";base64,"+base64.b64encode(raw).decode("ascii"))
        return refs[file]

    cards=[]
    ids=set()
    for i,v in enumerate(items,1):
        try:
            require(isinstance(v,dict),"每张卡应是对象")
            q=clean(v.get("question"),"question")
            ch=clean(v.get("chapter","综合复习"),"chapter")
            source=clean(v.get("source","用户提供的材料"),"source")
            stem=code(v.get("id","q-"+token(json.dumps([ch,q,source,v.get("context","")],ensure_ascii=False))),"id")
            img=asset(clean(v["image"],"image")) if "image" in v else None
            labels=v.get("labels",[])
            require(isinstance(labels,list) and all(isinstance(j,dict) for j in labels),"labels 必须是对象数组")
            require(not labels or img is not None,"有标注时需要 image")
            require(not labels or "answer" not in v,"请将每个标注的答案写在 labels 内")
            masks=v.get("hide",[])
            require(isinstance(masks,list) and (not masks or img is not None), "hide 需要图片及坐标数组")
            covers=[rectangle(r) for r in masks]
            boxes=[rectangle(j.get("box")) for j in labels]
            for j,label in enumerate(labels or [v]):
                cid=stem+"."+code(label.get("id"),"标注 id") if labels else stem
                require(cid not in ids,"题号重复 "+cid+"，请为不同题目指定不同 id")
                ids.add(cid)
                text=clean(label.get("question",q),"question")
                item={"id":cid,"u":ch,"q":text,"a":parts(label.get("answer")),"ref":source,
                      "k":clean(v.get("kind","识图" if img is not None else "问答"),"kind"),
                      "s":2 if img is not None else 1}
                for src,dst in (("context","ctx"),("note","note")):
                    if src in v:item[dst]=clean(v[src],src)
                if img is not None:
                    item.update(img=img,boxes=boxes,hide=covers,target=j if labels else -1)
                cards.append(item)
        except (TypeError,ValueError,OSError) as e:
            raise ValueError("第 %d 条资料，%s"%(i,e)) from e
    return {"title":name,"key":key,"cards":cards,"images":images}

def render(d):
    template=(ROOT/"assets"/"study.html").read_text(encoding="utf-8")
    require(template.count("@@DECK@@")==1, "模板缺损")
    encoded=json.dumps(d,ensure_ascii=False,separators=(",",":"),allow_nan=False)
    encoded=encoded.replace("&",r"\u0026").replace("<",r"\u003c").replace(">",r"\u003e").replace("\u2028",r"\u2028").replace("\u2029",r"\u2029")
    return template.replace("@@DECK@@",encoded)

def main():
    ap=argparse.ArgumentParser(description="大学生期末自救指南——万用背诵 · 离线网页生成器")
    ap.add_argument("input",type=Path)
    ap.add_argument("-o","--output",type=Path)
    ap.add_argument("--title")
    ap.add_argument("--deck-id")
    ap.add_argument("--check",action="store_true",help="只验证，不写文件")
    args=ap.parse_args()
    if not args.check and not args.output:ap.error("请指定 -o 生成的文件.html")
    try:
        d=deck(args.input,args.title,args.deck_id)
        html=render(d)
        if not args.check:
            dest=args.output
            require(dest.suffix.lower()==".html","输出扩展名应为 .html")
            with dest.open("x",encoding="utf-8") as f:f.write(html)
            print("HTML",dest)
        print("题目",len(d["cards"]),"识图",sum(c["s"]==2 for c in d["cards"]),"图片",len(d["images"]),"题库编号",d["key"])
    except FileExistsError:ap.error("文件已存在，请换一个输出名")
    except (OSError,ValueError,csv.Error) as e:ap.error(str(e))

if __name__=="__main__":main()
