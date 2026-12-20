const live = () => run && byID[run.ids[run.at]];
function accrue() {
  if (!run || !tick || mustRecite()) return;
  const id = run.ids[run.at],
    now = Math.min(Date.now(), run.deadline || Infinity);
  if (!run.results[id] && !run.reveal)
    run.times[id] = (run.times[id] || 0) + Math.max(0, now - tick);
  tick = now;
}
function persist() {
  if (!run) return;
  accrue();
  localStorage.setItem(
    scoped(run.exam ? "test" : "practice"),
    JSON.stringify(run),
  );
}
function resume(r) {
  if (!r?.ids.every((id) => byID[id]))
    return toast("该练习包含旧版题目，请重新选择练习。");
  M.close();
  run = r;
  if (r.origin === "module") {
    section = live().ch;
    group = live().module;
  }
  if (r.origin === "summary" && !summaryData) r.origin = "home";
  view = "quiz";
  tick = mustRecite() ? 0 : Date.now();
  render(true);
  clock();
}
function begin(l, label, minutes = 0) {
  if (!l.length) return toast("暂无符合条件的题目");
  if (!minutes && read(scoped("test"))) return resume(read(scoped("test")));
  let r = {
    ids: l.map((q) => q.id),
    label,
    at: 0,
    values: {},
    times: {},
    results: {},
    reveal: false,
    origin: view === "quiz" ? "home" : view,
    exam: minutes > 0,
    deadline: minutes ? Date.now() + minutes * 60000 : 0,
    testId: uuid(),
    examIDs: minutes ? Object.fromEntries(l.map((q) => [q.id, uuid()])) : {},
  };
  resume(r);
  persist();
}
function clock() {
  if (view !== "quiz" || !run) return;
  const id = live().id;
  if (run.exam && Date.now() >= run.deadline && !locking) {
    locking = true;
    finishExam()
      .catch(() => toast("交卷未保存，请检查存储空间"))
      .finally(() => (locking = false));
    return;
  }
  if ($("clock")) {
    const seconds = run.exam
      ? Math.max(0, Math.ceil((run.deadline - Date.now()) / 1000))
      : Math.floor(
          ((run.times[id] || 0) +
            (tick && !run.reveal && !run.results[id] ? Date.now() - tick : 0)) /
            1000,
        );
    $("clock").textContent =
      (run.exam ? "剩余 " : "用时 ") +
      String(Math.floor(seconds / 60)).padStart(2, "0") +
      ":" +
      String(seconds % 60).padStart(2, "0");
  }
}
window.addEventListener("pagehide", persist);
document.addEventListener("visibilitychange", () => {
  if (run) {
    if (document.hidden) {
      persist();
      tick = 0;
    } else {
      tick = mustRecite() ? 0 : Date.now();
      clock();
    }
  }
});
setInterval(() => {
  if (run && !document.hidden) persist();
}, 5000);
setInterval(clock, 500);
function jump(i) {
  if (i < 0 || i >= run.ids.length) return;
  accrue();
  run.at = i;
  run.reveal = false;
  tick = mustRecite() ? 0 : Date.now();
  persist();
  render(true);
  clock();
}
const letter = (i) => "ABCD"[i];
function pick(c) {
  const q = live();
  if (
    mustRecite() ||
    run.results[q.id] ||
    (run.exam && Date.now() >= run.deadline)
  )
    return;
  let s = run.values[q.id] || "";
  run.values[q.id] =
    q.type === "多选题"
      ? s.includes(c)
        ? s.replace(c, "")
        : (s + c).split("").sort().join("")
      : c;
  persist();
  render();
  clock();
}
document.addEventListener("input", (e) => {
  if (e.target.id === "writing" && (!run.exam || Date.now() < run.deadline)) {
    run.values[live().id] = e.target.value;
    persist();
    if ($("submit")) $("submit").disabled = !e.target.value.trim();
  }
});
function answerRow(q, self, exam = false) {
  const a = (run.values[q.id] || "").trim();
  const obj = !!q.opts;
  return record("answer", q.id, {
    answer: a,
    seconds: Math.max(a ? 1 : 0, Math.round((run.times[q.id] || 0) / 1000)),
    correct: obj && !q.debate ? a === q.key : null,
    self: self || null,
    mode: exam ? "考试" : "练习",
    test: exam ? run.testId : null,
    topic: q.topic,
    chapter: q.ch,
    type: q.type,
    snap: q,
  });
}
async function submit(self) {
  const q = live(),
    id = q.id;
  if (mustRecite() || run.exam || run.results[id] || !run.values[id]?.trim())
    return;
  accrue();
  if (!q.opts && !self) {
    run.reveal = true;
    persist();
    render();
    $("solution").scrollIntoView({ block: "start" });
    return;
  }
  const e = answerRow(q, self);
  await saveEvents(e);
  run.results[id] = e.event_id;
  run.reveal = false;
  persist();
  render();
  $("solution")?.scrollIntoView({ block: "nearest" });
}
function retry() {
  const id = live().id;
  delete run.results[id];
  delete run.values[id];
  run.times[id] = 0;
  run.reveal = false;
  tick = mustRecite() ? 0 : Date.now();
  persist();
  render(true);
  clock();
}
async function toggleStar(q) {
  await saveEvents(record("favorite", q.id, { on: !favorites.has(q.id) }));
  render();
  clock();
}
function info(q) {
  if (q.source === BOOK_SOURCE) return bookInfo(q);
  const theory = q.ch === "法理学" ? "法理学通说与本卷考法" : "宪法学考点";
  const map = {
    法制与法治: ["法制侧重法律制度及其运行。", "法治强调依法治理和规范权力。"],
    法与道德: [
      "法律由国家强制力保证实施。",
      "道德主要依靠内心信念、习惯和社会评价。",
    ],
    法律监督机关: [
      "人民检察院行使法律监督职能。",
      "监察委员会依法开展国家监察。",
    ],
    政策与法律: [
      "政策可以先行并发挥指导作用。",
      "法律须经法定程序制定或认可。",
    ],
    国务院职权: ["全国人大批准省级建置。", "国务院批准省级区域划分。"],
    政治自由: ["政治自由见第35条。", "通信自由受第40条保护。"],
    宪法效力: [
      "宪法决定普通法律的效力边界。",
      "定罪量刑须有明确刑事法律依据。",
    ],
    宪法解释: ["全国人大修改宪法。", "全国人大常委会解释宪法。"],
    权利与义务: ["权利人有权主张利益。", "义务人依法应为或不为一定行为。"],
  }[q.topic];
  return `<div class="panel mt"><h3>${q.topic} · ${theory}</h3><p class="mt">${q.memo}</p>${map ? '<div class="grid2 mt"><div>' + map[0] + "</div><div>" + map[1] + "</div></div>" : ""}<p class="mt"><b>易错提醒　</b>${q.note}</p></div>
 <details><summary>法律依据与资料出处</summary><div class="stack"><p>${q.source === "AI 模拟" ? "AI 改编，对应科兴题号 " + q.link : "2026—2027 学年科兴插班生上海政法学院法律 12 月阶段测试 · " + q.type + "第 " + Number(q.id.slice(-2)) + " 题"}。${oldBook[q.topic] ? "关联讲义 · " + pageLabel(LESSONS.get(oldBook[q.topic][0])) + "。" : ""}参考解析由 AI 整理，未经机构评分细则确认。</p>
 ${q.refs.length ? "<small>相关法律规定或背景依据，条文要旨不等同于完整条文。</small>" + q.refs.map(lawCard).join("") : "<p>本题考查理论概念。尚无指定教材页码，不以单一条文替代理论依据。</p>"}</div></details>`;
}
function solution(q, p, history = false) {
  const s = p.answer || "未作答";
  return `<div class="mt" id="${history ? "oldSolution" : "solution"}">${
    q.opts
      ? `<div class="panel ${p.correct === false ? "bad" : ""}"><h3>${q.debate ? "答案有争议 · 不计分" : p.correct ? "回答正确" : "回答错误"}</h3>你的答案　${esc(s)}　·　${q.debate ? "参考倾向" : "参考答案"}　<b>${q.key}</b>${q.debate ? "<p>" + q.note + "</p>" : ""}</div>
 <h3 class="mt">逐项解析</h3>${q.why.map((w, i) => `<div class="row why"><b class="letter ${q.key.includes(letter(i)) ? "green" : ""}">${letter(i)}</b><div><b class="${q.key.includes(letter(i)) ? "green" : "muted"}">${q.key.includes(letter(i)) ? "选入" : "排除"}　</b>${w}</div></div>`).join("")}`
      : `<div class="panel"><b>答题框架与得分要点</b><p>${q.memo}</p></div><h3 class="mt">参考答案</h3><div class="text mt">${q.model.map((a) => "<p>" + a + "</p>").join("")}</div><p class="muted mt">根据要点自行核对，仅供学习参考，不计入客观题正确率。</p>`
  }
 ${info(q)}</div>`;
}
function diagram(q) {
  const parts =
    q.type === "案例分析题"
      ? [
          ["市场监管局", "行政主体，拟作出罚款决定。"],
          ["罚款程序", "核对告知义务和听取申辩的要求。"],
          ["商户甲", "行政相对人，可依法主张程序权利。"],
        ]
      : q.topic === "权利与义务"
        ? [
            ["债权人", "在合法借款关系中有权依法请求偿还。"],
            ["借款关系", "权利与义务在法律关系中相互对应。"],
            ["债务人", "须依法履行偿还义务。"],
          ]
        : null;
  if (!parts) return "";
  return `<details><summary>互动法律关系图</summary><div class="map">${parts
    .map(([a, b]) =>
      btn(
        a,
        () => {
          $("maptext").textContent = b;
        },
        "soft",
      ),
    )
    .join(
      "<i></i>",
    )}</div><p id="maptext" class="muted">点选主体或关系查看说明。</p></details>`;
}
function quiz() {
  if (mustRecite()) return recitePage(live());
  const q = live(),
    id = q.id,
    i = run.at,
    n = run.ids.length,
    a = run.values[id] || "",
    e = answers.find((r) => r.event_id === run.results[id]),
    done = !!e || run.reveal,
    star = favorites.has(id),
    test = run.exam;
  const next = () =>
    i + 1 < n ? jump(i + 1) : test ? askFinish() : endGroup();
  return `<div class="quiz"><div class="between mb">${test ? tag("限时考试", "warn") : btn(I("ArrowLeft") + "返回", () => go(run.origin), "back")}<b class="grow ell">${esc(run.label)}</b><small id="clock"></small>${test ? btn("交卷", askFinish, "primary") : btn(I("Star"), () => toggleStar(q), star ? "gold" : "outline", 'aria-pressed="' + star + '" aria-label="收藏题目"')}</div>
 <div class="card pad"><div class="between"><div class="flex">${tag(q.type)}${tag(grade[q.level])}<small>${q.lesson ? "AI 教材模拟" : q.source}</small></div><b>${i + 1} / ${n}</b></div>
 <div class="meter mt"><i style="width:${((i + 1) / n) * 100}%"></i></div>
 <div class="tagline">${test ? "" : q.ch + "　/　" + q.module + "　/　" + q.topic + "　" + id + btn(I("BookOpen") + "重看背诵", reread, "plain readagain")}</div>
 <h2>${q.stem}</h2>
 ${q.type === "多选题" ? '<p class="muted mb">' + (q.debate ? "争议题，允许按理解选择，不计分。" : "可选多项，多选、少选或错选均不得分。") + "</p>" : ""}
 ${
   q.opts
     ? '<div class="stack">' +
       q.opts
         .map((o, j) => {
           let c = letter(j),
             chosen = a.includes(c);
           return btn(
             '<span class="letter">' + c + "</span><span>" + o + "</span>",
             () => pick(c),
             "opt " +
               (done
                 ? q.key.includes(c)
                   ? "correct"
                   : chosen
                     ? "incorrect"
                     : ""
                 : chosen
                   ? "selected"
                   : ""),
             'aria-pressed="' + chosen + '" ' + (done ? "disabled" : ""),
           );
         })
         .join("") +
       "</div>"
     : `<textarea id="writing" maxlength="6000" aria-label="你的答案" placeholder="写下答案或列出要点…" ${done ? "disabled" : ""}>${esc(a)}</textarea>`
 }
 ${test ? "" : diagram(q)}
 ${!test && !done ? '<div class="actions">' + btn(q.opts ? "提交答案" : "核对参考答案", () => submit(), "primary block", 'id="submit" ' + (!a.trim() ? "disabled" : "")) + "</div>" : ""}
 ${done ? solution(q, e?.payload || { answer: a }) : ""}
 ${run.reveal ? '<div class="flex mt">' + btn("待巩固", () => submit("待巩固"), "outline") + btn("已掌握", () => submit("已掌握"), "primary") + "</div>" : ""}
 ${e ? '<p class="tagline">已保存 · 用时 ' + secs(e.payload.seconds) + (e.payload.self ? " · 自评" + e.payload.self : "") + "</p>" : ""}
 <div class="actions">${btn("上一题", () => jump(i - 1), "outline", i ? "" : "disabled")}${!test ? btn("重新作答", retry, "", !done && !a ? "disabled" : "") : ""}
 ${btn(i + 1 < n ? "下一题" : test ? "交卷" : "本组小结", next, done || test ? "primary" : "outline")}</div>
 </div>
 <div class="card mt"><div class="between mb"><b>答题卡</b><small>${test ? "已填写 " + run.ids.filter((k) => run.values[k]?.trim()).length : "已完成 " + Object.keys(run.results).length} / ${n}</small></div>
 <div class="flex">${run.ids.map((k, j) => btn(j + 1, () => jump(j), "num " + (j === i ? "active" : (test ? run.values[k]?.trim() : run.results[k]) ? "filled" : ""))).join("")}</div>
 ${!test ? '<div class="flex mt">' + btn("历史解析", () => showHistory(id), "soft") + (e ? btn(q.source === "AI 模拟" ? "练习对应原题" : q.lesson ? "同考点练习" : "同考点变式", () => begin([byID[q.link]], q.topic), "soft") : "") + "</div>" : ""}</div></div>`;
}
function endGroup() {
  const missing = run.ids.findIndex((k) => !run.results[k]);
  if (missing >= 0) {
    popup(
      "还有题目未提交",
      btn(
        "继续第 " + (missing + 1) + " 题",
        () => {
          M.close();
          jump(missing);
        },
        "primary",
      ) + btn("结束练习", finalPractice, "outline"),
    );
    return;
  }
  finalPractice();
}
let summaryData;
function finalPractice() {
  M.close();
  summaryData = {
    label: run.label,
    ids: run.ids,
    results: Object.values(run.results),
  };
  localStorage.removeItem(scoped("practice"));
  run = null;
  view = "summary";
  render(true);
}
function exam() {
  const a = TEXT_BANK.filter((q) => q.opts && !q.debate),
    b = sorted(BANK.filter((q) => q.source === "科兴阶段测试")).sort(
      (x, y) => x.order - y.order,
    ),
    c = BANK.filter(
      (q) =>
        q.type === "判断题" &&
        oldBook[q.topic] &&
        q.topic !== "司法基本要求" &&
        q.topic !== "全面依法治国" &&
        q.id !== "FX-V1-020",
    );
  return (
    title(
      "模拟考试",
      "计时从点击开始考试起算，交卷后统一查看解析。刷新或退出页面不会暂停倒计时。",
    ) +
    `<div class="stack">${[
      [
        "第 1–44 页 · 综合模拟卷",
        "AI 教材模拟 · 按科兴阶段卷题型组卷。单选、多选各 10 题，每题 2 分。名词解释 3 题各 5 分，简答 3 题各 10 分，论述 1 题 15 分。客观题自动计分，主观题自评。",
        27,
        120,
        () => textExam(),
      ],
      [
        "综合小测",
        "第 1–44 页 · 随机客观题，每题 10 分",
        10,
        10,
        () => random(a, 10),
      ],
      ...TEXT_CH.map((ch, i) => [
        ch + " · 模拟卷",
        TEXT_RANGE[i] +
          " · AI 教材模拟，与综合卷同题型，每次重新抽题，满分 100 分。",
        27,
        120,
        () => textExam(i + 1),
      ]),
      [
        "科兴 12 月阶段测试",
        "原卷含未学内容，满分 100 分。客观题自动计分 34 分，争议题 6 分暂不计入，主观题 60 分提供参考答案自评。",
        27,
        120,
        () => b,
      ],
      [
        "判断题速测",
        "已学考点 · 原阶段卷 AI 变式，每题 10 分",
        10,
        5,
        () => random(c, 10),
      ],
    ]
      .map(
        ([t, s, n, m, get]) =>
          `<section class="card"><h2>${t}</h2><p class="muted mt">${s}</p><div class="between mt"><b>${n} 题 · ${m} 分钟</b>${btn("开始考试", () => begin(get(), t, m), "primary")}</div></section>`,
      )
      .join("")}</div>` +
    examList()
  );
}
function askFinish() {
  const miss = run.ids.filter((id) => !run.values[id]?.trim()).length;
  popup(
    "确认交卷",
    `<p class="mb">${miss ? "还有 " + miss + " 题未作答，未答的可计分客观题按 0 分计算。" : "已全部填写，交卷后将显示成绩与解析。"}</p>${btn("继续作答", () => M.close(), "outline")} ${btn("确认交卷", finishExam, "primary")}`,
  );
}
async function finishExam() {
  if (!run?.exam) return;
  accrue();
  const rows = run.ids.map((k) => {
      let e = answerRow(byID[k], null, true);
      e.event_id = run.examIDs[k];
      return e;
    }),
    graded = rows.filter((e) => e.payload.correct !== null);
  const unit = run.ids.length === 27 ? 2 : 10;
  const data = {
    testId: run.testId,
    label: run.label,
    ids: run.ids,
    results: rows.map((e) => e.event_id),
    score: graded.filter((e) => e.payload.correct).length * unit,
    total: graded.length * unit,
  };
  const ex = record("exam", run.testId, data);
  ex.event_id = run.testId;
  await saveEvents(...rows, ex);
  localStorage.removeItem(scoped("test"));
  M.close();
  summaryData = data;
  run = null;
  view = "summary";
  render(true);
}
function summary() {
  const d = summaryData,
    a = answers.filter((e) => d.results.includes(e.event_id)),
    c = a.filter((e) => e.payload.correct !== null);
  return (
    back("课程目录", () => go("home")) +
    title(
      esc(d.label) + " · " + (d.total ? "考试成绩" : "练习小结"),
      d.total === 34
        ? "仅统计无争议客观题。6 分争议题与 60 分主观题另行核对。"
        : "按题目查看当时的答案与解析。",
    ) +
    stat([
      [
        d.total ? "客观题得分" : "客观题正确率",
        d.total ? d.score + " / " + d.total : pct(c),
      ],
      [
        "已作答",
        a.filter((e) => e.payload.answer).length + " / " + d.ids.length,
      ],
      ["答对", c.filter((e) => e.payload.correct).length],
      ["用时", secs(a.reduce((n, e) => n + e.payload.seconds, 0))],
    ]) +
    manualGrades(d, a) +
    '<div class="flex mt mb">' +
    btn(
      "重新练习本组",
      () => begin(d.ids.map((k) => byID[k]).filter(Boolean), d.label),
      "primary",
    ) +
    btn("错题本", () => go("wrong"), "outline") +
    '</div><div class="card">' +
    (a.length
      ? a.map(logRow).join("")
      : empty("本次未提交答案", "可重新练习本组。")) +
    "</div>"
  );
}

function logRow(e) {
  const p = e.payload,
    q = p.snap || byID[e.question_id];
  const label =
    p.correct === true
      ? "正确"
      : p.correct === false
        ? "错误"
        : p.self || (q.debate ? "争议题" : "待自评");
  return entry(
    "",
    '<span class="ell">' +
      esc(q.topic) +
      " · " +
      esc(q.type) +
      '　<span class="' +
      (p.correct === false ? "red" : "green") +
      '">' +
      esc(label) +
      "</span></span>",
    esc(dt(e.occurred_at)) +
      " · " +
      esc(p.mode) +
      " · " +
      secs(Number(p.seconds)),
    () => detail(e),
  );
}
function showHistory(id) {
  const a = stats[id].all.slice().reverse();
  popup(
    "本题历史",
    a.map(logRow).join("") || empty("暂无记录", "提交后可回看答案与解析。"),
  );
}
function detail(e) {
  const p = e.payload,
    q = p.snap || byID[e.question_id];
  popup(
    "历史解析",
    `<p class="muted">${esc(q.id)} · ${esc(dt(e.occurred_at))}</p><p><b>${esc(q.stem)}</b></p>
 ${q.opts ? q.opts.map((s, i) => "<p>" + letter(i) + "　" + esc(s) + "</p>").join("") : '<div class="pre panel mt">你的回答<br>' + esc(p.answer || "未作答") + "</div>"}
 ${solution(safeQuestion(q), p, true)}${byID[q.id] ? btn("再做一次", () => begin([byID[q.id]], q.topic), "primary mt") : ""}`,
  );
}
function safeQuestion(q) {
  const out = JSON.parse(JSON.stringify(q), (k, v) =>
    typeof v === "string" ? esc(v) : v,
  );
  out.refs = out.refs.filter((k) => Object.hasOwn(LAWS, k));
  return out;
}
function examList() {
  return (
    '<section class="card mt"><h3>历次考试</h3>' +
    (exams.length
      ? exams
          .slice()
          .reverse()
          .map((e) =>
            entry(
              "FileText",
              esc(e.payload.label) +
                "　" +
                Number(e.payload.score) +
                " / " +
                Number(e.payload.total),
              dt(e.occurred_at) + " · 客观题",
              () => {
                summaryData = e.payload;
                view = "summary";
                render(true);
              },
            ),
          )
          .join("")
      : '<p class="muted mt">交卷后在此保存成绩和解析。</p>') +
    "</section>"
  );
}
function review() {
  const fav = view === "fav",
    all = fav ? BANK.filter((q) => favorites.has(q.id)) : wrongs();
  const a = all
    .filter((q) => {
      const s = stats[q.id];
      return (
        matches(q) &&
        (!filt.count || s.miss >= parseInt(filt.count)) &&
        (!filt.state ||
          {
            待复习: !s.master,
            已到期: !s.master && s.due <= Date.now(),
            已掌握: s.master,
          }[filt.state])
      );
    })
    .sort((x, y) => stats[y.id].miss - stats[x.id].miss);
  const variants = U(a.map((q) => q.link))
    .map((k) => byID[k])
    .filter(Boolean);
  return (
    title(
      fav ? "我的收藏" : "错题本",
      fav
        ? "收藏的题目可随时重练。"
        : "答对后保留所有历史。答错后隔 1 天复习，连续答对后依次间隔 3、7、14 天，再答对标为已掌握。",
    ) +
    (!fav
      ? stat([
          ["错题总数", all.length],
          ["到期复习", due().length],
          ["重复出错", all.filter((q) => stats[q.id].miss > 1).length],
          ["已掌握", all.filter((q) => stats[q.id].master).length],
        ]) +
        '<p class="tagline">包含主观题自评“待巩固”。争议题不纳入错题。手动标为待复习会立即到期。</p>'
      : "") +
    '<div class="card mt">' +
    filters(
      all,
      fav
        ? ""
        : select("count", "错误次数", ["2 次以上", "3 次以上", "5 次以上"]) +
            select("state", "掌握状态", ["待复习", "已到期", "已掌握"]),
    ) +
    (a.length
      ? '<div class="flex mb">' +
        btn("重练 " + a.length + " 题", () => begin(a, "集中复习"), "primary") +
        btn("同考点强化", () => begin(variants, "同考点强化"), "soft") +
        "</div>" +
        a
          .map((q) => {
            let s = stats[q.id];
            return `<hr><div class="between"><b>${q.topic}</b><small>${s.master ? "已掌握" : s.miss ? "错 " + s.miss + " 次 · " + (s.due > Date.now() ? day(s.due) + " 复习" : "已到期") : q.type}</small></div><p class="mt">${q.type} · ${q.id}</p>
 <div class="flex mt">${btn("重做", () => begin([q], q.topic), "soft")}${btn("历史解析", () => showHistory(q.id), "outline")}${btn(q.source === "AI 模拟" ? "对应原题" : q.lesson ? "同考点练习" : "变式训练", () => begin([byID[q.link]], q.topic), "outline")}
 ${
   fav
     ? btn("取消收藏", () => toggleStar(q), "plain")
     : btn(
         s.master ? "恢复复习" : "标为掌握",
         async () => {
           await saveEvents(record("status", q.id, { on: !s.master }));
           render();
         },
         "plain",
       )
 }</div>`;
          })
          .join("")
      : empty(
          all.length ? "暂无匹配题目" : fav ? "还没有收藏" : "还没有错题",
          all.length
            ? "可调整筛选条件。"
            : fav
              ? "在题目右上角点星标即可收藏。"
              : "答错的题和自评待巩固的题会出现在这里。",
          fav ? "Star" : "BookMarked",
        )) +
    "</div>"
  );
}
function logs() {
  const a = chapters
    .flatMap((ch) =>
      U(BANK.filter((q) => q.ch === ch).map((q) => q.topic)).map((p) => ({
        ch,
        p,
      })),
    )
    .map(({ ch, p }) => {
      let q = BANK.filter((x) => x.ch === ch && x.topic === p),
        f = first.filter(
          (e) => e.payload.chapter === ch && e.payload.topic === p,
        ),
        all = scored.filter(
          (e) => e.payload.chapter === ch && e.payload.topic === p,
        );
      return {
        p,
        q,
        f,
        all,
        miss: q.reduce((s, x) => s + stats[x.id].miss, 0),
      };
    })
    .sort((a, b) => b.miss - a.miss);
  const weak = a.filter(
    (x) => x.miss && x.q.some((q) => stats[q.id].miss && !stats[q.id].master),
  );
  const l = answers.filter((e) => matches(byID[e.question_id])).reverse();
  const days = U(answers.map((e) => day(e.occurred_at))).reverse();
  let body = "";
  if (logtab === "概览")
    body =
      stat([
        ["完成题目", completed(BANK) + " / " + BANK.length],
        ["首次正确率", pct(first)],
        ["重复正确率", pct(again)],
        ["全部正确率", pct(scored)],
      ]) +
      '<p class="tagline">正确率只统计可判分客观题。每道题第一次提交计入首次，其余计入重复。模拟考未答客观题按错误计。</p>' +
      '<section class="card mt"><h3>薄弱考点</h3>' +
      (weak.length
        ? '<p class="muted mt">按未掌握考点的累计错误次数排序。强化练习优先选取对应变式。</p>' +
          weak
            .map((x) =>
              entry(
                "",
                x.p + " · 累计错 " + x.miss + " 次",
                "首答 " + pct(x.f) + "　全部 " + pct(x.all),
                () =>
                  begin(
                    U(
                      x.q
                        .filter((q) => stats[q.id].miss)
                        .map((q) => byID[q.link])
                        .concat(x.q),
                    ),
                    x.p + "强化",
                  ),
              ),
            )
            .join("")
        : empty(
            "暂无待强化考点",
            "根据实际错题和自评记录更新。",
            "ChartNoAxesColumn",
          )) +
      "</section>" +
      '<section class="card mt"><h3>章节与考点</h3>' +
      chapters
        .map((ch) => {
          let q = BANK.filter((x) => x.ch === ch);
          return (
            "<details open><summary>" +
            ch +
            "　" +
            completed(q) +
            " / " +
            q.length +
            "</summary>" +
            meter(q) +
            a
              .filter((x) => x.q[0].ch === ch)
              .map((x) =>
                entry(
                  "",
                  x.p,
                  "已完成 " +
                    completed(x.q) +
                    " / " +
                    x.q.length +
                    "　首次 " +
                    pct(x.f) +
                    "　全部 " +
                    pct(x.all) +
                    "（" +
                    x.all.length +
                    " 次）",
                  () => begin(sorted(x.q), x.p),
                ),
              )
              .join("") +
            "</details>"
          );
        })
        .join("") +
      "</section>";
  if (logtab === "历次答题")
    body =
      '<section class="card">' +
      filters(BANK) +
      (l.length
        ? l.map(logRow).join("")
        : empty("暂无答题记录", "每次提交的答案和解析会保存在这里。")) +
      "</section>";
  if (logtab === "每日学习")
    body =
      '<section class="card"><p class="muted mb">按北京时间统计每日作答次数、用时和客观题正确率。</p>' +
      (days
        .map((d) => {
          let a = answers.filter((e) => day(e.occurred_at) === d);
          return (
            "<details><summary>" +
            d +
            " · " +
            a.length +
            " 次 · " +
            secs(a.reduce((n, e) => n + e.payload.seconds, 0)) +
            " · " +
            pct(a.filter((e) => e.payload.correct !== null)) +
            "</summary>" +
            a.map(logRow).join("") +
            "</details>"
          );
        })
        .join("") || empty("暂无学习日", "提交练习即可开始记录。")) +
      "</section>";
  if (logtab === "考试成绩") body = examList();
  return (
    title("学习记录") +
    `<div class="flex mb">${["概览", "历次答题", "每日学习", "考试成绩"]
      .map((t) =>
        btn(
          t,
          () => {
            logtab = t;
            filt = {};
            render();
          },
          t === logtab ? "primary" : "outline",
        ),
      )
      .join("")}${btn("导出记录", exportLog, "end outline")}</div>` +
    body
  );
}
function exportLog() {
  let a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob(
      [
        JSON.stringify(
          events.map(({ owner, ...e }) => e),
          null,
          2,
        ),
      ],
      { type: "application/json" },
    ),
  );
  a.download = "law-" + day(Date.now()) + ".json";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
function account() {
  if (run?.exam) return toast("交卷后可切换账户");
  const local = guest();
  popup(
    "账户与同步",
    `<div class="stack"><div class="panel">${local ? "访客模式 · 本机保存" : esc(session.user.email)}<p class="muted" id="cloudStatus">${local ? "使用已有个人账户的邮箱和密码登录，同步法学学习记录。" : cloud}</p></div>
 ${!local ? `<small>上次成功同步　${localStorage.getItem(scoped("lastSync")) ? dt(Number(localStorage.getItem(scoped("lastSync")))) : "暂无"}</small>${btn("立即同步", sync, "primary")}${btn("退出账户", logout, "outline")}<small>退出后记录保留在本机原账户中，重新登录可继续同步。</small>` : ""}
 ${
   local || cloud === "请重新登录"
     ? `<form class="stack" id="signin"><label>邮箱<input class="block" name="email" required type="email" autocomplete="username"></label><label>密码<input class="block" name="password" required type="password" autocomplete="current-password"></label>
 ${local && events.length ? '<label><input type="checkbox" name="merge" checked> 将本机访客学习记录合并至此账户</label>' : ""}
 <button type="submit" class="primary">登录并同步</button><small id="error" role="alert" class="red"></small></form>`
     : ""
 }</div>`,
  );
  if ($("signin"))
    $("signin").onsubmit = async (e) => {
      e.preventDefault();
      const f = e.target,
        submit = f.querySelector("button");
      if (submit.disabled) return;
      submit.disabled = true;
      submit.textContent = "正在登录…";
      persist();
      try {
        await login(f.email.value.trim(), f.password.value, f.merge?.checked);
      } catch (err) {
        submit.disabled = false;
        submit.textContent = "登录并同步";
        f.password.value = "";
        f.querySelector("#error").textContent =
          err.message === "account"
            ? "请先退出原账户。"
            : ["400", "401"].includes(err.message)
              ? "邮箱或密码不正确，或账户尚未验证。"
              : "登录失败，请检查网络后再试。";
      }
    };
}
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  promptInstall = e;
});
function settings() {
  if (run?.exam) return toast("交卷后可调整设置");
  popup(
    "安装与更新",
    `<div class="stack"><div class="row"><img src="i192.png" width="54" style="border-radius:14px" alt=""><div><h3>法学研习室</h3><small>版本 1.2 · 第 1–44 页</small></div></div>
 <p>在手机浏览器中打开本站。安卓可在浏览器菜单中选择安装应用或添加到主屏幕。iPhone 和 iPad 可在 Safari 分享菜单中选择添加到主屏幕。</p>
 ${
   promptInstall
     ? btn(
         "安装应用",
         async () => {
           await promptInstall.prompt();
           promptInstall = null;
           M.close();
         },
         "primary",
       )
     : ""
 }
 <div class="panel" id="offline">${reg?.active ? "离线资源已就绪" : "首次加载完成后可离线使用"}。法条原文和账户同步需要联网。</div>
 ${btn(
   "检查版本更新",
   async () => {
     if (!reg) return ($("offline").textContent = "当前无法使用离线服务。");
     try {
       await reg.update();
       if (reg.waiting) return updateReady();
       $("offline").textContent = reg.installing
         ? "正在下载更新…"
         : "已是当前可用版本。";
     } catch {
       $("offline").textContent = "暂时无法检查，请联网再试。";
     }
   },
   "outline",
 )}
 ${btn(
   "刷新离线资源",
   async () => {
     const out = $("offline");
     try {
       if (!reg?.active || !navigator.onLine) throw Error();
       let k = (await caches.keys())
         .filter((x) => x.startsWith("law-studying:"))
         .sort()
         .at(-1);
       if (!k) throw Error();
       let cache = await caches.open(k);
       await cache.addAll(
         (await cache.keys()).map(
           (r) => new Request(r.url, { cache: "reload" }),
         ),
       );
       out.textContent = "离线资源已刷新，学习记录保留。";
     } catch {
       out.textContent = "刷新失败，保留原有缓存。";
     }
   },
   "outline",
 )}${btn("导出学习记录", exportLog, "soft")}<small>本地学习记录保存在此设备。共享设备请退出账户。清除网站数据前请先同步或导出。</small></div>`,
  );
}
function updateReady() {
  if (run?.exam) return;
  popup(
    "有新版本可用",
    '<p class="mb">更新将重新打开页面，保留答题记录。</p>' +
      btn("稍后", () => M.close(), "outline") +
      btn(
        "立即更新",
        () => {
          persist();
          navigator.serviceWorker.addEventListener(
            "controllerchange",
            () => location.reload(),
            { once: true },
          );
          reg.waiting?.postMessage("activate");
        },
        "primary",
      ),
  );
}
async function boot() {
  await openLog();
  events = await logTx();
  const test = read(scoped("test"));
  if (test) resume(test);
  else render();
  if ("serviceWorker" in navigator)
    navigator.serviceWorker
      .register("./sw.js", { scope: "./", updateViaCache: "none" })
      .then((r) => {
        reg = r;
        if (r.waiting) updateReady();
        r.addEventListener("updatefound", () => {
          let sw = r.installing;
          sw?.addEventListener("statechange", () => {
            if (sw.state === "installed" && r.waiting && r.active)
              updateReady();
          });
        });
      })
      .catch(() => toast("离线资源暂未就绪"));
  sync();
}
boot().catch((e) => {
  console.error(e);
  P.innerHTML = empty(
    "未能打开学习记录",
    "请允许本网站使用浏览器存储，然后重新加载。",
  );
});

function manualGrades(d, a) {
  if (![34, 40].includes(d.total) || !d.testId) return "";
  const scores =
    events
      .filter((e) => e.kind === "status" && e.question_id === d.testId)
      .at(-1)?.payload?.marks || {};
  const list = a.filter((e) => e.payload.snap?.model);
  const max = (q) => ({ 名词解释: 5, 简答题: 10, 论述题: 15 })[q.type];
  const sum = list.reduce((s, e) => s + Number(scores[e.question_id] || 0), 0);
  return `<section class="card mt"><h3>主观题自评　${Object.keys(scores).length ? sum + " / 60" : "待评"}</h3><p class="muted mt">参考合计 ${Number(d.score) + sum} / ${d.total === 34 ? "94（不含争议题）" : "100"}。仅供自查，非正式评分。</p>
 ${list
   .map((e) => {
     const q = e.payload.snap;
     return `<details><summary>${esc(q.topic)} · ${max(q)} 分</summary><div class="pre panel">你的答案　${esc(e.payload.answer || "未作答")}</div><p>答题框架　${esc(q.memo)}</p><div>${q.model.map((s) => "<p>" + esc(s) + "</p>").join("")}</div><label>自评分 <input type="number" min="0" max="${max(q)}" data-score="${esc(q.id)}" value="${esc(scores[q.id] ?? "")}" inputmode="numeric"></label></details>`;
   })
   .join("")}
 ${btn(
   "保存自评分",
   async () => {
     let marks = {};
     for (const el of document.querySelectorAll("[data-score]")) {
       if (!el.checkValidity()) {
         toast("分数须是题目满分范围内的整数");
         return;
       }
       if (el.value !== "") marks[el.dataset.score] = Number(el.value);
     }
     await saveEvents(record("status", d.testId, { marks }));
     render();
     toast("自评分已保存");
   },
   "soft mt",
 )}</section>`;
}
