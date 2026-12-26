# docx から PDF を作る。様式の書体 BIZ UDPゴシックが要る（apt-get install fonts-morisawa-bizud-gothic）。
# 無い書体で代用すると字が重なる。有料の HGSｺﾞｼｯｸE だけ、写しの中で BIZ UDPゴシックに置き換える。
import re, sys, subprocess, zipfile, tempfile, os, shutil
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

# 引数で別の docx（個人欄を記入したもの）を渡すと、その隣に PDF を作る
PATH = os.path.abspath(sys.argv[1] if len(sys.argv) > 1 else '助成申請書_霧晴れ郵便局.docx')
OUT, SRC = os.path.split(PATH)
tmp = tempfile.mkdtemp()
copy = os.path.join(tmp, SRC)
with zipfile.ZipFile(PATH) as a, zipfile.ZipFile(copy, 'w', zipfile.ZIP_DEFLATED) as b:
    for i in a.infolist():
        x = a.read(i)
        if i.filename.endswith('.xml'):
            s = x.decode('utf8')
            # LibreOffice は、行送りの余りを上下に分けて全体を下げ、罫線の太さがたまると活動概要の行を半分の高さにする。
            # 写しの中だけ、下の余白を行送りで割り切れる高さにし、活動概要の行を18pt（9ptの字と上下4.5pt）に決める。公式の PDF と同じ位置になる
            s = s.replace('w:bottom="1134"', 'w:bottom="1338"')
            s = re.sub('<w:tbl>.*?</w:tbl>', lambda m: m.group(0).replace('<w:pPr>', '<w:pPr><w:snapToGrid w:val="0"/><w:spacing w:before="90" w:after="90"/>') if '作品コンセプト' in ''.join(re.findall('<w:t(?: [^>]*)?>([^<]*)', m.group(0))) else m.group(0), s, flags=re.S)
            # 表のあとの空行は、公式の PDF ではページの下に収まって見えない。写しの中だけ低くし、公式と同じ所（Word が記録した改ページ）でページを改める
            low = lambda t: t.replace('<w:pPr>', '<w:pPr><w:snapToGrid w:val="0"/><w:spacing w:line="60" w:lineRule="exact"/>')
            new = lambda t: t.replace('<w:pPr>', '<w:pPr><w:pageBreakBefore/>', 1)
            EMPTY = '<w:p [^>]*><w:pPr>(?:(?!</w:pPr>).)*</w:pPr></w:p>'
            s = re.sub(f'(</w:tbl>)((?:{EMPTY})+)(<w:p [^>]*><w:pPr>(?:(?!</w:p>).)*?<w:lastRenderedPageBreak/>)', lambda m: m.group(1) + low(m.group(2)) + new(m.group(3)), s, flags=re.S)
            s = re.sub(f'(ご連絡ください。</w:t></w:r></w:p>)({EMPTY})({EMPTY})', lambda m: m.group(1) + low(m.group(2)) + new(m.group(3)), s, flags=re.S) # 1ページの終わり
            # HGSｺﾞｼｯｸE は太い書体なので、代わりの書体を太字にする
            s = re.sub('<w:r(?: [^>]*)?><w:rPr>(?:(?!</w:rPr>).)*HGSｺﾞｼｯｸE(?:(?!</w:rPr>).)*</w:rPr>', lambda m: re.sub('(<w:rFonts [^>]*/>)', r'\1<w:b/>', m.group(0), count=1) if '<w:b/>' not in m.group(0) else m.group(0), s)
            s = s.replace('HGSｺﾞｼｯｸE', 'BIZ UDPゴシック').replace('typeface="Century"', 'typeface="Liberation Serif"') # ページ番号の書体
            s = re.sub(r'(<w:r(?: [^>]*)?>)(<w:rPr>(?:(?!</w:rPr>).)*</w:rPr>)(?:<w:lastRenderedPageBreak/>)?<w:t(?: [^>]*)?>([^<]*)</w:t></w:r>', split_run, s)
            # LibreOffice は文字枠と表題で、様式の行送り（18pt）を使わずに詰める。写しの中だけ、行送りを書き込む。
            line = lambda m: re.sub('<w:pPr>', f'<w:pPr><w:spacing w:line="{510 if 'w:line="360"' in m.group(0) else 345}" w:lineRule="exact"/>', re.sub('<w:spacing [^>]*w:line=[^>]*/>', '', m.group(0)), count=1)
            s = re.sub('<w:txbxContent>.*?</w:txbxContent>', lambda m: re.sub('<w:pPr>(?:(?!</w:pPr>).)*</w:pPr>', line, m.group(0)), s, flags=re.S)
            # 表題と、大きな字の空行の高さ、表題の字の間を、公式の PDF と同じにする
            s = s.replace('<w:spacing w:line="440" w:lineRule="exact"/>', '<w:spacing w:before="42" w:line="440" w:lineRule="exact"/>')
            s = re.sub('(<w:rPr>(?:(?!</w:rPr>).)*)(</w:rPr><w:t>助 成 申 請 書)', r'\1<w:spacing w:val="27"/>\2', s)
            def tall(m):
                t = ''.join(re.findall('<w:t(?: [^>]*)?>([^<]*)', m.group(0)))
                n = 'before="208" w:after="168"' if t == '助 成 申 請 書' else 'after="430"' if not t and '<w:sz w:val="28"/>' in m.group(0) else ''
                return m.group(0).replace('<w:pPr>', f'<w:pPr><w:spacing w:{n}/>', 1) if n else m.group(0)
            end = s.find('<w:tbl>')
            if end > 0: s = re.sub('<w:p (?:(?!<w:p ).)*?</w:p>', tall, s[:end], flags=re.S) + s[end:]
            x = s.encode('utf8')
        b.writestr(i, x)
subprocess.run(['soffice', f'-env:UserInstallation=file://{tmp}/profile', '--headless', '--convert-to', 'pdf', '--outdir', OUT, copy], check=True, capture_output=True, timeout=90)
shutil.rmtree(tmp)
