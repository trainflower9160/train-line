(function () {
  var C = window.TRAIN_CONFIG || {};
  var LIFF = C.LIFF_ID_KESSEKI || C.LIFF_ID;   // 欠席連絡の LIFF アプリ（無ければ面談と同じもの）
  var Q = new URLSearchParams(location.search);
  var DEMO = Q.has('demo'), TEST = Q.has('test') || /[?&]test(=|&|$)/.test(Q.get('liff.state') || '');
  var $ = function (id) { return document.getElementById(id); };
  // 時間の計測（hakaru.js）。古い hakaru.js が端末に残っていても、計測のせいで画面が止まらないようにくるむ
  var H0 = window.TRAIN_HAKARU || {}, H = {};
  ['mark', 'show', 'add', 'sec'].forEach(function (k) {
    H[k] = function (a) { try { return H0[k] ? H0[k](a) : ''; } catch (e) { return ''; } };
  });
  // ready＝受け口の返事が来た（送ってよい）。touched＝利用者が自分で入れた欄（あとから来た名簿の値で上書きしない）
  // days＝日ごとの欄（1日＝{ date, subjects, kind, time }。日にちを足すと増える）。blk＝その画面の部品
  // 版40（12/2）: 欠席・遅刻・早退・その他は日ごとに選ぶ（kind）。遅刻・早退の日だけ時刻の欄（time・わかれば・空でも送れる）
  var S = { idToken: '', data: null, ready: false, touched: {}, grade: '', days: [newDay()], blk: [], reason: '', busy: false };
  function newDay(kind) { return { date: '', subjects: {}, kind: kind || '', time: '' }; }
  function okure(day) { return day.kind === '遅刻' || day.kind === '早退'; }
  var KEEP = 'train.kesseki';   // この端末に、前回の名前と学年だけ覚えておく（塾の名簿に無いときの手間を減らす）
  // 選択肢。受け口（Code.gs の9章）と同じもの。受け口の返事を待たずに欄を出すためにここにも持ち、返事が来たら受け口のものに替える
  var FORM = {
    grades: ['小学４年', '小学５年', '小学６年', '中学１年', '中学２年', '中学３年', '高校１年', '高校２年', '高校３年', 'その他'],
    subjects: ['国語', '数学（算数）', '英語', '社会', '理科', '演習', '日本史', '化学（基礎）', '物理（基礎）', '個別', 'その他'],
    kinds: ['欠席', '遅刻', '早退', 'その他'], reasons: ['体調不良', '学校行事', '家庭の都合', 'その他'], maxDays: 7
  };
  // 学年で出す教科（新規の方の申込みの画面と同じ出し分け）: 小学生は国語・算数と小6だけ英語／中学生は5教科と中3だけ演習／
  //   高校生は数学・英語・化学・物理・日本史。どの学年にも「個別」「その他」。学年が「その他」・まだ選んでいないときは全部。
  //   送る値は受け口の選択肢のまま（数学（算数））。画面の字だけ、小学生は「算数」・中学生と高校生は「数学」にする
  function kyouka() {
    var all = S.data.form.subjects, g = S.grade || '';
    var want = /^小学/.test(g) ? ['国語', '数学（算数）'].concat(g === '小学６年' ? ['英語'] : [])
      : /^中学/.test(g) ? ['国語', '数学（算数）', '英語', '理科', '社会'].concat(g === '中学３年' ? ['演習'] : [])
      : /^高校/.test(g) ? ['数学（算数）', '英語', '化学（基礎）', '物理（基礎）', '日本史'] : null;
    var list = !want ? all : want.concat(['個別', 'その他']).filter(function (v) { return all.indexOf(v) >= 0; });
    var sansuu = /^小学/.test(g) ? '算数' : /^(中学|高校)/.test(g) ? '数学' : '';
    return list.map(function (v) { return { text: v === '数学（算数）' && sansuu ? sansuu : v, v: v }; });
  }
  // 学年を替えたとき: その学年に無い教科の選びを外す
  function trim() {
    var ok = {};
    kyouka().forEach(function (k) { ok[k.v] = 1; });
    S.days.forEach(function (day) { Object.keys(day.subjects).forEach(function (v) { if (!ok[v]) delete day.subjects[v]; }); });
  }
  function maxDays() { return Math.max(1, Math.min(14, +(S.data && S.data.form.maxDays) || 1)); }
  function dup(day) { return !!day.date && S.days.some(function (x) { return x !== day && x.date === day.date; }); }
  function picked(day) { return S.data.form.subjects.filter(function (v) { return day.subjects[v]; }); }

  function el(tag, attrs, text) {
    var e = document.createElement(tag);
    for (var k in (attrs || {})) e.setAttribute(k, attrs[k]);
    if (text != null) e.textContent = text;
    return e;
  }
  if (TEST) document.addEventListener('securitypolicyviolation', function (e) {
    var p = $('csp') || document.querySelector('main').appendChild(el('div', { id: 'csp', 'class': 'note' }, 'CSP が止めた先: '));
    p.textContent += (e.violatedDirective + ' ' + e.blockedURI).slice(0, 120) + ' ／ ';
  });
  function say(kind, head, body) {
    var m = $('msg');
    m.className = 'msg ' + kind;
    m.textContent = '';
    if (head) m.appendChild(el('b', null, head));
    if (body) m.appendChild(document.createTextNode(body));
    m.hidden = !(head || body);
    if (kind !== 'wait') m.scrollIntoView({ block: 'nearest' });
  }
  function keep(v) {
    try {
      if (v) localStorage.setItem(KEEP, JSON.stringify(v));
      return JSON.parse(localStorage.getItem(KEEP) || '{}') || {};
    } catch (e) { return {}; }
  }

  // ---- 日付（2026-11-30 の形で持つ） ----
  function toDate(ymd) { var p = ymd.split('-'); return new Date(+p[0], +p[1] - 1, +p[2], 12); }
  function ymd(d) {
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }
  function plus(s, n) { var d = toDate(s); d.setDate(d.getDate() + n); return ymd(d); }
  function label(s) { var d = toDate(s); return (d.getMonth() + 1) + '/' + d.getDate() + '（' + '日月火水木金土'.charAt(d.getDay()) + '）'; }

  // ---- 受け口との通信 ----
  function api(action, data) {
    if (DEMO) return demo(action, data);
    var body = Object.assign({ action: action, idToken: S.idToken }, data || {});
    return fetch(C.API_URL, {
      method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body)
    }).then(function (r) { return r.json(); }).then(function (res) { MS = res || {}; return res; });
  }
  // 受け口の中でかかった時間（受け口が ms・msv を返すとき＝版5から。無ければ何も出さない）
  var MS = {};
  function naka() {
    return MS.ms ? '（うち中 ' + H.sec(MS.ms) + (MS.msv ? '・LINE確認 ' + H.sec(MS.msv) : '') + '）' : '';
  }
  function demo(action, d) {
    var today = ymd(new Date());
    return new Promise(function (ok) {
      setTimeout(function () {
        if (action === 'kload') return ok({
          ok: true,
          // 見本: ?demo＝名簿の名前 ／ ?demo=kyoudai＝名簿に兄弟 ／ ?demo=zenkai＝兄弟・前回は花子 ／ ?demo=kara＝何も無い
          me: Q.get('demo') === 'zenkai'
            ? { name: 'やまだ', known: true, grade: '', students: ['山田 太郎', '山田 花子'], student: '山田 花子', kioku: true }
            : { name: 'やまだ', known: true, grade: Q.get('demo') === 'kyoudai' ? '' : '中学３年',
                students: Q.get('demo') === 'kara' ? [] : Q.get('demo') === 'kyoudai' ? ['山田 太郎', '山田 花子'] : ['山田 太郎'] },
          // ?demo=ichinichi＝受け口が版22 のまま（1回に1日）のときの形
          form: Q.get('demo') === 'ichinichi' ? Object.assign({}, FORM, { maxDays: 0 }) : FORM,
          range: { today: today, min: plus(today, -7), max: plus(today, 90) }
        });
        var ds = d.days.map(function (x) { return x.date; }).sort();
        var ks = d.days.map(function (x) { return x.kind || d.kind; }).filter(function (v, i, a) { return a.indexOf(v) === i; });
        ok({ ok: true, id: '90000001', date: ds[0], label: ds.map(label).join('・'), kind: ks.length === 1 ? ks[0] : 'その他', message: '【欠席連絡】' });
      }, 300);
    });
  }

  // ---- 画面 ----
  function chips(box, list, isOn, onTap) {
    box.textContent = '';
    list.forEach(function (v) {
      var b = el('button', { type: 'button', 'class': 'opt', 'aria-pressed': String(!!isOn(v)) }, v.text || v);
      b.onclick = function () { onTap(v); draw(); };
      box.appendChild(b);
    });
  }
  function missing() {
    if (!$('student').value.trim()) return 'お子様のお名前を入れてください';
    if (!S.grade) return '学年を選んでください';
    for (var i = 0; i < S.days.length; i++) {
      var day = S.days[i], n = S.days.length > 1 ? (i + 1) + '日目の' : '';
      if (!day.date) return n + '日付を選んでください';
      if (dup(day)) return '同じ日が2つあります';
      if (!day.kind) return n + '欠席・遅刻・早退を選んでください';
      if (!picked(day).length) return n + '教科を選んでください';
    }
    if (!S.reason) return '理由を選んでください';
    if (S.reason === 'その他' && !$('detail').value.trim()) return '理由をお書きください';
    return '';
  }
  // 日ごとの欄を作り直す（日を足した・外した・送ったあとだけ）
  function buildDays() {
    var box = $('dayList'), many = S.days.length > 1;
    box.textContent = '';
    S.blk = S.days.map(function (day, i) {
      var b = {}, card = el('section', { 'class': 'card dayblk' }), f = el('div', { 'class': 'f' }), hd = el('div', { 'class': 'dayhd' });
      hd.appendChild(el('label', { 'class': 'lb', 'for': 'date' + i }, '欠席・遅刻・早退する日付' + (many ? '（' + (i + 1) + '日目）' : '')));
      if (many) {
        var del = el('button', { type: 'button', 'class': 'sub-btn' }, 'この日を外す');
        del.onclick = function () { if (S.busy) return; S.days.splice(i, 1); S.blk = []; draw(); };
        hd.appendChild(del);
      }
      f.appendChild(hd);
      if (!i) { b.chips = el('div', { 'class': 'opts gap' }); f.appendChild(b.chips); }
      b.date = el('input', { type: 'date', id: 'date' + i });
      b.date.onchange = function () { day.date = b.date.value; draw(); };
      f.appendChild(b.date);
      b.dateNote = el('div', { 'class': 'note' }); f.appendChild(b.dateNote);
      card.appendChild(f);
      // 版40: その日の項目と、遅刻・早退の時刻
      f = el('div', { 'class': 'f' });
      f.appendChild(el('span', { 'class': 'lb' }, '該当する項目'));
      b.kinds = el('div', { 'class': 'opts' }); f.appendChild(b.kinds);
      b.timeBox = el('div', { 'class': 'timebox' });
      b.timeLb = el('label', { 'class': 'lb top', 'for': 'time' + i });
      b.time = el('input', { type: 'time', id: 'time' + i });
      b.time.onchange = b.time.oninput = function () { day.time = b.time.value; };
      b.timeBox.appendChild(b.timeLb); b.timeBox.appendChild(b.time);
      b.timeBox.appendChild(el('div', { 'class': 'note' }, 'わかればご記入ください（空欄でもかまいません）。'));
      f.appendChild(b.timeBox);
      card.appendChild(f);
      f = el('div', { 'class': 'f' });
      f.appendChild(el('span', { 'class': 'lb' }, '教科（いくつでも）'));
      b.subjects = el('div', { 'class': 'opts' }); f.appendChild(b.subjects);
      card.appendChild(f);
      box.appendChild(card);
      return b;
    });
  }
  function draw() {
    var d = S.data, f = d.form, r = d.range, max = maxDays();
    $('formCard').hidden = false; $('restCard').hidden = false;

    var st = $('students');
    st.hidden = d.me.students.length < 2;
    chips(st, d.me.students, function (v) { return $('student').value.trim() === v; },
      function (v) { $('student').value = v; S.touched.student = 1; });

    chips($('grades'), f.grades, function (v) { return S.grade === v; }, function (v) { S.grade = v; S.touched.grade = 1; trim(); });

    if (S.days.length > max) { S.days.length = max; S.blk = []; }
    if (S.blk.length !== S.days.length) buildDays();
    var quick = [{ text: '今日 ' + label(r.today), ymd: r.today }, { text: '明日 ' + label(plus(r.today, 1)), ymd: plus(r.today, 1) }];
    var ky = kyouka();
    S.days.forEach(function (day, i) {
      var b = S.blk[i], same = dup(day);
      if (b.chips) chips(b.chips, quick, function (v) { return day.date === v.ymd; }, function (v) { day.date = v.ymd; });
      b.date.min = r.min; b.date.max = r.max;
      if (b.date.value !== day.date) b.date.value = day.date;
      b.dateNote.className = 'note' + (same ? ' warn' : '');
      b.dateNote.textContent = same ? '同じ日がもう1つあります。1つにまとめてください。'
        : day.date ? label(day.date) + ' の連絡です。'
        : i ? 'この日の日付を選んでください。' : 'ほかの日は、上の欄から選んでください。';
      chips(b.kinds, f.kinds, function (v) { return day.kind === v; }, function (v) { day.kind = v; });
      b.timeBox.hidden = !okure(day);
      b.timeLb.textContent = day.kind === '早退' ? '早退する時刻' : '塾に着く時刻';
      if (b.time.value !== day.time) b.time.value = day.time;
      chips(b.subjects, ky, function (k) { return day.subjects[k.v]; },
        function (k) { if (day.subjects[k.v]) delete day.subjects[k.v]; else day.subjects[k.v] = 1; });
    });
    $('addBox').hidden = max < 2;
    $('addDay').disabled = S.busy || S.days.length >= max;
    $('addNote').textContent = S.days.length >= max ? '1回に送れるのは ' + max + ' 日までです。'
      : '別の日もいっしょに連絡できます（1回に ' + max + ' 日まで）。欠席・遅刻・早退は日ごとに選べます。理由・伝達事項は、全部の日で同じものを送ります。';

    chips($('reasons'), f.reasons, function (v) { return S.reason === v; }, function (v) { S.reason = v; });
    $('detailBox').hidden = S.reason !== 'その他';

    var k0 = S.days[0].kind, same = S.days.every(function (x) { return x.kind === k0; });
    var miss = missing(), go = $('go'), nani = !same || k0 === 'その他' ? '連絡を送る' : k0 + 'を連絡する';
    go.disabled = S.busy || !!miss || !S.ready;
    go.textContent = S.busy ? '送っています…' : miss ? miss : !S.ready ? '準備しています…'
      : S.days.length > 1 ? S.days.length + '日ぶんの' + nani : label(S.days[0].date) + ' の' + nani;
  }

  function fail(res, head) {
    if (res.relogin && !DEMO && !liff.isInClient()) { liff.logout(); location.reload(); return; }
    say('ng', head || '送れませんでした', res.error || '通信に失敗しました。電波のよい所でもう一度お試しください。');
  }
  // 保護者のトークに1行残す（その返信として「受け付けました」が届く。通数を使わない）
  function tell(text) {
    if (DEMO || !liff.isInClient()) return Promise.resolve(false);
    return liff.sendMessages([{ type: 'text', text: text }]).then(function () { return true; }, function () { return false; });
  }
  function send() {
    if (S.busy || !S.ready || missing()) return;
    var body = {
      student: $('student').value.trim(), grade: S.grade,
      days: S.days.map(function (day) {
        return { date: day.date, subjects: picked(day), kind: day.kind, time: okure(day) ? day.time : '' };
      }),
      kind: S.days[0].kind, reason: S.reason,   // kind＝1日目の項目（受け口が版39 までのときはこれが全部の日に入る） detail: S.reason === 'その他' ? $('detail').value.trim() : '',
      note: $('note').value.trim()
    };
    // 1日だけのときは前の形（date・subjects）も付ける（受け口が版22 のままでも通る）
    if (body.days.length === 1) { body.date = body.days[0].date; body.subjects = body.days[0].subjects; }
    S.busy = true; draw();
    var t1 = Date.now(), t2;
    api('kesseki', body).then(function (res) {
      S.busy = false; t2 = Date.now();
      if (!res.ok) { fail(res); draw(); return; }
      keep({ student: body.student, grade: body.grade });
      S.days = [newDay()]; S.blk = []; $('note').value = '';
      return tell(res.message).then(function (sent) {
        H.add('送信: 受け口 ' + H.sec(t2 - t1) + naka() + ' → トークへ ' + H.sec(Date.now() - t2));
        say('ok', res.label + ' の' + (res.kind === 'その他' ? '連絡' : res.kind + 'の連絡') + 'を送りました',
          (sent ? 'トークに受付のお知らせが届きます。' : '') + '続けて連絡するときは、日付を選び直して送ってください。');
        draw();
      });
    }).catch(function () { S.busy = false; fail({}); draw(); });
  }

  // 受け口の返事を待たずに欄を出す（選択肢は上の FORM・名前と学年はこの端末の前回の分・日付は端末の時計）
  function first() {
    var today = ymd(new Date()), k = keep();
    S.data = { me: { students: [], grade: '', known: true }, form: FORM,
               range: { today: today, min: plus(today, -7), max: plus(today, 90) } };
    $('student').value = k.student || '';
    S.grade = FORM.grades.indexOf(k.grade) >= 0 ? k.grade : '';
    say('', '', '');
    draw();
  }
  // 受け口の返事（名簿の名前と学年・選択肢・日付の幅）で置き換える。利用者がもう入れた欄はそのままにする
  function load() {
    return api('kload').then(function (res) {
      H.mark('受け口' + naka()); H.show();
      if (!res.ok) return fail(res, '読み込めませんでした');
      if (!res.me.known) {
        $('formCard').hidden = true;
        say('ng', '友だち追加が必要です', '学習塾TRAIN の公式アカウントを友だち追加してから、トークのメニューから開いてください。');
        return;
      }
      S.data = res; S.ready = true;
      var k = keep(), n = res.me.students.length;
      // 欄に入れる名前: 受け口の student（前に面談・欠席で入れた名前。無ければ名簿が1人のときその名前）。
      // 版7 までの受け口は student・kioku を返さないので、そのときは今までどおり名簿が1人ならその名前
      var pick = res.me.student != null ? res.me.student : (n === 1 ? res.me.students[0] : '');
      if (!S.touched.student) {
        $('student').value = pick || (n ? '' : (k.student || ''));
        $('studentNote').textContent = !pick ? ''
          : res.me.kioku ? '前回のお名前を入れました。' + (n > 1 ? 'ほかのお子様のときは、上から選ぶか書き換えてください。' : 'ご兄弟のときは書き換えてください。')
          : '塾の名簿から入れました。ご兄弟のときは書き換えてください。';
      }
      if (n > 1 && !$('student').value.trim()) $('studentNote').textContent = 'お名前を選んでください。';
      if (!S.touched.grade) {
        // 学年: 名簿の学年 → 無ければこの端末の前回の学年（名前が1人までのとき。兄弟のときは、欄の名前が端末の前回の名前と同じときだけ）
        var same = !!k.student && k.student.replace(/\s+/g, '') === $('student').value.replace(/\s+/g, '');
        S.grade = res.me.grade || ((n < 2 || same) && res.form.grades.indexOf(k.grade) >= 0 ? k.grade : '');
      }
      if (res.form.grades.indexOf(S.grade) < 0) S.grade = '';
      trim();
      draw();
    });
  }

  $('go').onclick = send;
  $('student').oninput = function () { S.touched.student = 1; if (S.data) draw(); };
  $('detail').oninput = function () { if (S.data) draw(); };
  $('addDay').onclick = function () {
    if (S.busy || !S.data || S.days.length >= maxDays()) return;
    S.days.push(newDay(S.days[S.days.length - 1].kind)); S.blk = [];   // 項目は前の日と同じものを初めに選んでおく
    draw();
    var last = S.blk[S.blk.length - 1];
    if (last && last.date.scrollIntoView) last.date.scrollIntoView({ block: 'center' });
  };
  if (C.LABEL) { $('label').textContent = C.LABEL; $('label').hidden = false; }

  if (!DEMO && (!LIFF || !C.API_URL)) { say('ng', '準備中です', 'この画面はまだ設定が済んでいません。'); return; }
  first();
  H.mark('この画面');
  if (DEMO) { load(); return; }
  liff.init({ liffId: LIFF }).then(function () {
    if (!liff.isLoggedIn()) { liff.login({ redirectUri: location.href }); return; }
    S.idToken = liff.getIDToken();
    H.mark('LINE の確かめ');
    return load();
  }).catch(function (e) {
    say('ng', '開けませんでした', 'LINE のトークのメニューから開き直してください。（' + (e && e.message || e) + '）');
  });
})();
