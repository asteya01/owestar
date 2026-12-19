/* Split polish (what's left, colours, coverage bar), 150+ currencies, app lock and 26 languages. */

// ---------- every currency the device knows (150+) ----------
(function addCurrencies() {
  let codes = [];
  try { codes = Intl.supportedValuesOf('currency'); } catch (e) { return; }
  let dn = null; try { dn = new Intl.DisplayNames(['en'], { type: 'currency' }); } catch (e) { /* old engine */ }
  codes.forEach(c => {
    if (CURRENCIES[c]) return;
    let sym = c;
    try { sym = new Intl.NumberFormat('en', { style: 'currency', currency: c, currencyDisplay: 'narrowSymbol' }).formatToParts(0).find(p => p.type === 'currency').value; } catch (e) { /* keep code */ }
    if (dn) { const n = dn.of(c); if (!n || n === c || /\(\d{4}/.test(n) || /^(old|former)/i.test(n)) return; }
    CURRENCIES[c] = sym === c || sym.length > 3 ? c + ' ' : sym;
  });
})();
const curName = c => { try { return new Intl.DisplayNames([LANG.code || 'en'], { type: 'currency' }).of(c); } catch (e) { return c; } };
function currencyModal(title, current, onPick, note) {
  const all = Object.keys(CURRENCIES).sort((a, b) => (b === current) - (a === current) || curName(a).localeCompare(curName(b)));
  modal = { kind: 'html', pick: onPick, html: () => `<div class="modal" data-a="closemodal"><div class="mpanel" role="dialog" aria-label="${esc(title)}" style="max-width:480px"><div class="mhd">${ms('payments', 20)}<b class="grow">${esc(title)}</b><button class="icon" data-a="closemodal" aria-label="Close">${ms('close')}</button></div>
    <div class="mbd"><input class="field" id="cur-q" placeholder="Search ${all.length} currencies" autocomplete="off" style="margin:0 0 10px">
    <div class="curlist">${all.map(c => `<button class="currow ${c === current ? 'on' : ''}" data-a="curpick" data-c="${c}" data-s="${esc((c + ' ' + curName(c) + ' ' + CURRENCIES[c]).toLowerCase())}"><b class="cc">${c}</b><span class="grow ell">${esc(curName(c))}</span><span class="faint">${esc(CURRENCIES[c].trim())}</span>${c === current && note ? `<span class="faint">${esc(note)}</span>` : ''}</button>`).join('')}</div></div></div></div>` };
  render(); setTimeout(() => document.getElementById('cur-q')?.focus());
}
document.addEventListener('input', ev => {
  if (ev.target.id !== 'cur-q') return;
  const q = ev.target.value.trim().toLowerCase();
  document.querySelectorAll('.currow').forEach(b => { b.hidden = q && !b.dataset.s.includes(q); });
});

// ---------- splits: blanks share what's left, a colour per person, a coverage bar ----------
const PCOL = ['#8C6BB1', '#3F9A72', '#E0864F', '#3E86D6', '#D0609A', '#C29A2E', '#4FA7A0', '#7E68D6', '#D9534F', '#6C8A2E'];
const pcolor = (g, id) => PCOL[Math.max(0, g.members.findIndex(m => m.id === id)) % PCOL.length];
const blank = id => !String(form.v[id] == null ? '' : form.v[id]).trim();
// Exact or %: anyone left blank automatically shares whatever is still uncovered.
function vals() {
  const ids = Object.keys(form.inc).filter(k => form.inc[k]);
  if (form.type === 'equal') return Object.fromEntries(ids.map(k => [k, 1]));
  if (form.type !== 'exact' && form.type !== 'percent') return Object.fromEntries(Object.entries(form.v).filter(([k]) => form.inc[k]).map(([k, v]) => [k, parseFloat(v) || 0]));
  const g = G(), total = form.type === 'exact' ? formAmt(g) : 100, num = v => form.type === 'exact' ? (parseMoney(v) || 0) : (parseFloat(v) || 0);
  const out = {}, filled = ids.filter(id => !blank(id)), empty = ids.filter(blank);
  filled.forEach(id => { out[id] = num(form.v[id]); });
  const left = total - filled.reduce((s, id) => s + out[id], 0);
  if (empty.length && left > 0 && total > 0) {
    if (form.type === 'exact') Object.assign(out, largestRemainder(Math.round(left), empty.slice().sort().map(id => [id, 1])));
    else empty.forEach(id => { out[id] = left / empty.length; });
  }
  return out;
}
function coverBar(g, amt) {
  if (!(amt > 0) || (form.type !== 'exact' && form.type !== 'percent')) return '';
  const ids = g.members.map(m => m.id).filter(id => form.inc[id]), typed = ids.filter(id => !blank(id)), auto = ids.filter(blank);
  const part = id => form.type === 'exact' ? (parseMoney(form.v[id]) || 0) : Math.round(amt * (parseFloat(form.v[id]) || 0) / 100);
  const cov = typed.reduce((s, id) => s + part(id), 0), left = amt - cov, over = left < 0;
  const segs = typed.map(id => `<i style="width:${Math.min(100, part(id) / amt * 100).toFixed(2)}%;background:${pcolor(g, id)}" title="${esc(name(g, id))}"></i>`).join('');
  const autoSeg = auto.length && left > 0 ? `<i class="auto" style="width:${(left / amt * 100).toFixed(2)}%"></i>` : '';
  const msg = over ? `<span class="neg">${esc(formatMoney(-left, g.cur))} more than the bill</span>`
    : left === 0 ? `<span class="pos">${ms('check_circle', 15)} The whole bill is covered</span>`
    : auto.length ? `<span>${esc(formatMoney(left, g.cur))} left, shared by ${esc(auto.map(id => id === me(g) ? 'you' : name(g, id)).join(', '))}</span><button class="lnk" data-a="fillrest" title="Write the amounts into the boxes">Split what's left evenly</button>`
    : `<span>${esc(formatMoney(left, g.cur))} left to cover</span>`;
  return `<div class="cover ${over ? 'over' : ''}" aria-label="How much of the bill is covered"><div class="cbar">${segs}${autoSeg}</div><div class="row" style="font-size:13px;gap:8px"><b class="num">${esc(formatMoney(Math.min(cov, amt), g.cur))}</b><span class="faint">of ${esc(formatMoney(amt, g.cur))} covered</span><span class="grow"></span>${msg}</div>${typed.length ? '' : `<div class="faint" style="font-size:12.5px;margin-top:4px">Type an amount for anyone. Everyone you leave blank shares what's left.</div>`}</div>`;
}

// ---------- app lock (PIN, hashed with PBKDF2; never stored as typed) ----------
const b64 = u8 => btoa(String.fromCharCode(...u8));
async function pinHash(pin, salt) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(pin), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: Uint8Array.from(atob(salt), c => c.charCodeAt(0)), iterations: 150000 }, k, 256);
  return b64(new Uint8Array(bits));
}
let waitFlag = false;
let LOCKED = false, lastActive = Date.now(), lockTries = 0;
// wrong PINs are counted on the device (survives reloads): 5 free tries, then 30 s, 1 min, 5 min, 15 min, 1 hour
const LF = 'owestar.lockfail';
const lfGet = () => { try { return JSON.parse(localStorage.getItem(LF) || '{}'); } catch (e) { return {}; } };
const lfSet = o => { try { localStorage.setItem(LF, JSON.stringify(o)); } catch (e) { } };
const lfDelay = n => n < 5 ? 0 : [30, 60, 300, 900, 3600][Math.min(n - 5, 4)] * 1000;
const lfLeft = () => Math.max(0, (lfGet().until || 0) - Date.now());
const lfFmt = ms => { const s = Math.ceil(ms / 1000); return s >= 60 ? Math.ceil(s / 60) + ' min' : s + ' s'; };
function lockWipe() { try { Object.keys(localStorage).filter(k => k.startsWith('owestar')).forEach(k => localStorage.removeItem(k)); } catch (e) { } try { indexedDB.databases && indexedDB.databases().then(d => d.forEach(x => indexedDB.deleteDatabase(x.name))); } catch (e) { } setTimeout(() => location.reload(), 150); }
function lockNow() {
  const L = S.settings.lock; if (!L || LOCKED) return;
  LOCKED = true; let pin = '';
  const el = document.createElement('div'); el.id = 'lockscr'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Owestar is locked');
  const draw = (err) => { waitFlag = !!lfLeft(); el.innerHTML = `<div class="lockin">${LOGO(64)}<div class="lockt">${wordmark(30)}</div><div class="muted">${lfLeft() ? `<span class="neg">Too many wrong tries. Try again in ${lfFmt(lfLeft())}.</span>` : err ? `<span class="neg">Wrong PIN.${L.wipe ? ' ' + Math.max(0, 10 - (lfGet().n || 0)) + ' tries left before this device is erased.' : ''}</span>` : 'Enter your PIN to open'}</div>
    <div class="dots ${err ? 'shake' : ''}">${[0, 1, 2, 3, 4, 5].slice(0, Math.max(4, L.len || 4)).map(i => `<i class="${i < pin.length ? 'on' : ''}"></i>`).join('')}</div>
    <div class="keys">${[1, 2, 3, 4, 5, 6, 7, 8, 9, '', 0, '⌫'].map(k => k === '' ? '<span></span>' : `<button data-k="${k}" ${lfLeft() ? 'disabled' : ''}>${k}</button>`).join('')}</div>
    ${L.pk ? `<button class="gbtn" data-k="passkey" style="margin-top:10px">${ms('fingerprint', 18)} Use passkey</button>` : ''}
    <button class="lnk faint" data-k="forgot">Forgot your PIN?</button></div>`; };
  const tryIt = async () => {
    if (lfLeft()) { pin = ''; draw(); return; }
    const h = await pinHash(pin, L.salt);
    if (h === L.hash) { try { localStorage.removeItem(LF); } catch (x) { } unlockOK(); return; }
    const lf = lfGet(); lf.n = (lf.n || 0) + 1; lf.until = Date.now() + lfDelay(lf.n); lfSet(lf);
    if (L.wipe && lf.n >= 10) { lockWipe(); return; }
    lockTries++; pin = ''; draw(true); if (typeof haptic === 'function') haptic('error');
  };
  const unlockOK = () => { LOCKED = false; lockTries = 0; clearInterval(tick); el.classList.add('out'); setTimeout(() => el.remove(), 260); lastActive = Date.now(); document.removeEventListener('keydown', key, true); };
  const tick = setInterval(() => { if (!LOCKED) return clearInterval(tick); if (lfLeft() || waitFlag) { pin = ''; draw(); } }, 1000);
  const press = k => {
    if (k === 'forgot') { draw(); el.querySelector('.muted').innerHTML = 'Your PIN only lives on this device. If you’ve forgotten it, sign in again with an account key from another device (Settings › Account there), or erase this device’s data from the sign-in screen.'; return; }
    if (k === 'passkey') { if (typeof wowPasskeyGet === 'function') wowPasskeyGet(L.pk).then(ok => { if (ok) { try { localStorage.removeItem(LF); } catch (x) { } unlockOK(); } else { el.querySelector('.muted').innerHTML = '<span class="neg">Passkey didn’t match. Use your PIN.</span>'; } }); return; }
    if (lfLeft()) return;
    if (k === '⌫') pin = pin.slice(0, -1); else if (pin.length < 6) pin += k;
    draw(); if (pin.length === (L.len || 4)) setTimeout(tryIt, 60);
  };
  const key = ev => { if (!LOCKED) return; ev.stopPropagation(); ev.preventDefault(); if (lfLeft()) return; if (/^\d$/.test(ev.key)) press(ev.key); else if (ev.key === 'Backspace') press('⌫'); };
  el.addEventListener('click', ev => { const b = ev.target.closest('[data-k]'); if (b) press(b.dataset.k); });
  document.addEventListener('keydown', key, true);
  draw(); document.body.appendChild(el); if (L.pk && typeof wowPasskeyGet === 'function') setTimeout(() => { if (LOCKED) press('passkey'); }, 350);
  // Macs with Touch ID: unlock with a fingerprint, the PIN still works.
  if (DESK && DESK.touchIdCan) DESK.touchIdCan().then(can => { if (!can || !LOCKED) return;
    const tid = async () => { if (await DESK.touchId()) { LOCKED = false; lockTries = 0; el.classList.add('out'); setTimeout(() => el.remove(), 260); lastActive = Date.now(); document.removeEventListener('keydown', key, true); } };
    const add = () => { if (el.querySelector('.touchid')) return; const b = document.createElement('button'); b.className = 'gbtn touchid'; b.innerHTML = `${ms('fingerprint', 18)} Use Touch ID`; b.onclick = e => { e.stopPropagation(); tid(); }; el.querySelector('.lockin').appendChild(b); };
    const _d = draw; add(); new MutationObserver(add).observe(el, { childList: true }); tid(); });
}
['pointerdown', 'keydown', 'wheel'].forEach(ev => addEventListener(ev, () => { if (!LOCKED) lastActive = Date.now(); }, { passive: true }));
setInterval(() => { const L = S.settings && S.settings.lock; if (L && L.mins && !LOCKED && Date.now() - lastActive > L.mins * 6e4) lockNow(); }, 15e3);
document.addEventListener('visibilitychange', () => { const L = S.settings && S.settings.lock; if (document.hidden) lastActive = Math.min(lastActive, Date.now()); else if (L && L.mins && Date.now() - lastActive > L.mins * 6e4) lockNow(); });
function lockModal() {
  modal = { kind: 'html', html: () => `<div class="modal" data-a="closemodal"><div class="mpanel" role="dialog" aria-label="App lock" style="max-width:400px"><div class="mhd">${ms('lock', 20)}<b class="grow">Choose a PIN</b><button class="icon" data-a="closemodal" aria-label="Close">${ms('close')}</button></div>
    <div class="mbd"><div class="muted" style="margin-bottom:12px">4 to 6 digits. Anyone who opens Owestar on this device will need it.</div>
    <input class="field" id="pin1" type="password" inputmode="numeric" maxlength="6" placeholder="New PIN" autocomplete="new-password"><input class="field" id="pin2" type="password" inputmode="numeric" maxlength="6" placeholder="Type it again" autocomplete="new-password" style="margin-top:8px"><div class="err" id="pinerr" hidden></div></div>
    <div class="mft"><span class="grow"></span><button class="gbtn pro" data-a="pinsave">Turn on app lock</button></div></div></div>` };
  render(); setTimeout(() => document.getElementById('pin1')?.focus());
}
function lockSettings() {
  const L = S.settings.lock;
  return `<div class="sec">Security</div><div class="card setgroup"><div class="setrow"><div class="si" style="--c:#8C6BB1">${ms('lock')}</div><div class="grow"><div class="st">App lock</div><div class="sd">${L ? 'On. A PIN is needed to open Owestar on this device.' : 'Ask for a PIN when Owestar opens, so nobody else can see your balances.'}</div></div>${L ? `<div class="actions"><button class="gbtn sm" data-a="locknow">Lock now</button><button class="gbtn sm" data-a="lockchange">Change PIN</button><button class="gbtn sm danger" data-a="lockoff">Turn off</button></div>` : `<button class="gbtn sm pro" data-a="lockon">Turn on</button>`}</div>
    ${L ? `<div class="setrow"><div class="si" style="--c:#475467">${ms('timer')}</div><div class="grow"><div class="st">Lock automatically</div><div class="sd">After this long without using it</div></div><select class="datein" id="s-lockmins">${[[1, '1 minute'], [5, '5 minutes'], [15, '15 minutes'], [60, '1 hour'], [0, 'Only when it opens']].map(([v, l]) => `<option value="${v}" ${L.mins === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>` : ''}</div>`;
}

// ---------- 26 languages ----------
const LANGS = [['en', 'English'], ['es', 'Español'], ['zh', '中文'], ['hi', 'हिन्दी'], ['ar', 'العربية'], ['fr', 'Français'], ['pt', 'Português'], ['bn', 'বাংলা'], ['ru', 'Русский'], ['ur', 'اردو'], ['id', 'Bahasa Indonesia'], ['de', 'Deutsch'], ['ja', '日本語'], ['tr', 'Türkçe'], ['vi', 'Tiếng Việt'], ['ko', '한국어'], ['it', 'Italiano'], ['pl', 'Polski'], ['th', 'ไทย'], ['nl', 'Nederlands'], ['fil', 'Filipino'], ['fa', 'فارسی'], ['uk', 'Українська'], ['sw', 'Kiswahili'], ['ta', 'தமிழ்'], ['ro', 'Română']];
const RTL = ['ar', 'ur', 'fa'];
const I18N_KEYS = 'Overview|My groups|Friends|Messages|Rent & subs|Owe & pay|Insights|Settings|Search or add anything…|Add expense|Save expense|Settle up|New group|Paid by|Split between|How to split it|Equally|Exact amounts|Percentages|Shares|Details|Date|Repeat|Never|Cancel|Save|Everyone|Clear|Comments|History|Appearance|Theme|Light or dark|Language|Your data|Pay|Request|Mark paid|Budget|Delete expense|Scan a bill|Edit expense|What was it for?|Notes (optional)'.split('|');
const I18N = {
  es: 'Resumen|Mis grupos|Amigos|Mensajes|Alquiler y suscripciones|Deudas y pagos|Estadísticas|Ajustes|Busca o añade lo que sea…|Añadir gasto|Guardar gasto|Saldar cuentas|Nuevo grupo|Pagado por|Dividir entre|Cómo dividirlo|A partes iguales|Importes exactos|Porcentajes|Partes|Detalles|Fecha|Repetir|Nunca|Cancelar|Guardar|Todos|Borrar|Comentarios|Historial|Apariencia|Tema|Claro u oscuro|Idioma|Tus datos|Pagar|Solicitar|Marcar como pagado|Presupuesto|Eliminar gasto|Escanear una cuenta|Editar gasto|¿Para qué fue?|Notas (opcional)',
  zh: '概览|我的群组|好友|消息|房租与订阅|欠款与付款|统计|设置|搜索或添加任何内容…|添加支出|保存支出|结清|新建群组|付款人|分摊给|如何分摊|平均分摊|精确金额|百分比|份数|详情|日期|重复|从不|取消|保存|所有人|清除|评论|历史记录|外观|主题|浅色或深色|语言|你的数据|付款|请求付款|标记为已付|预算|删除支出|扫描账单|编辑支出|这笔钱用于什么？|备注（可选）',
  hi: 'अवलोकन|मेरे समूह|दोस्त|संदेश|किराया और सदस्यताएँ|देना और भुगतान|आँकड़े|सेटिंग्स|कुछ भी खोजें या जोड़ें…|खर्च जोड़ें|खर्च सहेजें|हिसाब चुकाएँ|नया समूह|किसने भुगतान किया|किनके बीच बाँटें|कैसे बाँटें|बराबर|सटीक राशि|प्रतिशत|हिस्से|विवरण|तारीख|दोहराएँ|कभी नहीं|रद्द करें|सहेजें|सभी|साफ़ करें|टिप्पणियाँ|इतिहास|दिखावट|थीम|लाइट या डार्क|भाषा|आपका डेटा|भुगतान करें|अनुरोध करें|भुगतान हुआ चिह्नित करें|बजट|खर्च हटाएँ|बिल स्कैन करें|खर्च संपादित करें|यह किस लिए था?|नोट्स (वैकल्पिक)',
  ar: 'نظرة عامة|مجموعاتي|الأصدقاء|الرسائل|الإيجار والاشتراكات|الديون والدفع|الإحصاءات|الإعدادات|ابحث أو أضف أي شيء…|إضافة مصروف|حفظ المصروف|تسوية الحساب|مجموعة جديدة|دفعه|التقسيم بين|طريقة التقسيم|بالتساوي|مبالغ محددة|نسب مئوية|حصص|التفاصيل|التاريخ|تكرار|أبدًا|إلغاء|حفظ|الجميع|مسح|التعليقات|السجل|المظهر|السمة|فاتح أو داكن|اللغة|بياناتك|ادفع|اطلب|تعليم كمدفوع|الميزانية|حذف المصروف|مسح فاتورة|تعديل المصروف|ما الغرض منه؟|ملاحظات (اختياري)',
  fr: 'Aperçu|Mes groupes|Amis|Messages|Loyer et abonnements|Dettes et paiements|Statistiques|Réglages|Rechercher ou ajouter…|Ajouter une dépense|Enregistrer la dépense|Régler|Nouveau groupe|Payé par|Partager entre|Comment partager|À parts égales|Montants exacts|Pourcentages|Parts|Détails|Date|Répéter|Jamais|Annuler|Enregistrer|Tout le monde|Effacer|Commentaires|Historique|Apparence|Thème|Clair ou sombre|Langue|Vos données|Payer|Demander|Marquer comme payé|Budget|Supprimer la dépense|Scanner une note|Modifier la dépense|C’était pour quoi ?|Notes (facultatif)',
  pt: 'Visão geral|Meus grupos|Amigos|Mensagens|Aluguel e assinaturas|Dívidas e pagamentos|Estatísticas|Configurações|Pesquise ou adicione qualquer coisa…|Adicionar despesa|Salvar despesa|Acertar contas|Novo grupo|Pago por|Dividir entre|Como dividir|Igualmente|Valores exatos|Porcentagens|Partes|Detalhes|Data|Repetir|Nunca|Cancelar|Salvar|Todos|Limpar|Comentários|Histórico|Aparência|Tema|Claro ou escuro|Idioma|Seus dados|Pagar|Cobrar|Marcar como pago|Orçamento|Excluir despesa|Escanear uma conta|Editar despesa|Foi para quê?|Notas (opcional)',
  bn: 'সারসংক্ষেপ|আমার গ্রুপ|বন্ধুরা|বার্তা|ভাড়া ও সাবস্ক্রিপশন|দেনা ও পরিশোধ|পরিসংখ্যান|সেটিংস|যেকোনো কিছু খুঁজুন বা যোগ করুন…|খরচ যোগ করুন|খরচ সংরক্ষণ করুন|হিসাব মেটান|নতুন গ্রুপ|কে দিয়েছে|কাদের মধ্যে ভাগ|কীভাবে ভাগ করবেন|সমানভাবে|নির্দিষ্ট পরিমাণ|শতাংশ|অংশ|বিস্তারিত|তারিখ|পুনরাবৃত্তি|কখনও না|বাতিল|সংরক্ষণ|সবাই|মুছুন|মন্তব্য|ইতিহাস|চেহারা|থিম|লাইট বা ডার্ক|ভাষা|আপনার ডেটা|পরিশোধ করুন|অনুরোধ করুন|পরিশোধিত চিহ্নিত করুন|বাজেট|খরচ মুছুন|বিল স্ক্যান করুন|খরচ সম্পাদনা|এটা কিসের জন্য?|নোট (ঐচ্ছিক)',
  ru: 'Обзор|Мои группы|Друзья|Сообщения|Аренда и подписки|Долги и оплата|Статистика|Настройки|Найти или добавить…|Добавить расход|Сохранить расход|Рассчитаться|Новая группа|Кто платил|Разделить между|Как разделить|Поровну|Точные суммы|Проценты|Доли|Подробности|Дата|Повторять|Никогда|Отмена|Сохранить|Все|Очистить|Комментарии|История|Оформление|Тема|Светлая или тёмная|Язык|Ваши данные|Оплатить|Запросить|Отметить как оплаченное|Бюджет|Удалить расход|Сканировать чек|Изменить расход|На что это было?|Заметки (необязательно)',
  ur: 'جائزہ|میرے گروپ|دوست|پیغامات|کرایہ اور سبسکرپشنز|ادھار اور ادائیگی|اعداد و شمار|ترتیبات|کچھ بھی تلاش کریں یا شامل کریں…|خرچ شامل کریں|خرچ محفوظ کریں|حساب برابر کریں|نیا گروپ|کس نے ادا کیا|کن میں تقسیم کریں|کیسے تقسیم کریں|برابر|درست رقم|فیصد|حصے|تفصیلات|تاریخ|دہرائیں|کبھی نہیں|منسوخ کریں|محفوظ کریں|سب|صاف کریں|تبصرے|تاریخچہ|ظاہری شکل|تھیم|روشن یا تاریک|زبان|آپ کا ڈیٹا|ادا کریں|درخواست کریں|ادا شدہ نشان لگائیں|بجٹ|خرچ حذف کریں|بل اسکین کریں|خرچ میں ترمیم|یہ کس لیے تھا؟|نوٹس (اختیاری)',
  id: 'Ringkasan|Grup saya|Teman|Pesan|Sewa & langganan|Utang & bayar|Statistik|Pengaturan|Cari atau tambahkan apa saja…|Tambah pengeluaran|Simpan pengeluaran|Lunasi|Grup baru|Dibayar oleh|Dibagi antara|Cara membaginya|Rata|Jumlah pasti|Persentase|Bagian|Detail|Tanggal|Ulangi|Tidak pernah|Batal|Simpan|Semua orang|Hapus|Komentar|Riwayat|Tampilan|Tema|Terang atau gelap|Bahasa|Data Anda|Bayar|Minta|Tandai lunas|Anggaran|Hapus pengeluaran|Pindai tagihan|Ubah pengeluaran|Untuk apa ini?|Catatan (opsional)',
  de: 'Übersicht|Meine Gruppen|Freunde|Nachrichten|Miete & Abos|Schulden & Zahlen|Statistik|Einstellungen|Suchen oder hinzufügen…|Ausgabe hinzufügen|Ausgabe speichern|Ausgleichen|Neue Gruppe|Bezahlt von|Aufteilen zwischen|Wie aufteilen|Gleichmäßig|Genaue Beträge|Prozent|Anteile|Details|Datum|Wiederholen|Nie|Abbrechen|Speichern|Alle|Leeren|Kommentare|Verlauf|Darstellung|Design|Hell oder dunkel|Sprache|Deine Daten|Bezahlen|Anfordern|Als bezahlt markieren|Budget|Ausgabe löschen|Rechnung scannen|Ausgabe bearbeiten|Wofür war das?|Notizen (optional)',
  ja: '概要|マイグループ|友だち|メッセージ|家賃とサブスク|貸し借りと支払い|統計|設定|検索または追加…|支出を追加|支出を保存|精算する|新しいグループ|支払った人|割り勘する人|分け方|均等に|金額を指定|割合|口数|詳細|日付|繰り返し|しない|キャンセル|保存|全員|クリア|コメント|履歴|外観|テーマ|ライトまたはダーク|言語|あなたのデータ|支払う|請求する|支払い済みにする|予算|支出を削除|レシートをスキャン|支出を編集|何の費用？|メモ（任意）',
  tr: 'Genel bakış|Gruplarım|Arkadaşlar|Mesajlar|Kira ve abonelikler|Borçlar ve ödeme|İstatistikler|Ayarlar|Ara veya ekle…|Harcama ekle|Harcamayı kaydet|Hesaplaş|Yeni grup|Ödeyen|Paylaşanlar|Nasıl bölünsün|Eşit|Tam tutarlar|Yüzdeler|Paylar|Ayrıntılar|Tarih|Tekrarla|Asla|İptal|Kaydet|Herkes|Temizle|Yorumlar|Geçmiş|Görünüm|Tema|Açık veya koyu|Dil|Verileriniz|Öde|İste|Ödendi olarak işaretle|Bütçe|Harcamayı sil|Fiş tara|Harcamayı düzenle|Ne içindi?|Notlar (isteğe bağlı)',
  vi: 'Tổng quan|Nhóm của tôi|Bạn bè|Tin nhắn|Tiền nhà & gói thuê bao|Nợ & thanh toán|Thống kê|Cài đặt|Tìm hoặc thêm bất cứ thứ gì…|Thêm khoản chi|Lưu khoản chi|Thanh toán hết|Nhóm mới|Người trả|Chia cho|Cách chia|Chia đều|Số tiền cụ thể|Phần trăm|Phần|Chi tiết|Ngày|Lặp lại|Không bao giờ|Hủy|Lưu|Mọi người|Xóa|Bình luận|Lịch sử|Giao diện|Chủ đề|Sáng hoặc tối|Ngôn ngữ|Dữ liệu của bạn|Trả tiền|Yêu cầu|Đánh dấu đã trả|Ngân sách|Xóa khoản chi|Quét hóa đơn|Sửa khoản chi|Khoản này để làm gì?|Ghi chú (tùy chọn)',
  ko: '개요|내 그룹|친구|메시지|월세 및 구독|빚과 송금|통계|설정|검색하거나 추가하기…|지출 추가|지출 저장|정산하기|새 그룹|결제한 사람|나눌 사람|나누는 방법|똑같이|정확한 금액|퍼센트|몫|세부 정보|날짜|반복|안 함|취소|저장|모두|지우기|댓글|기록|화면 모양|테마|라이트 또는 다크|언어|내 데이터|송금하기|요청하기|결제 완료로 표시|예산|지출 삭제|영수증 스캔|지출 편집|무엇에 쓴 돈인가요?|메모 (선택)',
  it: 'Panoramica|I miei gruppi|Amici|Messaggi|Affitto e abbonamenti|Debiti e pagamenti|Statistiche|Impostazioni|Cerca o aggiungi qualsiasi cosa…|Aggiungi spesa|Salva spesa|Salda i conti|Nuovo gruppo|Pagato da|Dividi tra|Come dividerla|In parti uguali|Importi esatti|Percentuali|Quote|Dettagli|Data|Ripeti|Mai|Annulla|Salva|Tutti|Cancella|Commenti|Cronologia|Aspetto|Tema|Chiaro o scuro|Lingua|I tuoi dati|Paga|Richiedi|Segna come pagato|Budget|Elimina spesa|Scansiona un conto|Modifica spesa|Per cosa era?|Note (facoltative)',
  pl: 'Przegląd|Moje grupy|Znajomi|Wiadomości|Czynsz i subskrypcje|Długi i płatności|Statystyki|Ustawienia|Szukaj lub dodaj cokolwiek…|Dodaj wydatek|Zapisz wydatek|Rozlicz się|Nowa grupa|Zapłacił(a)|Podziel między|Jak podzielić|Po równo|Dokładne kwoty|Procenty|Udziały|Szczegóły|Data|Powtarzaj|Nigdy|Anuluj|Zapisz|Wszyscy|Wyczyść|Komentarze|Historia|Wygląd|Motyw|Jasny lub ciemny|Język|Twoje dane|Zapłać|Poproś|Oznacz jako zapłacone|Budżet|Usuń wydatek|Zeskanuj rachunek|Edytuj wydatek|Na co to było?|Notatki (opcjonalnie)',
  th: 'ภาพรวม|กลุ่มของฉัน|เพื่อน|ข้อความ|ค่าเช่าและสมาชิก|หนี้และการจ่าย|สถิติ|การตั้งค่า|ค้นหาหรือเพิ่มอะไรก็ได้…|เพิ่มค่าใช้จ่าย|บันทึกค่าใช้จ่าย|เคลียร์บิล|กลุ่มใหม่|จ่ายโดย|หารกับ|วิธีหาร|หารเท่ากัน|ระบุจำนวนเงิน|เปอร์เซ็นต์|ส่วนแบ่ง|รายละเอียด|วันที่|ทำซ้ำ|ไม่ทำซ้ำ|ยกเลิก|บันทึก|ทุกคน|ล้าง|ความคิดเห็น|ประวัติ|รูปลักษณ์|ธีม|สว่างหรือมืด|ภาษา|ข้อมูลของคุณ|จ่าย|ขอเงิน|ทำเครื่องหมายว่าจ่ายแล้ว|งบประมาณ|ลบค่าใช้จ่าย|สแกนบิล|แก้ไขค่าใช้จ่าย|ค่าอะไร?|หมายเหตุ (ไม่บังคับ)',
  nl: 'Overzicht|Mijn groepen|Vrienden|Berichten|Huur & abonnementen|Schulden & betalen|Statistieken|Instellingen|Zoek of voeg iets toe…|Uitgave toevoegen|Uitgave opslaan|Verrekenen|Nieuwe groep|Betaald door|Verdelen over|Hoe verdelen|Gelijk|Exacte bedragen|Percentages|Delen|Details|Datum|Herhalen|Nooit|Annuleren|Opslaan|Iedereen|Wissen|Opmerkingen|Geschiedenis|Weergave|Thema|Licht of donker|Taal|Jouw gegevens|Betalen|Vragen|Markeer als betaald|Budget|Uitgave verwijderen|Bon scannen|Uitgave bewerken|Waar was het voor?|Notities (optioneel)',
  fil: 'Pangkalahatang-tanaw|Mga grupo ko|Mga kaibigan|Mga mensahe|Upa at subscription|Utang at bayad|Mga istatistika|Mga setting|Maghanap o magdagdag…|Magdagdag ng gastos|I-save ang gastos|Magbayaran|Bagong grupo|Nagbayad|Hatiin sa|Paano hatiin|Pantay-pantay|Eksaktong halaga|Porsiyento|Bahagi|Mga detalye|Petsa|Ulitin|Hindi kailanman|Kanselahin|I-save|Lahat|I-clear|Mga komento|Kasaysayan|Itsura|Tema|Maliwanag o madilim|Wika|Iyong data|Magbayad|Humingi|Markahan bilang bayad|Badyet|Burahin ang gastos|I-scan ang bill|I-edit ang gastos|Para saan ito?|Mga tala (opsyonal)',
  fa: 'نمای کلی|گروه‌های من|دوستان|پیام‌ها|اجاره و اشتراک‌ها|بدهی و پرداخت|آمار|تنظیمات|هر چیزی را جستجو یا اضافه کنید…|افزودن هزینه|ذخیره هزینه|تسویه حساب|گروه جدید|پرداخت‌کننده|تقسیم بین|نحوه تقسیم|مساوی|مبلغ دقیق|درصد|سهم|جزئیات|تاریخ|تکرار|هرگز|لغو|ذخیره|همه|پاک کردن|نظرات|تاریخچه|ظاهر|پوسته|روشن یا تیره|زبان|داده‌های شما|پرداخت|درخواست|علامت‌گذاری به‌عنوان پرداخت‌شده|بودجه|حذف هزینه|اسکن صورت‌حساب|ویرایش هزینه|برای چه بود؟|یادداشت (اختیاری)',
  uk: 'Огляд|Мої групи|Друзі|Повідомлення|Оренда та підписки|Борги та оплата|Статистика|Налаштування|Знайти або додати…|Додати витрату|Зберегти витрату|Розрахуватися|Нова група|Хто платив|Розділити між|Як розділити|Порівну|Точні суми|Відсотки|Частки|Деталі|Дата|Повторювати|Ніколи|Скасувати|Зберегти|Усі|Очистити|Коментарі|Історія|Вигляд|Тема|Світла чи темна|Мова|Ваші дані|Оплатити|Попросити|Позначити як оплачене|Бюджет|Видалити витрату|Сканувати чек|Редагувати витрату|На що це було?|Нотатки (необов’язково)',
  sw: 'Muhtasari|Vikundi vyangu|Marafiki|Ujumbe|Kodi na usajili|Madeni na malipo|Takwimu|Mipangilio|Tafuta au ongeza chochote…|Ongeza gharama|Hifadhi gharama|Malizana|Kikundi kipya|Amelipa|Gawanya kati ya|Jinsi ya kugawanya|Sawa kwa wote|Kiasi kamili|Asilimia|Hisa|Maelezo|Tarehe|Rudia|Kamwe|Ghairi|Hifadhi|Kila mtu|Futa|Maoni|Historia|Mwonekano|Mandhari|Mwanga au giza|Lugha|Data yako|Lipa|Omba|Weka alama imelipwa|Bajeti|Futa gharama|Changanua bili|Hariri gharama|Ilikuwa ya nini?|Maelezo ya ziada (si lazima)',
  ta: 'மேலோட்டம்|என் குழுக்கள்|நண்பர்கள்|செய்திகள்|வாடகை & சந்தாக்கள்|கடன் & செலுத்துதல்|புள்ளிவிவரம்|அமைப்புகள்|எதையும் தேடுங்கள் அல்லது சேருங்கள்…|செலவைச் சேர்|செலவைச் சேமி|கணக்கைத் தீர்|புதிய குழு|செலுத்தியவர்|யாருக்குள் பிரிப்பது|எப்படிப் பிரிப்பது|சமமாக|சரியான தொகை|சதவீதம்|பங்குகள்|விவரங்கள்|தேதி|மீண்டும்|ஒருபோதும் இல்லை|ரத்து செய்|சேமி|அனைவரும்|அழி|கருத்துகள்|வரலாறு|தோற்றம்|தீம்|ஒளி அல்லது இருள்|மொழி|உங்கள் தரவு|செலுத்து|கோரு|செலுத்தியதாகக் குறி|பட்ஜெட்|செலவை நீக்கு|பில்லை ஸ்கேன் செய்|செலவைத் திருத்து|இது எதற்காக?|குறிப்புகள் (விருப்பம்)',
  ro: 'Prezentare|Grupurile mele|Prieteni|Mesaje|Chirie și abonamente|Datorii și plăți|Statistici|Setări|Caută sau adaugă orice…|Adaugă cheltuială|Salvează cheltuiala|Achită|Grup nou|Plătit de|Împarte între|Cum se împarte|În mod egal|Sume exacte|Procente|Părți|Detalii|Data|Repetă|Niciodată|Anulează|Salvează|Toată lumea|Șterge|Comentarii|Istoric|Aspect|Temă|Luminos sau întunecat|Limbă|Datele tale|Plătește|Cere|Marchează ca plătit|Buget|Șterge cheltuiala|Scanează o notă|Editează cheltuiala|Pentru ce a fost?|Note (opțional)',
};
const LANG = { code: 'en', map: null };
function setLang(code) {
  const ok = LANGS.some(l => l[0] === code) ? code : 'en';
  LANG.code = ok;
  const arr = I18N[ok] ? I18N[ok].split('|') : null;
  LANG.map = arr && arr.length === I18N_KEYS.length ? new Map(I18N_KEYS.map((k, i) => [k, arr[i]])) : null;
  document.documentElement.lang = ok; document.documentElement.dir = RTL.includes(ok) ? 'rtl' : 'ltr';
  translate(document.body);
}
function autoLang() { const n = (navigator.languages || [navigator.language || 'en']).map(x => x.toLowerCase()); for (const l of n) { const b = l.split('-')[0] === 'tl' ? 'fil' : l.split('-')[0]; if (LANGS.some(x => x[0] === b)) return b; } return 'en'; }
function translate(root) {
  if (!LANG.map || !root) return;
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n; (n = w.nextNode());) { const s = n.nodeValue.trim(); if (s && LANG.map.has(s)) n.nodeValue = n.nodeValue.replace(s, LANG.map.get(s)); }
  root.querySelectorAll && root.querySelectorAll('[placeholder],[aria-label],[title]').forEach(el => ['placeholder', 'aria-label', 'title'].forEach(a => { const v = el.getAttribute(a); if (v && LANG.map.has(v)) el.setAttribute(a, LANG.map.get(v)); }));
}
new MutationObserver(ms_ => { if (!LANG.map) return; ms_.forEach(m => m.addedNodes.forEach(n => n.nodeType === 1 ? translate(n) : n.nodeType === 3 && n.parentNode && translate(n.parentNode))); }).observe(document.documentElement, { childList: true, subtree: true });
function langSettings() {
  const cur = S.settings.lang || 'auto';
  return `<div class="sec">Language</div><div class="card setgroup"><div class="setrow"><div class="si" style="--c:#3E86D6">${ms('translate')}</div><div class="grow"><div class="st">Language</div><div class="sd">${LANGS.length} languages. Auto follows your device. Numbers and dates use your region either way.</div></div><select class="datein" id="s-lang"><option value="auto" ${cur === 'auto' ? 'selected' : ''}>Auto (${esc((LANGS.find(l => l[0] === autoLang()) || LANGS[0])[1])})</option>${LANGS.map(([k, l]) => `<option value="${k}" ${cur === k ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></div></div>`;
}

// ---------- hooks ----------
const _settingsScreen = settingsScreen;
settingsScreen = function () {
  let h = _settingsScreen();
  const i = h.indexOf('<div class="sec">', h.indexOf('<div class="sec">Appearance</div>') + 10);
  h = i > 0 ? h.slice(0, i) + saverSettings() + h.slice(i) : h;
  return h.replace('<div class="sec">Your data</div>', langSettings() + lockSettings() + '<div class="sec">Your data</div>');
};
function extrasClick(a, t) {
  if (saverClick(a)) return true;
  if (a === 'pickcur') { const g = G(), gc = groupCode(g); currencyModal('Paid in which currency?', form.cur || gc, c => { if (form.cur !== c) { form.cur = c; form.rate = ''; const lk = (g.rates || {})[c]; if (lk) form.rate = String(lk); else if (c !== gc) setTimeout(() => app.querySelector('[data-a=getrate]')?.click(), 30); } }, (form.cur || gc) === gc ? 'group currency' : ''); return true; }
  if (a === 'curpick') { const fn = modal && modal.pick; modal = null; if (fn) fn(t.dataset.c); render(); return true; }
  if (a === 'lockon' || a === 'lockchange') { lockModal(); return true; }
  if (a === 'lockoff') { delete S.settings.lock; save(); render(); say('App lock is off'); return true; }
  if (a === 'locknow') { lockNow(); return true; }
  if (a === 'pinsave') {
    const p1 = document.getElementById('pin1').value, p2 = document.getElementById('pin2').value, err = document.getElementById('pinerr');
    const bad = !/^\d{4,6}$/.test(p1) ? 'Use 4 to 6 digits.' : p1 !== p2 ? 'The two PINs don’t match.' : '';
    if (bad) { err.textContent = bad; err.hidden = false; return true; }
    const salt = b64(crypto.getRandomValues(new Uint8Array(16)));
    pinHash(p1, salt).then(hash => { S.settings.lock = { salt, hash, len: p1.length, mins: (S.settings.lock && S.settings.lock.mins) ?? 5 }; save(); modal = null; render(); say('App lock is on'); });
    return true;
  }
  if (a === 'copysum') { const g = G(); copy(summary(g), 'Summary copied. Paste it in your group chat.'); return true; }
  return false;
}
function extrasChange(t) {
  if (saverChange(t)) return true;
  if (t.id === 's-lang') { S.settings.lang = t.value; save(); setLang(t.value === 'auto' ? autoLang() : t.value); render(); return true; }
  if (t.id === 's-lockmins') { S.settings.lock.mins = +t.value; save(); return true; }
  return false;
}
// Unread money on the dock/taskbar icon: how many people you're square with is not news; open balances are.
function updateBadge() { try { const n = S.friends.filter(f => friendBal(f).net).length; if (navigator.setAppBadge) n ? navigator.setAppBadge(n) : navigator.clearAppBadge(); } catch (e) { /* unsupported */ } }
setInterval(updateBadge, 6e4);
function extrasBoot() { setLang(S.settings.lang && S.settings.lang !== 'auto' ? S.settings.lang : autoLang()); if (S.settings.lock) lockNow(); updateBadge(); runRepeats(); }
// Sideways phones and short windows: a flag the styles use to tuck things out of the way.
try { new ResizeObserver(() => { const s = app.clientHeight < 520 && app.clientWidth > app.clientHeight; if (s) app.dataset.short = '1'; else delete app.dataset.short; }).observe(app); } catch (e) { /* old engine */ }
