(function () {
  var COLUMNS = [
    { id: "qidian", name: "奇点x黎明", intro: "当程序员遇见AI" },
    { id: "lingdong", name: "凌洞谈", intro: "针对当前的社会问题的个人看法" },
    { id: "xianwai", name: "法天象地弦外之音", intro: "比较简短的文字，探讨问题的本质" },
    { id: "future", name: "未来之旅", intro: "个人的一些遐想" }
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
    if (!plainText(draft.body).trim()) return "请填写正文";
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

  function fontColor(value) {
    return /^#[0-9a-fA-F]{6}$/.test(value || "") ? value : "";
  }

  function fontSize(value) {
    var sizes = ["14px", "16px", "18px", "20px", "24px", "28px"];
    var size = String(value || "");
    for (var i = 0; i < sizes.length; i++) {
      if (sizes[i] === size) return size;
    }
    return "";
  }

  function applyFont(el, item) {
    if (!el) return;
    el.style.color = fontColor(item && item.color);
    el.style.fontSize = fontSize(item && item.fontSize);
  }

  function escapeText(value) {
    return String(value).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  function isRich(body) {
    return typeof body === "string" &&
      body.indexOf('<div data-rich="1">') === 0 &&
      body.slice(-6) === "</div>";
  }

  function appendPlain(el, text) {
    var parts = String(text).split("\n");
    for (var i = 0; i < parts.length; i++) {
      if (i > 0) el.appendChild(document.createElement("br"));
      if (parts[i]) el.appendChild(document.createTextNode(parts[i]));
    }
  }

  function appendSafe(parent, source) {
    for (var i = 0; i < source.childNodes.length; i++) {
      var node = source.childNodes[i];
      if (node.nodeType === 3) {
        parent.appendChild(document.createTextNode(node.nodeValue));
        continue;
      }
      if (node.nodeType !== 1) continue;
      if (node.nodeName === "BR") {
        parent.appendChild(document.createElement("br"));
        continue;
      }
      if (node.nodeName === "SPAN") {
        var color = fontColor(node.getAttribute("data-color"));
        var size = fontSize(node.getAttribute("data-size"));
        if (!color && !size) {
          if (!appendSafe(parent, node)) return false;
          continue;
        }
        var span = document.createElement("span");
        if (color) {
          span.setAttribute("data-color", color);
          span.style.color = color;
        }
        if (size) {
          span.setAttribute("data-size", size);
          span.style.fontSize = size;
        }
        if (!appendSafe(span, node)) return false;
        parent.appendChild(span);
        continue;
      }
      return false;
    }
    return true;
  }

  function fillBody(el, stored) {
    if (!el) return;
    el.replaceChildren();
    el.style.color = "";
    el.style.fontSize = "";
    if (!stored) return;
    if (!isRich(stored)) {
      appendPlain(el, stored);
      return;
    }
    var doc = new DOMParser().parseFromString(stored, "text/html");
    var root = doc.body.firstElementChild;
    var box = document.createElement("div");
    var safe = root && root.nodeName === "DIV" && root.getAttribute("data-rich") === "1" &&
      doc.body.children.length === 1 && appendSafe(box, root);
    if (!safe) {
      appendPlain(el, stored);
      return;
    }
    while (box.firstChild) el.appendChild(box.firstChild);
  }

  function tokenize(el) {
    var tokens = [];
    function pushText(value) {
      if (!value) return;
      var last = tokens[tokens.length - 1];
      if (last && last.type === "text") last.value += value;
      else tokens.push({ type: "text", value: value });
    }
    function pushBr() {
      tokens.push({ type: "br" });
    }
    function walkChildren(node) {
      for (var i = 0; i < node.childNodes.length; i++) walk(node.childNodes[i]);
    }
    function walk(node) {
      if (node.nodeType === 3) {
        pushText(node.nodeValue);
        return;
      }
      if (node.nodeType !== 1) return;
      if (node.nodeName === "BR") {
        if (node.getAttribute("data-caret") === "1") return;
        pushBr();
        return;
      }
      if (node.nodeName === "SPAN") {
        var color = fontColor(node.getAttribute("data-color"));
        var size = fontSize(node.getAttribute("data-size"));
        if (color || size) {
          tokens.push({ type: "start", color: color, size: size });
          walkChildren(node);
          tokens.push({ type: "end" });
          return;
        }
        walkChildren(node);
        return;
      }
      if (node.nodeName === "DIV" || node.nodeName === "P") {
        if (tokens.length) pushBr();
        var before = tokens.length;
        walkChildren(node);
        if (tokens.length === before) {
          pushBr();
          return;
        }
        if (tokens.length === before + 1 && tokens[tokens.length - 1].type === "br") {
          tokens.pop();
          if (!tokens.length || tokens[tokens.length - 1].type !== "br") pushBr();
        }
        return;
      }
      walkChildren(node);
    }
    walkChildren(el);
    return tokens;
  }

  function trimTokens(tokens) {
    var i = tokens.length - 1;
    while (i >= 0) {
      var token = tokens[i];
      if (token.type === "br") {
        tokens.splice(i, 1);
        i -= 1;
        continue;
      }
      if (token.type === "text") {
        var cut = token.value.replace(/\s+$/, "");
        if (!cut) {
          tokens.splice(i, 1);
          i -= 1;
          continue;
        }
        token.value = cut;
        break;
      }
      if (token.type === "end" || token.type === "start") {
        i -= 1;
        continue;
      }
      break;
    }
    var changed = true;
    while (changed) {
      changed = false;
      for (i = 0; i < tokens.length - 1; i++) {
        if (tokens[i].type === "start" && tokens[i + 1].type === "end") {
          tokens.splice(i, 2);
          changed = true;
          break;
        }
      }
    }
  }

  function emit(tokens) {
    var rich = false;
    var i;
    for (i = 0; i < tokens.length; i++) {
      if (tokens[i].type === "start") rich = true;
    }
    if (!rich) {
      var plain = "";
      for (i = 0; i < tokens.length; i++) {
        if (tokens[i].type === "text") plain += tokens[i].value;
        else if (tokens[i].type === "br") plain += "\n";
      }
      return plain;
    }
    var html = "";
    for (i = 0; i < tokens.length; i++) {
      var token = tokens[i];
      if (token.type === "text") {
        var parts = token.value.split("\n");
        for (var p = 0; p < parts.length; p++) {
          if (p > 0) html += "<br>";
          html += escapeText(parts[p]);
        }
      } else if (token.type === "br") {
        html += "<br>";
      } else if (token.type === "start") {
        html += "<span";
        if (token.color) html += ' data-color="' + token.color + '"';
        if (token.size) html += ' data-size="' + token.size + '"';
        html += ">";
      } else if (token.type === "end") {
        html += "</span>";
      }
    }
    return '<div data-rich="1">' + html + "</div>";
  }

  function readBody(el, trimEnd) {
    if (!el) return "";
    var tokens = tokenize(el);
    if (trimEnd) trimTokens(tokens);
    return emit(tokens);
  }

  function plainText(stored) {
    if (stored == null) return "";
    stored = String(stored);
    if (!isRich(stored)) return stored;
    var holder = document.createElement("div");
    fillBody(holder, stored);
    if (!isRich(readBody(holder, false)) && holder.textContent === stored) return stored;
    var text = "";
    function walk(node, block) {
      if (node.nodeType === 3) {
        text += node.nodeValue;
        return;
      }
      if (node.nodeType !== 1) return;
      if (node.nodeName === "BR") {
        text += "\n";
        return;
      }
      if (block && (node.nodeName === "DIV" || node.nodeName === "P") && text && text.charAt(text.length - 1) !== "\n") {
        text += "\n";
      }
      for (var i = 0; i < node.childNodes.length; i++) walk(node.childNodes[i], false);
    }
    for (var n = 0; n < holder.childNodes.length; n++) walk(holder.childNodes[n], true);
    return text;
  }

  function wrapAll(plain, color, size) {
    var safeColor = fontColor(color);
    var safeSize = fontSize(size);
    plain = String(plain || "");
    if ((!safeColor && !safeSize) || !plain) return plain;
    var parts = plain.split("\n");
    var inner = "";
    for (var i = 0; i < parts.length; i++) {
      if (i > 0) inner += "<br>";
      inner += escapeText(parts[i]);
    }
    var attrs = "";
    if (safeColor) attrs += ' data-color="' + safeColor + '"';
    if (safeSize) attrs += ' data-size="' + safeSize + '"';
    return '<div data-rich="1"><span' + attrs + ">" + inner + "</span></div>";
  }

  function isMarkSpan(node) {
    return !!(node && node.nodeType === 1 && node.nodeName === "SPAN" &&
      (fontColor(node.getAttribute("data-color")) || fontSize(node.getAttribute("data-size"))));
  }

  function unwrap(span) {
    var parent = span.parentNode;
    if (!parent) return;
    while (span.firstChild) parent.insertBefore(span.firstChild, span);
    parent.removeChild(span);
  }

  function splitSpanAround(textNode) {
    var span = textNode.parentNode;
    var parent = span.parentNode;
    if (!parent) return;
    if (span.firstChild !== textNode) {
      var before = span.cloneNode(false);
      while (span.firstChild && span.firstChild !== textNode) before.appendChild(span.firstChild);
      parent.insertBefore(before, span);
    }
    if (textNode.nextSibling) {
      var after = span.cloneNode(false);
      while (textNode.nextSibling) after.appendChild(textNode.nextSibling);
      if (span.nextSibling) parent.insertBefore(after, span.nextSibling);
      else parent.appendChild(after);
    }
  }

  function isolateText(node, start, end) {
    var target = node;
    if (start > 0) target = node.splitText(start);
    var length = end - start;
    if (target.length > length) target.splitText(length);
    return target;
  }

  function applyPatch(textNode, patch) {
    var hasColor = Object.prototype.hasOwnProperty.call(patch, "color");
    var hasSize = Object.prototype.hasOwnProperty.call(patch, "size");
    var nextColor = hasColor ? patch.color : null;
    var nextSize = hasSize ? patch.size : null;
    if (hasColor && nextColor) {
      nextColor = fontColor(nextColor);
      if (!nextColor) hasColor = false;
    }
    if (hasSize && nextSize) {
      nextSize = fontSize(nextSize);
      if (!nextSize) hasSize = false;
    }
    if (!hasColor && !hasSize) return;
    var span = textNode.parentNode;
    if (isMarkSpan(span) && span.childNodes.length !== 1) {
      splitSpanAround(textNode);
      span = textNode.parentNode;
    }
    if (!isMarkSpan(span)) {
      if (!(hasColor && nextColor) && !(hasSize && nextSize)) return;
      span = document.createElement("span");
      textNode.parentNode.insertBefore(span, textNode);
      span.appendChild(textNode);
    }
    if (hasColor) {
      if (nextColor) {
        span.setAttribute("data-color", nextColor);
        span.style.color = nextColor;
      } else {
        span.removeAttribute("data-color");
        span.style.color = "";
      }
    }
    if (hasSize) {
      if (nextSize) {
        span.setAttribute("data-size", nextSize);
        span.style.fontSize = nextSize;
      } else {
        span.removeAttribute("data-size");
        span.style.fontSize = "";
      }
    }
    if (!fontColor(span.getAttribute("data-color")) && !fontSize(span.getAttribute("data-size"))) unwrap(span);
  }

  function markRange(root, range, patch) {
    if (!root || !range || range.collapsed || !patch) return false;
    var ancestor = range.commonAncestorContainer;
    if (ancestor !== root && !root.contains(ancestor)) return false;
    var slices = [];
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    var node;
    while ((node = walker.nextNode())) {
      if (!node.nodeValue) continue;
      var hit = false;
      try { hit = range.intersectsNode(node); } catch (err) { hit = false; }
      if (!hit) continue;
      var start = range.startContainer === node ? range.startOffset : 0;
      var end = range.endContainer === node ? range.endOffset : node.nodeValue.length;
      if (start < 0) start = 0;
      if (end > node.nodeValue.length) end = node.nodeValue.length;
      if (start >= end) continue;
      slices.push({ node: node, start: start, end: end });
    }
    if (!slices.length) return false;
    var pieces = [];
    for (var i = slices.length - 1; i >= 0; i--) {
      if (!slices[i].node.parentNode) continue;
      var piece = isolateText(slices[i].node, slices[i].start, slices[i].end);
      applyPatch(piece, patch);
      pieces.push(piece);
    }
    var first = pieces[pieces.length - 1];
    var last = pieces[0];
    if (first && last && first.parentNode && last.parentNode && window.getSelection) {
      var sel = window.getSelection();
      if (sel) {
        var kept = document.createRange();
        kept.setStart(first, 0);
        kept.setEnd(last, last.nodeValue.length);
        sel.removeAllRanges();
        sel.addRange(kept);
      }
    }
    return true;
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
      var bodyNode = document.getElementById("post-body");
      fillBody(bodyNode, found.body || "");
      if (!isRich(found.body)) applyFont(bodyNode, found);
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

  function escapeIntro(text) {
    return String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  function unescapeIntro(text) {
    return String(text).replace(/&gt;/g, ">").replace(/&lt;/g, "<").replace(/&amp;/g, "&");
  }

  function introPattern(columnId) {
    if (columnId) {
      return new RegExp('(<section id="' + columnId + '">[\\s\\S]*?<span class="column-intro">)([\\s\\S]*?)(</span>)');
    }
    return /(<span class="column-intro">)([\s\S]*?)(<\/span>)/;
  }

  function readIntro(html, columnId) {
    var match = introPattern(columnId).exec(String(html || ""));
    if (!match) return null;
    return unescapeIntro(match[2]);
  }

  function writeIntro(html, columnId, intro) {
    var source = String(html || "");
    var pattern = introPattern(columnId);
    if (!pattern.test(source)) return null;
    var escaped = escapeIntro(String(intro == null ? "" : intro).trim());
    return source.replace(pattern, function (_all, open, _inner, close) {
      return open + escaped + close;
    });
  }

  window.ArticleStore = {
    columns: COLUMNS,
    today: today,
    now: now,
    normalizeStamp: normalizeStamp,
    toInput: toInput,
    columnName: columnName,
    readIntro: readIntro,
    writeIntro: writeIntro,
    isColumn: isColumn,
    sort: sort,
    createId: createId,
    validate: validate,
    upsert: upsert,
    remove: remove,
    mergeLists: mergeLists,
    missingIds: missingIds,
    load: load,
    fontColor: fontColor,
    fontSize: fontSize,
    applyFont: applyFont,
    isRich: isRich,
    fillBody: fillBody,
    readBody: readBody,
    plainText: plainText,
    wrapAll: wrapAll,
    markRange: markRange,
    renderColumn: renderColumn,
    renderHome: renderHome,
    renderPost: renderPost
  };
})();
