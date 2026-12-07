/* -------------------------------------------------------------------------- */
/*  Safe expression evaluator for the Code Visualizer.                         */
/*                                                                             */
/*  We NEVER call eval() / new Function() on user-typed code. Instead this     */
/*  tiny tokenizer + recursive-descent parser understands just enough of       */
/*  Python / JS / Java / C / C++ expressions to work out values step by step.  */
/*  Anything it cannot understand becomes an "unknown" value instead of        */
/*  crashing, so the visualizer degrades gracefully.                           */
/* -------------------------------------------------------------------------- */

export type Lang = "python" | "javascript" | "java" | "c" | "cpp";

export type V =
  | { t: "int" | "float"; v: number }
  | { t: "str"; v: string }
  | { t: "bool"; v: boolean }
  | { t: "none" }
  | { t: "list"; v: V[] }
  | { t: "unk"; note?: string };

export const UNK = (note?: string): V => ({ t: "unk", note });
export const INT = (v: number): V => ({ t: "int", v });
export const FLT = (v: number): V => ({ t: "float", v });
export const STR = (v: string): V => ({ t: "str", v });
export const BOOL = (v: boolean): V => ({ t: "bool", v });
export const NONE: V = { t: "none" };
export const LIST = (v: V[]): V => ({ t: "list", v });

class EvalError extends Error {}
const fail = (m = "unsupported"): never => {
  throw new EvalError(m);
};

/* ------------------------------ formatting ------------------------------- */

export function fmt(v: V, lang: Lang, quote = true): string {
  switch (v.t) {
    case "int":
      return String(v.v);
    case "float": {
      const s = String(v.v);
      if (Number.isInteger(v.v) && (lang === "python" || lang === "java") && !/e/i.test(s)) {
        return s + ".0";
      }
      return s;
    }
    case "str":
      return quote ? (lang === "python" ? `'${v.v}'` : `"${v.v}"`) : v.v;
    case "bool":
      return lang === "python" ? (v.v ? "True" : "False") : String(v.v);
    case "none":
      return lang === "python" ? "None" : "null";
    case "list":
      return "[" + v.v.map((x) => fmt(x, lang, true)).join(", ") + "]";
    case "unk":
      return "?";
  }
}

export function typeName(v: V, lang: Lang): string {
  const py = lang === "python";
  const js = lang === "javascript";
  switch (v.t) {
    case "int":
      return js ? "number" : "int";
    case "float":
      return js ? "number" : py ? "float" : "double";
    case "str":
      return py ? "str" : js ? "string" : lang === "java" ? "String" : "string";
    case "bool":
      return py ? "bool" : js || lang === "java" ? "boolean" : "bool";
    case "none":
      return py ? "NoneType" : "null";
    case "list":
      return py ? "list" : "array";
    case "unk":
      return "unknown";
  }
}

export function truthy(v: V): boolean | undefined {
  switch (v.t) {
    case "int":
    case "float":
      return v.v !== 0;
    case "str":
      return v.v.length > 0;
    case "bool":
      return v.v;
    case "none":
      return false;
    case "list":
      return v.v.length > 0;
    case "unk":
      return undefined;
  }
}

/* -------------------------------- tokenizer ------------------------------ */

interface Tok {
  k: "num" | "str" | "tpl" | "id" | "op";
  v: string;
  isFloat?: boolean;
}

const OPS3 = ["===", "!=="];
const OPS2 = ["**", "//", "==", "!=", "<=", ">=", "&&", "||"];
const OPS1 = "+-*/%<>!()[],.?:=";

function tokenize(src: string): Tok[] {
  const out: Tok[] = [];
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    if (/\s/.test(c)) {
      i++;
      continue;
    }
    // string / f-string / template literal
    const sm = /^([fFrRbB]{0,2})(["'`])/.exec(src.slice(i));
    if (sm) {
      const prefix = sm[1];
      const q = sm[2];
      let j = i + sm[0].length;
      let s = "";
      while (j < src.length && src[j] !== q) {
        if (src[j] === "\\" && j + 1 < src.length) {
          const n = src[j + 1];
          s += n === "n" ? "\n" : n === "t" ? "\t" : n;
          j += 2;
        } else {
          s += src[j++];
        }
      }
      if (j >= src.length) fail("unterminated string");
      out.push({ k: q === "`" || /f/i.test(prefix) ? "tpl" : "str", v: s, isFloat: q === "`" });
      i = j + 1;
      continue;
    }
    const nm = /^(?:\d[\d_]*\.?\d*|\.\d+)(?:[eE][+-]?\d+)?[fFdDlL]?/.exec(src.slice(i));
    if (nm) {
      const raw = nm[0];
      out.push({ k: "num", v: raw.replace(/_/g, ""), isFloat: /[.eEfFdD]/.test(raw) });
      i += raw.length;
      continue;
    }
    const idm = /^[A-Za-z_$][\w$]*/.exec(src.slice(i));
    if (idm) {
      out.push({ k: "id", v: idm[0] });
      i += idm[0].length;
      continue;
    }
    const t3 = OPS3.find((o) => src.startsWith(o, i));
    if (t3) {
      out.push({ k: "op", v: t3 });
      i += 3;
      continue;
    }
    const t2 = OPS2.find((o) => src.startsWith(o, i));
    if (t2) {
      out.push({ k: "op", v: t2 });
      i += 2;
      continue;
    }
    if (OPS1.includes(c)) {
      out.push({ k: "op", v: c });
      i++;
      continue;
    }
    fail("bad char " + c);
  }
  return out;
}

/* --------------------------------- env ----------------------------------- */

export interface EvalEnv {
  lang: Lang;
  get(name: string): V | undefined;
  /** Run a user-defined function. Returns undefined when `name` isn't user-defined. */
  call(name: string, args: V[]): V | undefined;
}

/* ------------------------------- arithmetic ------------------------------ */

const numOf = (v: V): number => {
  if (v.t === "int" || v.t === "float") return v.v;
  if (v.t === "bool") return v.v ? 1 : 0;
  return fail("not a number");
};
const isIntV = (v: V) => v.t === "int" || v.t === "bool";
const unkOf = (a: V, b?: V): V | null =>
  a.t === "unk" ? UNK(a.note) : b && b.t === "unk" ? UNK(b.note) : null;

function roundHalfEven(x: number): number {
  const r = Math.round(x);
  return Math.abs(x % 1) === 0.5 && r % 2 !== 0 ? r - 1 : r;
}

export function arith(op: string, a: V, b: V, lang: Lang): V {
  const u = unkOf(a, b);
  if (u) return u;
  if (op === "+") {
    if (a.t === "str" && b.t === "str") return STR(a.v + b.v);
    if (a.t === "list" && b.t === "list") return LIST([...a.v, ...b.v]);
    if (lang !== "python" && (a.t === "str" || b.t === "str")) {
      return STR(fmt(a, lang, false) + fmt(b, lang, false));
    }
  }
  if (op === "*") {
    if (a.t === "str" && isIntV(b)) return STR(a.v.repeat(Math.max(0, numOf(b))));
    if (isIntV(a) && b.t === "str") return STR(b.v.repeat(Math.max(0, numOf(a))));
    if (a.t === "list" && isIntV(b)) {
      const n = Math.max(0, numOf(b));
      if (n * a.v.length > 10000) fail("too big");
      return LIST(Array.from({ length: n }, () => a.v).flat());
    }
  }
  const x = numOf(a);
  const y = numOf(b);
  const both = isIntV(a) && isIntV(b);
  const mk = (r: number): V =>
    lang === "javascript" ? (Number.isInteger(r) ? INT(r) : FLT(r)) : both ? INT(r) : FLT(r);
  switch (op) {
    case "+":
      return mk(x + y);
    case "-":
      return mk(x - y);
    case "*":
      return mk(x * y);
    case "/":
      if (y === 0) fail("div0");
      if (lang === "python") return FLT(x / y);
      if (lang === "javascript") return Number.isInteger(x / y) ? INT(x / y) : FLT(x / y);
      return both ? INT(Math.trunc(x / y)) : FLT(x / y);
    case "//":
      if (y === 0) fail("div0");
      return both ? INT(Math.floor(x / y)) : FLT(Math.floor(x / y));
    case "%":
      if (y === 0) fail("div0");
      if (lang === "python") return mk(((x % y) + y) % y);
      return mk(x % y);
    case "**": {
      const r = Math.pow(x, y);
      if (!Number.isFinite(r)) fail("overflow");
      return lang === "python" ? (both && y >= 0 ? INT(r) : FLT(r)) : mk(r);
    }
  }
  return fail("op " + op);
}

function looseEq(a: V, b: V): boolean {
  if ((a.t === "int" || a.t === "float" || a.t === "bool") && (b.t === "int" || b.t === "float" || b.t === "bool")) {
    return numOf(a) === numOf(b);
  }
  if (a.t === "str" && b.t === "str") return a.v === b.v;
  if (a.t === "none" && b.t === "none") return true;
  if (a.t === "list" && b.t === "list") {
    return a.v.length === b.v.length && a.v.every((x, i) => looseEq(x, b.v[i]));
  }
  return false;
}

function compare(op: string, a: V, b: V): V {
  const u = unkOf(a, b);
  if (u) return u;
  switch (op) {
    case "==":
    case "===":
      return BOOL(looseEq(a, b));
    case "!=":
    case "!==":
      return BOOL(!looseEq(a, b));
    case "in":
      if (b.t === "list") return BOOL(b.v.some((x) => looseEq(x, a)));
      if (b.t === "str" && a.t === "str") return BOOL(b.v.includes(a.v));
      return fail("in");
    case "not in":
      if (b.t === "list") return BOOL(!b.v.some((x) => looseEq(x, a)));
      if (b.t === "str" && a.t === "str") return BOOL(!b.v.includes(a.v));
      return fail("not in");
  }
  let x: number | string;
  let y: number | string;
  if (a.t === "str" && b.t === "str") {
    x = a.v;
    y = b.v;
  } else {
    x = numOf(a);
    y = numOf(b);
  }
  switch (op) {
    case "<":
      return BOOL(x < y);
    case ">":
      return BOOL(x > y);
    case "<=":
      return BOOL(x <= y);
    case ">=":
      return BOOL(x >= y);
  }
  return fail("cmp");
}

/* ------------------------------ built-in calls --------------------------- */

const MATH_NS = new Set(["Math", "math", "Number", "Integer", "Double", "Long", "Float", "String", "random", "Character", "Boolean"]);

const CONSTS: Record<string, V> = {
  "Math.PI": FLT(Math.PI),
  "math.pi": FLT(Math.PI),
  "Math.E": FLT(Math.E),
  "math.e": FLT(Math.E),
  "Integer.MAX_VALUE": INT(2147483647),
  "Integer.MIN_VALUE": INT(-2147483648),
  "Number.MAX_SAFE_INTEGER": INT(9007199254740991),
};

const toList = (v: V): V[] => {
  if (v.t === "list") return v.v;
  if (v.t === "str") return [...v.v].map(STR);
  return fail("not iterable");
};

type Builtin = (a: V[], lang: Lang) => V;

const mathNum = (r: number, lang: Lang): V =>
  lang === "javascript" ? (Number.isInteger(r) ? INT(r) : FLT(r)) : FLT(r);

const BUILTINS: Record<string, Builtin> = {
  len: (a) => (a[0].t === "str" ? INT(a[0].v.length) : a[0].t === "list" ? INT(a[0].v.length) : fail()),
  abs: (a) => (a[0].t === "int" ? INT(Math.abs(a[0].v)) : FLT(Math.abs(numOf(a[0])))),
  "Math.abs": (a) => (a[0].t === "int" ? INT(Math.abs(a[0].v)) : FLT(Math.abs(numOf(a[0])))),
  int: (a) => {
    const x = a[0];
    if (x.t === "str") {
      const n = Number(x.v.trim());
      if (x.v.trim() === "" || !Number.isInteger(n)) fail("int()");
      return INT(n);
    }
    return INT(Math.trunc(numOf(x)));
  },
  float: (a) => (a[0].t === "str" ? FLT(parseFloat(a[0].v)) : FLT(numOf(a[0]))),
  str: (a, l) => STR(fmt(a[0], l, false)),
  String: (a, l) => STR(fmt(a[0], l, false)),
  "String.valueOf": (a, l) => STR(fmt(a[0], l, false)),
  Number: (a) => {
    const n = a[0].t === "str" ? Number(a[0].v) : numOf(a[0]);
    return Number.isInteger(n) ? INT(n) : FLT(n);
  },
  parseInt: (a) => {
    const n = parseInt(a[0].t === "str" ? a[0].v : String(numOf(a[0])), 10);
    return Number.isNaN(n) ? fail() : INT(n);
  },
  "Integer.parseInt": (a) => BUILTINS.parseInt(a, "java"),
  "Integer.valueOf": (a) => BUILTINS.parseInt(a, "java"),
  "Long.parseLong": (a) => BUILTINS.parseInt(a, "java"),
  parseFloat: (a) => {
    const n = parseFloat(a[0].t === "str" ? a[0].v : String(numOf(a[0])));
    return Number.isNaN(n) ? fail() : Number.isInteger(n) ? INT(n) : FLT(n);
  },
  "Double.parseDouble": (a) => FLT(parseFloat(a[0].t === "str" ? a[0].v : String(numOf(a[0])))),
  "Float.parseFloat": (a) => FLT(parseFloat(a[0].t === "str" ? a[0].v : String(numOf(a[0])))),
  round: (a) => {
    if (a.length > 1) {
      const f = Math.pow(10, numOf(a[1]));
      return FLT(roundHalfEven(numOf(a[0]) * f) / f);
    }
    return INT(roundHalfEven(numOf(a[0])));
  },
  "Math.round": (a) => INT(Math.round(numOf(a[0]))),
  "Math.floor": (a, l) => (l === "javascript" ? INT(Math.floor(numOf(a[0]))) : l === "python" ? INT(Math.floor(numOf(a[0]))) : FLT(Math.floor(numOf(a[0])))),
  "math.floor": (a) => INT(Math.floor(numOf(a[0]))),
  "Math.ceil": (a, l) => (l === "javascript" ? INT(Math.ceil(numOf(a[0]))) : FLT(Math.ceil(numOf(a[0])))),
  "math.ceil": (a) => INT(Math.ceil(numOf(a[0]))),
  sqrt: (a) => FLT(Math.sqrt(numOf(a[0]))),
  "Math.sqrt": (a, l) => mathNum(Math.sqrt(numOf(a[0])), l),
  "math.sqrt": (a) => FLT(Math.sqrt(numOf(a[0]))),
  "Math.pow": (a, l) => mathNum(Math.pow(numOf(a[0]), numOf(a[1])), l),
  "math.pow": (a) => FLT(Math.pow(numOf(a[0]), numOf(a[1]))),
  pow: (a, l) => (a.length === 2 ? arith("**", a[0], a[1], l === "cpp" || l === "c" ? "javascript" : l) : fail()),
  max: (a) => {
    const xs = a.length === 1 ? toList(a[0]) : a;
    if (!xs.length) fail();
    return xs.reduce((m, x) => (numOf(x) > numOf(m) ? x : m));
  },
  min: (a) => {
    const xs = a.length === 1 ? toList(a[0]) : a;
    if (!xs.length) fail();
    return xs.reduce((m, x) => (numOf(x) < numOf(m) ? x : m));
  },
  "Math.max": (a) => a.reduce((m, x) => (numOf(x) > numOf(m) ? x : m)),
  "Math.min": (a) => a.reduce((m, x) => (numOf(x) < numOf(m) ? x : m)),
  sum: (a) => {
    const xs = toList(a[0]);
    const total = xs.reduce((s, x) => s + numOf(x), 0);
    return xs.every(isIntV) ? INT(total) : FLT(total);
  },
  sorted: (a) => {
    const xs = [...toList(a[0])];
    xs.sort((p, q) => (p.t === "str" && q.t === "str" ? (p.v < q.v ? -1 : p.v > q.v ? 1 : 0) : numOf(p) - numOf(q)));
    return LIST(xs);
  },
  range: (a) => {
    const n = a.map(numOf);
    const [start, stop, step] = n.length === 1 ? [0, n[0], 1] : n.length === 2 ? [n[0], n[1], 1] : [n[0], n[1], n[2]];
    if (!step) fail();
    const out: V[] = [];
    for (let k = start; step > 0 ? k < stop : k > stop; k += step) {
      out.push(INT(k));
      if (out.length > 10000) fail("range too big");
    }
    return LIST(out);
  },
  enumerate: (a) => LIST(toList(a[0]).map((x, k) => LIST([INT(k), x]))),
  list: (a) => LIST([...toList(a[0])]),
  ord: (a) => (a[0].t === "str" && a[0].v.length === 1 ? INT(a[0].v.charCodeAt(0)) : fail()),
  chr: (a) => STR(String.fromCharCode(numOf(a[0]))),
  input: () => UNK("user input"),
  prompt: () => UNK("user input"),
  "Math.random": () => UNK("random value"),
  "random.random": () => UNK("random value"),
  "random.randint": () => UNK("random value"),
  "random.choice": () => UNK("random value"),
  __arr: (a, l) => {
    const n = numOf(a[0]);
    if (n < 0 || n > 10000) fail();
    return LIST(Array.from({ length: n }, () => a[1] ?? (l === "python" ? NONE : INT(0))));
  },
};

/* ------------------------- methods & properties -------------------------- */

function getProp(v: V, name: string): V {
  if (v.t === "unk") return UNK(v.note);
  if (name === "length" && (v.t === "str" || v.t === "list")) return INT(v.v.length);
  return fail("prop " + name);
}

function callMethod(v: V, name: string, args: V[], lang: Lang): V {
  if (v.t === "unk") return UNK(/^next|^read|^get/.test(name) ? "user input" : v.note);
  if (args.some((a) => a.t === "unk")) return UNK((args.find((a) => a.t === "unk") as any)?.note);
  if (v.t === "str") {
    const s = v.v;
    switch (name) {
      case "upper":
      case "toUpperCase":
        return STR(s.toUpperCase());
      case "lower":
      case "toLowerCase":
        return STR(s.toLowerCase());
      case "strip":
      case "trim":
        return STR(s.trim());
      case "length":
      case "size":
        return INT(s.length);
      case "charAt":
        return STR(s[numOf(args[0])] ?? fail());
      case "startswith":
      case "startsWith":
        return BOOL(args[0].t === "str" ? s.startsWith(args[0].v) : fail());
      case "endswith":
      case "endsWith":
        return BOOL(args[0].t === "str" ? s.endsWith(args[0].v) : fail());
      case "includes":
      case "contains":
        return BOOL(args[0].t === "str" ? s.includes(args[0].v) : fail());
      case "indexOf":
      case "find":
        return INT(args[0].t === "str" ? s.indexOf(args[0].v) : fail());
      case "replace":
      case "replaceAll":
        return args[0].t === "str" && args[1].t === "str" ? STR(s.split(args[0].v).join(args[1].v)) : fail();
      case "split":
        return LIST((args[0] && args[0].t === "str" ? s.split(args[0].v) : s.trim().split(/\s+/)).map(STR));
      case "join":
        return STR(toList(args[0]).map((x) => fmt(x, lang, false)).join(s));
      case "substring":
      case "slice":
        return STR(s.slice(numOf(args[0]), args[1] ? numOf(args[1]) : undefined));
      case "equals":
        return BOOL(args[0].t === "str" && args[0].v === s);
      case "toString":
        return v;
      case "repeat":
        return STR(s.repeat(numOf(args[0])));
    }
  }
  if (v.t === "list") {
    switch (name) {
      case "length":
      case "size":
        return INT(v.v.length);
      case "includes":
      case "contains":
        return BOOL(v.v.some((x) => looseEq(x, args[0])));
      case "indexOf":
      case "index":
        return INT(v.v.findIndex((x) => looseEq(x, args[0])));
      case "join":
        return STR(v.v.map((x) => fmt(x, lang, false)).join(args[0] && args[0].t === "str" ? args[0].v : ","));
      case "slice":
        return LIST(v.v.slice(numOf(args[0]), args[1] ? numOf(args[1]) : undefined));
      case "count":
        return INT(v.v.filter((x) => looseEq(x, args[0])).length);
    }
  }
  if ((v.t === "int" || v.t === "float") && name === "toFixed") {
    return STR(numOf(v).toFixed(args[0] ? numOf(args[0]) : 0));
  }
  if (name === "toString") return STR(fmt(v, lang, false));
  return fail("method " + name);
}

function indexV(v: V, idx: V, lang: Lang): V {
  if (v.t === "unk") return UNK(v.note);
  if (idx.t === "unk") return UNK(idx.note);
  const n = numOf(idx);
  if (!Number.isInteger(n)) fail();
  if (v.t !== "str" && v.t !== "list") return fail("not indexable");
  const len = v.v.length;
  const k = n < 0 && lang === "python" ? n + len : n;
  if (k < 0 || k >= len) fail("index out of range");
  return v.t === "str" ? STR(v.v[k]) : v.v[k];
}

/* -------------------------------- parser --------------------------------- */

function interpolate(s: string, env: EvalEnv, js: boolean): string {
  let out = "";
  let i = 0;
  while (i < s.length) {
    const open = js ? s[i] === "$" && s[i + 1] === "{" : s[i] === "{";
    if (open) {
      if (!js && s[i + 1] === "{") {
        out += "{";
        i += 2;
        continue;
      }
      const start = i + (js ? 2 : 1);
      let depth = 1;
      let j = start;
      while (j < s.length && depth > 0) {
        if (s[j] === "{") depth++;
        else if (s[j] === "}") depth--;
        j++;
      }
      if (depth !== 0) fail("tpl");
      let inner = s.slice(start, j - 1);
      let spec = "";
      if (!js) {
        const m = /^(.*):([<>^]?\d*(?:,)?(?:\.\d+)?[fdsx%]?)$/.exec(inner);
        if (m) {
          inner = m[1];
          spec = m[2];
        }
      }
      const val = new Parser(tokenize(inner), env).parseAll();
      const fm = /\.(\d+)f$/.exec(spec);
      if (fm && (val.t === "int" || val.t === "float")) out += val.v.toFixed(parseInt(fm[1], 10));
      else out += fmt(val, env.lang, false);
      i = j;
      continue;
    }
    if (!js && s[i] === "}" && s[i + 1] === "}") {
      out += "}";
      i += 2;
      continue;
    }
    out += s[i++];
  }
  return out;
}

class Parser {
  i = 0;
  constructor(private t: Tok[], private env: EvalEnv) {}
  get lang() {
    return this.env.lang;
  }
  peek(o = 0): Tok | undefined {
    return this.t[this.i + o];
  }
  next(): Tok {
    const t = this.t[this.i++];
    if (!t) fail("eof");
    return t;
  }
  op(v: string) {
    const p = this.peek();
    return !!p && p.k === "op" && p.v === v;
  }
  kw(v: string) {
    const p = this.peek();
    return !!p && p.k === "id" && p.v === v;
  }
  eat(v: string) {
    if (!this.op(v)) fail("expected " + v);
    this.i++;
  }

  parseAll(): V {
    const v = this.ternary();
    if (this.i < this.t.length) fail("trailing");
    return v;
  }

  ternary(): V {
    const c = this.or();
    if (this.op("?")) {
      this.next();
      const a = this.ternary();
      this.eat(":");
      const b = this.ternary();
      const t = truthy(c);
      return t === undefined ? UNK() : t ? a : b;
    }
    if (this.lang === "python" && this.kw("if")) {
      this.next();
      const cond = this.or();
      if (!this.kw("else")) fail("else");
      this.next();
      const b = this.ternary();
      const t = truthy(cond);
      return t === undefined ? UNK() : t ? c : b;
    }
    return c;
  }
  or(): V {
    let l = this.and();
    while (this.op("||") || this.kw("or")) {
      this.next();
      const r = this.and();
      const t = truthy(l);
      l = t === undefined ? UNK() : t ? l : r;
    }
    return l;
  }
  and(): V {
    let l = this.not();
    while (this.op("&&") || this.kw("and")) {
      this.next();
      const r = this.not();
      const t = truthy(l);
      l = t === undefined ? UNK() : t ? r : l;
    }
    return l;
  }
  not(): V {
    if (this.op("!") || this.kw("not")) {
      this.next();
      const v = this.not();
      const t = truthy(v);
      return t === undefined ? UNK() : BOOL(!t);
    }
    return this.cmp();
  }
  cmp(): V {
    let l = this.add();
    for (;;) {
      const p = this.peek();
      if (!p) break;
      let o: string | null = null;
      if (p.k === "op" && ["==", "!=", "===", "!==", "<", ">", "<=", ">="].includes(p.v)) o = p.v;
      else if (p.k === "id" && p.v === "in") o = "in";
      else if (p.k === "id" && p.v === "not" && this.peek(1)?.k === "id" && this.peek(1)?.v === "in") o = "not in";
      if (!o) break;
      this.i += o === "not in" ? 2 : 1;
      l = compare(o, l, this.add());
    }
    return l;
  }
  add(): V {
    let l = this.mul();
    while (this.op("+") || this.op("-")) {
      const o = this.next().v;
      l = arith(o, l, this.mul(), this.lang);
    }
    return l;
  }
  mul(): V {
    let l = this.unary();
    while (this.op("*") || this.op("/") || this.op("//") || this.op("%")) {
      const o = this.next().v;
      l = arith(o, l, this.unary(), this.lang);
    }
    return l;
  }
  unary(): V {
    // C / Java style cast:  (int) x   (double) a / b
    if (
      this.op("(") &&
      this.peek(1)?.k === "id" &&
      /^(int|long|short|byte|double|float|char)$/.test(this.peek(1)!.v) &&
      this.peek(2)?.v === ")" &&
      this.peek(2)?.k === "op"
    ) {
      const to = this.peek(1)!.v;
      this.i += 3;
      const v = this.unary();
      if (v.t === "unk") return v;
      const n = numOf(v);
      return to === "double" || to === "float" ? FLT(n) : INT(Math.trunc(n));
    }
    if (this.op("-")) {
      this.next();
      const v = this.unary();
      if (v.t === "unk") return v;
      if (v.t === "int" || v.t === "float") return { t: v.t, v: -v.v };
      return fail();
    }
    if (this.op("+")) {
      this.next();
      return this.unary();
    }
    return this.pow();
  }
  pow(): V {
    const b = this.postfix();
    if (this.op("**")) {
      this.next();
      return arith("**", b, this.unary(), this.lang);
    }
    return b;
  }

  args(): V[] {
    this.eat("(");
    const out: V[] = [];
    if (this.op(")")) {
      this.next();
      return out;
    }
    for (;;) {
      if (this.peek()?.k === "id" && this.peek(1)?.v === "=" && this.peek(1)?.k === "op") fail("kwargs");
      out.push(this.ternary());
      if (this.op(",")) {
        this.next();
        continue;
      }
      this.eat(")");
      return out;
    }
  }

  callBuiltin(name: string, args: V[]): V {
    const f = BUILTINS[name];
    if (!f) fail("unknown fn " + name);
    const u = args.find((a) => a.t === "unk");
    if (u && name !== "str" && name !== "String") return UNK((u as any).note);
    return f(args, this.lang);
  }

  postfix(): V {
    let ns: string | null = null;
    let v: V | null = null;
    const t = this.peek();
    if (t && t.k === "id" && MATH_NS.has(t.v) && this.env.get(t.v) === undefined && this.peek(1)?.v === ".") {
      ns = t.v;
      this.i++;
    } else {
      v = this.primary();
    }
    for (;;) {
      if (this.op(".")) {
        this.next();
        const nm = this.next();
        if (nm.k !== "id") fail("member");
        if (ns) {
          const full = ns + "." + nm.v;
          if (this.op("(")) v = this.callBuiltin(full, this.args());
          else v = CONSTS[full] ?? fail("const " + full);
          ns = null;
        } else if (this.op("(")) {
          v = callMethod(v!, nm.v, this.args(), this.lang);
        } else {
          v = getProp(v!, nm.v);
        }
        continue;
      }
      if (this.op("[") && v) {
        this.next();
        // slice or index
        let a: V | null = null;
        if (!this.op(":")) a = this.ternary();
        if (this.op(":")) {
          this.next();
          let b: V | null = null;
          if (!this.op("]")) b = this.ternary();
          this.eat("]");
          if (v.t === "unk") continue;
          const s = a ? numOf(a) : undefined;
          const e = b ? numOf(b) : undefined;
          v = v.t === "str" ? STR(v.v.slice(s, e)) : v.t === "list" ? LIST(v.v.slice(s, e)) : fail();
        } else {
          this.eat("]");
          v = indexV(v, a!, this.lang);
        }
        continue;
      }
      break;
    }
    if (ns || !v) return fail("namespace");
    return v;
  }

  primary(): V {
    const t = this.next();
    switch (t.k) {
      case "num":
        return t.isFloat ? FLT(parseFloat(t.v)) : INT(parseInt(t.v, 10));
      case "str":
        return STR(t.v);
      case "tpl":
        return STR(interpolate(t.v, this.env, !!t.isFloat));
      case "id": {
        switch (t.v) {
          case "true":
          case "True":
            return BOOL(true);
          case "false":
          case "False":
            return BOOL(false);
          case "None":
          case "null":
          case "undefined":
          case "NULL":
          case "nullptr":
            return NONE;
        }
        if (this.op("(")) {
          const args = this.args();
          const user = this.env.call(t.v, args);
          if (user !== undefined) return user;
          return this.callBuiltin(t.v, args);
        }
        const val = this.env.get(t.v);
        if (val === undefined) fail("undefined variable " + t.v);
        return val as V;
      }
      case "op": {
        if (t.v === "(") {
          const first = this.ternary();
          if (this.op(",")) {
            const items = [first];
            while (this.op(",")) {
              this.next();
              if (this.op(")")) break;
              items.push(this.ternary());
            }
            this.eat(")");
            return LIST(items);
          }
          this.eat(")");
          return first;
        }
        if (t.v === "[") {
          const items: V[] = [];
          if (this.op("]")) {
            this.next();
            return LIST(items);
          }
          for (;;) {
            items.push(this.ternary());
            if (this.kw("for")) fail("comprehension");
            if (this.op(",")) {
              this.next();
              if (this.op("]")) {
                this.next();
                return LIST(items);
              }
              continue;
            }
            this.eat("]");
            return LIST(items);
          }
        }
        return fail("unexpected " + t.v);
      }
    }
    return fail();
  }
}

/** Evaluate an expression string. Returns undefined if it can't be worked out. */
export function evalExpr(src: string, env: EvalEnv): V | undefined {
  try {
    const toks = tokenize(src);
    if (!toks.length) return undefined;
    return new Parser(toks, env).parseAll();
  } catch {
    return undefined;
  }
}

/* ------------------------------ string helpers --------------------------- */

/** Split on a separator at bracket depth 0 and outside strings. */
export function splitTop(s: string, sep: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let q: string | null = null;
  let cur = "";
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) {
      cur += c;
      if (c === "\\") cur += s[++i] ?? "";
      else if (c === q) q = null;
      continue;
    }
    if (c === '"' || c === "'" || c === "`") {
      q = c;
      cur += c;
      continue;
    }
    if ("([{".includes(c)) depth++;
    else if (")]}".includes(c)) depth--;
    if (depth === 0 && s.startsWith(sep, i)) {
      out.push(cur);
      cur = "";
      i += sep.length - 1;
      continue;
    }
    cur += c;
  }
  out.push(cur);
  return out.map((x) => x.trim());
}

/** Find the top-level assignment operator in a statement, if any. */
export function findAssign(s: string): { lhs: string; op: string; rhs: string } | null {
  let depth = 0;
  let q: string | null = null;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) {
      if (c === "\\") i++;
      else if (c === q) q = null;
      continue;
    }
    if (c === '"' || c === "'" || c === "`") {
      q = c;
      continue;
    }
    if ("([{".includes(c)) depth++;
    else if (")]}".includes(c)) depth--;
    if (c !== "=" || depth !== 0) continue;
    const prev = s[i - 1] ?? "";
    const next = s[i + 1] ?? "";
    if (next === "=" || next === ">") {
      i += next === "=" ? 1 : 0;
      continue;
    }
    if ("!<>".includes(prev) && prev !== "") {
      if (s.slice(i - 2, i) === "<<" || s.slice(i - 2, i) === ">>") {
        return { lhs: s.slice(0, i - 2).trim(), op: s.slice(i - 2, i), rhs: s.slice(i + 1).trim() };
      }
      continue;
    }
    if (prev === "=") continue;
    const two = s.slice(i - 2, i);
    if (two === "//" || two === "**") return { lhs: s.slice(0, i - 2).trim(), op: two, rhs: s.slice(i + 1).trim() };
    if ("+-*/%&|^".includes(prev) && prev !== "") {
      return { lhs: s.slice(0, i - 1).trim(), op: prev, rhs: s.slice(i + 1).trim() };
    }
    return { lhs: s.slice(0, i).trim(), op: "=", rhs: s.slice(i + 1).trim() };
  }
  return null;
}

/** Content between the first "(" and its matching ")". */
export function parenContent(s: string, from = 0): { inner: string; end: number } | null {
  const start = s.indexOf("(", from);
  if (start < 0) return null;
  let depth = 0;
  let q: string | null = null;
  for (let i = start; i < s.length; i++) {
    const c = s[i];
    if (q) {
      if (c === "\\") i++;
      else if (c === q) q = null;
      continue;
    }
    if (c === '"' || c === "'" || c === "`") q = c;
    else if (c === "(") depth++;
    else if (c === ")") {
      depth--;
      if (depth === 0) return { inner: s.slice(start + 1, i), end: i };
    }
  }
  return null;
}

/** Strip a trailing line comment (outside strings). */
export function stripComment(line: string, lang: Lang): { code: string; comment: string } {
  let q: string | null = null;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) {
      if (c === "\\") i++;
      else if (c === q) q = null;
      continue;
    }
    if (c === '"' || c === "'" || (c === "`" && lang === "javascript")) {
      q = c;
      continue;
    }
    if (lang === "python" ? c === "#" : c === "/" && line[i + 1] === "/") {
      return { code: line.slice(0, i).trimEnd(), comment: line.slice(i + (lang === "python" ? 1 : 2)).trim() };
    }
  }
  return { code: line.trimEnd(), comment: "" };
}
