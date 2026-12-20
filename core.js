"use strict";
const $ = (id) => document.getElementById(id),
  P = $("page"),
  M = $("modal"),
  I = (k) => ICONS[k] || "";
const esc = (s) =>
  String(s ?? "").replace(
    /[<>&"']/g,
    (c) =>
      ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const U = (a) => [...new Set(a)],
  byID = Object.fromEntries(BANK.map((q) => [q.id, q]));
const sorted = (l) =>
  l
    .slice()
    .sort((a, b) =>
      a.lesson || b.lesson
        ? a.lesson && b.lesson
          ? a.order - b.order
          : a.lesson
            ? -1
            : 1
        : a.level - b.level || a.order - b.order,
    );
const grade = ["", "基础记忆", "概念理解", "综合应用"],
  qtypes = U(BANK.map((x) => x.type)),
  chapters = U([...TEXT_CH, ...BANK.map((x) => x.ch)]);
const day = (t) => new Date(+new Date(t) + 28800000).toISOString().slice(0, 10);
const dt = (t) =>
  new Date(t).toLocaleString("zh-CN", {
    timeZone: "Asia/Shanghai",
    hour12: false,
  });
const secs = (n) =>
  n >= 60 ? Math.floor(n / 60) + "分" + (n % 60) + "秒" : n + "秒";
const pct = (l) =>
  l.length
    ? Math.round((100 * l.filter((e) => e.payload.correct).length) / l.length) +
      "%"
    : "—";
function random(l, n) {
  let a = l.slice();
  for (let i = a.length - 1; i > 0; i--) {
    let j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a.slice(0, n);
}
let view = "home",
  filt = {},
  section = "",
  group = "",
  logtab = "概览",
  paper = "高校真题",
  run = null,
  handlers = [],
  tick = 0,
  locking = false,
  toastTimer,
  promptInstall,
  reg;
let expanded = read(NS + "expanded4", [TEXT_CH[0]]);
let answers, scored, first, again, stats, favorites, exams;
function derive() {
  answers = [];
  scored = [];
  first = [];
  again = [];
  stats = {};
  favorites = new Set();
  exams = [];
  const seen = new Set();
  for (const q of BANK)
    stats[q.id] = { all: [], miss: 0, stage: 0, master: false, due: 0 };
  for (const e of events) {
    const id = e.question_id,
      p = e.payload,
      s = stats[id];
    if (e.kind === "exam") {
      exams.push(e);
      continue;
    }
    if (!Object.hasOwn(stats, id)) continue;
    if (e.kind === "favorite") {
      if (p.on) favorites.add(id);
      else favorites.delete(id);
    }
    if (e.kind === "status") {
      s.master = p.on;
      s.due = p.on ? 0 : Date.parse(e.occurred_at);
      s.stage = 0;
    }
    if (e.kind !== "answer") continue;
    answers.push(e);
    s.all.push(e);
    if (typeof p.correct === "boolean") {
      scored.push(e);
      (seen.has(id) ? again : first).push(e);
      seen.add(id);
    }
    if (p.correct === false || p.self === "待巩固") {
      s.miss++;
      s.stage = 0;
      s.master = false;
      s.due = Date.parse(e.occurred_at) + 86400000;
    } else if (
      s.miss &&
      (p.correct === true || p.self === "已掌握") &&
      !s.master
    ) {
      s.stage++;
      s.master = s.stage >= 4;
      s.due = s.master
        ? 0
        : Date.parse(e.occurred_at) + [1, 3, 7, 14][s.stage] * 86400000;
    }
  }
}
const completed = (l) =>
  l.filter((q) => stats[q.id].all.some((e) => e.payload.answer)).length;
const wrongs = () => BANK.filter((q) => stats[q.id].miss),
  due = () =>
    wrongs().filter(
      (q) => !stats[q.id].master && stats[q.id].due <= Date.now(),
    );
const btn = (txt, fn, cl = "", props = "") =>
  `<button type="button" class="${cl}" data-c="${handlers.push(fn) - 1}" ${props}>${txt}</button>`;
const tag = (t, c = "") => `<span class="chip ${c}">${t}</span>`;
const entry = (icon, title, sub, fn, color = "") =>
  btn(
    `${icon ? ' <span class="sq ' + color + '">' + I(icon) + "</span>" : ""}<span class="grow"><b>${title}</b>${sub ? "<small>" + sub + "</small>" : ""}</span>${I("ChevronRight")}`,
    fn,
    "entry",
  );
const empty = (a, b, ic = "BookOpen") =>
  `<div class="empty">${I(ic)}<h3>${a}</h3><p>${b}</p></div>`;
const title = (a, b = "") =>
  `<div class="pagehead"><h1>${a}</h1><p>${b}</p></div>`;
const meter = (l) =>
  `<div class="meter"><i style="width:${(completed(l) / l.length) * 100}%"></i></div>`;
const stat = (l) =>
  `<div class="statgrid">${l.map(([a, b]) => `<div class="panel"><small>${a}</small><strong>${b}</strong></div>`).join("")}</div>`;
const row = (a, b) => `<div class="between"><span>${a}</span><b>${b}</b></div>`;
const back = (a, f) => btn(I("ArrowLeft") + a, f, "back mb");
function toast(s) {
  clearTimeout(toastTimer);
  $("toast").textContent = s;
  toastTimer = setTimeout(() => ($("toast").textContent = ""), 3000);
}
function popup(label, html) {
  M.innerHTML = `<div class="between mb"><h2>${label}</h2>${btn(I("X"), () => M.close(), "", 'aria-label="关闭"')}</div>${html}`;
  if (!M.open) M.showModal();
  M.scrollTop = 0;
}
document.addEventListener("click", async (e) => {
  const b = e.target.closest("button[data-c]");
  if (!b || locking || b.disabled) return;
  locking = true;
  try {
    await handlers[+b.dataset.c]?.();
  } catch (err) {
    console.error(err);
    toast("操作失败，请检查本机存储或网络后重试");
  } finally {
    locking = false;
  }
});
function go(v) {
  if (run?.exam && v !== "quiz") {
    popup(
      "模拟考试进行中",
      "<p>请先交卷再查看其它内容，离开页面仍会继续计时。</p>",
    );
    return;
  }
  if (run) persist();
  run = null;
  view = v;
  filt = {};
  M.close();
  render(true);
}
const tabs = [
  ["home", "BookOpen", "课程目录"],
  ["papers", "FileText", "真题训练"],
  ["exam", "Timer", "模拟考试"],
  ["wrong", "BookMarked", "错题本"],
  ["logs", "ChartNoAxesColumn", "学习记录"],
];
function header() {
  const active = ["module", "quiz"].includes(view) ? "home" : view;
  $("header").innerHTML =
    `<div class="wrap between">${btn('<img src="icon.svg" alt="">法学研习室', () => go("home"), "brand")}
 <nav>${tabs.map(([v, i, l]) => btn(I(i) + l, () => go(v), active === v ? "on" : "")).join("")}</nav>
 <div class="flex">${btn(I("Settings"), settings, "", 'aria-label="安装与更新" title="安装与更新"')}${btn('<span class="row" id="syncText">' + syncLabel() + "</span>", account, "outline")}</div></div>`;
}
const syncLabel = () =>
  guest()
    ? I("Cloud") + "登录同步"
    : I(cloud === "已同步" ? "CloudCheck" : "Cloud") + esc(cloud || "本地已存");
function syncUI() {
  if ($("syncText")) $("syncText").innerHTML = syncLabel();
  if ($("cloudStatus")) $("cloudStatus").textContent = cloud;
  if (
    !busy &&
    !M.open &&
    view !== "quiz" &&
    db &&
    ["home", "logs", "wrong", "fav", "papers", "module"].includes(view)
  )
    render();
}
function render(top = false) {
  if (!M.open) M.replaceChildren();
  handlers = [];
  derive();
  header();
  P.innerHTML = {
    home,
    module: modules,
    quiz,
    papers,
    exam,
    wrong: review,
    logs,
    fav: review,
    laws: reference,
    summary,
  }[view]();
  if (top) window.scrollTo(0, 0);
  if (view === "laws") filterLaw();
}
function chapter(ch, i) {
  let l = sorted(BANK.filter((q) => q.ch === ch)),
    open = expanded.includes(ch),
    ms = U(l.map((q) => q.module));
  const b = btn(
    `<span class="sq ${i ? "blue" : ""}">${I(i ? "Landmark" : "Scale")}</span><span class="grow"><b>${TEXT_CH.includes(ch) ? ch : "阶段卷 · " + ch}</b><small>${ms.length} 个模块 · ${U(l.map((q) => q.topic)).length} 个考点</small></span><small>${completed(l)} / ${l.length} 题</small>${I("ChevronDown")}`,
    () => {
      expanded = open ? expanded.filter((x) => x !== ch) : [...expanded, ch];
      fold();
    },
    "block between",
    'aria-expanded="' + open + '"',
  );
  return (
    '<section class="card ch">' +
    b +
    (open
      ? '<div class="chlist">' +
        (TEXT_CH.includes(ch)
          ? `<p class="booknote">${TEXT_RANGE[TEXT_CH.indexOf(ch)]} · 选一个考点，先背再练。</p>`
          : '<p class="booknote">保留原卷和变式，含第 44 页以外的考点。</p>') +
        ms
          .map((m, j) => {
            let a = l.filter((q) => q.module === m);
            return btn(
              `<em>0${j + 1}</em><span class="grow">${m}</span>${meter(a)}<small>${completed(a)} / ${a.length}</small>${I("ChevronRight")}`,
              () => {
                section = ch;
                group = m;
                go("module");
              },
              "mod",
            );
          })
          .join("") +
        "</div>"
      : "") +
    "</section>"
  );
}
function fold() {
  localStorage.setItem(NS + "expanded4", JSON.stringify(expanded));
  render();
}
function home() {
  const n = completed(TEXT_BANK),
    rate = Math.round((n / TEXT_BANK.length) * 100),
    saved = read(scoped("practice")),
    today = day(Date.now()),
    d = new Date(today).getUTCDay() || 7;
  const week = Array.from("一二三四五六日")
    .map((a, i) => {
      let date = day(Date.parse(today) + (i + 1 - d) * 86400000),
        done = answers.some((e) => day(e.occurred_at) === date);
      return `<div>${a}<span class="${date === today ? "today " : ""}${done ? "done" : ""}" title="${date}">${done ? I("Check") : Number(date.slice(-2))}</span></div>`;
    })
    .join("");
  return `<section class="hero"><img src="court.svg" alt=""><div class="kicker">上海政法学院 · 插班生备考</div>
 <h1>法学概论</h1><p>第 1–44 页　·　${LESSONS.size} 个考点　·　${TEXT_BANK.length} 道题</p>
 ${btn(I("Play") + (saved ? (saved.ids.some((id) => !byID[id]?.lesson) ? "继续阶段卷练习" : "继续练习") : n ? "继续学习" : "开始学习"), () => (saved ? resume(saved) : begin(sorted(n === TEXT_BANK.length ? TEXT_BANK : TEXT_BANK.filter((q) => !completed([q]))), "循序练习")))}</section>
 <div class="columns"><div><div class="between mb"><h2>课程目录</h2>${btn(
   I("Layers") +
     (expanded.length === chapters.length ? "全部收起" : "全部展开"),
   () => {
     expanded = expanded.length === chapters.length ? [] : [...chapters];
     fold();
   },
   "plain",
 )}</div>
 <div class="stack">${chapters.slice(0, 4).map(chapter).join("")}</div><details class="mt" ${expanded.some((x) => !TEXT_CH.includes(x)) ? "open" : ""}><summary>阶段卷与变式 · 含未学内容</summary><div class="stack mt">${chapters.slice(4).map(chapter).join("")}</div></details>
 <div class="between mt mb"><h2>专项练习</h2>${btn(I("Shuffle") + "综合练习", () => begin(random(TEXT_BANK, 10), "综合练习"), "plain")}</div>
 <div class="flex">${Object.values(TEXT_TYPES)
   .map((t) =>
     btn(
       t,
       () => begin(sorted(TEXT_BANK.filter((q) => q.type === t)), t),
       "outline",
     ),
   )
   .join("")}</div></div>
 <aside class="stack side"><section class="card"><div class="between"><h3>教材进度</h3>${btn("查看记录", () => go("logs"), "plain")}</div>
 <div class="row numbers"><div class="ring" style="--rate:${rate}%"><div><strong>${rate}%</strong><small>完成度</small></div></div>
 <div class="grow stack">${row("已完成", n + " / " + TEXT_BANK.length)}${row("首次正确率", pct(first.filter((e) => byID[e.question_id]?.lesson)))}${row("今日作答", answers.filter((e) => byID[e.question_id]?.lesson && day(e.occurred_at) === today).length + " 次")}</div></div>
 <div class="week">${week}</div></section>
 <section class="card"><h3 class="mb">学习工具</h3>${entry("BookOpen", "法条查询", Object.keys(LAWS).length + " 条关联条文与要旨", () => go("laws"), "blue")}${entry("Star", "我的收藏", favorites.size + " 道题", () => go("fav"), "amber")}${entry(
   "RefreshCw",
   "间隔复习",
   due().length + " 道到期",
   () => {
     go("wrong");
     filt.state = "已到期";
     render();
   },
   "purple",
 )}</section></aside></div>`;
}
function modules() {
  const list = sorted(
    BANK.filter((q) => q.module === group && q.ch === section),
  );
  return (
    back("课程目录", () => go("home")) +
    title(
      group,
      (TEXT_CH.includes(section) ? section : "阶段卷 · " + section) +
        "　/　" +
        U(list.map((q) => q.topic)).length +
        " 个考点 · " +
        list.length +
        " 道题",
    ) +
    `<div class="flex mb">${btn(I("Play") + "逐点背诵与练习", () => begin(list, group), "primary")}${btn(
      "只练未完成",
      () =>
        begin(
          list.filter((q) => !completed([q])),
          group,
        ),
      "outline",
    )}</div>
 <div class="stack">${U(list.map((q) => q.topic))
   .map((p) => {
     let a = list.filter((q) => q.topic === p);
     return `<section class="card lessonRow"><div class="between"><div><h3>${a[0].lesson ? LESSONS.get(a[0].lesson).local + "　" : ""}${p}</h3><small>${a[0].lesson ? pageLabel(LESSONS.get(a[0].lesson)) + " · " + a.map((x) => x.type).join("、") + "<br>" : ""}已完成 ${completed(a)} / ${a.length} 题</small></div>${btn("先背再练", () => begin(a, p), "soft")}</div>
 <details><summary>回忆提示与题型</summary><p>${a[0].memo}</p>${a.map((q) => entry("", q.type + " · " + q.source, grade[q.level] + "　" + q.id, () => begin([q], p))).join("")}</details></section>`;
   })
   .join("")}</div>`
  );
}
function select(k, label, values) {
  return `<select aria-label="${label}" data-filter="${k}"><option value="">${label}</option>${values.map((x) => `<option ${filt[k] === String(x) ? "selected" : ""}>${x}</option>`).join("")}</select>`;
}
document.addEventListener("change", (e) => {
  const k = e.target.dataset.filter;
  if (k) {
    filt[k] = e.target.value;
    if (k === "ch") delete filt.topic;
    render();
  }
});
const matches = (q) =>
  ["year", "ch", "topic", "type", "source"].every(
    (k) => !filt[k] || String(q[k]) === filt[k],
  );
function filters(l, extra = "") {
  return `<div class="flex mb">${select("ch", "全部章节", U(l.map((q) => q.ch)))}${select("topic", "全部考点", U(l.filter((q) => !filt.ch || q.ch === filt.ch).map((q) => q.topic)))}${select("type", "全部题型", U(l.map((q) => q.type)))}${extra}${btn(
    "重置",
    () => {
      filt = {};
      render();
    },
    "plain",
  )}</div>`;
}
function papers() {
  const sources = ["高校真题", "科兴阶段测试", BOOK_SOURCE, "AI 模拟"],
    l = BANK.filter((q) =>
      paper === "高校真题" ? q.real === true : q.source === paper,
    ),
    a = l.filter(matches).sort((x, y) => x.order - y.order);
  return (
    title("真题训练", "按试卷来源、年份和考点归档") +
    `<div class="flex mb">${sources
      .map((x) =>
        btn(
          x,
          () => {
            paper = x;
            filt = {};
            render();
          },
          paper === x ? "primary" : "outline",
        ),
      )
      .join("")}</div><div class="card">
 ${!l.length ? empty("暂无高校真题", "当前可练习科兴阶段测试和 AI 模拟题。高校真题须有可核实的试卷来源。", "FileText") : filters(l, select("year", "全部年份", U(l.map((q) => q.year))) + select("source", "全部来源", U(l.map((q) => q.source)))) + `<div class="between mb"><h3>${paper === BOOK_SOURCE ? "第 1–44 页 · 教材模拟" : paper === "AI 模拟" ? "AI 变式练习" : "科兴 · 2026 年 12 月阶段测试"}</h3>${btn("练习 " + a.length + " 题", () => begin(a, paper), "primary")}</div><p class="muted mb">${paper === BOOK_SOURCE ? "AI 依科兴讲义编写，非真题。按教材顺序先背再练。" : paper === "AI 模拟" ? "按阶段卷考点改编，含未学内容。" : "含未学内容。依据所提供试卷整理，个别题干和选项有缩写。多选第 2、7、9 题有争议，不计正确率。"}</p>${a.map((q) => entry("", q.type + " · " + q.topic, q.year + "　" + q.id + "　" + (completed([q]) ? "已练习" : "未练习"), () => begin([q], paper))).join("")}`}</div>`
  );
}
function lawCard(k) {
  let [n, v, t, s, u] = LAWS[k];
  return `<div class="panel law"><b>《${n}》${t}</b><div class="muted">${v} · 资料摘要</div><p>${s}</p><a href="${u}" target="_blank" rel="noopener noreferrer">查阅${k === "罪3" ? "国家法律法规库" : "原文"}</a></div>`;
}
function reference() {
  return (
    back("课程目录", () => go("home")) +
    title(
      "法条查询",
      "本题库关联条文的学习摘要，非法律全文。原文需联网查阅。",
    ) +
    `<input id="search" class="block mb" placeholder="输入法律名称、阿拉伯数字条号或关键词" aria-label="查询法条"><div class="stack" id="laws"></div>`
  );
}
function filterLaw() {
  const show = () => {
    let v = $("search").value.trim().split(/\s+/);
    $("laws").innerHTML =
      Object.keys(LAWS)
        .filter((k) => v.every((t) => LAWS[k].slice(0, 4).join("").includes(t)))
        .map(lawCard)
        .join("") || empty("没有匹配条文", "试试“宪法 35”或“国家主席”。");
  };
  $("search").oninput = show;
  show();
}
