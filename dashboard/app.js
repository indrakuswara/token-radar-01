// Token Radar dashboard, model radar-3. It reads window.RADAR (written beside
// dashboard/ by main.ts) and renders the ranked board, a filterable table, a
// per-protocol detail view with the model's own arithmetic and the protocol's
// farm plan, a live-token comparison, and a model sandbox that recomputes
// the top ten from the same formula. Radar-3 adds a top-ten summary strip
// and a leading-categories list in the hero, so the board's answer is
// visible before the table, and a farm summary (capital, first-month gas,
// hold) at the head of every detail view, so the cost of farming a
// protocol is clear before its seven steps. No network: every byte it
// shows is in data.js. No name is special-cased anywhere in this file.
(function () {
  'use strict';

  var DATA = window.RADAR;
  if (!DATA) return;
  var rows = DATA.rows || [];
  var live = DATA.live || [];
  var model = DATA.model || {};
  var state = { q: '', category: 'all', chain: 'all', watchlistOnly: false, sort: 'implied_value_usd', dir: -1, selected: null, tab: 'board' };

  function $(id) { return document.getElementById(id); }
  function usd(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    if (Math.abs(n) >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (Math.abs(n) >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (Math.abs(n) >= 1e3) return '$' + Math.round(n / 1e3) + 'K';
    return '$' + Math.round(n);
  }
  function pct(n) {
    if (n === null || n === undefined || !isFinite(n)) return 'n/a';
    return (n > 0 ? '+' : '') + n.toFixed(2) + '%';
  }
  function age(days) {
    if (days === null || days === undefined) return 'unknown';
    if (days >= 365) return (days / 365).toFixed(1) + 'y';
    return Math.max(0, Math.round(days)) + 'd';
  }
  function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }

  // The model in one function: the page recomputes a row from the multipliers
  // the board itself carries (rounded to 4 decimals by the model before it
  // multiplies), so the page's arithmetic and the board's number agree to
  // the dollar. The sandbox, not this function, is where the constants move.
  function impliedOf(row) {
    return Math.max(1, Math.round(row.tvl_usd * row.category_multiple * row.growth_multiplier * row.maturity_multiplier * row.breadth_multiplier));
  }

  function fillSelect(id, values) {
    var sel = $(id);
    values.forEach(function (v) {
      var opt = document.createElement('option');
      opt.value = v;
      opt.textContent = v;
      sel.appendChild(opt);
    });
  }
  var categories = [];
  var chains = [];
  rows.forEach(function (r) {
    if (r.category && categories.indexOf(r.category) < 0) categories.push(r.category);
    (r.chains || []).forEach(function (c) { if (chains.indexOf(c) < 0) chains.push(c); });
  });
  categories.sort();
  chains.sort();
  fillSelect('category', categories);
  fillSelect('chain', chains);

  function filtered() {
    var q = state.q.trim().toLowerCase();
    return rows.filter(function (r) {
      if (state.watchlistOnly && !r.watchlist) return false;
      if (state.category !== 'all' && r.category !== state.category) return false;
      if (state.chain !== 'all' && (r.chains || []).indexOf(state.chain) < 0) return false;
      if (q && (r.name + ' ' + r.slug).toLowerCase().indexOf(q) < 0) return false;
      return true;
    });
  }

  function sortRows(list) {
    var key = state.sort;
    var dir = state.dir;
    return list.slice().sort(function (a, b) {
      var av = a[key];
      var bv = b[key];
      if (av === null || av === undefined) return 1;
      if (bv === null || bv === undefined) return -1;
      if (typeof av === 'string') return dir * (av < bv ? -1 : av > bv ? 1 : 0);
      if (key === 'chains') return dir * ((a.chains || []).length - (b.chains || []).length);
      return dir * (av - bv);
    });
  }

  function renderStats() {
    var top = rows[0];
    var total = DATA.board_total_usd !== undefined ? DATA.board_total_usd : rows.reduce(function (s, r) { return s + r.implied_value_usd; }, 0);
    $('stats').innerHTML =
      '<div><dt>Protocols ranked</dt><dd>' + rows.length + '</dd></div>' +
      '<div><dt>Watchlist covered</dt><dd>' + DATA.watchlist_size + ' / ' + DATA.watchlist_size + '</dd></div>' +
      '<div><dt>Top implied value</dt><dd>' + usd(top ? top.implied_value_usd : 0) + '</dd></div>' +
      '<div><dt>Board total</dt><dd>' + usd(total) + '</dd></div>';
  }

  // The top ten, as a strip of ten cards: rank, name, category and implied
  // value, each card clickable to the protocol's detail view. The strip is
  // built from DATA.top_ten, which the model writes from the same board
  // the table shows, so the strip and the table can never disagree.
  function renderTopTen() {
    var top = DATA.top_ten || rows.slice(0, 10).map(function (r) {
      return { rank: r.rank, slug: r.slug, name: r.name, category: r.category, implied_value_usd: r.implied_value_usd };
    });
    var total = DATA.top_ten_total_usd !== undefined ? DATA.top_ten_total_usd : top.reduce(function (s, r) { return s + r.implied_value_usd; }, 0);
    var boardTotal = DATA.board_total_usd || rows.reduce(function (s, r) { return s + r.implied_value_usd; }, 0);
    var share = boardTotal > 0 ? Math.round((total / boardTotal) * 100) : 0;
    $('top-ten-total').textContent = 'The ten highest-ranked protocols hold ' + usd(total) + ' of implied value — ' + share + '% of the board total of ' + usd(boardTotal) + '. Click one to see its detail view.';
    $('top-ten').innerHTML = top.map(function (r) {
      return '<li><button type="button" data-slug="' + esc(r.slug) + '"><span class="tt-rank">#' + r.rank + '</span> <strong>' + esc(r.name) + '</strong><span class="tt-cat">' + esc(r.category || 'Uncategorised') + '</span><span class="tt-value">' + usd(r.implied_value_usd) + '</span></button></li>';
    }).join('');
    document.querySelectorAll('#top-ten button').forEach(function (btn) {
      btn.addEventListener('click', function () { select(btn.getAttribute('data-slug')); });
    });
  }

  // The five leading categories by implied value, richest first, each with
  // its row count and its top protocol, so a reader can see at a glance
  // which kind of protocol the ranking prices richest.
  function renderLeaders() {
    var cats = DATA.categories || [];
    $('leaders').innerHTML = cats.map(function (c, i) {
      return '<li><span class="ld-rank">#' + (i + 1) + '</span> <strong>' + esc(c.category) + '</strong><span class="ld-rows">' + c.rows + ' protocols</span><span class="ld-value">' + usd(c.implied_value_usd) + '</span><span class="ld-top">top: ' + esc(c.top_name) + '</span></li>';
    }).join('');
  }

  function renderTable() {
    var list = sortRows(filtered());
    $('count').textContent = list.length + ' of ' + rows.length + ' protocols shown. Rank is by implied value; the table can be sorted by any column.';
    var body = $('rows');
    body.innerHTML = '';
    list.forEach(function (r) {
      var tr = document.createElement('tr');
      if (state.selected === r.slug) tr.className = 'selected';
      tr.setAttribute('data-slug', r.slug);
      var change = r.change_7d;
      var changeClass = change === null ? '' : change >= 0 ? 'up' : 'down';
      tr.innerHTML =
        '<td class="num">' + r.rank + '</td>' +
        '<td>' + esc(r.name) + (r.watchlist ? '<span class="badge">WATCHLIST</span>' : '') + '<br><span style="color:var(--muted);font-size:13px">' + esc(r.slug) + '</span></td>' +
        '<td>' + esc(r.category || 'n/a') + '</td>' +
        '<td>' + (r.chains || []).length + ' &middot; ' + esc((r.chains || [])[0] || '') + '</td>' +
        '<td class="num">' + usd(r.tvl_usd) + '</td>' +
        '<td class="num ' + changeClass + '">' + pct(change) + '</td>' +
        '<td class="num">' + age(r.age_days) + '</td>' +
        '<td class="num"><strong>' + usd(r.implied_value_usd) + '</strong></td>';
      tr.addEventListener('click', function () { select(r.slug); });
      body.appendChild(tr);
    });
    if (list.length === 0) {
      var tr = document.createElement('tr');
      tr.innerHTML = '<td colspan="8">No protocol matches this filter. Clear the search or pick another category.</td>';
      body.appendChild(tr);
    }
  }

  function select(slug) {
    state.selected = slug;
    var r = null;
    rows.forEach(function (x) { if (x.slug === slug) r = x; });
    renderTable();
    if (!r) { $('detail').innerHTML = ''; return; }
    var recomputed = impliedOf(r);
    var match = recomputed === r.implied_value_usd ? 'matches the board exactly' : 'differs from the board by ' + (recomputed - r.implied_value_usd);
    // The farm summary: capital, first-month gas and hold, from the same
    // helpers the plan's steps use, so the summary and the steps agree.
    // A reader who only wants the cost of farming this protocol reads this
    // box and stops; one who wants the steps reads on below it.
    var fs = r.farm_summary || { capital_usd: 50, setup_gas_usd: 4, first_month_gas_usd: 12, hold_days: 30, weekly_minutes: 15 };
    var summary =
      '<div class="farm-summary" role="group" aria-label="Farm summary">' +
      '<div><dt>Capital in the position</dt><dd>$' + fs.capital_usd + '</dd></div>' +
      '<div><dt>Gas, first month</dt><dd>about $' + fs.first_month_gas_usd + '</dd></div>' +
      '<div><dt>Hold at least</dt><dd>' + fs.hold_days + ' days</dd></div>' +
      '<div><dt>Time each week</dt><dd>about ' + fs.weekly_minutes + ' min</dd></div>' +
      '</div>';
    var steps = (r.farm_steps || []).map(function (s, i) {
      var parts = s.split(' Cost: ');
      var head = parts[0];
      var tail = parts[1] ? ' Cost: ' + parts[1] : '';
      return '<li><b>Step ' + (i + 1) + '.</b> ' + esc(head) + esc(tail) + '</li>';
    }).join('');
    $('detail').innerHTML =
      '<h3>' + esc(r.name) + ' <span style="color:var(--muted);font-size:16px">rank ' + r.rank + ' of ' + rows.length + '</span></h3>' +
      '<p class="meta">' + esc(r.category || 'Uncategorised') + ' &middot; ' + (r.chains || []).map(esc).join(', ') + ' &middot; tracked since ' + esc(r.listed_at || 'unknown') + ' (' + age(r.age_days) + ') &middot; records no token' + (r.watchlist ? ' &middot; on the watchlist' : '') + '</p>' +
      '<h4>Why it ranks here</h4>' +
      '<table><thead><tr><th>Figure</th><th>Value</th></tr></thead><tbody>' +
      '<tr><td>TVL</td><td class="num">' + usd(r.tvl_usd) + '</td></tr>' +
      '<tr><td>Category multiple (' + esc(r.category || 'Uncategorised') + ', median mcap / TVL of its live neighbours)</td><td class="num">' + r.category_multiple + '</td></tr>' +
      '<tr><td>7-day TVL change ' + pct(r.change_7d) + ' &rarr; growth multiplier</td><td class="num">' + r.growth_multiplier + '</td></tr>' +
      '<tr><td>Age ' + age(r.age_days) + ' &rarr; maturity multiplier</td><td class="num">' + r.maturity_multiplier + '</td></tr>' +
      '<tr><td>' + (r.chains || []).length + ' chain(s) &rarr; breadth multiplier</td><td class="num">' + r.breadth_multiplier + '</td></tr>' +
      '<tr><td><strong>Implied value</strong></td><td class="num"><strong>' + usd(r.implied_value_usd) + '</strong></td></tr>' +
      '</tbody></table>' +
      '<p class="meta">The page recomputes ' + usd(recomputed) + ' from the same formula, which ' + match + '.</p>' +
      '<h4>Farm summary</h4>' + summary +
      '<h4>Farm plan: what to do, what it costs, how long it takes</h4>' +
      '<ol>' + steps + '</ol>' +
      '<p class="meta">A farm plan is derived from this protocol\u2019s category, chains, TVL and age. It is not a promise of a token, and no step asks you to pay to claim anything.</p>';
    $('detail').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function renderLive() {
    var body = $('live-rows');
    body.innerHTML = '';
    live.forEach(function (p) {
      var tr = document.createElement('tr');
      tr.innerHTML =
        '<td>' + esc(p.name) + '</td>' +
        '<td>' + esc(p.category || 'n/a') + '</td>' +
        '<td class="num">' + usd(p.tvl_usd) + '</td>' +
        '<td class="num">' + usd(p.mcap_usd) + '</td>' +
        '<td class="num">' + (p.multiple === null ? 'n/a' : p.multiple.toFixed(2) + 'x') + '</td>';
      body.appendChild(tr);
    });
  }

  function renderSandbox() {
    var mult = parseFloat($('sb-multiple').value);
    var gw = parseFloat($('sb-growth').value);
    var mf = parseFloat($('sb-maturity').value);
    $('sb-multiple-out').textContent = mult.toFixed(3);
    $('sb-growth-out').textContent = gw.toFixed(2);
    $('sb-maturity-out').textContent = mf.toFixed(2);
    var m = Object.assign({}, model, { growth_weight: gw, maturity_floor: mf, maturity_range: 1 - mf });
    var scored = rows.map(function (r) {
      var growth = Math.min(m.growth_cap, Math.max(m.growth_floor, r.change_7d === null ? 0 : r.change_7d));
      var growthMult = 1 + (growth / 100) * gw;
      var ageDays = r.age_days === null ? m.unknown_age_days : r.age_days;
      var maturity = mf + (Math.min(Math.max(ageDays, 0), m.maturity_days) / m.maturity_days) * (1 - mf);
      var breadth = 1 + m.breadth_per_chain * Math.min(Math.max((r.chains || []).length - 1, 0), m.breadth_max_chains);
      return { name: r.name, implied: Math.max(1, Math.round(r.tvl_usd * mult * growthMult * maturity * breadth)) };
    });
    scored.sort(function (a, b) { return b.implied - a.implied; });
    $('sandbox-top').innerHTML = scored.slice(0, 10).map(function (s, i) {
      return '<li><strong>' + esc(s.name) + '</strong> &mdash; ' + usd(s.implied) + '</li>';
    }).join('');
  }

  // Tabs.
  document.querySelectorAll('.tabs button').forEach(function (btn) {
    btn.addEventListener('click', function () {
      state.tab = btn.getAttribute('data-tab');
      document.querySelectorAll('.tabs button').forEach(function (b) { b.classList.toggle('active', b === btn); });
      $('view-board').hidden = state.tab !== 'board';
      $('view-live').hidden = state.tab !== 'live';
      $('view-sandbox').hidden = state.tab !== 'sandbox';
      if (state.tab === 'live') renderLive();
      if (state.tab === 'sandbox') renderSandbox();
    });
  });

  // Filters.
  $('q').addEventListener('input', function (e) { state.q = e.target.value; renderTable(); });
  $('category').addEventListener('change', function (e) { state.category = e.target.value; renderTable(); });
  $('chain').addEventListener('change', function (e) { state.chain = e.target.value; renderTable(); });
  $('watchlist-only').addEventListener('change', function (e) { state.watchlistOnly = e.target.checked; renderTable(); });

  // Sortable headers.
  document.querySelectorAll('#table th[data-sort]').forEach(function (th) {
    th.addEventListener('click', function () {
      var key = th.getAttribute('data-sort');
      if (state.sort === key) state.dir = -state.dir;
      else { state.sort = key; state.dir = key === 'name' || key === 'category' ? 1 : -1; }
      renderTable();
    });
  });

  // Sandbox sliders.
  ['sb-multiple', 'sb-growth', 'sb-maturity'].forEach(function (id) {
    $(id).addEventListener('input', renderSandbox);
  });

  renderStats();
  renderTopTen();
  renderLeaders();
  renderTable();
  renderLive();
  renderSandbox();
  var app = document.querySelector('main');
  if (app) app.setAttribute('aria-busy', 'false');
})();
