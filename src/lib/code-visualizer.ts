/* -------------------------------------------------------------------------- */
/*  Code Visualizer engine (runs fully in the browser).                        */
/*                                                                             */
/*  1. prepare()   splits the code into lines, strips comments, joins          */
/*                 multi-line statements and works out nesting.                */
/*  2. scan()      finds block headers and their bodies (indent / braces).     */
/*  3. classify()  pattern rules that turn each line into a plain-English      */
/*                 explanation plus a small "operation" the simulator can run. */
/*  4. simulate    a step-limited interpreter that follows if / loops /        */
/*                 functions, tracking variable values and console output.     */
/* -------------------------------------------------------------------------- */

import {
  type Lang,
  type V,
  UNK,
  NONE,
  INT,
  FLT,
  STR,
  fmt,
  typeName,
  truthy,
  arith,
  evalExpr,
  splitTop,
  findAssign,
  parenContent,
  stripComment,
  type EvalEnv,
} from "./code-eval";

export type { Lang, V } from "./code-eval";

export const LANG_LABEL: Record<Lang, string> = {
  python: "Python",
  javascript: "JavaScript",
  java: "Java",
  c: "C",
  cpp: "C++",
};

export type LineKind =
  | "blank"
  | "comment"
  | "import"
  | "declare"
  | "assign"
  | "condition"
  | "loop"
  | "function"
  | "class"
  | "output"
  | "input"
  | "return"
  | "call"
  | "control"
  | "end"
  | "other";

export type ExecState = "runs" | "maybe" | "skipped" | "deferred" | "none";

export interface VarView {
  name: string;
  value: string;
  type: string;
  note?: string;
  changed: boolean;
}

export interface Visit {
  seq: number;
  label?: string;
  detail?: string;
  vars: VarView[];
  scope: string;
  out?: string;
}

export interface LineInfo {
  n: number;
  text: string;
  depth: number;
  kind: LineKind;
  title: string;
  explain: string;
  exec: ExecState;
  visits: Visit[];
  runCount: number;
}

export interface Analysis {
  lang: Lang;
  lines: LineInfo[];
  events: { seq: number; line: number; text: string }[];
  warnings: string[];
  stats: { lines: number; variables: number; functions: number; loops: number; conditions: number };
}

/* ---------------------------- language detection ------------------------- */

export function detectLanguage(code: string): Lang {
  const sc: Record<Lang, number> = { python: 0, javascript: 0, java: 0, c: 0, cpp: 0 };
  if (/^\s*def\s+\w+\s*\(.*\)\s*:/m.test(code)) sc.python += 4;
  if (/^\s*(elif|except\b.*:|from\s+\w+\s+import|import\s+\w+\s*$)/m.test(code)) sc.python += 2;
  if (/^\s*(if|for|while|else)\b.*:\s*$/m.test(code) && !/[{};]\s*$/m.test(code)) sc.python += 3;
  if (/\bprint\s*\(/.test(code) && !/;\s*$/m.test(code)) sc.python += 1;
  if (/\b(True|False|None)\b|\bnot\s+\w|\blen\(|\brange\(/.test(code)) sc.python += 1;
  if (/\b(const|let|var)\s+[\w{[]/.test(code) || /=>/.test(code) || /console\.\w+\(/.test(code)) sc.javascript += 4;
  if (/\bfunction\s*\w*\s*\(/.test(code) || /===/.test(code)) sc.javascript += 2;
  if (/System\.out\.print|public\s+(static\s+)?(class|void|int)|String\[\]\s+\w+/.test(code)) sc.java += 5;
  if (/\bScanner\b|\bArrayList\b|\bnew\s+\w+\s*\(/.test(code)) sc.java += 1;
  if (/#include\s*</.test(code)) sc.c += 3;
  if (/\bprintf\s*\(|\bscanf\s*\(|\bint\s+main\s*\(/.test(code)) sc.c += 2;
  if (/\bstd::|\bcout\s*<<|\bcin\s*>>|using\s+namespace|#include\s*<(iostream|vector|string|algorithm)>/.test(code)) sc.cpp += 8;
  let best: Lang = "python";
  let top = 0;
  (Object.keys(sc) as Lang[]).forEach((k) => {
    if (sc[k] > top) {
      top = sc[k];
      best = k;
    }
  });
  return best;
}

/* ------------------------------- small helpers --------------------------- */

const q = (s: string) => "`" + s + "`";
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;

const DOC: Record<string, string> = {
  len: "counts the items or characters",
  range: "produces a sequence of numbers",
  sum: "adds up all the numbers in a list",
  max: "finds the largest value",
  min: "finds the smallest value",
  sorted: "returns a sorted copy",
  abs: "gives the absolute (non-negative) value",
  round: "rounds a number",
  int: "converts to a whole number",
  float: "converts to a decimal number",
  str: "converts to text",
  input: "reads text typed by the user",
  enumerate: "pairs each item with its index",
  zip: "walks two lists together",
  append: "adds an item to the end of a list",
  pop: "removes and returns an item",
  remove: "removes the first matching item",
  extend: "adds all items of another list",
  insert: "inserts an item at a position",
  sort: "sorts the list in place",
  reverse: "reverses the order",
  split: "breaks text into pieces",
  join: "glues pieces together into one text",
  strip: "trims whitespace from the ends",
  trim: "trims whitespace from the ends",
  upper: "makes text UPPERCASE",
  lower: "makes text lowercase",
  toUpperCase: "makes text UPPERCASE",
  toLowerCase: "makes text lowercase",
  open: "opens a file",
  map: "transforms every item",
  filter: "keeps only items that pass a test",
  reduce: "combines all items into one value",
  forEach: "runs a function for every item",
  push: "adds an item to the end of an array",
  shift: "removes the first item",
  slice: "copies a part of it",
  splice: "removes or inserts items",
  includes: "checks whether an item is present",
  indexOf: "finds the position of an item",
  concat: "joins arrays or text together",
  toString: "converts to text",
  toFixed: "formats a number with fixed decimals",
  parseInt: "converts text to a whole number",
  parseFloat: "converts text to a decimal",
  floor: "rounds down",
  ceil: "rounds up",
  sqrt: "calculates the square root",
  pow: "raises to a power",
  random: "gives a random number",
  fetch: "requests data from a server",
  setTimeout: "runs code after a delay",
  getElementById: "finds an element on the web page",
  querySelector: "finds an element on the web page",
  addEventListener: "reacts to a user event such as a click",
  stringify: "converts data to a JSON string",
  nextInt: "reads an integer typed by the user",
  nextLine: "reads a line of text typed by the user",
  nextDouble: "reads a decimal typed by the user",
  length: "gives the size",
  charAt: "gets the character at a position",
  substring: "copies part of a string",
  equals: "compares two objects for equal content",
  push_back: "adds an item to the end of a vector",
  size: "gives the number of items",
  strlen: "counts characters in a C string",
  malloc: "reserves memory",
  free: "releases memory",
};

function callNotes(expr: string): string {
  const seen = new Set<string>();
  const notes: string[] = [];
  for (const m of expr.matchAll(/([A-Za-z_$][\w$]*)\s*\(/g)) {
    const n = m[1];
    if (seen.has(n)) continue;
    seen.add(n);
    if (DOC[n]) notes.push(`${q(n + "()")} ${DOC[n]}`);
    if (notes.length >= 2) break;
  }
  return notes.length ? ` Here ${notes.join(" and ")}.` : "";
}

function unkNote(expr: string): string {
  if (/\binput\s*\(|\bprompt\s*\(|\.next\w*\(|\bcin\b|\bscanf\b/.test(expr)) return "user input";
  if (/random/i.test(expr)) return "random value";
  if (/^\s*\{/.test(expr)) return "dictionary / object";
  if (/\bfor\b.+\bin\b/.test(expr) && /^\s*\[/.test(expr)) return "built by a comprehension";
  if (/\bnew\s+\w+/.test(expr)) return "object";
  if (/[A-Za-z_$][\w$]*\s*\(/.test(expr)) return "result of a call";
  return "can't be worked out in advance";
}

function substitute(expr: string, get: (n: string) => V | undefined, lang: Lang): string {
  let out = "";
  let i = 0;
  while (i < expr.length) {
    const c = expr[i];
    if (c === '"' || c === "'" || c === "`") {
      let j = i + 1;
      while (j < expr.length && expr[j] !== c) j += expr[j] === "\\" ? 2 : 1;
      out += expr.slice(i, j + 1);
      i = j + 1;
      continue;
    }
    const m = /^[A-Za-z_$][\w$]*/.exec(expr.slice(i));
    if (m) {
      const name = m[0];
      const after = expr.slice(i + name.length).trimStart()[0];
      const before = expr.slice(0, i).trimEnd().slice(-1);
      const v = get(name);
      if (v && v.t !== "unk" && after !== "(" && before !== ".") out += fmt(v, lang);
      else out += name;
      i += name.length;
      continue;
    }
    out += c;
    i++;
  }
  return out;
}

/* --------------------------------- types --------------------------------- */

type AssignOp = {
  t: "assign";
  names: string[];
  exprs: (string | null)[];
  aug?: string;
  typeHint?: string;
  decl?: boolean;
};

type Op =
  | { t: "none" }
  | AssignOp
  | { t: "setitem"; base: string; index: string; expr: string; aug?: string }
  | { t: "print"; render: (ev: (e: string) => V | undefined, lang: Lang) => string }
  | { t: "expr"; expr: string }
  | { t: "func"; name: string; params: string[]; exprBody?: string }
  | { t: "class"; name: string }
  | { t: "if" | "elif"; cond: string; inline?: string }
  | { t: "else" }
  | { t: "for"; vars: string[]; iter?: string; rangeArgs?: string[]; init?: string; cond?: string; step?: string }
  | { t: "while"; cond: string }
  | { t: "do" }
  | { t: "try" | "catch" | "finally" }
  | { t: "switch"; expr: string }
  | { t: "case" }
  | { t: "return"; expr?: string }
  | { t: "break" | "continue" }
  | { t: "with" | "opaque" | "close" | "open" }
  | { t: "literal"; name: string };

interface Hit {
  kind: LineKind;
  title: string;
  explain: string;
  op: Op;
}

const H = (kind: LineKind, title: string, explain: string, op: Op = { t: "none" }): Hit => ({ kind, title, explain, op });

const BLOCK_OPS = new Set(["if", "elif", "else", "for", "while", "do", "try", "catch", "finally", "func", "class", "switch", "with", "opaque", "literal"]);

/* -------------------------------- classify ------------------------------- */

function paramsText(params: string[]) {
  return params.length ? ` that takes ${params.map(q).join(", ")}` : " that takes no inputs";
}

function pyParams(s: string): string[] {
  return splitTop(s, ",")
    .map((p) => p.trim().replace(/^\*+/, "").split(/[:=]/)[0].trim())
    .filter((p) => p && p !== "self" && p !== "cls");
}
function jsParams(s: string): string[] {
  return splitTop(s, ",")
    .map((p) => /[A-Za-z_$][\w$]*/.exec(p)?.[0] ?? "")
    .filter(Boolean);
}
function cParams(s: string): string[] {
  if (/^\s*(void)?\s*$/.test(s)) return [];
  return splitTop(s, ",")
    .map((p) => /([A-Za-z_]\w*)\s*(?:\[\s*\]\s*)*$/.exec(p.replace(/=.*$/, "").trim())?.[1] ?? "")
    .filter(Boolean);
}

function condWords(cond: string) {
  return q(cond.trim());
}

function typeWords(t: string): string {
  const base = t.replace(/\s+/g, " ").replace(/^(final|static|const|unsigned|signed)\s+/g, "").trim();
  if (/\[\]|\*|\[/.test(base)) return "an array / list";
  if (/^(int|long|short|byte|size_t)$/.test(base)) return "a whole number";
  if (/^(double|float)$/.test(base)) return "a decimal number";
  if (/^(boolean|bool)$/.test(base)) return "a true/false value";
  if (/^char$/.test(base)) return "a single character";
  if (/^(String|string)$/.test(base)) return "text";
  if (/^(var|auto)$/.test(base)) return "a value (type worked out from the right-hand side)";
  if (/List|Vector|vector|Array/.test(base)) return "a list";
  if (/Map|Set/.test(base)) return "a collection";
  return `an object of type ${q(base)}`;
}

/** Describe what the right-hand side of an assignment does, in words. */
function describeRhs(target: string, rhs: string, lang: Lang, verbNew: string): string {
  const r = rhs.trim();
  const T = q(target);
  let m: RegExpExecArray | null;
  if (/^(?:int|float)\s*\(\s*input\s*\(/.test(r) || /^(?:parseInt|parseFloat|Number)\s*\(\s*prompt\s*\(/.test(r))
    return `Asks the user to type something, converts it to a number, and ${verbNew} it in ${T}.`;
  if (/^input\s*\(|^prompt\s*\(/.test(r)) return `Waits for the user to type something and ${verbNew} their text in ${T}.`;
  if (/\.next(Int|Double|Line|Float|Long)?\s*\(\s*\)$/.test(r)) return `Reads a value typed by the user and ${verbNew} it in ${T}.`;
  if ((m = /^new\s+(\w+)\s*(?:<[^>]*>)?\s*\((.*)\)$/.exec(r))) return `Creates a new ${q(m[1])} object and ${verbNew} it in ${T}.`;
  if (/^f["']|^`.*\$\{/.test(r)) return `Builds a text message, filling in the values inside the braces, and ${verbNew} it in ${T}.`;
  if (/^\[.*\bfor\b.+\bin\b.+\]$/.test(r)) return `Builds a new list by looping (a list comprehension) and ${verbNew} it in ${T}.`;
  if ((m = /^\[(.*)\]$/.exec(r)) || (m = /^\{(.*)\}$/.exec(r))) {
    const isDict = r.startsWith("{") && /:/.test(m[1]) && lang !== "c" && lang !== "cpp" && lang !== "java";
    const n = m[1].trim() ? splitTop(m[1], ",").length : 0;
    if (isDict) return `Creates a dictionary / object with ${plural(n, "entry")} (key: value pairs) and ${verbNew} it in ${T}.`;
    return n === 0
      ? `Creates an empty list and ${verbNew} it in ${T}.`
      : `Creates a list of ${plural(n, "item")} and ${verbNew} it in ${T}.`;
  }
  if (/^lambda\b/.test(r) || /=>/.test(r) || /^function\b/.test(r)) return `Stores a small function in ${T} that can be called later.`;
  if (/^["'`].*["'`]$/.test(r) && !/["'`]\s*[+%]/.test(r)) return `Stores the text ${q(r)} in ${T}.`;
  if (/^-?\d+(\.\d+)?$/.test(r)) return `Stores the number ${q(r)} in ${T}.`;
  if (/^(True|False|true|false)$/.test(r)) return `Stores the true/false value ${q(r)} in ${T}.`;
  if (/^(None|null|undefined|NULL|nullptr)$/.test(r)) return `Sets ${T} to "nothing" (${q(r)}).`;
  if (/^[A-Za-z_$][\w$]*$/.test(r)) return `Copies the value of ${q(r)} into ${T}.`;
  if (/[A-Za-z_$][\w$.]*\s*\(/.test(r) && !/[+\-*/%]\s*[A-Za-z_$\d(]/.test(r.replace(/\([^)]*\)/g, "")))
    return `Calls ${q(r.length > 40 ? r.slice(0, 38) + "…" : r)} and ${verbNew} the result in ${T}.${callNotes(r)}`;
  if (/[+\-*/%]|\*\*|\/\//.test(r)) return `Calculates ${q(r)} and ${verbNew} the result in ${T}.${callNotes(r)}`;
  return `Evaluates ${q(r)} and ${verbNew} the result in ${T}.${callNotes(r)}`;
}

const AUG_WORDS: Record<string, [string, string]> = {
  "+": ["Adds", "to"],
  "-": ["Subtracts", "from"],
  "*": ["Multiplies", "by"],
  "/": ["Divides", "by"],
  "//": ["Divides (rounding down)", "by"],
  "%": ["Takes the remainder of", "divided by"],
  "**": ["Raises", "to the power of"],
};

function augText(name: string, op: string, rhs: string): string {
  const w = AUG_WORDS[op];
  if (!w) return `Updates ${q(name)} using the ${q(op)} operator with ${q(rhs)}.`;
  if (op === "+" || op === "-")
    return `${w[0]} ${q(rhs)} ${w[1]} ${q(name)} and stores the result back in ${q(name)} (${q(`${name} = ${name} ${op} ${rhs}`)}).`;
  return `${w[0]} ${q(name)} ${w[1]} ${q(rhs)} and stores the result back in ${q(name)}.`;
}

/** printf-style formatting (Java / C). */
function cFormat(f: string, vals: V[], lang: Lang): string {
  let k = 0;
  return f.replace(/%([-+ 0#]*)(\d+)?(?:\.(\d+))?([dioufeEgGsScxXn%])/g, (_m, flags, width, prec, conv) => {
    if (conv === "%") return "%";
    if (conv === "n") return "\n";
    const v = vals[k++];
    let s: string;
    if (!v || v.t === "unk") s = "?";
    else if (conv === "f" || conv === "e" || conv === "E" || conv === "g" || conv === "G") {
      const n = v.t === "int" || v.t === "float" ? v.v : Number(fmt(v, lang, false));
      s = n.toFixed(prec !== undefined ? parseInt(prec, 10) : 6);
    } else if (conv === "d" || conv === "i" || conv === "u") s = String(v.t === "int" || v.t === "float" ? Math.trunc(v.v) : fmt(v, lang, false));
    else if (conv === "c") s = v.t === "int" ? String.fromCharCode(v.v) : fmt(v, lang, false);
    else s = fmt(v, lang, false);
    if (width) s = String(flags).includes("-") ? s.padEnd(+width) : s.padStart(+width, String(flags).includes("0") ? "0" : " ");
    return s;
  });
}

function pyKwargs(args: string[]) {
  const pos: string[] = [];
  let sep: string | undefined;
  let end: string | undefined;
  for (const a of args) {
    const m = /^(sep|end|file|flush)\s*=\s*(.+)$/.exec(a);
    if (m) {
      if (m[1] === "sep") sep = m[2];
      if (m[1] === "end") end = m[2];
    } else if (a) pos.push(a);
  }
  return { pos, sep, end };
}

const TYPE_RE = String.raw`(?:(?:final|static|const|unsigned|signed|long|short|volatile|register)\s+)*(?:int|long|short|char|float|double|boolean|bool|byte|String|string|var|auto|size_t|[A-Z]\w*(?:<[^;=()]*?>)?|\w+<[^;=()]*?>)(?:\s*\[\s*\]|\s*\*+|\s*&)*`;
const DECL_RE = new RegExp(String.raw`^(${TYPE_RE})\s+\*?([A-Za-z_]\w*)\s*((?:\[[^\]]*\]\s*)*)(?:=\s*([\s\S]+))?$`);
const FN_NOT = new Set(["return", "else", "new", "delete", "throw", "case", "goto", "using", "typedef", "namespace"]);
const NOT_TYPE = new Set(["return", "else", "new", "delete", "throw", "case", "goto", "using", "typedef", "namespace", "struct", "class", "enum", "public", "private", "protected"]);

function zeroFor(t: string): string {
  const b = t.replace(/\[\]|\*|&/g, "").trim();
  if (/^(int|long|short|byte|char|size_t)$/.test(b)) return "0";
  if (/^(double|float)$/.test(b)) return "0.0";
  if (/^(boolean|bool)$/.test(b)) return "false";
  return "null";
}

function normRhs(rhs: string, typeStr: string, dims: string): string {
  let m: RegExpExecArray | null;
  if ((m = /^new\s+([\w:]+)\s*\[\s*([^\]]+?)\s*\]\s*$/.exec(rhs))) return `__arr(${m[2]}, ${zeroFor(m[1])})`;
  if ((m = /^new\s+[\w:]+\s*\[\s*\]\s*\{([\s\S]*)\}$/.exec(rhs))) return `[${m[1]}]`;
  if ((m = /^\{([\s\S]*)\}$/.exec(rhs))) return `[${m[1]}]`;
  if (/^new\s+(?:\w+\.)*(?:Array|Linked)?(?:List|Vector|Deque)\s*(?:<[^>]*>)?\s*\(\s*\)$/.test(rhs)) return "[]";
  void typeStr;
  void dims;
  return rhs;
}

function classifyPy(s: string): Hit {
  let m: RegExpExecArray | null;
  if ((m = /^(?:async\s+)?def\s+(\w+)\s*\((.*)\)\s*(?:->\s*[^:]+)?:$/.exec(s))) {
    const params = pyParams(m[2]);
    return H(
      "function",
      "Define function",
      `Defines a function named ${q(m[1])}${paramsText(params)}. Nothing runs yet: the indented body only executes when something calls ${q(m[1] + "(...)")}.`,
      { t: "func", name: m[1], params }
    );
  }
  if ((m = /^class\s+(\w+)\s*(?:\((.*)\))?\s*:$/.exec(s)))
    return H("class", "Define class", `Defines a class named ${q(m[1])}${m[2] ? `, built on top of ${q(m[2])}` : ""}: a blueprint for creating objects.`, { t: "class", name: m[1] });
  if (/^@[\w.]+/.test(s)) return H("function", "Decorator", `A decorator: it wraps the function defined just below to add extra behaviour.`);
  if ((m = /^from\s+([\w.]+)\s+import\s+(.+)$/.exec(s)))
    return H("import", "Import", `Loads ${q(m[2].trim())} from the ${q(m[1])} module so the program can use it.`);
  if ((m = /^import\s+(.+)$/.exec(s))) return H("import", "Import", `Loads the ${q(m[1].trim())} module so the program can use its tools.`);
  if ((m = /^if\s+(.+):$/.exec(s)))
    return H("condition", "If condition", `Checks the condition ${condWords(m[1])}. The indented lines below run only when it is True.`, { t: "if", cond: m[1] });
  if ((m = /^elif\s+(.+):$/.exec(s)))
    return H("condition", "Else-if condition", `Only checked if every earlier condition was False. Its block runs when ${condWords(m[1])} is True.`, { t: "elif", cond: m[1] });
  if (/^else\s*:$/.test(s)) return H("condition", "Else branch", `The fallback: this block runs only when none of the conditions above were True.`, { t: "else" });
  if ((m = /^(?:async\s+)?for\s+(.+?)\s+in\s+(.+):$/.exec(s))) {
    const vars = splitTop(m[1].replace(/^[([]|[)\]]$/g, ""), ",").filter(Boolean);
    const rm = /^range\s*\((.*)\)$/.exec(m[2].trim());
    if (rm)
      return H(
        "loop",
        "For loop (range)",
        `Loop: repeats the indented block, giving ${q(vars.join(", "))} each number produced by ${q(m[2])}.`,
        { t: "for", vars, rangeArgs: splitTop(rm[1], ",") }
      );
    return H("loop", "For loop", `Loop: takes the items of ${q(m[2])} one at a time, stores each in ${q(vars.join(", "))}, and runs the indented block for each one.`, { t: "for", vars, iter: m[2] });
  }
  if ((m = /^while\s+(.+):$/.exec(s)))
    return H("loop", "While loop", `Loop: keeps repeating the indented block for as long as ${condWords(m[1])} stays True. Something inside must eventually make it False.`, { t: "while", cond: m[1] });
  if (/^try\s*:$/.test(s)) return H("control", "Try block", `Starts a protected block: Python runs the code below and, if an error happens, jumps to the matching ${q("except")}.`, { t: "try" });
  if ((m = /^except\b\s*(.*):$/.exec(s)))
    return H("control", "Except block", `Runs only if an error${m[1] ? ` (${q(m[1])})` : ""} happened in the ${q("try")} block above.`, { t: "catch" });
  if (/^finally\s*:$/.test(s)) return H("control", "Finally block", `Always runs at the end, whether or not an error happened. Used for clean-up.`, { t: "finally" });
  if ((m = /^(?:async\s+)?with\s+(.+):$/.exec(s))) return H("control", "With block", `Opens ${q(m[1])} for the indented block and automatically closes / cleans it up afterwards.`, { t: "with" });
  if ((m = /^return\b\s*(.*)$/.exec(s)))
    return H("return", "Return", m[1] ? `Ends the function and sends ${q(m[1])} back to whoever called it.` : `Ends the function immediately (returns nothing).`, { t: "return", expr: m[1] || undefined });
  if (s === "break") return H("control", "Break", `Stops the loop right now and continues after it.`, { t: "break" });
  if (s === "continue") return H("control", "Continue", `Skips the rest of this pass and jumps to the next loop iteration.`, { t: "continue" });
  if (s === "pass") return H("control", "Pass", `Does nothing: a placeholder where Python needs a statement.`);
  if ((m = /^raise\b\s*(.*)$/.exec(s))) return H("control", "Raise error", `Deliberately raises ${q(m[1] || "an error")}, which stops normal flow unless it is caught.`);
  if ((m = /^assert\s+(.+)$/.exec(s))) return H("control", "Assert", `Checks that ${q(m[1])} is True; if not, the program stops with an AssertionError.`);
  if ((m = /^(global|nonlocal)\s+(.+)$/.exec(s))) return H("other", m[1], `Says that ${q(m[2])} refers to the variable from the outer scope instead of creating a new local one.`);
  if ((m = /^del\s+(.+)$/.exec(s))) return H("other", "Delete", `Deletes ${q(m[1])}.`);
  if ((m = /^yield\b\s*(.*)$/.exec(s))) return H("return", "Yield", `Hands ${q(m[1])} back to the caller but remembers where it stopped (a generator).`);
  if ((m = /^print\s*\((.*)\)$/.exec(s))) {
    const { pos, sep, end } = pyKwargs(splitTop(m[1], ","));
    return H("output", "Print output", pos.length ? `Prints ${pos.map(q).join(", ")} to the console${pos.length > 1 ? ", separated by spaces" : ""}.` : `Prints an empty line.`, {
      t: "print",
      render: (ev, lang) => {
        const parts = pos.map((a) => ev(a));
        const sp = sep ? ev(sep) : STR(" ");
        const en = end ? ev(end) : STR("\n");
        const sps = sp && sp.t === "str" ? sp.v : " ";
        const ens = en && en.t === "str" ? en.v : "\n";
        return parts.map((v) => (v ? fmt(v, lang, false) : "?")).join(sps) + ens;
      },
    });
  }
  const as = findAssign(s);
  if (as) {
    let { lhs } = as;
    const { op, rhs } = as;
    const ann = /^(\w+)\s*:\s*.+$/.exec(lhs);
    if (ann) lhs = ann[1];
    // chained  a = b = 0
    const names = [lhs];
    let right = rhs;
    if (op === "=") {
      for (let c = findAssign(right); c && c.op === "="; c = findAssign(right)) {
        names.push(c.lhs);
        right = c.rhs;
      }
    }
    if (/^\w+$/.test(lhs) || names.every((n) => /^\w+$/.test(n))) {
      const fnm = /^lambda\s*([^:]*):\s*(.+)$/.exec(right);
      if (fnm && op === "=")
        return H("function", "Define function", `Stores a small anonymous function (lambda) in ${q(lhs)}: it takes ${q(fnm[1] || "no inputs")} and returns ${q(fnm[2])}.`, {
          t: "func",
          name: lhs,
          params: pyParams(fnm[1]),
          exprBody: fnm[2],
        });
      if (op !== "=") return H("assign", "Update variable", augText(lhs, op, right), { t: "assign", names: [lhs], exprs: [right], aug: op });
      const kind: LineKind = /\binput\s*\(/.test(right) ? "input" : "assign";
      return H(kind, kind === "input" ? "Read input" : "Assign value", describeRhs(names.join(" and "), right, "python", "stores"), {
        t: "assign",
        names,
        exprs: names.map(() => right),
      });
    }
    // tuple unpack
    const lt = splitTop(lhs.replace(/^[([]|[)\]]$/g, ""), ",");
    if (op === "=" && lt.length > 1 && lt.every((x) => /^\w+$/.test(x))) {
      const rt = splitTop(right.replace(/^[([]|[)\]]$/g, ""), ",");
      const swap = rt.length === lt.length && lt.every((x) => rt.includes(x));
      return H(
        "assign",
        swap ? "Swap values" : "Unpack values",
        swap ? `Swaps the values of ${lt.map(q).join(" and ")} in one step: the right side is worked out first, then both variables are updated.` : `Assigns several variables at once: ${lt.map(q).join(", ")} receive the matching values from ${q(right)}.`,
        { t: "assign", names: lt, exprs: rt.length === lt.length ? rt : lt.map(() => right) }
      );
    }
    const im = /^(\w+)\s*\[(.+)\]$/.exec(lhs);
    if (im)
      return H("assign", "Set item", op === "=" ? `Stores ${q(right)} at position / key ${q(im[2])} of ${q(im[1])}.` : `Updates the item at ${q(im[2])} of ${q(im[1])} using ${q(op)} ${q(right)}.`, {
        t: "setitem",
        base: im[1],
        index: im[2],
        expr: right,
        aug: op === "=" ? undefined : op,
      });
    return H("assign", "Set attribute", `Stores ${q(right)} into ${q(lhs)} (a property of an object).`);
  }
  if ((m = /^(\w+)\.(append|extend|insert|pop|remove|sort|reverse|clear)\s*\((.*)\)$/.exec(s))) {
    const [, nm, meth, arg] = m;
    const text: Record<string, string> = {
      append: `Adds ${q(arg)} to the end of the list ${q(nm)}.`,
      extend: `Adds every item of ${q(arg)} to the end of ${q(nm)}.`,
      insert: `Inserts an item into ${q(nm)} at the given position (${q(arg)}).`,
      pop: `Removes ${arg ? "the item at position " + q(arg) : "the last item"} from ${q(nm)}.`,
      remove: `Removes the first item equal to ${q(arg)} from ${q(nm)}.`,
      sort: `Sorts the list ${q(nm)} in place (smallest first).`,
      reverse: `Reverses the order of the items in ${q(nm)}.`,
      clear: `Empties the list ${q(nm)}.`,
    };
    return H("call", "List operation", text[meth], { t: "expr", expr: s });
  }
  if (/^[\w.]+\s*\(.*\)$/.test(s)) {
    const nm = /^([\w.]+)/.exec(s)![1];
    return H("call", "Call function", `Calls ${q(nm + "(...)")} to run that piece of code${/\./.test(nm) ? " on an object" : ""}.${callNotes(s)}`, { t: "expr", expr: s });
  }
  return H("other", "Statement", `Runs the statement ${q(s)}.`);
}

function classifyBrace(text: string, hdr: boolean, lang: Lang): Hit {
  const s = text.trim();
  const cm = /^(\}[\s}]*)/.exec(s);
  const closers = cm ? cm[1].replace(/\s/g, "").length : 0;
  const rest = (cm ? s.slice(cm[0].length) : s).trim();
  const js = lang === "javascript";
  let m: RegExpExecArray | null;

  if (closers && /^[)\];,\s]*$/.test(rest)) return H("end", "End of block", `Closing brace: ends the block that was opened above.`, { t: "close" });
  if (!closers && rest === "{") return H("end", "Open block", `Opening brace: the statements of the block start here.`, { t: "open" });

  const h = rest.replace(/\{\s*$/, "").trim().replace(/;$/, "").trim();

  if (closers && /^while\s*\(/.test(h)) return H("end", "End of do-while", `Closing brace of the ${q("do")} block, followed by the condition that decides whether to repeat.`, { t: "close" });

  // ---------- chain pieces
  if ((m = /^else\s+if\s*\(/.exec(h))) {
    const pc = parenContent(h, 0);
    if (pc) return H("condition", "Else-if condition", `Only checked if every earlier condition was false. Its block runs when ${condWords(pc.inner)} is true.`, { t: "elif", cond: pc.inner });
  }
  if (/^else\b/.test(h)) {
    const tail = h.replace(/^else\b/, "").trim();
    if (tail && !hdr) return H("condition", "Else branch", `The fallback branch: runs only when no condition above was true.`, { t: "else" });
    return H("condition", "Else branch", `The fallback: this block runs only when none of the conditions above were true.`, { t: "else" });
  }
  if ((m = /^catch\s*(?:\((.*)\))?$/.exec(h))) return H("control", "Catch block", `Runs only if an error${m[1] ? ` (${q(m[1])})` : ""} happened in the ${q("try")} block above.`, { t: "catch" });
  if (/^finally$/.test(h)) return H("control", "Finally block", `Always runs at the end, whether or not an error happened.`, { t: "finally" });
  if (/^try$/.test(h)) return H("control", "Try block", `Starts a protected block: if an error happens inside, execution jumps to the matching ${q("catch")}.`, { t: "try" });
  if (/^do$/.test(h)) return H("loop", "Do-while loop", `Loop that always runs its block once, then repeats while the condition at the bottom is true.`, { t: "do" });

  // ---------- directives & imports
  if (!closers) {
    if ((m = /^#\s*include\s*([<"].+[>"])/.exec(h))) return H("import", "Include header", `Pulls in the header ${q(m[1])} so the program can use its functions.`);
    if ((m = /^#\s*define\s+(\w+)\s*(.*)$/.exec(h))) return H("declare", "Define macro", `Defines the constant ${q(m[1])}${m[2] ? ` with the value ${q(m[2])}` : ""}; the compiler replaces every use of it.`);
    if ((m = /^using\s+namespace\s+(.+)$/.exec(h))) return H("import", "Using namespace", `Lets you write names from ${q(m[1])} without the ${q(m[1] + "::")} prefix.`);
    if ((m = /^package\s+(.+)$/.exec(h))) return H("import", "Package", `Says which package (folder-like group) this file belongs to: ${q(m[1])}.`);
    if ((m = /^import\s+(.+?)(?:\s+from\s+(.+))?$/.exec(h)) && (js || lang === "java")) {
      return H("import", "Import", m[2] ? `Brings ${q(m[1])} from ${q(m[2])} into this file.` : `Imports ${q(m[1])} so it can be used in this file.`);
    }
    if (/^["']use strict["']$/.test(h)) return H("import", "Strict mode", `Turns on strict mode: JavaScript catches more mistakes instead of silently ignoring them.`);
  }

  // ---------- class / struct
  if ((m = /^(?:export\s+)?(?:default\s+)?(?:(?:public|private|protected|abstract|final|static)\s+)*(class|struct|interface|enum)\s+(\w+)(?:\s*(?:extends|:|implements)\s*(.+))?$/.exec(h)))
    return H("class", "Define " + m[1], `Defines ${m[1] === "enum" ? "an enumeration" : "a " + m[1]} named ${q(m[2])}${m[3] ? ` (related to ${q(m[3].trim())})` : ""}: a blueprint that groups data and behaviour.`, { t: "class", name: m[2] });

  // ---------- control flow
  if (/^if\s*\(/.test(h)) {
    const pc = parenContent(h, 0)!;
    const tail = pc ? h.slice(pc.end + 1).trim() : "";
    if (pc) {
      if (tail && !hdr) return H("condition", "If condition", `Checks ${condWords(pc.inner)}; if it is true it also does: ${q(tail)}.`, { t: "if", cond: pc.inner, inline: tail });
      return H("condition", "If condition", `Checks the condition ${condWords(pc.inner)}. The block below runs only when it is true.`, { t: "if", cond: pc.inner });
    }
  }
  if (/^for\s*\(/.test(h) || /^for\s+\w/.test(h)) {
    const pc = parenContent(h, 0);
    const inner = pc ? pc.inner : h.replace(/^for\s+/, "");
    const parts = splitTop(inner, ";");
    if (parts.length === 3) {
      const [init, cond, step] = parts;
      return H("loop", "For loop", `Classic loop with three parts: start with ${q(init || "nothing")}, keep going while ${q(cond || "always")}, and after each pass do ${q(step || "nothing")}.`, {
        t: "for",
        vars: [],
        init,
        cond,
        step,
      });
    }
    const of = /^(.*?)\s+(of|in)\s+(.+)$/.exec(inner);
    if (of) {
      const v = /([A-Za-z_$][\w$]*|\[[^\]]+\])\s*$/.exec(of[1])?.[1] ?? of[1];
      const vars = v.startsWith("[") ? splitTop(v.slice(1, -1), ",") : [v];
      return H("loop", "For-each loop", `Loop: goes through ${q(of[3])} one ${of[2] === "in" ? "key" : "item"} at a time, storing it in ${q(v)}, and runs the block for each one.`, { t: "for", vars, iter: of[2] === "of" ? of[3] : undefined });
    }
    const colon = splitTop(inner, ":");
    if (colon.length === 2) {
      const v = /([A-Za-z_]\w*)\s*$/.exec(colon[0])?.[1] ?? colon[0];
      return H("loop", "For-each loop", `Loop: goes through every element of ${q(colon[1])}, storing each in ${q(v)}, and runs the block once per element.`, { t: "for", vars: [v], iter: colon[1] });
    }
  }
  if (/^while\s*\(/.test(h)) {
    const pc = parenContent(h, 0);
    if (pc) return H("loop", "While loop", `Loop: keeps repeating the block while ${condWords(pc.inner)} is true. Something inside must eventually make it false.`, { t: "while", cond: pc.inner });
  }
  if (/^switch\s*\(/.test(h)) {
    const pc = parenContent(h, 0);
    if (pc) return H("condition", "Switch", `Compares ${q(pc.inner)} against each ${q("case")} below and jumps to the first match.`, { t: "switch", expr: pc.inner });
  }
  if ((m = /^case\s+(.+):$/.exec(h)) || (m = /^(default)\s*:$/.exec(h)))
    return H("condition", m[1] === "default" ? "Default case" : "Case", m[1] === "default" ? `Runs when no ${q("case")} matched.` : `Runs when the switch value equals ${q(m[1])}.`, { t: "case" });
  if ((m = /^return\b\s*(.*)$/.exec(h)))
    return H("return", "Return", m[1] ? `Ends the function and sends ${q(m[1])} back to the caller.` : `Ends the function immediately.`, { t: "return", expr: m[1] || undefined });
  if (/^break$/.test(h)) return H("control", "Break", `Leaves the loop / switch immediately.`, { t: "break" });
  if (/^continue$/.test(h)) return H("control", "Continue", `Skips the rest of this pass and starts the next loop iteration.`, { t: "continue" });
  if ((m = /^throw\b\s*(.*)$/.exec(h))) return H("control", "Throw error", `Raises the error ${q(m[1])}, interrupting normal flow until something catches it.`);

  // ---------- function definitions
  if (js) {
    if ((m = /^(?:export\s+)?(?:default\s+)?(?:async\s+)?function\s*\*?\s*(\w*)\s*\((.*)\)\s*(?::\s*[^{]+)?$/.exec(h)) && (hdr || opensInline(rest))) {
      const params = jsParams(m[2]);
      return H("function", "Define function", `Defines a function named ${q(m[1] || "(anonymous)")}${paramsText(params)}. It only runs when it is called.`, { t: "func", name: m[1], params });
    }
    if ((m = /^(?:export\s+)?(?:default\s+)?(?:async\s+)?function\s*\*?\s*(\w*)\s*\(([^)]*)\)\s*\{\s*return\s+([^;{}]+);?\s*\}$/.exec(h))) {
      const params = jsParams(m[2]);
      return H("function", "Define function", `Defines a one-line function ${q(m[1])}${paramsText(params)} that returns ${q(m[3].trim())}.`, { t: "func", name: m[1], params, exprBody: m[3].trim() });
    }
    if (hdr && (m = /^(?:static\s+|async\s+|get\s+|set\s+)*(\w+)\s*\((.*)\)\s*(?::\s*[^{]+)?$/.exec(h)) && !/^(if|for|while|switch|catch|function|return)$/.test(m[1])) {
      const params = jsParams(m[2]);
      return H("function", "Define method", `Defines a method / function named ${q(m[1])}${paramsText(params)}. It runs only when called.`, { t: "func", name: m[1], params });
    }
  } else {
    const fm = new RegExp(
      String.raw`^(?:(?:public|private|protected|static|final|abstract|synchronized|inline|virtual|extern|constexpr|override)\s+)*(?:[\w:<>,\[\]*&]+\s+)+\*?(\w+)\s*\(([^)]*)\)\s*(?:const\s*)?(?:throws\s+[\w., ]+)?(?:override\s*)?$`
    ).exec(h);
    if (fm && !FN_NOT.has(h.split(/\s+/)[0]) && !/^(if|for|while|switch|catch|return|else)$/.test(fm[1])) {
      const params = cParams(fm[2]);
      if (hdr) {
        const isMain = fm[1] === "main";
        return H("function", isMain ? "Program entry point" : "Define function", isMain ? `The ${q("main")} function: where the program starts running.` : `Defines a function named ${q(fm[1])}${paramsText(params)}. It runs only when called.`, { t: "func", name: fm[1], params });
      }
      if (/;\s*$/.test(rest) && /^(void|int|long|short|char|float|double|bool|boolean|string|String|unsigned|size_t)\b/.test(h))
        return H("function", "Function prototype", `Announces that a function ${q(fm[1])}${paramsText(params)} exists; its body is written elsewhere.`);
    }
  }

  // ---------- input / output
  if ((m = /^console\.(log|info|warn|error|debug)\s*\((.*)\)$/.exec(h))) {
    const args = splitTop(m[2], ",").filter(Boolean);
    return H("output", "Print output", `Prints ${args.length ? args.map(q).join(", ") : "an empty line"} to the browser console${m[1] === "error" ? " as an error message" : ""}.`, {
      t: "print",
      render: (ev, lg) => args.map((a) => { const v = ev(a); return v ? fmt(v, lg, false) : "?"; }).join(" ") + "\n",
    });
  }
  if ((m = /^System\.out\.(println|print|printf|format)\s*\((.*)\)$/.exec(h))) {
    const args = splitTop(m[2], ",").filter(Boolean);
    const nl = m[1] === "println";
    if (m[1] === "printf" || m[1] === "format")
      return H("output", "Print formatted", `Prints formatted text: ${q(args[0] ?? "")} is a template and the ${q("%d")} / ${q("%s")} / ${q("%.2f")} markers are replaced by the other arguments.`, {
        t: "print",
        render: (ev, lg) => {
          const f = ev(args[0] ?? '""');
          return f && f.t === "str" ? cFormat(f.v, args.slice(1).map((a) => ev(a) ?? UNK()), lg) : "?";
        },
      });
    return H("output", "Print output", args.length ? `Prints ${q(args.join(", "))} to the console${nl ? " and moves to a new line" : " (staying on the same line)"}.` : `Prints an empty line.`, {
      t: "print",
      render: (ev, lg) => { const v = args.length ? ev(args.join(", ")) : STR(""); return (v ? fmt(v, lg, false) : "?") + (nl ? "\n" : ""); },
    });
  }
  if ((m = /^(?:std::)?(printf|puts)\s*\((.*)\)$/.exec(h))) {
    const args = splitTop(m[2], ",").filter(Boolean);
    if (m[1] === "puts") return H("output", "Print line", `Prints ${q(args[0] ?? "")} followed by a new line.`, { t: "print", render: (ev, lg) => { const v = ev(args[0] ?? '""'); return (v ? fmt(v, lg, false) : "?") + "\n"; } });
    return H("output", "Print formatted", `Prints formatted text: ${q(args[0] ?? "")} is a template and each ${q("%d")} / ${q("%s")} / ${q("%.2f")} marker is replaced by the next argument.`, {
      t: "print",
      render: (ev, lg) => {
        const f = ev(args[0] ?? '""');
        return f && f.t === "str" ? cFormat(f.v, args.slice(1).map((a) => ev(a) ?? UNK()), lg) : "?";
      },
    });
  }
  if (/^(?:std::)?cout\s*<</.test(h)) {
    const parts = splitTop(h.replace(/^(?:std::)?cout\s*<<\s*/, ""), "<<");
    return H("output", "Print output", `Sends ${parts.filter((p) => !/endl/.test(p)).map(q).join(", ")} to the console with ${q("cout")}${parts.some((p) => /endl|\\n/.test(p)) ? " and ends the line" : ""}.`, {
      t: "print",
      render: (ev, lg) => parts.map((p) => (/^(?:std::)?endl$/.test(p) ? "\n" : (() => { const v = ev(p); return v ? fmt(v, lg, false) : "?"; })())).join(""),
    });
  }
  if ((m = /^(?:std::)?cin\s*>>\s*(.+)$/.exec(h))) {
    const names = splitTop(m[1], ">>");
    return H("input", "Read input", `Waits for the user to type ${names.length > 1 ? "values" : "a value"} and stores ${names.length > 1 ? "them" : "it"} in ${names.map(q).join(", ")}.`, { t: "assign", names, exprs: names.map(() => "input()") });
  }
  if ((m = /^scanf\s*\((.*)\)$/.exec(h))) {
    const args = splitTop(m[1], ",");
    const names = args.slice(1).map((a) => a.replace(/^&/, "").trim());
    return H("input", "Read input", `Reads what the user types, following the template ${q(args[0] ?? "")}, and stores it in ${names.map(q).join(", ")}. (The ${q("&")} passes the variable's address so ${q("scanf")} can fill it.)`, { t: "assign", names, exprs: names.map(() => "input()") });
  }
  if ((m = /^(alert|document\.write)\s*\((.*)\)$/.exec(h))) return H("output", "Show message", `Shows ${q(m[2])} to the user${m[1] === "alert" ? " in a pop-up box" : " on the web page"}.`);

  // ---------- declarations
  if (js && (m = /^(const|let|var)\s+([\s\S]+)$/.exec(h))) {
    const kw = m[1];
    const body = m[2];
    const word = kw === "const" ? "a constant (cannot be reassigned)" : kw === "let" ? "a variable (can change later)" : "an old-style variable (function-scoped)";
    const as = findAssign(body);
    if (!as) {
      const names = splitTop(body, ",").map((x) => x.trim());
      return H("declare", "Declare variable", `Declares ${word} named ${names.map(q).join(", ")} with no value yet (it is ${q("undefined")}).`, { t: "assign", names, exprs: names.map(() => null), decl: true });
    }
    const rhs = as.rhs;
    const fn = /^(async\s+)?(?:function\s*\w*\s*\(([^)]*)\)|\(([^)]*)\)\s*=>|([A-Za-z_$][\w$]*)\s*=>)\s*([\s\S]*)$/.exec(rhs);
    if (fn && /^[\w$]+$/.test(as.lhs)) {
      const params = jsParams(fn[2] ?? fn[3] ?? fn[4] ?? "");
      const bodyTxt = fn[5].trim();
      if (bodyTxt && !bodyTxt.startsWith("{"))
        return H("function", "Define function", `Defines ${word} ${q(as.lhs)} holding an arrow function${paramsText(params)} that returns ${q(bodyTxt)}.`, { t: "func", name: as.lhs, params, exprBody: bodyTxt });
      return H("function", "Define function", `Defines ${word} ${q(as.lhs)} holding a function${paramsText(params)}. It only runs when called.`, { t: "func", name: as.lhs, params });
    }
    const ds = /^[{[]\s*([^}\]]*)[}\]]$/.exec(as.lhs);
    if (ds) {
      const names = splitTop(ds[1], ",").map((x) => x.split(":").pop()!.trim()).filter(Boolean);
      return H("declare", "Destructure", `Unpacks ${q(rhs)} into separate ${word.includes("const") ? "constants" : "variables"}: ${names.map(q).join(", ")}.`, { t: "assign", names, exprs: names.map(() => rhs), decl: true });
    }
    return H(/\bprompt\s*\(/.test(rhs) ? "input" : "declare", "Declare variable", `Declares ${word} named ${q(as.lhs)}. ${describeRhs(as.lhs, rhs, lang, "stores")}`, { t: "assign", names: [as.lhs], exprs: [rhs], decl: true });
  }
  if (!js) {
    const segs = splitTop(h, ",");
    const dm = DECL_RE.exec(segs[0].trim());
    if (dm && !NOT_TYPE.has(dm[1].split(/\s+/)[0]) && !/[()]/.test(dm[2])) {
      const typeStr = dm[1].trim();
      const dimStr = dm[3];
      const names = [dm[2]];
      const exprs: (string | null)[] = [];
      const first = dm[4]?.trim();
      const dimN = /\[\s*(\w+)\s*\]/.exec(dimStr)?.[1];
      const mk = (rhs: string | undefined, dimV?: string): string | null => {
        if (rhs !== undefined) return normRhs(rhs, typeStr, dimStr);
        if (dimV) return `__arr(${dimV}, ${zeroFor(typeStr)})`;
        if (/vector|List|Vector/.test(typeStr)) return "[]";
        return null;
      };
      exprs.push(mk(first, dimN));
      for (const extra of segs.slice(1)) {
        const em = /^\*?([A-Za-z_]\w*)\s*(\[[^\]]*\])?\s*(?:=\s*([\s\S]+))?$/.exec(extra);
        if (!em) break;
        names.push(em[1]);
        exprs.push(mk(em[3]?.trim(), /\[\s*(\w+)\s*\]/.exec(em[2] ?? "")?.[1]));
      }
      const tw = typeWords(typeStr + (dimStr ? "[]" : ""));
      const isInput = exprs.some((e) => e && /\.next\w*\(|\binput\s*\(/.test(e));
      const expl = exprs[0] === null
        ? `Declares ${names.length > 1 ? "variables" : "a variable"} ${names.map(q).join(", ")} of type ${q(typeStr)} (${tw}) with no value yet.`
        : `Declares ${names.length > 1 ? "variables" : "a variable"} ${q(names[0])} of type ${q(typeStr)} (${tw}). ${describeRhs(names[0], first ?? "", lang, "stores")}`;
      return H(isInput ? "input" : "declare", "Declare variable", expl, {
        t: "assign",
        names,
        exprs,
        decl: true,
        typeHint: typeStr.replace(/\[\]|\*|&/g, "").trim(),
      });
    }
  }

  // ---------- increments / assignment
  if ((m = /^(\w+)\s*(\+\+|--)$/.exec(h)) || (m = /^(\+\+|--)\s*(\w+)$/.exec(h))) {
    const nm = /^\w/.test(m[1]) ? m[1] : m[2];
    const dec = (m[1] + m[2]).includes("--");
    return H("assign", dec ? "Decrement" : "Increment", `${dec ? "Decreases" : "Increases"} ${q(nm)} by 1.`, { t: "assign", names: [nm], exprs: ["1"], aug: dec ? "-" : "+" });
  }
  const as = findAssign(h);
  if (as) {
    const { lhs, op, rhs } = as;
    const fn = /^(async\s+)?(?:function\s*\w*\s*\(([^)]*)\)|\(([^)]*)\)\s*=>|([A-Za-z_$][\w$]*)\s*=>)\s*([\s\S]*)$/.exec(rhs);
    if (fn && op === "=" && /^[\w$]+$/.test(lhs) && js) {
      const params = jsParams(fn[2] ?? fn[3] ?? fn[4] ?? "");
      const bodyTxt = fn[5].trim();
      return H("function", "Define function", `Stores a function in ${q(lhs)}${paramsText(params)}${bodyTxt && !bodyTxt.startsWith("{") ? ` that returns ${q(bodyTxt)}` : ""}.`, { t: "func", name: lhs, params, exprBody: bodyTxt && !bodyTxt.startsWith("{") ? bodyTxt : undefined });
    }
    const im = /^([\w$]+)\s*\[(.+)\]$/.exec(lhs);
    if (im)
      return H("assign", "Set item", op === "=" ? `Stores ${q(rhs)} at position ${q(im[2])} of ${q(im[1])}.` : `Updates the item at ${q(im[2])} of ${q(im[1])} using ${q(op)} ${q(rhs)}.`, { t: "setitem", base: im[1], index: im[2], expr: normRhs(rhs, "", ""), aug: op === "=" ? undefined : op });
    if (/^[\w$]+$/.test(lhs)) {
      if (op !== "=") return H("assign", "Update variable", augText(lhs, op, rhs), { t: "assign", names: [lhs], exprs: [rhs], aug: op });
      return H(/\bprompt\s*\(|\.next\w*\(/.test(rhs) ? "input" : "assign", "Assign value", describeRhs(lhs, rhs, lang, "stores"), { t: "assign", names: [lhs], exprs: [normRhs(rhs, "", "")] });
    }
    return H("assign", "Set property", `Stores ${q(rhs)} into ${q(lhs)} (a property of an object).`);
  }

  // ---------- list mutation & calls
  if ((m = /^([\w$]+)\.(push|pop|shift|unshift|add|push_back|pop_back|splice|sort|reverse|clear)\s*\((.*)\)$/.exec(h))) {
    const [, nm, meth, arg] = m;
    const t: Record<string, string> = {
      push: `Adds ${q(arg)} to the end of the array ${q(nm)}.`,
      add: `Adds ${q(arg)} to the collection ${q(nm)}.`,
      push_back: `Adds ${q(arg)} to the end of the vector ${q(nm)}.`,
      pop: `Removes the last item of ${q(nm)}.`,
      pop_back: `Removes the last item of ${q(nm)}.`,
      shift: `Removes the first item of ${q(nm)}.`,
      unshift: `Adds ${q(arg)} to the front of ${q(nm)}.`,
      splice: `Removes or inserts items in ${q(nm)} (${q(arg)}).`,
      sort: `Sorts ${q(nm)}.`,
      reverse: `Reverses the order of ${q(nm)}.`,
      clear: `Empties ${q(nm)}.`,
    };
    return H("call", "List operation", t[meth], { t: "expr", expr: h });
  }
  if (/^(?:await\s+)?[\w$.]+\s*\(.*\)$/.test(h) || /^(?:await|new)\s/.test(h)) {
    const nm = /^(?:await\s+)?([\w$.]+)/.exec(h)?.[1] ?? h;
    return H("call", "Call function", `Calls ${q(nm + "(...)")} to run that piece of code.${callNotes(h)}`, { t: "expr", expr: h.replace(/^await\s+/, "") });
  }
  return H("other", "Statement", `Runs the statement ${q(h || s)}.`);
}

const opensInline = (rest: string) => /\{\s*$/.test(rest);

/* ---------------------------------- prepare ------------------------------ */

interface Ln {
  n: number;
  raw: string;
  own: string;
  code: string;
  comment: string;
  depth: number;
  blank: boolean;
  only: boolean;
  block?: boolean;
  cont?: number;
}

function braceToks(s: string): ("{" | "}")[] {
  const out: ("{" | "}")[] = [];
  let qt: string | null = null;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (qt) {
      if (c === "\\") i++;
      else if (c === qt) qt = null;
      continue;
    }
    if (c === '"' || c === "'" || c === "`") qt = c;
    else if (c === "{" || c === "}") out.push(c);
  }
  return out;
}

function parenDelta(s: string, lang: Lang): number {
  let d = 0;
  let qt: string | null = null;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (qt) {
      if (c === "\\") i++;
      else if (c === qt) qt = null;
      continue;
    }
    if (c === '"' || c === "'" || c === "`") qt = c;
    else if (c === "(" || c === "[" || (lang === "python" && c === "{")) d++;
    else if (c === ")" || c === "]" || (lang === "python" && c === "}")) d--;
  }
  return d;
}

function prepare(src: string, lang: Lang): Ln[] {
  const raws = src.replace(/\r\n?/g, "\n").split("\n");
  const py = lang === "python";
  const L: Ln[] = [];
  let inBlock = false;
  let tq = "";
  const indents: number[] = [];
  for (let i = 0; i < raws.length; i++) {
    const raw = raws[i];
    const trimmed = raw.trim();
    const indent = (/^[ \t]*/.exec(raw)![0].replace(/\t/g, "    ")).length;
    const ln: Ln = { n: i + 1, raw, own: "", code: "", comment: "", depth: 0, blank: trimmed === "", only: false };
    if (inBlock) {
      ln.only = true;
      ln.block = true;
      ln.comment = trimmed;
      const end = py ? raw.indexOf(tq) : raw.indexOf("*/");
      if (end >= 0) inBlock = false;
    } else if (py && /^(?:[rRfFbBuU]{0,2})("""|''')/.test(trimmed)) {
      const m = /^(?:[rRfFbBuU]{0,2})("""|''')/.exec(trimmed)!;
      ln.only = true;
      ln.block = true;
      ln.comment = trimmed;
      if (!trimmed.slice(m[0].length).includes(m[1])) {
        inBlock = true;
        tq = m[1];
      }
    } else if (!py && trimmed.startsWith("/*")) {
      ln.only = true;
      ln.block = true;
      ln.comment = trimmed;
      if (!trimmed.includes("*/")) inBlock = true;
    } else if (!ln.blank) {
      const { code, comment } = stripComment(raw, lang);
      ln.own = code.trim();
      ln.code = code.trim();
      ln.comment = comment;
      if (!ln.code) ln.only = true;
    }
    if (!ln.blank && !ln.only) indents.push(indent);
    ln.depth = indent;
    L.push(ln);
  }
  // depth
  if (py) {
    const pos = indents.filter((x) => x > 0);
    const unit = pos.length ? Math.min(...pos) : 4;
    L.forEach((l) => (l.depth = Math.round(l.depth / unit)));
  } else {
    let counter = 0;
    for (const l of L) {
      if (l.blank || l.only) {
        l.depth = counter;
        continue;
      }
      const toks = braceToks(l.own);
      let lead = 0;
      const lm = /^(\}[\s}]*)/.exec(l.own);
      if (lm) lead = lm[1].replace(/\s/g, "").length;
      l.depth = Math.max(0, counter - lead);
      counter += toks.filter((t) => t === "{").length - toks.filter((t) => t === "}").length;
      if (counter < 0) counter = 0;
    }
  }
  // join multi-line statements (open brackets)
  let head = -1;
  let pd = 0;
  for (let i = 0; i < L.length; i++) {
    const l = L[i];
    if (l.blank || l.only) continue;
    const d = parenDelta(l.own, lang);
    if (pd > 0 && head >= 0) {
      l.cont = head;
      L[head].code += " " + l.own;
      pd += d;
      if (pd <= 0) {
        pd = 0;
        head = -1;
      }
    } else {
      pd = Math.max(0, d);
      head = pd > 0 ? i : -1;
    }
  }
  return L;
}

/* ----------------------------------- scan -------------------------------- */

interface Struct {
  lo: number;
  hi: number;
  end: number;
  ob: number;
  closeLine: number;
  next: number;
}

function scan(L: Ln[], lang: Lang): Map<number, Struct> {
  const S = new Map<number, Struct>();
  const n = L.length;
  const real = (l: Ln) => !l.blank && !l.only && l.cont === undefined;
  if (lang === "python") {
    for (let i = 0; i < n; i++) {
      if (!real(L[i]) || !L[i].code.endsWith(":")) continue;
      let j = i + 1;
      while (j < n && (L[j].blank || L[j].only || L[j].depth > L[i].depth)) j++;
      let hi = j;
      while (hi > i + 1 && (L[hi - 1].blank || (L[hi - 1].only && L[hi - 1].depth <= L[i].depth))) hi--;
      let k = j;
      while (k < n && (L[k].blank || L[k].only)) k++;
      const next = k < n && L[k].depth === L[i].depth && /^(elif|else|except|finally)\b/.test(L[k].code) && L[k].code.endsWith(":") ? k : -1;
      S.set(i, { lo: i + 1, hi, end: hi, ob: i, closeLine: -1, next });
    }
    return S;
  }
  const closeOf = new Map<number, number>();
  const stack: number[] = [];
  for (let i = 0; i < n; i++) {
    if (!real(L[i])) continue;
    for (const t of braceToks(L[i].own)) {
      if (t === "{") stack.push(i);
      else {
        const o = stack.pop();
        if (o !== undefined && !closeOf.has(o)) closeOf.set(o, i);
      }
    }
  }
  const openEnd = (i: number) => closeOf.has(i) && closeOf.get(i)! > i;
  for (let i = 0; i < n; i++) {
    if (!real(L[i])) continue;
    let ob = -1;
    if (openEnd(i)) ob = i;
    else if (!/^\}?\s*\{?\s*$/.test(L[i].own) || /^\}/.test(L[i].own)) {
      let j = i + 1;
      while (j < n && (L[j].blank || L[j].only)) j++;
      if (j < n && L[j].own === "{" && openEnd(j) && !/[;]$/.test(L[i].own) && !/^\}\s*$/.test(L[i].own)) ob = j;
    }
    if (ob < 0) continue;
    const close = closeOf.get(ob)!;
    const cont = /^\}\s*(else|catch|finally)\b/.test(L[close].own);
    S.set(i, { lo: ob + 1, hi: close, end: cont ? close : close + 1, ob, closeLine: cont ? -1 : close, next: cont ? close : -1 });
  }
  return S;
}

/* -------------------------------- analysis ------------------------------- */

interface Frame {
  vars: Map<string, V>;
  name: string;
  parent: Frame | null;
  uncertain: boolean;
}
interface Cx {
  frame: Frame;
  mode: "run" | "maybe" | "skipped";
  deferred: boolean;
  record: boolean;
  label: string;
  depth: number;
}
type Sig = { t: "break" | "continue" | "abort" } | { t: "return"; v: V | undefined };
interface FuncDef {
  name: string;
  params: string[];
  line: number;
  exprBody?: string;
}

const RANK: Record<ExecState, number> = { none: 0, skipped: 1, deferred: 2, maybe: 3, runs: 4 };

export function analyzeCode(src: string, forced?: Lang): Analysis {
  const lang: Lang = forced ?? detectLanguage(src);
  const L = prepare(src, lang);
  const ST = scan(L, lang);
  const py = lang === "python";
  const warnings: string[] = [];
  const infos: (LineInfo | undefined)[] = new Array(L.length).fill(undefined);
  const events: Analysis["events"] = [];
  const funcs = new Map<string, FuncDef>();
  const hitCache = new Map<number, Hit>();
  const S = { budget: 6000, seq: 0, aborted: false };

  /* ---- classify with caching ---- */
  const classify = (i: number): Hit => {
    let h = hitCache.get(i);
    if (h) return h;
    const hdr = ST.has(i);
    const text = L[i].code;
    h = py ? classifyPy(text) : classifyBrace(text, hdr, lang);
    if (hdr && !BLOCK_OPS.has(h.op.t)) {
      if (h.op.t === "assign") h = H(h.kind, h.title, h.explain + " (the value continues over the next lines)", { t: "literal", name: h.op.names[0] });
      else h = H(h.kind === "other" || h.kind === "call" ? "control" : h.kind, h.kind === "other" || h.kind === "call" ? "Callback / block" : h.title, h.kind === "call" ? `${h.explain} The block below is a function passed along (a callback); it runs when the receiver decides to call it, not here.` : h.explain, { t: "opaque" });
    }
    hitCache.set(i, h);
    return h;
  };

  /* ---- environment / scopes ---- */
  const lookup = (f: Frame, name: string): V | undefined => {
    for (let c: Frame | null = f; c; c = c.parent) {
      const v = c.vars.get(name);
      if (v) return v;
    }
    return undefined;
  };
  const newFrame = (name: string, parent: Frame | null): Frame => ({ vars: new Map(), name, parent, uncertain: false });
  const globalFrame = newFrame("global", null);

  const envFor = (cx: Cx): EvalEnv => ({
    lang,
    get: (n) => lookup(cx.frame, n),
    call: (name, args) => callUser(name, args, cx),
  });
  const evalIn = (e: string, cx: Cx): V | undefined => evalExpr(e, envFor(cx));

  const viewVars = (f: Frame, changed: Set<string>): VarView[] => {
    const out: VarView[] = [];
    for (const [name, v] of f.vars) {
      if (out.length >= 30 || name.startsWith("__")) continue;
      out.push({ name, value: fmt(v, lang), type: typeName(v, lang), note: v.t === "unk" ? v.note : undefined, changed: changed.has(name) });
    }
    return out;
  };

  /* ---- info helpers ---- */
  const execOf = (cx: Cx): ExecState => (cx.deferred && cx.mode === "run" ? "deferred" : cx.mode === "run" ? "runs" : cx.mode);

  const userCallNote = (i: number): string => {
    const notes: string[] = [];
    for (const m of L[i].code.matchAll(/([A-Za-z_$][\w$]*)\s*\(/g)) {
      const f = funcs.get(m[1]);
      if (f && f.line !== i && !notes.some((x) => x.includes(`\`${m[1]}\``))) notes.push(`Here ${q(m[1])} is your own function (defined on line ${L[f.line].n}).`);
    }
    return notes.length ? " " + notes.slice(0, 2).join(" ") : "";
  };

  const touch = (i: number, hit: Hit, cx: Cx): LineInfo => {
    const ex = execOf(cx);
    let info = infos[i];
    if (!info) {
      info = infos[i] = {
        n: L[i].n,
        text: L[i].raw,
        depth: L[i].depth,
        kind: hit.kind,
        title: hit.title,
        explain: hit.explain + (hit.kind === "call" || hit.kind === "assign" || hit.kind === "declare" || hit.kind === "output" ? userCallNote(i) : ""),
        exec: ex,
        visits: [],
        runCount: 0,
      };
    } else if (RANK[ex] > RANK[info.exec]) info.exec = ex;
    return info;
  };

  const record = (i: number, info: LineInfo, cx: Cx, detail?: string, out?: string, changed: Set<string> = new Set()) => {
    if (cx.mode !== "run" || cx.deferred) return;
    info.runCount++;
    const seq = ++S.seq;
    if (out !== undefined) events.push({ seq, line: i, text: out });
    if (cx.record && info.visits.length < 40) {
      info.visits.push({ seq, label: cx.label || undefined, detail, vars: viewVars(cx.frame, changed), scope: cx.frame.name, out });
    }
  };

  const plain = (i: number, cx: Cx) => {
    const l = L[i];
    if (infos[i]) return;
    if (l.blank) {
      infos[i] = { n: l.n, text: l.raw, depth: l.depth, kind: "blank", title: "", explain: "", exec: "none", visits: [], runCount: 0 };
    } else if (l.cont !== undefined) {
      infos[i] = { n: l.n, text: l.raw, depth: l.depth, kind: "other", title: "Continued line", explain: `Continues the statement that started on line ${L[l.cont].n}: it is one statement written over several lines.`, exec: execOf(cx), visits: [], runCount: 0 };
    } else if (l.only) {
      const doc = l.block;
      infos[i] = { n: l.n, text: l.raw, depth: l.depth, kind: "comment", title: doc ? "Comment / docstring" : "Comment", explain: doc ? "A multi-line comment or docstring: documentation for humans, ignored when the program runs." : `A comment: a note for people reading the code. The computer ignores it. It says: “${l.comment}”`, exec: "none", visits: [], runCount: 0 };
    }
  };

  const trailing = (i: number, info: LineInfo) => {
    if (L[i].comment && !L[i].only && !info.explain.includes("Note in the code")) info.explain += ` Note in the code: “${L[i].comment}”.`;
  };

  /* ---- function calls ---- */
  function callUser(name: string, args: V[], cx: Cx): V | undefined {
    const f = funcs.get(name);
    if (!f) return undefined;
    if (args.some((a) => a.t === "unk") || cx.depth > 25 || S.aborted) return UNK(`result of ${name}()`);
    const fr = newFrame(name + "()", globalFrame);
    f.params.forEach((p, k) => fr.vars.set(p, args[k] ?? UNK("not provided")));
    const cx2: Cx = { frame: fr, mode: "run", deferred: cx.deferred, record: cx.record, label: `call ${name}(${args.map((a) => fmt(a, lang)).join(", ")})`, depth: cx.depth + 1 };
    if (f.exprBody) return evalIn(f.exprBody, cx2) ?? UNK(`result of ${name}()`);
    const st = ST.get(f.line);
    if (!st) return UNK(`result of ${name}()`);
    if (!cx.deferred) {
      // the function header (and closing brace) are now "real": the function was called
      for (const j of [f.line, st.closeLine]) if (j >= 0 && infos[j]?.exec === "deferred") infos[j]!.exec = "runs";
    }
    const sig = runSeq(st.lo, st.hi, cx2);
    if (sig?.t === "abort") return UNK("simulation stopped");
    if (fr.uncertain) return UNK(`result of ${name}()`);
    if (sig?.t === "return") return sig.v ?? UNK(`result of ${name}()`);
    return py ? NONE : UNK("no value (void)");
  }

  /* ---- operations ---- */
  const coerce = (v: V, hint?: string): V => {
    if (!hint) return v;
    if (/^(double|float)$/.test(hint) && v.t === "int") return FLT(v.v);
    if (/^(int|long|short|byte)$/.test(hint) && v.t === "float") return INT(Math.trunc(v.v));
    return v;
  };

  function doAssign(op: AssignOp, cx: Cx, changed: Set<string>): string | undefined {
    const parts: string[] = [];
    const vals = op.exprs.map((e) => (e === null ? undefined : evalIn(e, cx)));
    op.names.forEach((nm, k) => {
      const e = op.exprs[k];
      const had = cx.frame.vars.get(nm) ?? lookup(cx.frame, nm);
      let nv: V | undefined = vals[k];
      if (op.aug) {
        const cur = lookup(cx.frame, nm);
        try {
          nv = cur && nv ? (["+", "-", "*", "/", "//", "%", "**"].includes(op.aug) ? arith(op.aug, cur, nv, lang) : undefined) : undefined;
        } catch {
          nv = undefined;
        }
      }
      if (nv !== undefined) nv = coerce(nv, op.typeHint);
      const note = e === null ? "no value yet" : unkNote(e ?? "");
      if (nv === undefined) nv = UNK(note);
      changed.add(nm);
      if (cx.mode === "run") cx.frame.vars.set(nm, nv);
      else if (cx.mode === "maybe") cx.frame.vars.set(nm, UNK("depends on which branch / how often it runs"));
      if (cx.mode !== "run") return;
      if (op.aug && had) {
        const rv = vals[k];
        parts.push(`${nm}: ${fmt(had, lang)} ${op.aug} ${rv ? fmt(rv, lang) : "?"} → ${fmt(nv, lang)}`);
      } else {
        const sub = e && !/^[\w.]+$/.test(e) && !/^["'`\d]/.test(e) ? substitute(e, (n) => lookup(cx.frame, n), lang) : "";
        const base = nv.t === "unk" ? `${nm} = ? (${nv.note ?? note})` : `${nm} = ${fmt(nv, lang)}`;
        parts.push(`${base}${sub && sub !== e ? `   ← ${sub}` : ""}${had && !op.aug ? `   (was ${fmt(had, lang)})` : had === undefined && op.names.length === 1 ? "   (new variable)" : ""}`);
      }
    });
    return parts.join("\n");
  }

  function doSetItem(op: Extract<Op, { t: "setitem" }>, cx: Cx, changed: Set<string>): string | undefined {
    const base = lookup(cx.frame, op.base);
    const idx = evalIn(op.index, cx);
    let val = evalIn(op.expr, cx);
    changed.add(op.base);
    if (cx.mode !== "run") {
      if (base) cx.frame.vars.set(op.base, UNK("modified in a branch / loop"));
      return undefined;
    }
    if (base && base.t === "list" && idx && idx.t === "int" && idx.v >= -base.v.length && idx.v < base.v.length) {
      const k = idx.v < 0 ? idx.v + base.v.length : idx.v;
      if (op.aug && val) {
        try {
          val = arith(op.aug, base.v[k], val, lang);
        } catch {
          val = undefined;
        }
      }
      const arr = base.v.slice();
      arr[k] = val ?? UNK("can't be worked out in advance");
      cx.frame.vars.set(op.base, { t: "list", v: arr });
      return `${op.base}[${k}] = ${val ? fmt(val, lang) : "?"}   → ${op.base} is now ${fmt({ t: "list", v: arr }, lang)}`;
    }
    if (base) cx.frame.vars.set(op.base, UNK("changed by an item assignment"));
    return undefined;
  }

  function doExpr(expr: string, cx: Cx, changed: Set<string>): string | undefined {
    const m = /^([\w$]+)\.(append|push|add|push_back|pop|pop_back|shift|unshift|extend|insert|remove|sort|reverse|clear)\s*\((.*)\)$/.exec(expr);
    if (m) {
      const [, nm, meth, arg] = m;
      const cur = lookup(cx.frame, nm);
      changed.add(nm);
      if (!cur) return undefined;
      if (cx.mode === "maybe") {
        cx.frame.vars.set(nm, UNK("modified in a branch / loop"));
        return undefined;
      }
      if (cx.mode !== "run") return undefined;
      if (cur.t !== "list") return undefined;
      const items = cur.v.slice();
      const args = splitTop(arg, ",").filter(Boolean);
      const a0 = args[0] !== undefined ? evalIn(args[0], cx) : undefined;
      let popped: V | undefined;
      let ok = true;
      switch (meth) {
        case "append":
        case "push":
        case "add":
        case "push_back":
          items.push(a0 ?? UNK());
          break;
        case "unshift":
          items.unshift(a0 ?? UNK());
          break;
        case "pop":
        case "pop_back":
        case "shift": {
          const at = meth === "shift" ? 0 : args.length && a0 && a0.t === "int" ? (a0.v < 0 ? items.length + a0.v : a0.v) : items.length - 1;
          if (at >= 0 && at < items.length) popped = items.splice(at, 1)[0];
          else ok = false;
          break;
        }
        case "extend":
          if (a0 && a0.t === "list") items.push(...a0.v);
          else ok = false;
          break;
        case "insert": {
          const v1 = args[1] !== undefined ? evalIn(args[1], cx) : undefined;
          if (a0 && a0.t === "int") items.splice(a0.v, 0, v1 ?? UNK());
          else ok = false;
          break;
        }
        case "remove": {
          const k = a0 ? items.findIndex((x) => fmt(x, lang) === fmt(a0, lang)) : -1;
          if (k >= 0) items.splice(k, 1);
          else ok = false;
          break;
        }
        case "sort":
          if (items.every((x) => x.t === "int" || x.t === "float")) items.sort((p, r) => (p as any).v - (r as any).v);
          else if (items.every((x) => x.t === "str")) items.sort((p, r) => ((p as any).v < (r as any).v ? -1 : 1));
          else ok = false;
          break;
        case "reverse":
          items.reverse();
          break;
        case "clear":
          items.length = 0;
          break;
      }
      if (!ok) {
        cx.frame.vars.set(nm, UNK("modified"));
        return undefined;
      }
      const nv: V = { t: "list", v: items };
      cx.frame.vars.set(nm, nv);
      return `${nm} is now ${fmt(nv, lang)}${popped ? `   (removed ${fmt(popped, lang)})` : ""}`;
    }
    // user function call used as a statement: run it for its side effects
    const fm = /^([A-Za-z_$][\w$]*)\s*\(/.exec(expr);
    if (fm && funcs.has(fm[1]) && cx.mode === "run") {
      const v = evalIn(expr, cx);
      return v && v.t !== "unk" && v.t !== "none" ? `returned ${fmt(v, lang)}` : v && v.t === "none" ? undefined : undefined;
    }
    return undefined;
  }

  /** Apply a simple (non-block) operation. Returns detail / output / signal. */
  function applyOp(op: Op, cx: Cx, changed: Set<string>): { detail?: string; out?: string; sig?: Sig } {
    switch (op.t) {
      case "assign":
        return { detail: doAssign(op, cx, changed) };
      case "setitem":
        return { detail: doSetItem(op, cx, changed) };
      case "print": {
        if (cx.mode !== "run") return {};
        const text = op.render((e) => evalIn(e, cx), lang);
        return { out: text, detail: "Output: " + JSON.stringify(text.replace(/\n$/, "")).slice(1, -1) + (text.endsWith("\n") ? "  ⏎" : "") };
      }
      case "expr":
        return { detail: doExpr(op.expr, cx, changed) };
      case "return": {
        if (cx.mode !== "run") {
          cx.frame.uncertain = true;
          return {};
        }
        const v = op.expr ? evalIn(op.expr, cx) : NONE;
        const val = v ?? UNK(op.expr ? unkNote(op.expr) : undefined);
        return { detail: `Returns ${fmt(val, lang)}${op.expr && !/^[\w.]+$/.test(op.expr) && v ? `   ← ${substitute(op.expr, (n) => lookup(cx.frame, n), lang)}` : ""}`, sig: { t: "return", v: val } };
      }
      case "break":
      case "continue":
        return cx.mode === "run" ? { sig: { t: op.t } } : {};
      default:
        return {};
    }
  }

  function execSimple(i: number, hit: Hit, cx: Cx): Sig | null {
    const info = touch(i, hit, cx);
    trailing(i, info);
    if (cx.mode === "skipped") return null;
    const changed = new Set<string>();
    const r = applyOp(hit.op, cx, changed);
    if (hit.op.t === "func" || hit.op.t === "class") return null;
    record(i, info, cx, r.detail, r.out, changed);
    return r.sig ?? null;
  }

  const emitRange = (a: number, b: number, cx: Cx) => {
    for (let j = a; j <= b && j < L.length; j++) {
      if (L[j].blank || L[j].only || L[j].cont !== undefined) plain(j, cx);
      else touch(j, classify(j), cx);
    }
  };

  const emitClose = (closeIdx: number, openerIdx: number, cx: Cx) => {
    if (closeIdx < 0 || closeIdx >= L.length) return;
    const op = classify(openerIdx);
    const hit = H("end", "End of block", `Closing brace: ends the ${op.title.toLowerCase()} that began on line ${L[openerIdx].n}.`, { t: "close" });
    touch(closeIdx, hit, cx);
  };

  const closeAfter = (i: number, cx: Cx) => {
    const st = ST.get(i);
    if (!st) return;
    if (st.ob > i) emitRange(i + 1, st.ob, cx);
    if (st.closeLine >= 0) emitClose(st.closeLine, i, cx);
  };

  /* ---- chains: if / elif / else  and  try / catch / finally ---- */
  function runChain(start: number, cx: Cx): { sig: Sig | null; next: number } {
    const isTry = classify(start).op.t === "try";
    let idx = start;
    let taken = false;
    let unknown = false;
    let sig: Sig | null = null;
    let last = start;
    while (idx !== -1) {
      const hit = classify(idx);
      const st = ST.get(idx);
      if (!st) break; // half-typed chain piece (e.g. "else" without a colon yet)
      const op = hit.op;
      last = idx;
      let mode: "run" | "maybe" | "skipped";
      let detail: string | undefined;
      const headerCx: Cx = { ...cx, mode: taken && !isTry ? "skipped" : cx.mode };
      if (isTry) mode = op.t === "catch" ? "skipped" : "run";
      else if (op.t === "else") mode = taken ? "skipped" : unknown ? "maybe" : "run";
      else if (taken) mode = "skipped";
      else if (unknown) mode = "maybe";
      else {
        const cond = (op as { cond: string }).cond;
        const v = evalIn(cond, cx);
        const t = v ? truthy(v) : undefined;
        mode = t === true ? "run" : t === false ? "skipped" : "maybe";
        if (t === true) taken = true;
        if (t === undefined) unknown = true;
        const sub = substitute(cond, (n) => lookup(cx.frame, n), lang);
        detail =
          t === undefined
            ? `${cond} → can't be decided without running the program (${v && v.t === "unk" ? v.note ?? "depends on input" : "unknown value"}); both paths are possible`
            : `${sub !== cond ? sub + "  →  " : ""}${fmt(v!, lang)}  →  ${t ? "the block below RUNS" : "the block below is SKIPPED"}`;
      }
      if (op.t === "else" && !isTry) detail = mode === "run" ? "No earlier condition was true, so this block RUNS" : mode === "skipped" ? "An earlier branch already ran, so this block is SKIPPED" : "Depends on the conditions above";
      if (op.t === "catch") detail = "No error is simulated, so this block is SKIPPED";
      const info = touch(idx, hit, headerCx);
      trailing(idx, info);
      record(idx, info, headerCx, detail);
      const bodyCx: Cx = { ...cx, mode: cx.mode === "run" ? mode : cx.mode };
      const s = runSeq(st.lo, st.hi, bodyCx);
      if (st.ob > idx) emitRange(idx + 1, st.ob, headerCx);
      if (s && mode === "run") {
        sig = s;
        taken = true;
      }
      if (st.closeLine >= 0) emitClose(st.closeLine, idx, headerCx);
      idx = st.next;
    }
    return { sig, next: Math.max(ST.get(last)?.end ?? start + 1, start + 1) };
  }

  const iterLabel = (cx: Cx, add: string) => (cx.label ? cx.label + ", " : "") + add;

  function runLoop(i: number, hit: Hit, cx: Cx): Sig | null {
    const st = ST.get(i)!;
    const op = hit.op as Extract<Op, { t: "for" | "while" | "do" }>;
    const info = touch(i, hit, cx);
    trailing(i, info);
    const body = (c: Cx) => runSeq(st.lo, st.hi, c);
    const bodyLinear = (mode: "maybe" | "skipped") => runSeq(st.lo, st.hi, { ...cx, mode });
    const finishSig = (s: Sig | null): "stop" | "next" | Sig => {
      if (!s) return "next";
      if (s.t === "break") return "stop";
      if (s.t === "continue") return "next";
      return s;
    };
    let result: Sig | null = null;

    if (op.t === "for" && (op.init !== undefined || op.cond !== undefined || op.step !== undefined) && op.vars.length === 0) {
      // classic C-style for
      const changed = new Set<string>();
      if (op.init) applyOp(classifyBrace(op.init, false, lang).op, cx, changed);
      let pass = 0;
      for (;;) {
        if (S.aborted || ++pass > 2000) {
          S.aborted = true;
          break;
        }
        const cv = op.cond ? evalIn(op.cond, cx) : STR("true");
        const t = op.cond ? (cv ? truthy(cv) : undefined) : true;
        const sub = op.cond ? substitute(op.cond, (n) => lookup(cx.frame, n), lang) : "";
        if (t === undefined) {
          record(i, info, cx, `${op.cond} can't be decided in advance, so the loop body is shown without running it`, undefined, changed);
          bodyLinear("maybe");
          break;
        }
        record(i, info, { ...cx, label: iterLabel(cx, `pass ${pass}`) }, `${sub}  →  ${t ? "True: run the body" : "False: the loop ends"}`, undefined, changed);
        if (!t) {
          if (pass === 1) bodyLinear("skipped");
          break;
        }
        const r = finishSig(body({ ...cx, label: iterLabel(cx, `pass ${pass}`) }));
        if (r === "stop") break;
        if (typeof r === "object") {
          result = r;
          break;
        }
        if (op.step) applyOp(classifyBrace(op.step, false, lang).op, cx, changed);
      }
      return result;
    }

    if (op.t === "for") {
      let items: V[] | null = null;
      if (op.rangeArgs) {
        const vs = op.rangeArgs.map((a) => evalIn(a, cx));
        if (vs.every((v) => v && v.t === "int")) {
          const r = evalIn(`range(${op.rangeArgs.join(",")})`, cx);
          if (r && r.t === "list") items = r.v;
        }
      } else if (op.iter) {
        const v = evalIn(op.iter, cx);
        if (v && v.t === "list") items = v.v;
        else if (v && v.t === "str") items = [...v.v].map(STR);
      }
      if (cx.mode !== "run" || items === null) {
        const note = items === null ? `can't tell how many times this repeats (${op.iter ? unkNote(op.iter) : "unknown sequence"}), so the body is shown without running it` : undefined;
        for (const v of op.vars) cx.frame.vars.set(v, UNK("loop item"));
        record(i, info, cx, note);
        runSeq(st.lo, st.hi, { ...cx, mode: cx.mode === "run" ? "maybe" : cx.mode });
        return null;
      }
      if (items.length === 0) {
        record(i, info, cx, "The sequence is empty, so the body runs 0 times");
        bodyLinear("skipped");
        return null;
      }
      for (let k = 0; k < items.length; k++) {
        if (S.aborted) break;
        const item = items[k];
        const changed = new Set<string>();
        if (op.vars.length === 1) {
          cx.frame.vars.set(op.vars[0], item);
          changed.add(op.vars[0]);
        } else {
          op.vars.forEach((v, j) => {
            cx.frame.vars.set(v, item.t === "list" && item.v[j] ? item.v[j] : UNK("loop item"));
            changed.add(v);
          });
        }
        const lab = op.vars.length ? `${op.vars[0]} = ${fmt(op.vars.length === 1 ? item : (item.t === "list" ? item.v[0] : item) ?? UNK(), lang)}` : `pass ${k + 1}`;
        const c2: Cx = { ...cx, label: iterLabel(cx, lab) };
        record(i, info, c2, `Pass ${k + 1} of ${items.length}: ${op.vars.join(", ")} = ${fmt(item, lang)}`, undefined, changed);
        const r = finishSig(body(c2));
        if (r === "stop") break;
        if (typeof r === "object") {
          result = r;
          break;
        }
      }
      return result;
    }

    if (op.t === "while") {
      let pass = 0;
      for (;;) {
        if (S.aborted || ++pass > 2000) {
          S.aborted = true;
          warnings.push("A loop ran more than 2000 times, so the simulation stopped there (is it an infinite loop?).");
          break;
        }
        const cv = cx.mode === "run" ? evalIn(op.cond, cx) : undefined;
        const t = cv ? truthy(cv) : undefined;
        const sub = substitute(op.cond, (n) => lookup(cx.frame, n), lang);
        if (t === undefined) {
          record(i, info, cx, `${op.cond} can't be decided in advance, so the body is shown without running it`);
          bodyLinear("maybe");
          break;
        }
        record(i, info, { ...cx, label: iterLabel(cx, `check ${pass}`) }, `${sub !== op.cond ? sub + "  →  " : ""}${fmt(cv!, lang)}  →  ${t ? "run the body again" : "the loop ends"}`);
        if (!t) {
          if (pass === 1) bodyLinear("skipped");
          break;
        }
        const r = finishSig(body({ ...cx, label: iterLabel(cx, `pass ${pass}`) }));
        if (r === "stop") break;
        if (typeof r === "object") {
          result = r;
          break;
        }
      }
      return result;
    }

    // do-while
    const closeTxt = st.closeLine >= 0 ? L[st.closeLine].code : "";
    const cm = /while\s*\((.*)\)/.exec(closeTxt);
    let pass = 0;
    for (;;) {
      if (S.aborted || ++pass > 2000) {
        S.aborted = true;
        break;
      }
      record(i, info, { ...cx, label: iterLabel(cx, `pass ${pass}`) }, `Pass ${pass}: the body always runs first`);
      const r = finishSig(body({ ...cx, label: iterLabel(cx, `pass ${pass}`) }));
      if (r === "stop") break;
      if (typeof r === "object") {
        result = r;
        break;
      }
      const cv = cm ? evalIn(cm[1], cx) : undefined;
      const t = cv ? truthy(cv) : undefined;
      if (t !== true) break;
    }
    return result;
  }

  /* ---- the sequencer ---- */
  function runSeq(lo: number, hi: number, cx: Cx): Sig | null {
    let i = lo;
    while (i < hi) {
      if (S.aborted) return { t: "abort" };
      if (--S.budget <= 0) {
        S.aborted = true;
        warnings.push("The simulation stopped after a very large number of steps (possible infinite loop). Lines after that point are explained but not run.");
        return { t: "abort" };
      }
      const l = L[i];
      if (l.blank || l.only || l.cont !== undefined) {
        plain(i, cx);
        i++;
        continue;
      }
      const hit = classify(i);
      const st = ST.get(i);

      if (cx.mode !== "run") {
        // explain only: assignments inside uncertain / skipped code
        const info = touch(i, hit, cx);
        trailing(i, info);
        if (cx.mode === "maybe") {
          const ch = new Set<string>();
          if (hit.op.t === "assign" || hit.op.t === "setitem") applyOp(hit.op, cx, ch);
          else if (hit.op.t === "expr") doExpr(hit.op.expr, cx, ch);
          else if (hit.op.t === "return") cx.frame.uncertain = true;
          else if (hit.op.t === "for") hit.op.vars.forEach((v) => cx.frame.vars.set(v, UNK("loop item")));
        }
        i++;
        continue;
      }

      const op = hit.op;
      switch (op.t) {
        case "func": {
          const info = touch(i, hit, cx);
          trailing(i, info);
          record(i, info, cx, "Function stored: it has not run yet");
          if (st) {
            const fr = newFrame(op.name + "()", globalFrame);
            op.params.forEach((p) => fr.vars.set(p, UNK("function input")));
            runSeq(st.lo, st.hi, { frame: fr, mode: "run", deferred: true, record: false, label: "", depth: cx.depth });
            closeAfter(i, cx);
            i = st.end;
          } else i++;
          break;
        }
        case "class": {
          const info = touch(i, hit, cx);
          trailing(i, info);
          record(i, info, cx, "Class stored: it has not created any object yet");
          if (st) {
            runSeq(st.lo, st.hi, { frame: newFrame(op.name, globalFrame), mode: "run", deferred: true, record: false, label: "", depth: cx.depth });
            closeAfter(i, cx);
            i = st.end;
          } else i++;
          break;
        }
        case "if":
        case "try": {
          if (op.t === "if" && op.inline && !st) {
            const info = touch(i, hit, cx);
            trailing(i, info);
            const v = evalIn(op.cond, cx);
            const t = v ? truthy(v) : undefined;
            const inner = classifyBrace(op.inline, false, lang);
            let sig: Sig | null = null;
            if (t === true) {
              const ch = new Set<string>();
              const r = applyOp(inner.op, cx, ch);
              record(i, info, cx, `${substitute(op.cond, (n) => lookup(cx.frame, n), lang)}  →  True, so it also runs: ${op.inline}`, r.out, ch);
              sig = r.sig ?? null;
            } else if (t === false) record(i, info, cx, `${substitute(op.cond, (n) => lookup(cx.frame, n), lang)}  →  False, so the rest of the line is skipped`);
            else {
              record(i, info, cx, `${op.cond} can't be decided in advance`);
              applyOp(inner.op, { ...cx, mode: "maybe" }, new Set());
            }
            if (sig) return sig;
            i++;
            break;
          }
          if (!st) {
            const r = execSimple(i, hit, cx);
            if (r) return r;
            i++;
            break;
          }
          const r = runChain(i, cx);
          if (r.sig) return r.sig;
          i = r.next;
          break;
        }
        case "elif":
        case "else":
        case "catch":
        case "finally": {
          // orphan chain piece (e.g. python for/else): explain, treat body as uncertain
          const info = touch(i, hit, cx);
          trailing(i, info);
          if (st) {
            runSeq(st.lo, st.hi, { ...cx, mode: op.t === "finally" ? "run" : "maybe" });
            closeAfter(i, cx);
            i = st.end;
          } else i++;
          break;
        }
        case "for":
        case "while":
        case "do": {
          if (!st) {
            i++;
            break;
          }
          const s = runLoop(i, hit, cx);
          closeAfter(i, cx);
          if (s) return s;
          i = st.end;
          break;
        }
        case "switch": {
          const info = touch(i, hit, cx);
          trailing(i, info);
          if (!st) {
            i++;
            break;
          }
          const sv = evalIn(op.expr, cx);
          record(i, info, cx, sv && sv.t !== "unk" ? `switch value = ${fmt(sv, lang)}` : "switch value can't be decided in advance");
          const caseIdx: number[] = [];
          for (let j = st.lo; j < st.hi; j++) if (L[j].depth === L[i].depth + 1 && /^(case\b.*:|default\s*:)/.test(L[j].own)) caseIdx.push(j);
          let start = -1;
          if (sv && sv.t !== "unk") {
            for (const j of caseIdx) {
              const cm = /^case\s+(.+?)\s*:/.exec(L[j].own);
              if (cm) {
                const cv = evalIn(cm[1], cx);
                if (cv && fmt(cv, lang) === fmt(sv, lang)) {
                  start = j;
                  break;
                }
              }
            }
            if (start < 0) start = caseIdx.find((j) => /^default/.test(L[j].own)) ?? -1;
          }
          if (start < 0) {
            runSeq(st.lo, st.hi, { ...cx, mode: sv && sv.t !== "unk" ? "skipped" : "maybe" });
          } else {
            runSeq(st.lo, start, { ...cx, mode: "skipped" });
            const s = runSeq(start, st.hi, cx);
            if (s && s.t === "break") {
              // statements after the break are skipped
              let after = start;
              while (after < st.hi && !(infos[after]?.text.trim().startsWith("break"))) after++;
              runSeq(after + 1, st.hi, { ...cx, mode: "skipped" });
            } else if (s) return s;
          }
          closeAfter(i, cx);
          i = st.end;
          break;
        }
        case "with":
        case "opaque":
        case "literal": {
          const info = touch(i, hit, cx);
          trailing(i, info);
          if (op.t === "literal") {
            cx.frame.vars.set(op.name, UNK("multi-line value"));
            record(i, info, cx, `${op.name} is built from the lines below`, undefined, new Set([op.name]));
          } else record(i, info, cx);
          if (st) {
            const s = runSeq(st.lo, st.hi, op.t === "with" ? cx : { ...cx, mode: "maybe" });
            closeAfter(i, cx);
            if (s && op.t === "with") return s;
            i = st.end;
          } else i++;
          break;
        }
        default: {
          const s = execSimple(i, hit, cx);
          if (s) return s;
          i++;
        }
      }
    }
    return null;
  }

  /* ---- register functions (hoisting) then run ---- */
  for (let i = 0; i < L.length; i++) {
    const l = L[i];
    if (l.blank || l.only || l.cont !== undefined) continue;
    const h = classify(i);
    if (h.op.t === "func" && h.op.name) funcs.set(h.op.name, { name: h.op.name, params: h.op.params, line: i, exprBody: h.op.exprBody });
  }

  const rootCx: Cx = { frame: globalFrame, mode: "run", deferred: false, record: true, label: "", depth: 0 };
  if (py) globalFrame.vars.set("__name__", STR("__main__"));
  runSeq(0, L.length, rootCx);
  // Java / C / C++ programs start by running main() automatically
  if (!py && lang !== "javascript" && funcs.has("main") && !S.aborted) {
    callUser("main", [], { ...rootCx, label: "program starts: main()" });
  }

  /* ---- fill in anything never reached ---- */
  const outLines: LineInfo[] = L.map((l, i) => {
    let info = infos[i];
    if (info) return info;
    plain(i, rootCx);
    info = infos[i];
    if (info) return info;
    const hit = classify(i);
    return {
      n: l.n,
      text: l.raw,
      depth: l.depth,
      kind: hit.kind,
      title: hit.title,
      explain: hit.explain + " (This line is never reached: it comes after a return / break, or the simulation stopped before it.)",
      exec: "skipped" as ExecState,
      visits: [],
      runCount: 0,
    };
  });

  if (S.aborted && !warnings.length) warnings.push("The simulation stopped early (step limit). Remaining lines are explained but not run.");

  const names = new Set<string>();
  let loops = 0;
  let conds = 0;
  hitCache.forEach((h) => {
    if (h.op.t === "assign") h.op.names.forEach((n) => names.add(n));
    if (h.op.t === "for" || h.op.t === "while" || h.op.t === "do") loops++;
    if (h.op.t === "if" || h.op.t === "elif" || h.op.t === "switch") conds++;
  });

  return {
    lang,
    lines: outLines,
    events: events.sort((a, b) => a.seq - b.seq),
    warnings: Array.from(new Set(warnings)),
    stats: { lines: L.filter((l) => !l.blank).length, variables: names.size, functions: funcs.size, loops, conditions: conds },
  };
}

/** Plain-text export of the explanation (for notes / download). */
export function explanationToText(a: Analysis): string {
  const out: string[] = [`CODE WALK-THROUGH (${LANG_LABEL[a.lang]})`, "=".repeat(52), ""];
  for (const l of a.lines) {
    if (l.kind === "blank") continue;
    out.push(`Line ${l.n}: ${l.text.trim()}`);
    out.push(`  ${l.title}: ${l.explain.replace(/`/g, "")}`);
    if (l.visits[0]?.detail) out.push(`  → ${l.visits[0].detail.split("\n")[0]}`);
    out.push("");
  }
  const outText = a.events.map((e) => e.text).join("");
  if (outText) out.push("CONSOLE OUTPUT", "-".repeat(20), outText);
  return out.join("\n");
}
