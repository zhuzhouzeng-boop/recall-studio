"""Read one local document as source notes. Never execute embedded content."""
from pathlib import Path
from xml.etree import ElementTree as ET
from zipfile import ZipFile, BadZipFile
import argparse
import re
import posixpath

def xml(z,name):
    if z.getinfo(name).file_size>16*1024*1024:
        raise ValueError("单个文档部件过大，请拆分")
    raw=z.read(name)
    if b'<!DOCTYPE' in raw or b'<!ENTITY' in raw:
        raise ValueError("不支持包含自定义实体的文档")
    return ET.fromstring(raw)

def tag(node):
    return node.tag.rsplit("}",1)[-1]

def para(node):
    return "".join((x.text or "") if tag(x)=="t" else " " if tag(x) in ("tab","br") else "" for x in node.iter()).strip()

def blocks(node):
    for item in node:
        if tag(item)=="p":
            txt=para(item)
            if txt:yield txt
        elif tag(item)=="tbl":
            for row in item:
                if tag(row)=="tr":
                    yield " | ".join(para(cell) for cell in row if tag(cell)=="tc")
        else:
            yield from blocks(item)

def read_text(src):
    ext=src.suffix.lower()
    if ext in (".txt",".md"):
        yield src.read_text(encoding="utf-8-sig")
    elif ext==".pdf":
        try:
            from pypdf import PdfReader
        except ImportError:
            raise ValueError("缺少可选依赖 pypdf，请改用宿主 PDF 阅读功能或已有的文本导出")
        doc=PdfReader(src)
        if doc.is_encrypted:raise ValueError("请使用有权阅读的未加密副本")
        for n,p in enumerate(doc.pages,1):
            yield "## PDF 第 %d 页\n%s"%(n,(p.extract_text() or "").strip() or "〔无文本层，请看页图〕")
    elif ext in (".docx",".pptx"):
        with ZipFile(src) as z:
            if sum(i.file_size for i in z.infolist())>512*1024*1024:
                raise ValueError("展开体积过大，请拆分文档")
            if ext==".docx":
                for i,t in enumerate(blocks(xml(z,"word/document.xml")),1):
                    yield "[正文 %d] %s"%(i,t)
            else:
                rels=xml(z,"ppt/_rels/presentation.xml.rels")
                mapping={e.get("Id"):e.get("Target") for e in rels if e.get("TargetMode")!="External"}
                order=[e for e in xml(z,"ppt/presentation.xml").iter() if tag(e)=="sldId"]
                for n,slide in enumerate(order,1):
                    rid=next((v for k,v in slide.attrib.items() if k.endswith("}id")),None)
                    path=posixpath.normpath(posixpath.join("ppt",mapping[rid])).lstrip("/")
                    if not re.fullmatch(r"ppt/slides/[^/]+\.xml",path):
                        raise ValueError("无法解析幻灯片次序")
                    text="\n".join(blocks(xml(z,path)))
                    yield "## 幻灯片 %d\n%s"%(n,text or "〔无文本，请看原图〕")
    else:raise ValueError("支持 .docx、.pptx、.pdf、.txt 和 .md")

def main():
    ap=argparse.ArgumentParser(description="提取正文，保留页码、幻灯片顺序或正文编号，不做 OCR")
    ap.add_argument("input",type=Path)
    ap.add_argument("-o","--output",type=Path,required=True)
    a=ap.parse_args()
    try:
        if a.output.suffix.lower() not in (".md",".txt"):
            raise ValueError("提取结果应保存为 .md 或 .txt")
        body="\n\n".join(read_text(a.input))
        if not body.strip():raise ValueError("没有提取到可读正文")
        with a.output.open("x",encoding="utf-8") as f:f.write(body+"\n")
        print("已写入",a.output,"，字符数",len(body))
    except (OSError,BadZipFile,ValueError,ET.ParseError,KeyError) as e:
        ap.error(str(e))
if __name__=="__main__":main()
