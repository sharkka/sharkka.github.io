(function () {
  var COLUMNS = [
    { id: "qidian", name: "奇点x黎明" },
    { id: "lingdong", name: "凌洞谈" },
    { id: "xianwai", name: "法天象地弦外之音" },
    { id: "future", name: "未来之旅" }
  ];

  function pad(n) {
    return (n < 10 ? "0" : "") + n;
  }

  function now() {
    var d = new Date();
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()) +
      " " + pad(d.getHours()) + ":" + pad(d.getMinutes()) + ":" + pad(d.getSeconds());
  }

  function today() {
    return now().slice(0, 10);
  }

  function timeFromId(id) {
    if (!/^\d{8}-\d{6}$/.test(id || "")) return "";
    return id.slice(9, 11) + ":" + id.slice(11, 13) + ":" + id.slice(13, 15);
  }

  function normalizeStamp(value, id) {
    var stamp = String(value || "").trim().replace("T", " ");
    if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(stamp)) stamp += ":00";
    if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(stamp)) return stamp;
    if (/^\d{4}-\d{2}-\d{2}$/.test(stamp)) {
      return stamp + " " + (timeFromId(id) || "00:00:00");
    }
    return stamp;
  }

  function toInput(stamp) {
    var value = normalizeStamp(stamp);
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value + "T00:00:00";
    return value.replace(" ", "T");
  }

  function columnName(id) {
    for (var i = 0; i < COLUMNS.length; i++) {
      if (COLUMNS[i].id === id) return COLUMNS[i].name;
    }
    return "";
  }

  function isColumn(id) {
    return columnName(id) !== "";
  }

  function sort(list) {
    return list.slice().sort(function (a, b) {
      var ad = (a && a.date) || "";
      var bd = (b && b.date) || "";
      if (ad !== bd) return ad < bd ? 1 : -1;
      var ai = (a && a.id) || "";
      var bi = (b && b.id) || "";
      if (ai === bi) return 0;
      return ai < bi ? 1 : -1;
    });
  }

  function createId(list) {
    var d = new Date();
    var base = d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) +
      "-" + pad(d.getHours()) + pad(d.getMinutes()) + pad(d.getSeconds());
    var id = base;
    var n = 2;
    var taken = function (value) {
      return list.some(function (item) { return item && item.id === value; });
    };
    while (taken(id)) {
      id = base + "-" + n;
      n += 1;
    }
    return id;
  }

  function validate(draft) {
    if (!draft || !isColumn(draft.column)) return "请选择专栏";
    if (!draft.title) return "请填写标题";
    if (draft.title.length > 120) return "标题请控制在 120 字以内";
    if (!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(draft.date || "")) return "时间格式应为 YYYY-MM-DD HH:MM:SS";
    if (!draft.body || !String(draft.body).trim()) return "请填写正文";
    return "";
  }

  function upsert(list, draft) {
    var next = list.filter(function (item) { return item && item.id !== draft.id; });
    next.push(draft);
    return sort(next);
  }

  function remove(list, id) {
    return list.filter(function (item) { return item && item.id !== id; });
  }

  function mergeLists(primary, extra) {
    var map = {};
    var order = [];
    function add(item) {
      if (!item || typeof item.id !== "string" || !item.id || map[item.id]) return;
      map[item.id] = item;
      order.push(item.id);
    }
    (primary || []).forEach(add);
    (extra || []).forEach(add);
    return order.map(function (id) { return map[id]; });
  }

  function missingIds(before, after, allowRemove) {
    var have = {};
    (after || []).forEach(function (item) {
      if (item && item.id) have[item.id] = true;
    });
    var missing = [];
    (before || []).forEach(function (item) {
      if (!item || !item.id || item.id === allowRemove || have[item.id]) return;
      missing.push(item.id);
    });
    return missing;
  }

  function visible(item, columnId) {
    return item && item.column === columnId && typeof item.id === "string" && item.id &&
      typeof item.title === "string" && item.title;
  }

  function embeddedArticles() {
    return Array.isArray(window.ARTICLES) ? window.ARTICLES : null;
  }

  function load(root) {
    if (location.protocol === "file:") {
      var embedded = embeddedArticles();
      if (embedded) return Promise.resolve(embedded);
      return Promise.reject(new Error("文章数据没有读到"));
    }
    return fetch((root || "") + "data/articles.json", { cache: "no-store" }).then(function (res) {
      if (!res.ok) throw new Error("文章数据没有读到");
      return res.json();
    }).then(function (data) {
      if (!Array.isArray(data)) throw new Error("articles.json 应该是一个数组");
      return data;
    });
  }

  function appendEntry(listEl, root, item) {
    var li = document.createElement("li");
    var link = document.createElement("a");
    link.href = (root || "") + "post.html?id=" + encodeURIComponent(item.id);
    var time = document.createElement("time");
    var stamp = normalizeStamp(item.date, item.id);
    time.dateTime = stamp.replace(" ", "T");
    time.textContent = stamp;
    var title = document.createElement("span");
    title.className = "entry-title";
    title.textContent = item.title;
    link.appendChild(title);
    link.appendChild(time);
    li.appendChild(link);
    listEl.appendChild(li);
  }

  function renderColumn(root, columnId, listEl, emptyEl, loadingEl) {
    return load(root).then(function (articles) {
      var rows = sort(articles).filter(function (item) { return visible(item, columnId); });
      listEl.replaceChildren();
      rows.forEach(function (item) { appendEntry(listEl, root, item); });
      loadingEl.hidden = true;
      listEl.hidden = rows.length === 0;
      emptyEl.hidden = rows.length !== 0;
    }).catch(function () {
      loadingEl.hidden = true;
      listEl.hidden = true;
      emptyEl.hidden = false;
      emptyEl.textContent = "文章列表暂时没有读到。";
    });
  }

  function renderHome(root) {
    var lists = document.querySelectorAll("[data-home-column]");
    return load(root).then(function (articles) {
      lists.forEach(function (listEl) {
        var columnId = listEl.getAttribute("data-home-column");
        var rows = sort(articles).filter(function (item) { return visible(item, columnId); });
        listEl.replaceChildren();
        rows.forEach(function (item) { appendEntry(listEl, root, item); });
        listEl.hidden = rows.length === 0;
      });
    }).catch(function () {
      lists.forEach(function (listEl) { listEl.hidden = true; });
    });
  }

  function renderPost(root) {
    var loadingEl = document.getElementById("loading");
    var articleEl = document.getElementById("article");
    var missingEl = document.getElementById("missing");
    var params = new URLSearchParams(location.search);
    var id = params.get("id");
    if (!id) {
      loadingEl.hidden = true;
      missingEl.hidden = false;
      return Promise.resolve();
    }
    return load(root).then(function (articles) {
      var found = null;
      for (var i = 0; i < articles.length; i++) {
        if (articles[i] && articles[i].id === id) {
          found = articles[i];
          break;
        }
      }
      loadingEl.hidden = true;
      if (!found || typeof found.title !== "string") {
        missingEl.hidden = false;
        return;
      }
      document.body.setAttribute("data-column", found.column || "");
      if (window.Site) window.Site.markCurrent();
      document.getElementById("post-title").textContent = found.title;
      var stamp = normalizeStamp(found.date, found.id);
      document.getElementById("post-date").textContent = stamp;
      document.getElementById("post-date").dateTime = stamp.replace(" ", "T");
      document.getElementById("post-body").textContent = found.body || "";
      var columnLink = document.getElementById("column-link");
      var name = columnName(found.column);
      if (name) {
        var columnSep = document.getElementById("column-sep");
        if (columnSep) columnSep.hidden = false;
        columnLink.href = (root || "") + "column/" + found.column + ".html";
        columnLink.textContent = name;
      }
      document.title = found.title;
      articleEl.hidden = false;
    }).catch(function () {
      loadingEl.hidden = true;
      missingEl.hidden = false;
      missingEl.textContent = "文章暂时没有读到。";
    });
  }

  window.ArticleStore = {
    columns: COLUMNS,
    today: today,
    now: now,
    normalizeStamp: normalizeStamp,
    toInput: toInput,
    columnName: columnName,
    isColumn: isColumn,
    sort: sort,
    createId: createId,
    validate: validate,
    upsert: upsert,
    remove: remove,
    mergeLists: mergeLists,
    missingIds: missingIds,
    load: load,
    renderColumn: renderColumn,
    renderHome: renderHome,
    renderPost: renderPost
  };
})();
