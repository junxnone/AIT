// 页内 TOC（浮动、可开关、滚动高亮）+ 侧边栏行为，交互与 new_kg 一致：
// - TOC：h2~h6；宽屏（>=1300px）默认展开，窄屏收起；选择记在 localStorage；窄屏点击链接后自动收起
// - 宽屏：docsify 自带侧边栏的展开/收起状态会被记住
// - 窄屏（<=768px）：侧边栏变成右侧"目录"按钮弹出的面板；点文章 / 点空白处 / Esc 收起；与 TOC 互斥
(function () {
  var NARROW = 768, TOC_WIDE = 1300;
  var KEY_TOC = 'ait-toc-collapsed', KEY_SIDE = 'ait-side-closed';
  var body = document.body;
  var tocHeads = [], tocLinks = [];

  var store = {
    get: function (k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: function (k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  };
  var narrow = function () { return innerWidth <= NARROW; };

  function mk(id, text, title, fn) {
    var b = document.createElement('button');
    b.id = id; b.type = 'button'; b.className = 'float-btn';
    b.textContent = text; b.title = title; b.setAttribute('aria-label', title);
    b.addEventListener('click', fn);
    body.appendChild(b);
    return b;
  }

  function applyToc() {
    var s = store.get(KEY_TOC);
    body.classList.toggle('toc-collapsed', s === null ? innerWidth < TOC_WIDE : s === '1');
  }

  // 滚动高亮当前标题（桌面端滚动容器是 .content，移动端是 window，所以用捕获监听）
  function spy() {
    var cur = -1;
    tocHeads.forEach(function (h, i) { if (h.getBoundingClientRect().top < 90) cur = i; });
    tocLinks.forEach(function (a, i) { a.classList.toggle('active', i === cur); });
  }

  // 每次路由切换后根据正文标题重建 TOC；链接复用 docsify 标题锚点的 href，由 docsify 路由负责滚动
  function buildToc() {
    var old = document.querySelector('aside.toc-nav');
    if (old) old.remove();
    tocHeads = []; tocLinks = [];
    var heads = [].slice.call(document.querySelectorAll('.markdown-section h2, .markdown-section h3, .markdown-section h4, .markdown-section h5, .markdown-section h6'))
      .filter(function (h) { return h.querySelector('a.anchor'); });
    body.classList.toggle('toc-empty', !heads.length);
    if (!heads.length) return;

    var aside = document.createElement('aside');
    aside.className = 'toc-nav';
    var list = document.createElement('div');
    list.className = 'page_toc';
    heads.forEach(function (h) {
      var item = document.createElement('div');
      item.className = 'l' + h.tagName.slice(1);
      var link = document.createElement('a');
      link.href = h.querySelector('a.anchor').getAttribute('href');
      link.textContent = h.textContent.trim();
      link.title = link.textContent;
      item.appendChild(link);
      list.appendChild(item);
      tocHeads.push(h); tocLinks.push(link);
    });
    aside.appendChild(list);
    aside.addEventListener('click', function (e) {
      if (e.target.closest('a') && innerWidth < TOC_WIDE) body.classList.add('toc-collapsed');
    });
    body.appendChild(aside);
    spy();
  }

  function init() {
    // TOC 开关
    mk('toc-toggle', 'TOC', '显示/隐藏页内目录', function () {
      store.set(KEY_TOC, body.classList.contains('toc-collapsed') ? '0' : '1');
      applyToc();
      body.classList.remove('side-open');
    });
    applyToc();
    addEventListener('resize', function () {
      applyToc();
      if (!narrow()) body.classList.remove('side-open');
    });

    var tick = false;
    document.addEventListener('scroll', function () {
      if (tick) return;
      tick = true;
      requestAnimationFrame(function () { tick = false; spy(); });
    }, true);

    // 宽屏：记住 docsify 侧边栏的展开 / 收起（docsify 用 body.close 表示收起）
    var tg = document.querySelector('.sidebar-toggle');
    if (!narrow() && store.get(KEY_SIDE) === '1') body.classList.add('close');
    if (tg) tg.addEventListener('click', function () {
      setTimeout(function () {
        if (!narrow()) store.set(KEY_SIDE, body.classList.contains('close') ? '1' : '0');
      }, 0);
    });

    // 窄屏：右侧"目录"按钮弹出侧边栏
    mk('side-popup-toggle', '目录', '显示/隐藏课程目录', function () {
      body.classList.toggle('side-open');
      if (body.classList.contains('side-open')) {
        body.classList.add('toc-collapsed');
        var act = document.querySelector('.sidebar-nav li.active');
        if (act) act.scrollIntoView({ block: 'center' });
      }
    });
    document.addEventListener('click', function (e) {
      if (!body.classList.contains('side-open')) return;
      var a = e.target.closest('.sidebar-nav a');
      if (a) {
        // 叶子链接（打开文章 / 跳到标题）后收起；带子级的分组链接保持打开，方便继续展开
        if (!a.parentElement.querySelector(':scope > ul')) body.classList.remove('side-open');
        return;
      }
      if (!e.target.closest('.sidebar, #side-popup-toggle')) body.classList.remove('side-open');
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') body.classList.remove('side-open');
    });
  }

  window.$docsify = window.$docsify || {};
  window.$docsify.plugins = (window.$docsify.plugins || []).concat(function (hook) {
    hook.mounted(init);
    hook.doneEach(buildToc);
  });
})();
