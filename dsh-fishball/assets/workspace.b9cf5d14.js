// Fictional, offline frames. The tour owns the camera and the two state attributes.
function mountWorkspace(element, english) {
  const t = (zh, en) => english ? en : zh;
  // Four everyday projects, told apart by the four colours Fishball offers for project icons.
  const projects = {
    app: { name: t('Fishball 应用开发', 'Fishball app development'), mark: 'phone' },
    areel: { name: t('AREEL 工作日程', 'AREEL work schedule'), mark: 'calendar' },
    life: { name: t('个人生活', 'Personal life'), mark: 'home' },
    game: { name: t('Big Fat Fish 游戏开发', 'Big Fat Fish game development'), mark: 'game' }
  };
  const project = projects.app.name;
  const settings = t('设置页改版', 'Settings redesign');
  const crash = t('修复启动闪退', 'Fix the launch crash');
  const task = t('加快应用启动', 'Speed up app launch');
  const front = t('界面', 'Interface');
  const back = t('后端', 'Back end');
  const title = t('任务板', 'Task board');
  const paths = {
    sliders: "M4 8h10m4 0h2M4 16h2m4 0h10M18 8a2 2 0 1 1-4 0 2 2 0 1 1 4 0ZM10 16a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z", lock: "M6 11h12v9H6ZM8.5 11V8a3.5 3.5 0 0 1 7 0v3",
    plugin: "M4 8h5V5a3 3 0 1 1 6 0v3h5v5h-3a3 3 0 0 0 0 6h-3v3H6v-5a3 3 0 1 1-2-5Z",
    clock: "M12 2a10 10 0 1 1-10 10A10 10 0 0 1 12 2M12 6v6l4 2",
    refresh: "M21 10a9 9 0 1 0-1 7M21 4v6h-6",
    pane: 'M5 4h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V6q0-2 2-2ZM9 4v16',
    restore: 'M3 4h18v5H3ZM5 9v11h14V9M12 17v-5m-2.5 2.5L12 12l2.5 2.5',
    right: 'M9 6l6 6-6 6', left: 'M15 6l-6 6 6 6', down: 'M6 9l6 6 6-6',
    add: 'M12 4v16M4 12h16', close: 'M6 6l12 12M18 6 6 18', more: 'M5 12h.4m6.4 0h.4m6.4 0h.4',
    phone: 'M7 2.5h10v19H7ZM10.5 18.5h3', calendar: 'M4 5.5h16V20H4ZM4 10h16M8.5 3v4m7-4v4M8 14.5h3',
    home: 'M3 11.5 12 4l9 7.5M6 9.5V20h12V9.5M10 20v-6h4v6', game: 'M7.5 7.5h9q4 0 4.8 6.5.5 4.5-2 4.5-1.3 0-3.3-3h-8q-2 3-3.3 3-2.5 0-2-4.5.8-6.5 4.8-6.5ZM8 10v4m-2-2h4M15 12h.4m2 0h.4',
    code: 'M8 7l-5 5 5 5m8-10 5 5-5 5M13.5 5l-3 14',
    folder: 'M3 6q0-1 1-1h6l2 3h8q1 0 1 1v10H3ZM3 10h18',
    gear: 'M10 2h4l1 3 3 1 2 .2 2 4-2.2 2 1.5 4-3 3-3.3-1-1 3h-4l-1-3-3.3 1-3-3 1.5-4-2.2-2 2-4 2-.2 3-1ZM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0Z',
    list: 'M3 6l2 2 4-5M3 14l2 2 4-5M12 6h9m-9 8h9M4 21h17',
    copy: 'M8 8h12v13H8ZM4 16V3h11',
    send: 'M12 20V4M5 11l7-7 7 7', next: 'M12 4v16m-6-6 6 6 6-6', tick: 'M4 12l5 5L20 6',
    flow: 'M8 3h8v5H8ZM3 16h7v5H3Zm11 0h7v5h-7ZM12 8v4M6.5 16v-4h11v4',
    talk: 'M4 4h16q2 0 2 2v9q0 2-2 2H9l-6 4V6q0-2 1-2ZM8 9h9m-9 4h5',
  };
  const icon = name => `<svg class="w-icon" viewBox="0 0 24 24"><path d="${paths[name]}"/></svg>`;
  const fish = `<svg class="w-fish" viewBox="0 0 24 24"><path fill="currentColor" d="M7.4 16.6V9.9l3.9-4.3h7.1v7.1l-4.3 3.9ZM7.4 16.6l-4.8 4.8h4.8Z"/><path fill="#ec0a6e" d="M14.6 7.4h2v2h-2Z"/></svg>`;
  const row = (kind, content) => `<div class="w-row w-${kind}">${content}</div>`;
  const fill = '<span class="w-space"></span>';
  const dot = '<span class="w-dot"></span>';
  const tile = (key, mark = projects[key].mark) => `<span class="w-seat" data-project="${key}">${icon(mark)}</span>`;
  const seat = tile('app');
  const focus = (name, body) => `<div data-focus="${name}">${body}</div>`;
  const swap = (first, last) => `<span class="w-swap"><span>${first}</span><span>${last}</span></span>`;
  // Open and folded, as real elements: snapshot.js does not see generated content.
  const twist = '<svg class="w-twist open" viewBox="0 0 10 10"><path d="M1 2h8L5 8Z"/></svg><svg class="w-twist" viewBox="0 0 10 10"><path d="M2 1l6 4-6 4Z"/></svg>';
  const session = (kind, mark, label, time) => row('session w-' + kind, `${kind === 'show' ? twist : ''}${mark}<span class="w-name">${label}</span><small>${time}</small>${kind === 'main' ? icon('add') : ''}`);
  const sidebar = `
    <div class="w-side">
      ${row('logo', fish + '<b>FISHBALL<small>DSH</small></b>' + fill + icon('pane'))}
      ${row("item", icon("plugin") + t("插件", "Plugins"))}
      ${row("group", "DSH " + t("目标", "targets"))}
      ${row('target', icon('right') + dot + t('工作室', 'Studio') + fill + `<small>${t('已连接', 'Connected')}</small>`)}
      ${row('settings', icon('gear') + t('设置', 'Settings'))}
    </div>`;
  // The main session heads the tree. Its name is the same in both languages.
  const tree = focus('projects', `
      ${session('main', `<span class="w-seat">${fish}</span>`, 'Everything', '10:08')}
      ${session('show', seat, project, '10:12')}
      ${session('sub', tile('app', 'sliders'), settings, '09:36')}
      ${['areel', 'life', 'game'].map((key, i) => session('other', tile(key), projects[key].name, ['09:20', '08:45', t('昨天', 'Yesterday')][i])).join('')}
      ${row('session w-other w-create', icon('add') + t('新建项目', 'New Project'))}`);
  const heading = row('heading', icon('sliders') + icon('gear') + icon('list') + fill + icon('more'));
  const request = t("Fishball 应用一打开就闪退，帮我修好。", "The Fishball app crashes on launch. Please fix it.");
  const running = t("正在排查启动闪退", "Tracing the launch crash");
  const start = `<div class="w-prompt">${request}</div><div class="w-reply">${fish}<div><b>Fishball</b><p>${t("已启动 DSH 会话「修复启动闪退」。它会先复现问题，修好后再跑一遍测试。", "I started a DSH session, Fix the launch crash. It will reproduce the problem, fix it and run the tests.")}</p>${row("meta",dot + running)}</div></div>`;
  const chat = focus('chat', `
    <div class="first-chat">${start}</div>
    <div class="w-prompt">${t('应用打开要等好几秒，帮我提提速。', 'The app takes seconds to open. Make it faster.')}</div>
    <div class="w-reply">${fish}<div>
      <b>Fishball</b>
      <div>${t('先定好接口，再让两个会话同时动手：', 'I’ll settle the API first, then start two sessions in parallel:')}</div>
      <div class="w-lines">${row('line', icon('phone') + `<b>${front}</b>` + t('先显示画面，再补内容。', 'Show the screen first, then fill it in.'))}
      ${row('line', icon('code') + `<b>${back}</b>` + t('把三次请求合成一次。', 'Merge three requests into one.'))}</div>
      ${t('最后一起测试，交给你复核。', 'Then I’ll test both together and ask you to review.')}
      ${row('meta', icon('copy') + '10:08')}
    </div></div>`);

  // TaskFlow is vertical. Only a stage's own steps sit side by side.
  const states = { running: t('进行中', 'In progress'), done: t('已完成', 'Done'),
    pending: t('待开始', 'Pending'), review: t('待复核', 'Awaiting review') };
  const badge = state => `<span class="w-badge w-${state}">${state === 'done' ? icon('tick') : ''}${states[state]}</span>`;
  const step = (name, before, after, work) => `<div class="w-node"><b>${name}</b>
    ${swap(badge(before), badge(after))}${work ? row('worker', icon('talk') + work) : ''}</div>`;
  const tab = row('tab', row('active', icon('list') + title + icon('close')) + fill + icon('add') + icon('pane'));
  const arrow = row('arrow', icon('next'));
  const path = (...names) => row('task', icon('left') + fish + names.map(name => `<i>/</i><span>${name}</span>`).join(''));
  const board = focus('board', `
    ${path(project, task)}
    ${row('flow', badge('running') + icon('flow') + t('开发流程', 'Development'))}
    <div class="w-stage w-start">${step(t('定好接口', 'Settle the API'), 'running', 'done')}</div>
    ${arrow}
    <div class="w-stage w-split"><b>${t('并行', 'Parallel')}</b>
      ${row('pair', step(front, 'pending', 'running', t('启动画面', 'Launch screen')) + step(back, 'pending', 'running', t('合并请求', 'Merge requests')))}
    </div>${arrow}
    ${step(t('一起测试', 'Test them together'), 'pending', 'pending')}
    ${arrow}${row('end', badge('review'))}`);

  // Two versions of an app icon, as the picture a question can carry.
  const appIcon = shape => `<svg class="w-choice" viewBox="0 0 64 64"><path fill="#ec0a6e" d="${shape}"/><path fill="#fff" d="M20 43V25L31 13H51V33L39 43ZM20 43 11 52H20Z"/><path fill="#ec0a6e" d="M41 19H46V24H41Z"/></svg>`;
  const versions = appIcon("M14 2H50Q62 2 62 14V50Q62 62 50 62H14Q2 62 2 50V14Q2 2 14 2Z") + appIcon("M32 2A30 30 0 1 1 32 62A30 30 0 1 1 32 2Z");
  // The change a session is working on: one line out, one line in.
  const change = `<div class="w-change"><div>${icon("code")}${t("启动时读取设置", "Read settings on launch")}</div>
    <code class="gone">- theme = settings.theme</code><code class="new">+ theme = settings?.theme ?? "light"</code></div>`;
  const blank = `<small>${t('发消息或创建任务, / 调用指令, @ 文件或对话', 'Message or run a task, / commands, @ files or sessions')}</small>`;
  const composer = draft => `<div class="w-compose">${draft}
    ${row('tools', icon('add') + fill + `<span>${icon('send')}</span>`)}</div>`;
  const prompt = text => `<div class="w-prompt">${text}</div>`;
  const reply = text => row("reply", fish + `<div>${text}</div>`);
  const report = t("启动从 4 秒缩短到 1 秒，测试全部通过。未发布。", "Launch is down from 4 seconds to 1. All tests pass. Not released.");
  const boardViews = [
    focus("finish", `
      ${path(project, settings)}
      ${row("item w-project",tile("app", "sliders") + `<b>${settings}</b><span class="w-pill">${t("空闲", "Idle")}</span>` + fill + `<span class="w-archive">${t("归档项目", "Archive project")}</span>` + icon("down"))}
      ${row("item w-finished",`<span class="w-check">${icon("tick")}</span>` + t("完成新版设置页", "Finish the new settings page") + fill + `<span class="w-pill w-done">${states.done}</span>`)}`),
    focus("archive", `
      ${path(project, settings)}
      <div class="w-archived">${t("此项目已归档。", "This project is archived.")}
        ${row("restore", `<small>${t("给恢复会话的可选指示", "Optional instruction for the resumed session")}</small>` + icon("restore"))}</div>
      ${row("item w-project",tile("app", "sliders") + `<b>${settings}</b><span class="w-pill">${t("已归档", "Archived")}</span>`)}`),
    focus("models", `
      ${path(project)}
      <div class="w-node"><b>${task}</b>${badge("running")}
        ${row("worker",icon("talk") + t("规划与实现", "Plan and build"))}
        <div class="w-report"><b>${t("最新报告", "Latest report")}</b>${report}</div>
      </div>`)
  ].join("");
  const work = focus("work", `
    ${row("sessionbar",icon("talk") + task + fill + icon("more"))}
    ${prompt(t("先规划，再动手。旧版本也要能用。", "Plan first, then build. Older versions must keep working."))}
    ${reply(t("DSH 问缓存放在本地还是服务器。我按计划答复：放在本地。", "DSH asked whether to cache locally or on the server. I said locally, as planned."))}
    ${reply(t("DSH 请求运行测试。测试不改动任何数据，我已允许。", "DSH asked to run the tests. They change no data, so I allowed it."))}
    ${reply(report + t("发布新版本还需要你批准。", " Releasing it still needs your approval."))}
    ${composer(blank)}`);
  // The deck's markup is client.asks-card.js; deck.css and deckLayout come from the same source.
  const behind = [
    ["approval", t("审批", "Approval"), t("Fishball 应用：发布新版本？", "Fishball app: release the update?")],
    ["review", t("复核", "Review"), t("Big Fat Fish：第 3 关可以试玩了", "Big Fat Fish: level 3 is ready to playtest")],
    ["notice", t("通知", "Notice"), t("AREEL：周会改到周四上午", "AREEL: the weekly meeting is now on Thursday")],
    ["ask", t("问题", "Question"), t("个人生活：牙医约周三还是周五？", "Personal life: dentist on Wednesday or Friday?")]
  ];
  const deckTab = (tag, title) => `<div class="fb-deck-tab"><span class="fb-deck-tag">${tag}</span><span class="fb-deck-title">${title}</span></div>`;
  const question = t("应用图标用哪一版，圆角方块还是圆形？", "Which app icon should we use, the rounded square or the circle?");
  const option = label => `<div class="fb-deck-opt-seat"><div class="fb-deck-option"><span class="fb-deck-mark"></span><span class="fb-deck-opt-body"><b>${label}</b></span></div></div>`;
  // The real frame runs on under DSH's composer, so the composer sits inside the front card's border.
  const cards = focus("cards", `
    ${prompt(t("这周先忙哪件？", "What should I focus on this week?"))}
    ${reply(t("先发应用更新，周五再试玩关卡。", "Ship the app update first. Playtest the level on Friday."))}
    <div class="w-deck fb-deck-seat"><div class="fb-deck-stack">
      ${behind.map(([kind, tag, title], i) => `<div class="fb-deck-layer fb-deck-back" data-fishball-deck-kind="${kind}" data-fishball-deck-depth="${i + 1}">${deckTab(tag, title)}<div class="fb-deck-body"></div></div>`).reverse().join("")}
      <div class="fb-deck-layer fb-deck-front" data-fishball-deck-kind="ask" data-fishball-deck-side="left">${deckTab(t("问题", "Question"), question)}
        <div class="fb-deck-body">
          <div class="fb-deck-message"><div class="fb-deck-meta"><div class="fb-deck-chips"><span class="fb-deck-chip fb-deck-project">${t("项目 ", "Project ") + project}</span></div><span class="fb-deck-time">10:32</span></div><div class="fb-deck-context w-choices">${versions}</div></div>
          <div class="fb-deck-answer">
            <div class="fb-deck-q-line"><div class="fb-deck-q-text">${question}</div><span class="fb-deck-q-hint">1/2</span></div>
            <div class="fb-deck-options">${[t("圆角方块", "Rounded square"), t("圆形", "Circle")].map(option).join("")}</div>
            <div class="fb-deck-foot"><span class="fb-deck-ghost-btn">${t("跳过", "Skip")}</span></div>
          </div>${composer(blank)}
        </div>
      </div>
    </div></div>`);
  const host = `
    <div class="dsh-nav">
      ${row("mark", `<img src="../assets/dsh-mark.9282bee6.png" alt="DeepSeek Harness">` + fill + icon("pane"))}
      ${row("new", icon("add") + t("新建会话", "New Session"))}
      ${row("open", fish + "Fishball")}
      ${row("item", icon("plugin") + t("插件", "Plugins"))}
      ${row("item", icon("clock") + t("自动化任务", "Automation tasks"))}
      ${row("item", icon("more") + t("更多", "More"))}
      ${row("group", t("工作区", "Workspaces") + fill + icon("folder") + icon("add"))}
      ${row("item", icon("folder") + t("默认工作区", "Default workspace"))}
      ${row("source", dot + crash + fill + fish)}
      ${row("item", dot + t("重画设置页", "Restyle settings") + fill + `<small>${t("9分钟", "9m")}</small>`)}
      ${row("item", icon("folder") + t("未分组", "Ungrouped"))}
      ${row("item", dot + t("关卡试玩记录", "Playtest notes") + fill + `<small>${t("1小时", "1h")}</small>`)}
      ${row("settings", icon("more") + t("更多", "More"))}
    </div>
    ${row("hostbar", fish + "Fishball" + `<small>${dot} ${t("运行中", "running")}</small>` + fill + icon("refresh") + t("刷新", "Refresh"))}`;
  const sessionTabs = row("tabs", `<b>${t("对话", "Chat")}</b>${t("轨迹", "Trajectory")}`);
  const worker = focus("session", `
    ${row("sessionbar", crash + `<small>${t("由 Fishball 管理", "Managed by Fishball")}</small>` + fill + `<small>${t("收回", "Take back")}</small>`)}${sessionTabs}
    <div class="w-sheet-body"><div class="w-prompt">${request}</div>
      ${row("answer", icon("code") + t("已复现：首次打开时还没有设置。", "Reproduced: there are no settings on first launch."))}
      ${change}<div class="outcome">${row("answer",dot + t("已修好，12 项测试全部通过。", "Fixed. All 12 tests pass."))}</div>
    </div>`);
  const requests = [
    ["app", t("允许运行测试？", "Allow the tests to run?")],
    ["areel", t("周会改到周四？", "Move the weekly to Thursday?")],
    ["game", t("第 3 关太难了吗？", "Is level 3 too hard?")],
    ["life", t("牙医约哪天？", "Which day for the dentist?")],
    ["app", t("先修闪退吗？", "Fix the crash first?")],
    ["game", t("现在试玩新关卡？", "Playtest the new level now?")],
    ["areel", t("这份日程可以吗？", "Is this schedule OK?")],
    ["life", t("买菜清单齐了吗？", "Is the grocery list done?")],
    ["app", t("按钮放左边还是右边？", "Button left or right?")],
    ["game", t("主角换个颜色？", "A new colour for the hero?")],
    ["areel", t("订哪间会议室？", "Which meeting room?")],
    ["life", t("快递改天再送？", "Deliver the parcel later?")],
    ["game", t("音效用哪一版？", "Which sound effect?")],
    ["app", t("现在发布新版本？", "Release the update now?")]
  ];
  const scatter = [[-8,3,-8],[26,-6,6],[68,2,-7],[4,22,6],[46,12,-6],[78,32,9],[-13,46,-9],[17,39,4],[58,53,-5],[3,72,-6],[35,79,8],[71,83,-7],[49,32,7],[27,58,-3]];
  const problem = focus("problem", scatter.map(([x,y,r],i)=>{
    const [key,ask] = requests[i % requests.length];
    return `<div class="rush" style="left:${x}%;top:${y}%;--tilt:${r}deg;--i:${i}">${row("meta",tile(key) + `<span class="w-name">${projects[key].name}</span>` + `09:${String(i).padStart(2,"0")}`)}<b>${ask}</b></div>`;
  }).join(""));
  const agent = `<svg class="guest-agent" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7">
    <rect x="3" y="6" width="18" height="15" rx="5"/><path d="M12 2v4M8 11v4m8-4v4"/></svg>`;
  // One neutral agent, four ordinary matters. Nothing goes wrong until the topics start taking turns.
  const line = (key, who, text, note = "") => `<div class="topic ${who}" data-project="${key}"><small>${projects[key]?.name || "?"}</small><div>${text}</div>${note}</div>`;
  const tangle = focus("tangle", `
    ${row("sessionbar", agent + t("会话 12", "Chat 12") + fill + icon("more"))}
    ${line("app", "mine", t("应用一打开就闪退。", "The app crashes on launch."))}
    ${line("app", "theirs", t("设置为空引起的，正在修。", "Empty settings cause it. Fixing that now."))}
    ${line("areel", "mine", t("周会几点开？", "When is the weekly meeting?"))}
    ${line("areel", "theirs", t("周四上午 10 点。", "Thursday at 10."))}
    ${line("life", "mine", t("帮我约周五下午看牙医。", "Book the dentist for Friday afternoon."))}
    ${line("game", "mine", t("第 3 关太难了。", "Level 3 is too hard."))}
    ${line("life", "mine", t("约下午 3 点吧。", "Make it 3 o’clock."))}
    ${line("areel", "theirs astray", t("好，周会改到下午 3 点。", "OK, the weekly meeting is now at 3."), `<em data-project="life">${icon("close")}${t("说的是牙医", "That was the dentist")}</em>`)}
    ${line("lost", "mine", t("等等，刚才说到哪件事了？", "Wait, which one were we on?"))}`);
  // A sealed window: every feature is built in, and the socket the tool needs does not exist.
  const closed = [["talk", t("聊天", "Chat")], ["clock", t("提醒", "Reminders")], ["folder", t("文件", "Files")]];
  const extend = focus("extend", `
    <div class="sealed">${row("sessionbar", agent + t("个人智能体", "Personal agent") + fill + icon("more"))}
      <strong>${t("内置功能", "Built-in features")}</strong>
      ${closed.map(([mark, name]) => row("built", icon(mark) + name + fill + icon("lock"))).join("")}
      <span class="no-way">${icon("close")}</span><small>${t("没有可接入的接口", "No connection for other tools")}</small></div>
    <div class="own-tool"><svg viewBox="0 0 64 56"><path d="M64 28H44"/><path class="plug" d="M44 6v44H32Q18 50 18 36V20Q18 6 32 6Z"/><path d="M18 18H4m14 20H4"/></svg>
      <div>${icon("code")}<b>${t("代码检查工具", "Code checker")}</b><small>${t("你自己的工具", "Your own tool")}</small></div></div>`);
  const usage = row("usage", icon("clock") + t("6 轮 27 步 · 45 tok/s", "6 turns 27 steps · 45 tok/s") + "　936K tok · " + t("缓存命中 96%", "Cache hit 96%") + "　◔ 4%");
  const inner = sidebar + tree + heading + sessionTabs + chat + tab + board + boardViews + work + cards + composer(blank) + usage;
  element.insertAdjacentHTML("beforeend", host + `<div class="w-inner">${inner}</div>` + worker + problem + tangle + extend);
}

// Two tabs share a row only where two readable tabs fit: stackGeometry in client.asks-model.js, for the two canvas widths used here.
function layoutDecks(root) {
  const narrow = matchMedia("(max-width: 700px)").matches;
  const { maxBack, side, ...rest } = deckLayout;
  const { inset, stagger } = narrow ? rest.narrow : rest.wide;
  const step = narrow ? rest.step : rest.step / 2, most = narrow ? maxBack.single : maxBack.pair;
  for (const seat of root.querySelectorAll(".fb-deck-seat")) {
    const stack = seat.firstElementChild;
    seat.toggleAttribute("data-fishball-deck-narrow", narrow);
    stack.toggleAttribute("data-fishball-deck-pair", !narrow);
    stack.style.paddingTop = `${most * step}px`;
    for (const layer of stack.querySelectorAll(".fb-deck-back")) {
      const depth = Number(layer.dataset.fishballDeckDepth);
      layer.hidden = depth > most;
      layer.dataset.fishballDeckSide = !narrow && depth % 2 ? side.right : side.left;
      layer.style.cssText = `--fb-d:${depth};--fb-stagger:${stagger}px;top:${(most - depth) * step}px;left:${depth * inset}px;right:${depth * inset}px`;
    }
  }
}
