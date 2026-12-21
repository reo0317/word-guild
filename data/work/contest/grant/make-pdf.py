# docx から PDF を作る。様式の書体 BIZ UDPゴシックが要る（apt-get install fonts-morisawa-bizud-gothic）。
# 無い書体で代用すると字が重なる。有料の HGSｺﾞｼｯｸE だけ、写しの中で BIZ UDPゴシックに置き換える。
import re, subprocess, zipfile, tempfile, os, shutil
# LibreOffice は「関」「事」の次の字を1字ぶん戻して置くことがある。写しの中だけ、その字の前後で区切り、色をごくわずかに変えて別のまとまりにする。
def split_run(m):
    props, text = m.group(2), m.group(3)
    if not re.search('[関事]', text): return m.group(0)
    out = []
    for k, part in enumerate(re.split('(?<=[関事])|(?=[関事])', text)):
        if part:
            color = '' if '<w:color' in props else f'<w:color w:val="00000{k % 2}"/>'
            out.append(f'<w:r>{props.replace("</w:rPr>", color + "</w:rPr>")}<w:t xml:space="preserve">{part}</w:t></w:r>')
    return ''.join(out)

SRC = '助成申請書_霧晴れ郵便局.docx'
tmp = tempfile.mkdtemp()
copy = os.path.join(tmp, SRC)
with zipfile.ZipFile(SRC) as a, zipfile.ZipFile(copy, 'w', zipfile.ZIP_DEFLATED) as b:
    for i in a.infolist():
        x = a.read(i)
        if i.filename.endswith('.xml'):
            s = x.decode('utf8')
            s = s.replace('HGSｺﾞｼｯｸE', 'BIZ UDPゴシック')
            s = re.sub(r'(<w:r(?: [^>]*)?>)(<w:rPr>(?:(?!</w:rPr>).)*</w:rPr>)(?:<w:lastRenderedPageBreak/>)?<w:t(?: [^>]*)?>([^<]*)</w:t></w:r>', split_run, s)
            x = s.encode('utf8')
        b.writestr(i, x)
subprocess.run(['soffice', '--headless', '--convert-to', 'pdf', '--outdir', '.', copy], check=True, capture_output=True, timeout=90)
shutil.rmtree(tmp)
