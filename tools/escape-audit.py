#!/usr/bin/env python3
"""Passa escape em todas as interpolações de template que caem em HTML.
   Contextos: texto/atributo HTML → esc(); argumento em handler inline → jsArg()/jsVal().
   Não toca em: templates sem marcação (prompts de IA, chaves), expressões que já produzem HTML.
   Uso: escpass.py [--write] arquivos...   (sem --write só relata)"""
import re,sys,pathlib,collections

FORCE_TEXT={('coaches.js','q')}
HTML_FUNCS=set(); HTML_VARS=collections.defaultdict(set)
SAFE_CALL=re.compile(r'^(esc|escapeHtml|jsArg|jsVal|richText|mdToHtml|safeUrl)\(')
TAG=re.compile(r'<\s*/?\s*[a-zA-Z!]')

class Lit:  # template literal
    def __init__(s,start): s.start=start; s.end=None; s.parts=[]; s.parent=None; s.pexpr=None
class Expr:
    def __init__(s,start): s.start=start; s.end=None; s.lits=[]; s.lit=None

def scan(src):
    """Tokenizador JS simplificado. Devolve (tops, atoms, strs, lits):
       tops  = literais de template de topo (árvore)
       atoms = {início: fim} de strings, comentários, regex e templates (qualquer nível)
       strs  = [(início, fim)] das strings comuns
       lits  = todos os literais de template"""
    n=len(src); tops=[]; atoms={}; strs=[]; lits=[]
    def skip_str(i,q):
        j=i+1
        while j<n and src[j]!=q:
            if src[j]=='\\': j+=1
            elif src[j]=='\n': break
            j+=1
        return min(j+1,n)
    def regex_allowed(i):
        j=i-1
        while j>=0 and src[j] in ' \t': j-=1
        if j<0: return True
        c=src[j]
        if c in '(,=:[!&|?{};\n+-*%<>~^': return True
        return bool(re.search(r'(return|typeof|case|in|of|delete|void|throw)$', src[max(0,j-8):j+1]))
    def code(i,stop_brace,owner_expr):
        depth=0
        while i<n:
            c=src[i]
            if c=='/' and i+1<n and src[i+1]=='/':
                j=src.find('\n',i); j=n if j<0 else j; atoms[i]=j; i=j; continue
            if c=='/' and i+1<n and src[i+1]=='*':
                j=src.find('*/',i+2); j=n if j<0 else j+2; atoms[i]=j; i=j; continue
            if c in '"\'':
                j=skip_str(i,c); atoms[i]=j; strs.append((i,j)); i=j; continue
            if c=='`':
                lit=Lit(i); lit.pexpr=owner_expr; lits.append(lit)
                if owner_expr is not None: owner_expr.lits.append(lit)
                else: tops.append(lit)
                j=template(i+1,lit); atoms[i]=j; i=j; continue
            if c=='/' and regex_allowed(i):
                j=i+1; incls=False
                while j<n and src[j]!='\n':
                    if src[j]=='\\': j+=2; continue
                    if src[j]=='[': incls=True
                    elif src[j]==']': incls=False
                    elif src[j]=='/' and not incls: break
                    j+=1
                if j<n and src[j]=='/':
                    j+=1
                    while j<n and src[j].isalpha(): j+=1
                    atoms[i]=j; i=j; continue
            if c=='{': depth+=1
            elif c=='}':
                if stop_brace and depth==0: return i
                depth-=1
            i+=1
        return i
    def template(i,lit):
        while i<n:
            c=src[i]
            if c=='\\': i+=2; continue
            if c=='`': lit.end=i+1; return i+1
            if c=='$' and i+1<n and src[i+1]=='{':
                e=Expr(i); e.lit=lit; lit.parts.append(e)
                j=code(i+2,True,e); e.end=j+1; i=j+1; continue
            i+=1
        lit.end=n; return n
    code(0,False,None)
    return tops,atoms,strs,lits

def extent(src,i,atoms,stop_comma=True):
    """Fim da expressão que começa em i (ponto e vírgula, vírgula ou fecha-parêntese no nível 0, ou fim de linha)."""
    depth=0; n=len(src); j=i
    while j<n:
        if j in atoms: j=atoms[j]; continue
        c=src[j]
        if c in '([{': depth+=1
        elif c in ')]}':
            if depth==0: return j
            depth-=1
        elif depth==0 and (c==';' or (c==',' and stop_comma)): return j
        elif c=='\n' and depth==0:
            k=j+1
            while k<n and src[k] in ' \t\n': k+=1
            pv=j-1
            while pv>i and src[pv] in ' \t': pv-=1
            if (k<n and src[k] in '.?:+-*/&|') or src[pv] in '=+-*/&|?:,(': j=k; continue
            return j
        j+=1
    return n

def block_end(src,i,atoms):
    """i aponta para '{'. Devolve a posição do '}' correspondente."""
    depth=0; n=len(src); j=i
    while j<n:
        if j in atoms: j=atoms[j]; continue
        c=src[j]
        if c=='{': depth+=1
        elif c=='}':
            depth-=1
            if depth==0: return j
        j+=1
    return n

def lit_static(src,lit):
    """Texto do literal com \\x00 no lugar de cada expressão."""
    out=[];pos=lit.start+1
    for e in lit.parts:
        out.append(src[pos:e.start]); out.append('\x00'); pos=e.end
    out.append(src[pos:lit.end-1])
    return ''.join(out)

def is_html_lit(src,lit):
    return bool(TAG.search(lit_static(src,lit)))

def contexts(text,init):
    """Para cada \\x00 no texto, o contexto HTML: ('text',) | ('attr',nome,quote) | ('tag',). Devolve (lista, estado final)."""
    st=dict(init); res=[]
    i=0;n=len(text)
    while i<n:
        c=text[i]
        if c=='\x00':
            if st['m']=='attr': res.append(('attr',st['name'],st['q'],st.get('buf','')))
            elif st['m']=='tag': res.append(('tag',))
            else: res.append(('text',))
            if st['m']=='attr': st['buf']=st.get('buf','')+'\x00'
            i+=1; continue
        if st['m']=='text':
            if c=='<' and i+1<n and (text[i+1].isalpha() or text[i+1] in '/!'): st['m']='tag'; st['name']=''
        elif st['m']=='tag':
            if c=='>': st['m']='text'
            elif c in '"\'':
                # valor de atributo: nome = palavra antes do '='
                m=re.search(r'([A-Za-z_:\-]+)\s*=\s*$', text[max(0,i-40):i])
                st['m']='attr'; st['q']=c; st['name']=(m.group(1).lower() if m else ''); st['buf']=''
        elif st['m']=='attr':
            if c==st['q']: st['m']='tag'
            else: st['buf']=st.get('buf','')+c
        i+=1
    return res,st

def html_producing(expr,f,pos):
    e=expr.strip()
    if '`' in e: return 'nested'
    if TAG.search(e): return 'htmlstr'
    if re.search(r'&[a-z]+;|&#\d+;', e): return 'entity'
    # chamada a função que devolve HTML
    for m in re.finditer(r'\b([A-Za-z_$][\w$]*)\s*\(', e):
        if m.group(1) in HTML_FUNCS or m.group(1) in html_vars_at(f,pos): return 'htmlfunc:'+m.group(1)
    # identificador simples que guarda HTML
    for m in re.finditer(r'(?<![\w$.])([A-Za-z_$][\w$]*)(?![\w$(])', e):
        if m.group(1) in html_vars_at(f,pos):
            rest=e[m.end():]
            if re.match(r'\s*\(',rest): return 'htmlvarcall:'+m.group(1)
            # propriedade/índice de uma variável não é a marcação em si (s.name, it[0]); .join/.replace preservam
            if re.match(r'\s*(\.(?!join\(|replace\(|trim\(|slice\(|concat\()|\[)', rest): continue
            return 'htmlvar:'+m.group(1)
    return None

NUMERIC=re.compile(r'^[\s\d.+\-*/%()]+$')
def numeric_safe(e):
    e=e.strip()
    if NUMERIC.match(e): return True
    if re.match(r'^(Math\.\w+|parseInt|parseFloat|Number)\(', e) and e.count('(')==e.count(')') and "'" not in e and '"' not in e: return True
    if re.search(r'\.toFixed\(\d*\)$', e) and "'" not in e and '"' not in e: return True
    return False

PARSED={}
def parsed(f):
    if f not in PARSED:
        src=f.read_text(); tops,atoms,strs,lits=scan(src)
        noncode=bytearray(len(src)+1)
        for a0,b0 in atoms.items():
            if src[a0]!='`':
                for k in range(a0,min(b0,len(src))): noncode[k]=1
        for lit in lits:   # texto estático do template não é código
            pos=lit.start
            for e in lit.parts:
                for k in range(pos,e.start+2): noncode[k]=1
                pos=e.end-1
            for k in range(pos,min(lit.end,len(src))): noncode[k]=1
        PARSED[f]=(src,tops,atoms,strs,lits,noncode)
    return PARSED[f]

SCOPES={}
TOPFUNC=re.compile(r'^(?:async\s+)?function\s+[A-Za-z_$][\w$]*\s*\(', re.M)
def scopes(f):
    if f not in SCOPES:
        src,tops,atoms,strs,lits,noncode=parsed(f); out=[]
        for m in TOPFUNC.finditer(src):
            if noncode[m.start()]: continue
            depth=1; j=m.end()
            while j<len(src) and depth>0:
                if j in atoms: j=atoms[j]; continue
                if src[j]=='(': depth+=1
                elif src[j]==')': depth-=1
                j+=1
            k=src.find('{',j)
            if k<0: continue
            out.append((m.start(), block_end(src,k,atoms)+1))
        SCOPES[f]=out
    return SCOPES[f]
def scope_of(f,pos):
    for i,(a,b) in enumerate(scopes(f)):
        if a<=pos<b: return (f.name,i)
    return (f.name,-1)
def html_vars_at(f,pos):
    k=scope_of(f,pos)
    return HTML_VARS[k] | HTML_VARS[(f.name,-1)] if k[1]!=-1 else HTML_VARS[k]

ASSIGN=re.compile(r'(?<![\w$.])([A-Za-z_$][\w$]*)\s*(\+?=)(?![=>])')
FUNC=re.compile(r'\bfunction\s+([A-Za-z_$][\w$]*)\s*\(')
RET=re.compile(r'\breturn\b')
KW={'if','return','const','let','var','else','typeof','case','new','in','of'}

def range_is_html(f,a,b):
    src,tops,atoms,strs,lits,noncode=parsed(f)
    for lit in lits:
        if a<=lit.start<b and is_html_lit(src,lit): return True
    for s0,s1 in strs:
        if a<=s0<b and TAG.search(src[s0:s1]): return True
    seg=src[a:b]
    for m in re.finditer(r'(?<![\w$.])([A-Za-z_$][\w$]*)', seg):
        if noncode[a+m.start()]: continue
        name=m.group(1); rest=seg[m.end():]
        if name in HTML_FUNCS and re.match(r'\s*\(',rest): return True
        if name in html_vars_at(f,a):
            if re.match(r'\s*\(',rest): return True
            if re.match(r'\s*(\.(?!join\(|replace\(|trim\(|slice\(|concat\()|\[)',rest): continue
            return True
    return False

def collect_html_symbols(files):
    changed=True; rounds=0
    while changed and rounds<8:
        changed=False; rounds+=1
        for f in files:
            src,tops,atoms,strs,lits,noncode=parsed(f)
            for m in ASSIGN.finditer(src):
                if noncode[m.start()]: continue
                name=m.group(1)
                k0=scope_of(f,m.start())
                if name in KW or name in HTML_VARS[k0]: continue
                a=m.end(); b=extent(src,a,atoms)
                if range_is_html(f,a,b): HTML_VARS[k0].add(name); changed=True
            for m in FUNC.finditer(src):
                if noncode[m.start()]: continue
                name=m.group(1)
                if name in HTML_FUNCS: continue
                p=src.find(')',m.end())
                # fecha-parêntese dos parâmetros (com defaults simples)
                depth=1; j=m.end()
                while j<len(src) and depth>0:
                    if j in atoms: j=atoms[j]; continue
                    if src[j]=='(': depth+=1
                    elif src[j]==')': depth-=1
                    j+=1
                k=src.find('{',j)
                if k<0: continue
                e=block_end(src,k,atoms)
                for r in RET.finditer(src,k,e):
                    if noncode[r.start()]: continue
                    a=r.end(); b=extent(src,a,atoms,stop_comma=False)
                    if range_is_html(f,a,b): HTML_FUNCS.add(name); changed=True; break

def process(f,write):
    src,tops,atoms,strs,lits,noncode=parsed(f)
    edits=[]; skipped=[]; stats=collections.Counter()
    def walk(lit,inherit_html,init_state):
        html = inherit_html or is_html_lit(src,lit)
        text=lit_static(src,lit)
        ctxs,_=contexts(text,init_state)
        for e,ctx in zip(lit.parts,ctxs):
            raw=src[e.start+2:e.end-1]; ex=raw.strip()
            child_state={'m':'attr','name':ctx[1],'q':ctx[2],'buf':''} if ctx[0]=='attr' else {'m':ctx[0] if ctx[0] in('text','tag') else 'text'}
            for sub in e.lits: walk(sub, html, child_state if html else {'m':'text'})
            if not html: stats['nao-html']+=1; continue
            if SAFE_CALL.match(ex): stats['ja-escapado']+=1; continue
            hp=html_producing(ex,f,e.start)
            if (f.name,ex) in FORCE_TEXT: hp=None
            if hp=='nested': stats['aninhado']+=1; continue
            if hp: skipped.append((src.count('\n',0,e.start)+1,hp,ex[:110])); stats['html']+=1; continue
            if numeric_safe(ex): stats['numerico']+=1; continue
            if ctx[0]=='attr' and ctx[1].startswith('on'):
                before=src[e.start-1] if e.start>0 else ''; after=src[e.end] if e.end<len(src) else ''
                if before=="'" and after=="'":
                    inner=re.sub(r"\.replace\(/'/g,\s*(''|\"\"|'&apos;'|\"\\\\'\"|'\\\\\\\\\\'')\)(\.replace\(/\"/g,\s*'&quot;'\))?$",'',ex)
                    edits.append((e.start-1,e.end+1,'${jsArg('+inner+')}')); stats['jsArg']+=1
                elif before=='"' or after=='"' or ctx[3].count("'")%2==1 or ctx[3].count('"')%2==1 and False:
                    skipped.append((src.count('\n',0,e.start)+1,'handler-dentro-de-string',ex[:110])); stats['revisar']+=1
                else:
                    edits.append((e.start,e.end,'${jsVal('+ex+')}')); stats['jsVal']+=1
            else:
                edits.append((e.start,e.end,'${esc('+ex+')}')); stats['esc']+=1
    for lit in tops: walk(lit,False,{'m':'text'})
    if write and edits:
        out=src
        for a,b,rep in sorted(edits,key=lambda x:-x[0]): out=out[:a]+rep+out[b:]
        f.write_text(out)
    return stats,skipped

if __name__=='__main__':
    write='--write' in sys.argv
    args=[a for a in sys.argv[1:] if not a.startswith('--')]
    extra=[pathlib.Path(a[8:]) for a in sys.argv[1:] if a.startswith('--extra=')]
    files=[pathlib.Path(a) for a in args]
    collect_html_symbols(files+extra)
    tot=collections.Counter()
    for f in files:
        st,sk=process(f,write); tot+=st
        print(f"== {f.name}: {dict(st)}")
        for ln,why,ex in sk: print(f"   {ln:5} {why:28} {ex}")
    print('TOTAL',dict(tot))
    print('HTML_FUNCS',len(HTML_FUNCS),sorted(HTML_FUNCS))
