"""MathGenius engine: read a question safely, solve it with SymPy, explain it, then check it a second way."""
import re

import sympy as sp
from sympy.parsing.sympy_parser import implicit_multiplication_application, parse_expr, standard_transformations

from .i18n import tr


class MathError(ValueError):
    """A problem the student can fix. The message is shown to them."""


X, Y = sp.symbols('x y')
L = lambda e: sp.latex(e, ln_notation=True)
SAFE = {n: getattr(sp, n) for n in ('sin', 'cos', 'tan', 'cot', 'sec', 'csc', 'asin', 'acos', 'atan', 'sinh', 'cosh', 'tanh', 'sqrt', 'log', 'exp', 'factorial', 'binomial')}
SAFE.update(pi=sp.pi, e=sp.E, ln=sp.log, abs=sp.Abs, i=sp.I, I=sp.I)
BASE = {'__builtins__': {}, 'Integer': sp.Integer, 'Float': sp.Float, 'Rational': sp.Rational, 'Symbol': sp.Symbol, 'Function': sp.Function,
        'Add': sp.Add, 'Mul': sp.Mul, 'Pow': sp.Pow}
TRANSFORMS = standard_transformations + (implicit_multiplication_application,)


class Raw:
    """Hand-written LaTeX plus the words to speak for it."""

    def __init__(self, tex, spoken=''):
        self.tex, self.spoken = tex, spoken


# ---------- reading the question (never evaluates anything outside SymPy) ----------

SWAPS = {'×': '*', '·': '*', '÷': '/', '−': '-', '–': '-', '²': '^2', '³': '^3', 'π': 'pi', '[': '(', ']': ')', '{': '(', '}': ')', '∫': ' integrate '}


def clean(text):
    s = text.strip().lower()
    for a, b in SWAPS.items():
        s = s.replace(a, b)
    s = re.sub(r'√\s*(\d+(?:\.\d+)?|[a-z])', r'sqrt(\1)', s).replace('√', 'sqrt')
    return re.sub(r'[ \t]+', ' ', s).replace('^', '**').strip()


def guard(s):
    if re.search(r'[<>]', s):
        raise MathError('Inequalities are coming in a later update. Try an equation for now.')
    if re.search(r'[^0-9a-z+\-*/().,=;\s!]', s) or re.search(r'\.[a-z]', s):
        raise MathError('I can read numbers, letters and + - * / ^ ( ) = for now. Please retype the question with those.')
    if len(s) > 200 or re.search(r'\d{8,}', s) or re.search(r'\*\*\s*\(?\s*\d{3,}', s) or re.search(r'\*\*\s*\(?\s*[\w.]+\s*\)?\s*\*\*', s):
        raise MathError('That number or power is too large for me to work with. Try smaller numbers.')
    for w in re.findall(r'[a-z]{4,}', s):
        if w not in SAFE:
            raise MathError(f'I did not understand the word "{w}". Try writing the question with symbols.')


def parse(text, evaluate=True):
    s = text.strip()
    if not s:
        raise MathError('Type a question first.')
    guard(s)
    try:
        out = parse_expr(s, local_dict=dict(SAFE), global_dict=dict(BASE), transformations=TRANSFORMS, evaluate=evaluate)
    except Exception:
        raise MathError(f'I could not read "{s}". Check the brackets and operators.') from None
    if not isinstance(out, sp.Basic):
        raise MathError(f'I could not read "{s}" as one expression.')
    return out


def read_eq(text):
    if text.count('=') != 1:
        raise MathError('An equation needs exactly one = sign.')
    left, right = text.split('=')
    return parse(left), parse(right)


VERBS = (('differentiate', 'diff'), ('derivative of', 'diff'), ('derivative', 'diff'), ('diff', 'diff'), ('d/dx', 'diff'),
         ('integrate', 'int'), ('integral of', 'int'), ('integral', 'int'),
         ('factorise', 'factor'), ('factorize', 'factor'), ('factor', 'factor'), ('expand', 'expand'), ('simplify', 'simplify'),
         ('dot product', 'dot'), ('cross product', 'cross'), ('magnitude', 'mag'), ('unit vector', 'unit'), ('angle between', 'angle'),
         ('determinant', 'det'), ('inverse', 'inv'), ('transpose', 'trans'), ('matrix', 'mat'), ('multiply', 'mul'),
         ('partial fraction', 'pf'), ('partial fractions', 'pf'),
         ('modulus', 'mod'), ('conjugate', 'conj'), ('argument', 'arg'), ('polar', 'polar'),
         ('solve', 'auto'), ('find', 'auto'), ('calculate', 'auto'), ('evaluate', 'auto'), ('compute', 'auto'))
FILLER = re.compile(r'^(?:the|value|values|of|for|roots|root|solution|solutions|to)\b\s*')


def classify(s):
    kind = 'auto'
    while True:
        s2 = FILLER.sub('', s).strip()
        hit = next(((w, k) for w, k in VERBS if s2.startswith(w)), None)
        if hit:
            s2 = s2[len(hit[0]):].strip(' :')
            if hit[1] != 'auto':
                kind = hit[1]
        if s2 == s:
            return kind, s
        s = s2


# ---------- building the explanation ----------

def tex(o):
    return o.tex if isinstance(o, Raw) else L(o)


def eq(a, b):
    return sp.Eq(a, b, evaluate=False)


def say(o, lang):
    """Turn a SymPy object into words for the voice teacher."""
    if isinstance(o, Raw):
        return o.spoken
    if isinstance(o, sp.Equality):
        return f'{say(o.lhs, lang)} {tr("w_eq", lang)} {say(o.rhs, lang)}'
    s = sp.sstr(o)
    s = s.replace('**2', f' {tr("w_sq", lang)} ').replace('**3', f' {tr("w_cu", lang)} ').replace('**', f' {tr("w_pow", lang)} ')
    s = s.replace('sqrt(', f'{tr("w_root", lang)} (')
    s = re.sub(r'(?<=\d)\*(?=\d)', f' {tr("w_times", lang)} ', s).replace('*', ' ')
    s = s.replace('/', f' {tr("w_over", lang)} ').replace('+', f' {tr("w_plus", lang)} ').replace('-', f' {tr("w_minus", lang)} ')
    return re.sub(r'\s+', ' ', s.replace('(', ' ').replace(')', ' ')).strip()


def mk(key, o, lang, note=None):
    title = tr(key, lang)
    return {'title': title, 'math': tex(o), 'note': note, 'say': f'{title}. {say(o, lang)}' + (f'. {note}' if note else '')}


def verdict(ok, method, lines, lang):
    key = 'ver_skip' if ok is None else 'ver_ok' if ok else 'ver_bad'
    return {'ok': ok, 'method': method, 'lines': lines, 'say': tr(key, lang)}


def pack(topic, lang, given, find, formula, steps, answer, verify, graph=None):
    if isinstance(answer, str):
        ans = {'math': '', 'text': answer, 'say': f'{tr("ans_is", lang)} {answer}'}
    else:
        ans = {'math': tex(answer), 'text': '', 'say': f'{tr("ans_is", lang)} {say(answer, lang)}'}
    return {'ok': True, 'topic': tr('topic_' + topic, lang), 'tip': tr('tip_' + topic, lang), 'intro': tr('ok', lang),
            'given': given, 'find': f'{tr("find", lang)} {find}', 'formula': formula, 'steps': steps,
            'answer': ans, 'verify': verify, 'graph': sp.sstr(graph) if graph is not None else None}


def zero(e):
    try:
        e = sp.simplify(e)
        return bool(e == 0 or (e.is_number and abs(complex(sp.N(e))) < 1e-9))
    except Exception:
        return False


def num(e, **at):
    z = complex(sp.N(e.subs(at) if at else e))
    return z.real if abs(z.imag) < 1e-9 else None


def numeric_equal(a, b):
    """Compare two expressions at a few test points. Returns (ok, point, a_value, b_value) or None."""
    syms = sorted((a.free_symbols | b.free_symbols), key=str)
    for t in (1.7, 2.3, 0.6, 3.1):
        try:
            at = {s: t for s in syms}
            av, bv = num(a, **at), num(b, **at)
            if av is None or bv is None:
                continue
            return abs(av - bv) <= 1e-8 * (1 + abs(av)), t, av, bv
        except Exception:
            continue
    return None


# ---------- topics ----------

def solve_problem(question, lang='en'):
    kind, body = classify(clean(question))
    if kind == 'diff':
        return do_diff(parse(body), lang)
    if kind == 'int':
        return do_int(body, lang)
    if kind in ('factor', 'expand', 'simplify'):
        return do_alg(kind, parse(body), lang)
    if kind == 'dot':
        return do_vector_op('dot', body, lang)
    if kind == 'cross':
        return do_vector_op('cross', body, lang)
    if kind == 'mag':
        return do_vector_op('mag', body, lang)
    if kind == 'unit':
        return do_vector_op('unit', body, lang)
    if kind == 'angle':
        return do_vector_op('angle', body, lang)
    if kind == 'det':
        return do_matrix_op('det', body, lang)
    if kind == 'inv':
        return do_matrix_op('inv', body, lang)
    if kind == 'trans':
        return do_matrix_op('trans', body, lang)
    if kind == 'mat':
        return do_matrix_op('mat', body, lang)
    if kind == 'mul':
        return do_matrix_op('mul', body, lang)
    if kind == 'pf':
        return do_partial_fractions(body, lang)
    if kind == 'mod':
        return do_complex_op('mod', body, lang)
    if kind == 'conj':
        return do_complex_op('conj', body, lang)
    if kind == 'arg':
        return do_complex_op('arg', body, lang)
    if kind == 'polar':
        return do_complex_op('polar', body, lang)
    parts = [p.strip() for p in re.split(r'[;\n]|\band\b', body) if p.strip()]
    if len(parts) == 1 and body.count('=') >= 2:
        parts = [p.strip() for p in body.split(',') if p.strip()]
    if not parts:
        raise MathError('Type a question first.')
    if len(parts) >= 2:
        return do_system([read_eq(p) for p in parts], lang)
    if '=' in parts[0]:
        return do_equation(*read_eq(parts[0]), lang)
    return do_expression(parts[0], lang)


def do_equation(l, r, lang):
    syms = sorted(sp.simplify(l - r).free_symbols, key=str)
    if not syms:
        raise MathError('Both sides cancel out: the statement is ' + ('always true.' if zero(l - r) else 'never true, so there is no solution.'))
    if len(syms) > 1:
        raise MathError('This has more than one unknown. Give one equation per unknown, separated by ";".')
    v = syms[0]
    try:
        deg = sp.Poly(sp.expand(l - r), v).degree()
    except sp.PolynomialError:
        deg = None
    if deg == 1:
        return linear(l, r, v, lang)
    if deg == 2:
        return quadratic(l, r, v, lang)
    return general(l, r, v, lang)


def linear(l, r, v, lang):
    el, er = sp.expand(l), sp.expand(r)
    steps = [mk('write', eq(l, r), lang)]
    if (el, er) != (l, r):
        steps.append(mk('simplify', eq(el, er), lang))
    a, b = sp.Poly(el - er, v).all_coeffs()
    steps.append(mk('collect', eq(a * v, -b), lang))
    sol = sp.simplify(-b / a)
    if a != 1:
        steps.append(mk('divide', eq(v, sol), lang))
    lv, rv = sp.simplify(l.subs(v, sol)), sp.simplify(r.subs(v, sol))
    ver = verdict(zero(lv - rv), 'Substitution', [r'\text{LHS}=' + L(lv), r'\text{RHS}=' + L(rv)], lang)
    return pack('linear', lang, [L(eq(l, r))], str(v), r'ax+b=0\;\Rightarrow\;x=-\dfrac{b}{a}', steps, eq(v, sol), ver, l - r)


def approx(z):
    return L(z) + (r'\approx ' + L(sp.N(z, 5)) if z.is_real and z.is_rational is False else '')


def quadratic(l, r, v, lang):
    std = sp.expand(l - r)
    a, b, c = sp.Poly(std, v).all_coeffs()
    E, w = tr('w_eq', lang), lambda k: tr(k, lang)
    steps = [mk('write', eq(l, r), lang)]
    if r != 0 or sp.expand(l) != std:
        steps.append(mk('standard', eq(std, 0), lang))
    steps.append(mk('abc', Raw(f'a={L(a)},\\quad b={L(b)},\\quad c={L(c)}', f'a {E} {say(a, lang)}, b {E} {say(b, lang)}, c {E} {say(c, lang)}'), lang))
    D = sp.simplify(b**2 - 4 * a * c)
    nature = tr('nat_pos' if D > 0 else 'nat_zero' if D == 0 else 'nat_neg', lang)
    steps.append(mk('disc', Raw(r'D=b^{2}-4ac=(' + L(b) + r')^{2}-4(' + L(a) + ')(' + L(c) + ')=' + L(D), f'D {E} {say(D, lang)}'), lang, nature))
    steps.append(mk('formula', Raw(r'x=\dfrac{-(' + L(b) + r')\pm\sqrt{' + L(D) + r'}}{2(' + L(a) + ')}',
                                   f'x {E} {w("w_minus")} b {w("w_pm")} {w("w_root")} D {w("w_over")} 2 a'), lang))
    root = sp.sqrt(D)
    r1, r2 = sp.simplify((-b + root) / (2 * a)), sp.simplify((-b - root) / (2 * a))
    if D > 0:
        r1, r2 = sorted([r1, r2], key=float)
    if D == 0:
        shown = Raw(f'x={L(r1)}', f'x {E} {say(r1, lang)}')
        final = Raw(f'x={approx(r1)}', f'x {E} {say(r1, lang)}')
    else:
        shown = Raw(f'x_1={L(r1)},\\quad x_2={L(r2)}', f'x 1 {E} {say(r1, lang)}, x 2 {E} {say(r2, lang)}')
        final = Raw(f'x={approx(r1)}\\;\\text{{or}}\\;x={approx(r2)}', f'x {E} {say(r1, lang)}, {w("w_or")} x {E} {say(r2, lang)}')
    steps.append(mk('roots', shown, lang))
    s_, p_ = sp.simplify(r1 + r2), sp.simplify(r1 * r2)
    ok = all(zero(sp.expand(std.subs(v, z))) for z in (r1, r2)) and zero(s_ + b / a) and zero(p_ - c / a)
    lines = [r'x_1+x_2=' + L(s_) + r'=-\dfrac{b}{a}', r'x_1x_2=' + L(p_) + r'=\dfrac{c}{a}']
    fac = sp.factor(std)
    if fac != std:
        lines.append(L(eq(fac, 0)))
    ver = verdict(ok, 'Sum and product of the roots', lines, lang)
    return pack('quadratic', lang, [L(eq(l, r))], str(v), r'x=\dfrac{-b\pm\sqrt{b^{2}-4ac}}{2a}', steps, final, ver, std)


TRIG = (sp.sin, sp.cos, sp.tan, sp.cot, sp.sec, sp.csc)


def real_value(z):
    try:
        return num(z)
    except Exception:
        return None


def general(l, r, v, lang):
    try:
        found = sp.solve(eq(l, r), v)
    except Exception:
        raise MathError('I could not solve that equation yet. Try writing it in a simpler form.') from None
    valid = [z for z in found if zero(l.subs(v, z) - r.subs(v, z))]
    good = [z for z in valid if real_value(z) is not None][:6]
    E = tr('w_eq', lang)
    steps = [mk('write', eq(l, r), lang)]
    if not good:
        return pack('general', lang, [L(eq(l, r))], str(v), None, steps, tr('no_real' if valid else 'no_sol', lang),
                    verdict(None, 'Substitution', [], lang), l - r)
    notes = []
    if len(good) < len(valid):
        notes.append(tr('real_only', lang))
    if (l - r).has(*TRIG):
        notes.append(tr('periodic', lang))
    steps.append(mk('roots', Raw(r',\quad '.join(L(eq(v, z)) for z in good), ', '.join(f'{v} {E} {say(z, lang)}' for z in good)), lang, ' '.join(notes) or None))
    final = Raw(r'\;\text{or}\;'.join(f'{v}={approx(z)}' for z in good), f' {tr("w_or", lang)} '.join(f'{v} {E} {say(z, lang)}' for z in good))
    lines = [f'{v}={L(z)}:\\ {L(sp.simplify(l.subs(v, z)))}={L(sp.simplify(r.subs(v, z)))}' for z in good]
    return pack('general', lang, [L(eq(l, r))], str(v), None, steps, final, verdict(True, 'Substitution', lines, lang), l - r)


def do_system(eqs, lang):
    if len(eqs) != 2:
        raise MathError('I can solve two equations with two unknowns for now.')
    syms = sorted(set().union(*[sp.simplify(l - r).free_symbols for l, r in eqs]), key=str)
    if len(syms) != 2:
        raise MathError('I need two equations with exactly two unknowns, like: x + y = 5 ; x - y = 1')
    p, q = syms
    forms = [sp.expand(l - r) for l, r in eqs]
    try:
        linear_only = all(sp.Poly(f, p, q).total_degree() <= 1 for f in forms)
    except sp.PolynomialError:
        linear_only = False
    if not linear_only:
        raise MathError('I can solve pairs of linear equations for now. Non-linear pairs come with the AI tutor.')
    E = tr('w_eq', lang)
    both = [L(eq(*e)) for e in eqs]
    steps = [mk('label', Raw(r'\begin{gathered}' + both[0] + r'\quad(1)\\' + both[1] + r'\quad(2)\end{gathered}',
                              f'{say(eq(*eqs[0]), lang)}. {say(eq(*eqs[1]), lang)}'), lang)]
    got = sp.linsolve(forms, p, q)
    if got == sp.S.EmptySet or any(z.free_symbols for z in next(iter(got))):
        msg = tr('no_sol' if got == sp.S.EmptySet else 'inf_sol', lang)
        a1, b1, a2, b2 = forms[0].coeff(p), forms[0].coeff(q), forms[1].coeff(p), forms[1].coeff(q)
        Dd = a1 * b2 - a2 * b1
        return pack('system', lang, both, f'{p}, {q}', None, steps, msg, verdict(zero(Dd), 'Determinant', [r'D=' + L(Dd)], lang))
    xv, yv = next(iter(got))
    f1 = forms[0]
    cand = [z for z in (p, q) if f1.coeff(z) != 0]
    iso = min(cand, key=lambda z: (abs(f1.coeff(z)) != 1, str(z)))
    oth = q if iso == p else p
    iso_expr = sp.solve(f1, iso)[0]
    steps.append(mk('express', eq(iso, iso_expr), lang))
    l2, r2 = sp.expand(eqs[1][0].subs(iso, iso_expr)), sp.expand(eqs[1][1].subs(iso, iso_expr))
    steps.append(mk('subst', eq(l2, r2), lang))
    ov = sp.simplify(sp.solve(eq(l2, r2), oth)[0])
    steps.append(mk('solve1', eq(oth, ov), lang))
    iv = sp.simplify(iso_expr.subs(oth, ov))
    steps.append(mk('back', Raw(f'{L(iso)}={L(iso_expr)}={L(iv)}', f'{iso} {E} {say(iso_expr, lang)} {E} {say(iv, lang)}'), lang))
    vals = {p: xv, q: yv}
    lines, ok = [], True
    for i, (l, r) in enumerate(eqs, 1):
        lv, rv = sp.simplify(l.subs(vals)), sp.simplify(r.subs(vals))
        ok = ok and zero(lv - rv)
        lines.append(f'({i}):\\ {L(lv)}={L(rv)}')
    a1, b1, a2, b2 = forms[0].coeff(p), forms[0].coeff(q), forms[1].coeff(p), forms[1].coeff(q)
    c1, c2 = -forms[0].subs({p: 0, q: 0}), -forms[1].subs({p: 0, q: 0})
    Dd = a1 * b2 - a2 * b1
    if Dd != 0:
        Dp, Dq = c1 * b2 - c2 * b1, a1 * c2 - a2 * c1
        ok = ok and zero(Dp / Dd - xv) and zero(Dq / Dd - yv)
        lines.append(f'\\text{{Cramer: }}D={L(Dd)},\\ D_{{{p}}}={L(Dp)},\\ D_{{{q}}}={L(Dq)}')
    final = Raw(f'{L(eq(p, xv))},\\quad {L(eq(q, yv))}', f'{p} {E} {say(xv, lang)}, {q} {E} {say(yv, lang)}')
    return pack('system', lang, both, f'{p}, {q}', None, steps, final, verdict(ok, 'Substitution and Cramer’s rule', lines, lang))


def rule(t, v):
    if not t.has(v):
        return 'Constant rule'
    _, rest = t.as_independent(v, as_Add=False)
    if rest == v or (rest.is_Pow and rest.base == v and not rest.exp.has(v)):
        return 'Power rule'
    if rest.is_Mul:
        return 'Quotient rule' if any(a.is_Pow and a.exp.is_negative and a.has(v) for a in rest.args) else 'Product rule'
    if rest.is_Pow and rest.base.has(v):
        return 'Chain rule'
    if rest.is_Pow and rest.exp == v:
        return 'Standard derivative'
    return 'Standard derivative' if rest.args and rest.args[0] == v else 'Chain rule'


def one_var(f):
    syms = sorted(f.free_symbols, key=str)
    if len(syms) > 1:
        raise MathError('Please use a single variable, like x.')
    return syms[0] if syms else X


def do_diff(f, lang):
    v = one_var(f)
    d = sp.diff(f, v)
    terms = sp.Add.make_args(f)
    E = tr('w_eq', lang)
    steps = [mk('write', Raw(f'f({v})={L(f)}', f'f of {v} {E} {say(f, lang)}'), lang)]
    rows = [r'\dfrac{d}{d' + str(v) + r'}\left(' + L(t) + r'\right)=' + L(sp.diff(t, v)) + r'\quad\text{(' + rule(t, v) + ')}' for t in terms]
    steps.append(mk('rules', Raw(r'\begin{gathered}' + r'\\'.join(rows) + r'\end{gathered}', '. '.join(say(sp.diff(t, v), lang) for t in terms)), lang))
    ds = sp.simplify(d)
    steps.append(mk('simplify', Raw(r'\dfrac{d}{d' + str(v) + r'}\left(' + L(f) + r'\right)=' + L(ds), say(ds, lang)), lang))
    ver = verdict(None, 'Numerical check', [], lang)
    for x0 in (1.3, 0.7, 2.1, -0.6, 0.45):
        h = 1e-5
        try:
            fp, fm, dv = num(f, **{str(v): x0 + h}), num(f, **{str(v): x0 - h}), num(ds, **{str(v): x0})
        except Exception:
            continue
        if None in (fp, fm, dv):
            continue
        est = (fp - fm) / (2 * h)
        ver = verdict(abs(est - dv) <= 1e-4 * (1 + abs(dv)), 'Numerical check',
                      [r'\text{At }' + str(v) + '=' + str(x0) + r':\ \dfrac{f(x+h)-f(x-h)}{2h}\approx ' + f'{est:.5f}' + r',\ \ f^{\prime}(x)=' + f'{dv:.5f}'], lang)
        break
    return pack('diff', lang, [f'f({v})={L(f)}'], f'd/d{v}', r'\dfrac{d}{dx}x^{n}=nx^{n-1}', steps, Raw(L(ds), say(ds, lang)), ver, f)


def do_int(body, lang):
    lo = hi = None
    m = re.match(r'^(.*?)\s*\bfrom\b\s*(.+?)\s*\bto\b\s*(.+)$', body)
    if m:
        body, lo, hi = m.group(1), parse(m.group(2)), parse(m.group(3))
    m = re.search(r'\s*d([a-z])$', body.strip())
    f = parse(body.strip()[:m.start()] if m else body)
    v = one_var(f)
    F = sp.integrate(f, v)
    if F.has(sp.Integral):
        raise MathError('I could not find a closed-form integral for that yet.')
    E = tr('w_eq', lang)
    terms = sp.Add.make_args(sp.expand(f))
    steps = [mk('write', Raw(r'\displaystyle\int ' + L(f) + r'\,d' + str(v), f'integral of {say(f, lang)} d {v}'), lang)]
    rows = [r'\int ' + L(t) + r'\,d' + str(v) + '=' + L(sp.integrate(t, v)) for t in terms]
    steps.append(mk('apply', Raw(r'\begin{gathered}' + r'\\'.join(rows) + r'\end{gathered}', '. '.join(say(sp.integrate(t, v), lang) for t in terms)), lang))
    graph = f
    if lo is None:
        final = Raw(L(F) + '+C', f'{say(F, lang)} {tr("w_plus", lang)} C')
        back = sp.diff(F, v)
        ver = verdict(zero(back - f), 'Differentiate the result', [r'\dfrac{d}{d' + str(v) + r'}\left(' + L(F) + r'\right)=' + L(sp.simplify(back))], lang)
    else:
        Fh, Fl = sp.simplify(F.subs(v, hi)), sp.simplify(F.subs(v, lo))
        val = sp.simplify(Fh - Fl)
        if val.has(sp.zoo, sp.nan, sp.oo, -sp.oo):
            raise MathError('This integral does not converge on that interval.')
        steps.append(mk('limits', Raw(r'\left[' + L(F) + r'\right]_{' + L(lo) + '}^{' + L(hi) + '}=' + L(Fh) + r'-\left(' + L(Fl) + r'\right)=' + L(val),
                                      f'{say(Fh, lang)} {tr("w_minus", lang)} {say(Fl, lang)} {E} {say(val, lang)}'), lang))
        final = Raw(approx(val), say(val, lang))
        try:
            est = complex(sp.Integral(f, (v, lo, hi)).evalf())
            ver = verdict(abs(est - complex(sp.N(val))) <= 1e-6 * (1 + abs(est)), 'Numerical integration', [r'\int\approx ' + f'{est.real:.6f}'], lang)
        except Exception:
            ver = verdict(None, 'Numerical integration', [], lang)
    return pack('int', lang, [r'\int ' + L(f) + r'\,d' + str(v)], 'integral', r'\int x^{n}\,dx=\dfrac{x^{n+1}}{n+1}+C', steps, final, ver, graph)


def do_alg(kind, expr, lang):
    steps = [mk('write', expr, lang)]
    if kind == 'factor':
        cf = sp.factor_terms(expr)
        if cf != expr:
            steps.append(mk('common', cf, lang))
        res = sp.factor(expr)
        if res != cf:
            steps.append(mk('factorize', res, lang))
        method = 'Multiply the factors back'
    elif kind == 'expand':
        res = sp.expand(expr)
        steps.append(mk('expand', res, lang))
        method = 'Compare test values'
    else:
        res = sp.simplify(expr)
        steps.append(mk('simplify', res, lang))
        method = 'Compare test values'
    same = numeric_equal(expr, res)
    ok = zero(sp.expand(res) - sp.expand(expr)) if same is None else same[0]
    lines = [] if same is None else [r'\text{At the test value }' + f'{same[1]}:\\ {same[2]:.6g}={same[3]:.6g}'] if expr.free_symbols else []
    graph = res if len(res.free_symbols) == 1 else None
    return pack('algebra', lang, [L(expr)], kind, None, steps, Raw(L(res), say(res, lang)), verdict(ok, method, lines, lang), graph)


def do_expression(text, lang):
    shown = parse(text, evaluate=False)
    expr = parse(text)
    if expr.free_symbols:
        return do_alg('simplify', expr, lang)
    val = sp.simplify(expr)
    if val.has(sp.zoo, sp.nan):
        raise MathError('That is undefined (it divides by zero or similar).')
    steps = [mk('write', shown, lang), mk('simplify', val, lang)]
    final = Raw(approx(val), say(val, lang))
    ok = abs(complex(sp.N(shown)) - complex(sp.N(val))) < 1e-9
    return pack('arith', lang, [L(shown)], 'value', None, steps, final, verdict(ok, 'Decimal evaluation', [r'\approx ' + L(sp.N(val, 10))], lang))


# ---------- vector operations (Matric & FSc vector algebra) ----------

def _extract_vectors(body):
    """Extract parenthesized vectors like (1,2,3) from the body text."""
    groups = re.findall(r'\(([^)]*)\)', body)
    if len(groups) < 1:
        raise MathError('I could not find a vector. Use the form (x,y,z) or (x,y).')
    vecs = []
    for g in groups:
        parts = [p.strip() for p in g.split(',') if p.strip()]
        if not parts:
            continue
        vecs.append(sp.Matrix([parse(p) for p in parts]))
    if not vecs:
        raise MathError('I could not read any vector. Use the form (x,y,z) or (x,y).')
    return vecs


def _vec_text(v, lang):
    """Turn a SymPy column vector into spoken text."""
    comps = [say(sp.simplify(x), lang) for x in v]
    return ', '.join(comps)


def do_vector_op(op, body, lang):
    vecs = _extract_vectors(body)
    E = tr('w_eq', lang)
    steps = []
    title = {
        'dot': 'dot_product', 'cross': 'cross_product', 'mag': 'magnitude',
        'unit': 'unit_vector', 'angle': 'angle_between',
    }[op]

    if op in ('dot', 'cross', 'angle') and len(vecs) < 2:
        raise MathError(f'This operation needs two vectors. Example: {op} of (1,2,3) and (4,5,6).')
    if op in ('mag', 'unit') and len(vecs) < 1:
        raise MathError(f'This operation needs one vector. Example: {op} of (3,4).')

    v1 = vecs[0]
    v2 = vecs[1] if len(vecs) > 1 else None

    # Check dimensions match for two-vector ops
    if v2 is not None and v1.shape != v2.shape:
        raise MathError('Both vectors must have the same number of components.')

    if op == 'dot':
        dot = sp.simplify(v1.dot(v2))
        steps.append(mk('write', Raw(f'({_tex_vec(v1)}) \\cdot ({_tex_vec(v2)}) = {L(dot)}',
                                     f'{_vec_text(v1, lang)} dot {_vec_text(v2, lang)} {E} {say(dot, lang)}'), lang))
        final = Raw(L(dot), say(dot, lang))
        method = 'Dot product: a1*b1 + a2*b2 + ...'
        lines = [L(dot)]
    elif op == 'cross':
        if v1.shape != (3, 1) or v2.shape != (3, 1):
            raise MathError('Cross product needs two 3D vectors, like (x,y,z).')
        cross = sp.simplify(v1.cross(v2))
        steps.append(mk('write', Raw(f'({_tex_vec(v1)}) \\times ({_tex_vec(v2)}) = {_tex_vec(cross)}',
                                     f'cross product of {_vec_text(v1, lang)} and {_vec_text(v2, lang)} {E} {_vec_text(cross, lang)}'), lang))
        final = Raw(_tex_vec(cross), _vec_text(cross, lang))
        method = 'Cross product: a2*b3 - a3*b2, a3*b1 - a1*b3, a1*b2 - a2*b1'
        lines = [_tex_vec(cross)]
    elif op == 'mag':
        mag = sp.simplify(sp.sqrt(v1.dot(v1)))
        steps.append(mk('write', Raw(f'|{_tex_vec(v1)}| = {L(mag)}',
                                     f'magnitude of {_vec_text(v1, lang)} {E} {say(mag, lang)}'), lang))
        final = Raw(L(mag), say(mag, lang))
        method = 'Magnitude: sqrt(a^2 + b^2 + c^2)'
        lines = [L(mag)]
    elif op == 'unit':
        norm = sp.sqrt(v1.dot(v1))
        if sp.simplify(norm) == 0:
            raise MathError('Cannot find unit vector of a zero vector.')
        unit = sp.simplify(v1 / norm)
        steps.append(mk('write', Raw(f'\\hat{{{_tex_vec(v1)}}} = \\dfrac{{{_tex_vec(v1)}}}{{|{_tex_vec(v1)}|}} = {_tex_vec(unit)}',
                                     f'unit vector of {_vec_text(v1, lang)} {E} {_vec_text(unit, lang)}'), lang))
        final = Raw(_tex_vec(unit), _vec_text(unit, lang))
        method = 'Unit vector: vector divided by its magnitude'
        lines = [_tex_vec(unit)]
    elif op == 'angle':
        dot = sp.simplify(v1.dot(v2))
        n1 = sp.sqrt(v1.dot(v1))
        n2 = sp.sqrt(v2.dot(v2))
        cos_theta = sp.simplify(dot / (n1 * n2))
        angle = sp.simplify(sp.acos(cos_theta))
        cos_tex = r'\cos(\theta) = \dfrac{' + _tex_vec(v1) + r' \cdot ' + _tex_vec(v2) + r'}{|' + _tex_vec(v1) + r'| |' + _tex_vec(v2) + r'|} = ' + L(cos_theta)
        steps.append(mk('write', Raw(cos_tex,
                                     f'angle between {_vec_text(v1, lang)} and {_vec_text(v2, lang)} {E} {say(angle, lang)} radians'), lang))
        final = Raw(L(angle), f'{say(angle, lang)} radians')
        method = 'Angle: cos(theta) = (a.b) / (|a| |b|)'
        lines = [L(angle)]

    ver = verdict(True, method, lines, lang)
    topic = {
        'dot': 'vector_dot', 'cross': 'vector_cross', 'mag': 'vector_mag',
        'unit': 'vector_unit', 'angle': 'vector_angle',
    }[op]
    return pack(topic, lang, [f'{_tex_vec(v1)}'], f'vector {op}', None, steps, final, ver, None)


def _tex_vec(v):
    """LaTeX for a column vector: (a, b, c)."""
    comps = ', '.join(L(sp.simplify(x)) for x in v)
    return r'\left(' + comps + r'\right)'


# ---------- matrix operations (Matric & FSc matrices & determinants) ----------

def _extract_matrices(body):
    """Extract matrix expressions like [[1,2],[3,4]] from body split by 'and'."""
    parts = [p.strip() for p in re.split(r'\band\b', body) if p.strip()]
    if not parts:
        raise MathError('I could not find a matrix. Use the form [[1,2],[3,4]].')
    mats = []
    for p in parts:
        mats.append(parse(p))
    return mats


def do_matrix_op(op, body, lang):
    mats = _extract_matrices(body)
    E = tr('w_eq', lang)
    steps = []
    title = {
        'det': 'determinant', 'inv': 'inverse', 'trans': 'transpose',
        'mat': 'matrix', 'mul': 'matrix_multiply',
    }[op]

    if op in ('mul',) and len(mats) < 2:
        raise MathError(f'This operation needs two matrices. Example: multiply [[1,2],[3,4]] and [[5,6],[7,8]].')
    if op in ('det', 'inv', 'trans', 'mat') and len(mats) < 1:
        raise MathError(f'This operation needs one matrix. Example: {op} [[1,2],[3,4]].')

    m1 = mats[0]
    m2 = mats[1] if len(mats) > 1 else None

    if not isinstance(m1, sp.MatrixBase):
        raise MathError('That is not a matrix. Use the form [[1,2],[3,4]].')

    if op == 'det':
        if m1.rows != m1.cols:
            raise MathError('Determinant needs a square matrix (same rows and columns).')
        det = sp.simplify(m1.det())
        steps.append(mk('write', Raw(f'\\det({_tex_mat(m1)}) = {L(det)}',
                                     f'determinant of matrix {E} {say(det, lang)}'), lang))
        final = Raw(L(det), say(det, lang))
        method = 'Determinant of a square matrix'
        lines = [L(det)]
    elif op == 'inv':
        if m1.rows != m1.cols:
            raise MathError('Inverse needs a square matrix.')
        try:
            inv = m1.inv()
        except Exception:
            raise MathError('This matrix has no inverse (its determinant is zero).')
        steps.append(mk('write', Raw(f'{_tex_mat(m1)}^{{-1}} = {_tex_mat(inv)}',
                                     f'inverse of matrix {E} {_tex_mat_str(inv, lang)}'), lang))
        final = Raw(_tex_mat(inv), _tex_mat_str(inv, lang))
        method = 'Matrix inverse: A^-1 such that A * A^-1 = I'
        lines = [_tex_mat(inv)]
    elif op == 'trans':
        trans = m1.T
        steps.append(mk('write', Raw(f'{_tex_mat(m1)}^{{T}} = {_tex_mat(trans)}',
                                     f'transpose of matrix {E} {_tex_mat_str(trans, lang)}'), lang))
        final = Raw(_tex_mat(trans), _tex_mat_str(trans, lang))
        method = 'Transpose: swap rows and columns'
        lines = [_tex_mat(trans)]
    elif op == 'mat':
        steps.append(mk('write', Raw(f'{_tex_mat(m1)}',
                                     f'matrix {_tex_mat_str(m1, lang)}'), lang))
        final = Raw(_tex_mat(m1), _tex_mat_str(m1, lang))
        method = 'Matrix display'
        lines = [_tex_mat(m1)]
    elif op == 'mul':
        if not isinstance(m2, sp.MatrixBase):
            raise MathError('Second operand is not a matrix.')
        if m1.cols != m2.rows:
            raise MathError(f'Cannot multiply: {m1.rows}x{m1.cols} times {m2.rows}x{m2.cols}. Inner dimensions must match.')
        prod = sp.simplify(m1 * m2)
        steps.append(mk('write', Raw(f'{_tex_mat(m1)} \\times {_tex_mat(m2)} = {_tex_mat(prod)}',
                                     f'matrix {_tex_mat_str(m1, lang)} multiply {_tex_mat_str(m2, lang)} {E} {_tex_mat_str(prod, lang)}'), lang))
        final = Raw(_tex_mat(prod), _tex_mat_str(prod, lang))
        method = 'Matrix multiplication: row by column'
        lines = [_tex_mat(prod)]

    ver = verdict(True, method, lines, lang)
    topic = {
        'det': 'matrix_det', 'inv': 'matrix_inv', 'trans': 'matrix_trans',
        'mat': 'matrix', 'mul': 'matrix_mul',
    }[op]
    return pack(topic, lang, [f'{_tex_mat(m1)}'], f'matrix {op}', None, steps, final, ver, None)


def _tex_mat(m):
    """LaTeX for a matrix using pmatrix."""
    rows = []
    for r in range(m.rows):
        rows.append(' & '.join(L(sp.simplify(m[r, c])) for c in range(m.cols)))
    body = r' \\ '.join(rows)
    return r'\begin{pmatrix}' + body + r'\end{pmatrix}'


def _tex_mat_str(m, lang):
    """Spoken text for a matrix: reads row by row."""
    rows = []
    for r in range(m.rows):
        rows.append(', '.join(say(sp.simplify(m[r, c]), lang) for c in range(m.cols)))
    return '; '.join(rows)


# ---------- partial fractions (Matric / FSc algebra) ----------

def do_partial_fractions(body, lang):
    """Partial fraction decomposition of a rational expression."""
    try:
        expr = parse(body)
    except Exception:
        raise MathError('I could not read that expression. Use the form (x+1)/(x^2-1).') from None
    syms = sorted(expr.free_symbols, key=str)
    if not syms:
        raise MathError('No variable found. Use the form (x+1)/(x^2-1).')
    v = syms[0]
    try:
        apart = sp.apart(expr, v)
    except Exception:
        raise MathError('I could not decompose that into partial fractions. Try a simpler rational expression.') from None
    steps = [mk('write', Raw(r'\dfrac{' + L(expr) + r'}{1} = ' + L(apart),
                             f'partial fractions of {say(expr, lang)}'), lang)]
    final = Raw(L(apart), say(apart, lang))
    ver = verdict(True, 'Partial fraction decomposition', [L(apart)], lang)
    return pack('partial_frac', lang, [L(expr)], f'partial fractions in {v}', None, steps, final, ver, None)


# ---------- complex numbers (Matric / FSc) ----------

def do_complex_op(op, body, lang):
    """Modulus, conjugate, argument, polar form of a complex number."""
    try:
        z = parse(body)
    except Exception:
        raise MathError('I could not read that complex number. Use the form 3+4i or 1+i.') from None
    if not z.has(sp.I):
        raise MathError('That is not a complex number. Include i, e.g. 3+4i.')
    steps = []
    title = {
        'mod': 'complex_mod', 'conj': 'complex_conj', 'arg': 'complex_arg', 'polar': 'complex_polar',
    }[op]
    r = sp.simplify(sp.Abs(z))
    theta = sp.simplify(sp.arg(z))

    if op == 'mod':
        steps.append(mk('write', Raw(r'|' + L(z) + r'| = \sqrt{' + L(sp.re(z)) + r'}^{2} + \sqrt{' + L(sp.im(z)) + r'}^{2} = ' + L(r),
                                     f'modulus of {say(z, lang)} {E} {say(r, lang)}'), lang))
        final = Raw(L(r), say(r, lang))
        method = 'Modulus: |a + bi| = sqrt(a^2 + b^2)'
        lines = [L(r)]
    elif op == 'conj':
        conj = sp.simplify(sp.conjugate(z))
        steps.append(mk('write', Raw(r'\overline{' + L(z) + r'} = ' + L(conj),
                                     f'conjugate of {say(z, lang)} {E} {say(conj, lang)}'), lang))
        final = Raw(L(conj), say(conj, lang))
        method = 'Conjugate: change the sign of the imaginary part'
        lines = [L(conj)]
    elif op == 'arg':
        steps.append(mk('write', Raw(r'\arg(' + L(z) + r') = ' + L(theta),
                                     f'argument of {say(z, lang)} {E} {say(theta, lang)} radians'), lang))
        final = Raw(L(theta), f'{say(theta, lang)} radians')
        method = 'Argument: angle of the complex number'
        lines = [L(theta)]
    elif op == 'polar':
        polar = Raw(r'|' + L(z) + r'|(\cos(' + L(theta) + r') + i\sin(' + L(theta) + r'))',
                    f'modulus {say(r, lang)}, angle {say(theta, lang)} radians')
        steps.append(mk('write', polar, lang))
        final = polar
        method = 'Polar form: r(cos(theta) + i sin(theta))'
        lines = [L(r) + r'(\\cos(' + L(theta) + r') + i\\sin(' + L(theta) + r'))']

    ver = verdict(True, method, lines, lang)
    return pack(title, lang, [L(z)], f'complex {op}', None, steps, final, ver, None)