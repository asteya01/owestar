/* Language: the app follows whatever language you type.
   - Type a sentence in Spanish, Japanese, Russian... anywhere (a note, a description, a chat, Pip) and the whole app switches, with an Undo.
   - Detects by script (Japanese, Korean, Chinese, Hindi, Arabic, Cyrillic, Thai, Bengali, Tamil) and, for Latin scripts, by common words and letters.
   - Extends extras.js: far more of the screen is translated for nine languages, names inside phrases are kept ("Sam te debe"),
     and switching back to English restores every word. Everything else falls back to English, never to a wrong word.
   - Settings > Language > "Switch language as I type" turns it off. Nothing you type is sent anywhere: detection runs on this device. */

// ---------- more words, nine languages: es fr de pt it ja zh ko ru ----------
const LX_CODES = ['es', 'fr', 'de', 'pt', 'it', 'ja', 'zh', 'ko', 'ru'];
const LX_ROWS = `
Add | Añadir | Ajouter | Hinzufügen | Adicionar | Aggiungi | 追加 | 添加 | 추가 | Добавить
Add bill | Añadir factura | Ajouter une facture | Rechnung hinzufügen | Adicionar conta | Aggiungi bolletta | 請求書を追加 | 添加账单 | 청구서 추가 | Добавить счёт
Add event | Añadir evento | Ajouter un événement | Termin hinzufügen | Adicionar evento | Aggiungi evento | 予定を追加 | 添加事件 | 일정 추가 | Добавить событие
Add friend | Añadir amigo | Ajouter un ami | Freund hinzufügen | Adicionar amigo | Aggiungi amico | 友だちを追加 | 添加好友 | 친구 추가 | Добавить друга
Add subscription | Añadir suscripción | Ajouter un abonnement | Abo hinzufügen | Adicionar assinatura | Aggiungi abbonamento | サブスクを追加 | 添加订阅 | 구독 추가 | Добавить подписку
Add to calendar | Añadir al calendario | Ajouter au calendrier | Zum Kalender hinzufügen | Adicionar ao calendário | Aggiungi al calendario | カレンダーに追加 | 添加到日历 | 캘린더에 추가 | Добавить в календарь
Agenda | Agenda | Agenda | Agenda | Agenda | Agenda | 予定一覧 | 日程 | 일정표 | Повестка
All time | Todo el tiempo | Depuis toujours | Gesamt | Todo o período | Sempre | すべての期間 | 全部时间 | 전체 기간 | За всё время
Amount | Importe | Montant | Betrag | Valor | Importo | 金額 | 金额 | 금액 | Сумма
Activity | Actividad | Activité | Aktivität | Atividade | Attività | アクティビティ | 动态 | 활동 | Активность
Back | Atrás | Retour | Zurück | Voltar | Indietro | 戻る | 返回 | 뒤로 | Назад
Calendar | Calendario | Calendrier | Kalender | Calendário | Calendario | カレンダー | 日历 | 캘린더 | Календарь
Camera | Cámara | Appareil photo | Kamera | Câmera | Fotocamera | カメラ | 相机 | 카메라 | Камера
Category | Categoría | Catégorie | Kategorie | Categoria | Categoria | カテゴリ | 类别 | 카테고리 | Категория
Change | Cambiar | Modifier | Ändern | Alterar | Cambia | 変更 | 更改 | 변경 | Изменить
Close | Cerrar | Fermer | Schließen | Fechar | Chiudi | 閉じる | 关闭 | 닫기 | Закрыть
Coming up | Próximamente | À venir | Demnächst | Em breve | In arrivo | 今後の予定 | 即将到来 | 예정 | Скоро
Continue with Apple | Continuar con Apple | Continuer avec Apple | Weiter mit Apple | Continuar com Apple | Continua con Apple | Appleで続ける | 通过 Apple 继续 | Apple로 계속 | Продолжить с Apple
Continue with Google | Continuar con Google | Continuer avec Google | Weiter mit Google | Continuar com Google | Continua con Google | Googleで続ける | 通过 Google 继续 | Google로 계속 | Продолжить с Google
Dark | Oscuro | Sombre | Dunkel | Escuro | Scuro | ダーク | 深色 | 다크 | Тёмная
Light | Claro | Clair | Hell | Claro | Chiaro | ライト | 浅色 | 라이트 | Светлая
Deadline | Fecha límite | Échéance | Frist | Prazo | Scadenza | 期限 | 截止日期 | 마감일 | Срок
Delete | Eliminar | Supprimer | Löschen | Excluir | Elimina | 削除 | 删除 | 삭제 | Удалить
Download | Descargar | Télécharger | Herunterladen | Baixar | Scarica | ダウンロード | 下载 | 다운로드 | Скачать
Event | Evento | Événement | Termin | Evento | Evento | 予定 | 事件 | 일정 | Событие
Expense | Gasto | Dépense | Ausgabe | Despesa | Spesa | 支出 | 支出 | 지출 | Расход
Export CSV | Exportar CSV | Exporter en CSV | CSV exportieren | Exportar CSV | Esporta CSV | CSVを書き出す | 导出 CSV | CSV 내보내기 | Экспорт CSV
General | General | Général | Allgemein | Geral | Generale | 一般 | 常规 | 일반 | Общее
Get started | Empezar | Commencer | Los geht’s | Começar | Inizia | はじめる | 开始使用 | 시작하기 | Начать
Groups | Grupos | Groupes | Gruppen | Grupos | Gruppi | グループ | 群组 | 그룹 | Группы
Home | Inicio | Accueil | Start | Início | Home | ホーム | 首页 | 홈 | Главная
Install | Instalar | Installer | Installieren | Instalar | Installa | インストール | 安装 | 설치 | Установить
Invite | Invitar | Inviter | Einladen | Convidar | Invita | 招待 | 邀请 | 초대 | Пригласить
Manage | Gestionar | Gérer | Verwalten | Gerenciar | Gestisci | 管理 | 管理 | 관리 | Управление
Month | Mes | Mois | Monat | Mês | Mese | 月 | 月 | 월 | Месяц
Monthly bills | Facturas mensuales | Factures mensuelles | Monatliche Rechnungen | Contas mensais | Bollette mensili | 毎月の請求 | 每月账单 | 월별 청구서 | Ежемесячные счета
Monthly budgets | Presupuestos mensuales | Budgets mensuels | Monatsbudgets | Orçamentos mensais | Budget mensili | 月次予算 | 每月预算 | 월 예산 | Месячные бюджеты
More | Más | Plus | Mehr | Mais | Altro | その他 | 更多 | 더보기 | Ещё
More options | Más opciones | Plus d’options | Weitere Optionen | Mais opções | Altre opzioni | その他のオプション | 更多选项 | 옵션 더보기 | Больше параметров
New expense | Nuevo gasto | Nouvelle dépense | Neue Ausgabe | Nova despesa | Nuova spesa | 新しい支出 | 新建支出 | 새 지출 | Новый расход
Next month | Mes siguiente | Mois suivant | Nächster Monat | Próximo mês | Mese successivo | 来月 | 下个月 | 다음 달 | Следующий месяц
Previous month | Mes anterior | Mois précédent | Vorheriger Monat | Mês anterior | Mese precedente | 先月 | 上个月 | 이전 달 | Предыдущий месяц
Nothing planned | Nada planeado | Rien de prévu | Nichts geplant | Nada planejado | Niente in programma | 予定なし | 暂无安排 | 예정 없음 | Ничего не запланировано
Notes | Notas | Notes | Notizen | Notas | Note | メモ | 备注 | 메모 | Заметки
Notifications | Notificaciones | Notifications | Mitteilungen | Notificações | Notifiche | 通知 | 通知 | 알림 | Уведомления
Open | Abrir | Ouvrir | Öffnen | Abrir | Apri | 開く | 打开 | 열기 | Открыть
Overall, you’re owed | En total, te deben | Au total, on vous doit | Insgesamt bekommst du | No total, devem a você | In totale, ti devono | 全体で受け取り予定 | 总体上，别人欠你 | 전체적으로 받을 돈 | В целом вам должны
Owe | Deuda | Dû | Schulden | Dívida | Debiti | 借り | 欠款 | 빚 | Долги
Owed to you | Te deben | On vous doit | Du bekommst | Devem a você | Ti devono | 受け取り | 别人欠你 | 받을 돈 | Вам должны
Pay in parts | Pagar a plazos | Payer en plusieurs fois | In Teilen zahlen | Pagar em partes | Paga a rate | 分割で支払う | 分期支付 | 나눠서 내기 | Платить частями
Payment history | Historial de pagos | Historique des paiements | Zahlungsverlauf | Histórico de pagamentos | Cronologia pagamenti | 支払い履歴 | 付款记录 | 결제 내역 | История платежей
Payments recorded | Pagos registrados | Paiements enregistrés | Erfasste Zahlungen | Pagamentos registrados | Pagamenti registrati | 記録した支払い | 已记录的付款 | 기록된 결제 | Записанные платежи
Per month | Al mes | Par mois | Pro Monat | Por mês | Al mese | 月払い | 按月 | 월간 | В месяц
Per year | Al año | Par an | Pro Jahr | Por ano | All’anno | 年払い | 按年 | 연간 | В год
Premium | Premium | Premium | Premium | Premium | Premium | プレミアム | 高级版 | 프리미엄 | Премиум
Quick add | Añadir rápido | Ajout rapide | Schnell hinzufügen | Adição rápida | Aggiunta rapida | クイック追加 | 快速添加 | 빠른 추가 | Быстро добавить
Recent activity | Actividad reciente | Activité récente | Letzte Aktivität | Atividade recente | Attività recente | 最近のアクティビティ | 最近动态 | 최근 활동 | Недавняя активность
Recently deleted | Eliminado recientemente | Supprimés récemment | Zuletzt gelöscht | Excluídos recentemente | Eliminati di recente | 最近削除した項目 | 最近删除 | 최근 삭제됨 | Недавно удалённые
Remind | Recordar | Rappeler | Erinnern | Lembrar | Ricorda | リマインド | 提醒 | 알림 | Напомнить
Remind everyone | Recordar a todos | Rappeler à tous | Alle erinnern | Lembrar todos | Ricorda a tutti | 全員にリマインド | 提醒所有人 | 모두에게 알림 | Напомнить всем
Remove | Quitar | Retirer | Entfernen | Remover | Rimuovi | 削除 | 移除 | 제거 | Убрать
Restaurants | Restaurantes | Restaurants | Restaurants | Restaurantes | Ristoranti | レストラン | 餐厅 | 식당 | Рестораны
Scan a receipt | Escanear un recibo | Scanner un reçu | Beleg scannen | Escanear um recibo | Scansiona uno scontrino | レシートをスキャン | 扫描收据 | 영수증 스캔 | Сканировать чек
Search | Buscar | Rechercher | Suchen | Buscar | Cerca | 検索 | 搜索 | 검색 | Поиск
See all | Ver todo | Tout voir | Alle anzeigen | Ver tudo | Vedi tutto | すべて表示 | 查看全部 | 모두 보기 | Показать все
Share link | Compartir enlace | Partager le lien | Link teilen | Compartilhar link | Condividi link | リンクを共有 | 分享链接 | 링크 공유 | Поделиться ссылкой
Shared subscriptions | Suscripciones compartidas | Abonnements partagés | Geteilte Abos | Assinaturas compartilhadas | Abbonamenti condivisi | 共有サブスク | 共享订阅 | 공유 구독 | Общие подписки
Skip it | Omitir | Passer | Überspringen | Pular | Salta | スキップ | 跳过 | 건너뛰기 | Пропустить
Someone new | Alguien nuevo | Quelqu’un de nouveau | Neue Person | Alguém novo | Qualcuno di nuovo | 新しい人 | 新的人 | 새로운 사람 | Новый человек
Split rent | Dividir el alquiler | Partager le loyer | Miete teilen | Dividir o aluguel | Dividi l’affitto | 家賃を割る | 分摊房租 | 월세 나누기 | Разделить аренду
Subscriptions | Suscripciones | Abonnements | Abos | Assinaturas | Abbonamenti | サブスク | 订阅 | 구독 | Подписки
Today | Hoy | Aujourd’hui | Heute | Hoje | Oggi | 今日 | 今天 | 오늘 | Сегодня
Type it like a text | Escríbelo como un mensaje | Écris-le comme un SMS | Schreib es wie eine Nachricht | Digite como uma mensagem | Scrivilo come un messaggio | メッセージのように入力 | 像发消息一样输入 | 문자처럼 입력하세요 | Напишите как сообщение
View all groups | Ver todos los grupos | Voir tous les groupes | Alle Gruppen anzeigen | Ver todos os grupos | Vedi tutti i gruppi | すべてのグループを見る | 查看所有群组 | 모든 그룹 보기 | Все группы
What was it for? (Dinner, Uber, Rent…) | ¿Para qué fue? (Cena, Uber, Alquiler…) | C’était pour quoi ? (Dîner, Uber, Loyer…) | Wofür war es? (Essen, Uber, Miete …) | Para que foi? (Jantar, Uber, Aluguel…) | Per cosa era? (Cena, Uber, Affitto…) | 何の支出？（夕食、Uber、家賃など） | 这是用于什么？（晚餐、打车、房租…） | 무엇에 쓴 돈인가요? (저녁, 우버, 월세…) | На что это было? (Ужин, Uber, Аренда…)
Who is it with? | ¿Con quién? | Avec qui ? | Mit wem? | Com quem? | Con chi? | 誰と？ | 和谁一起？ | 누구와 함께인가요? | С кем?
Who owes what | Quién debe qué | Qui doit quoi | Wer wem was schuldet | Quem deve o quê | Chi deve cosa | 誰がいくら借りているか | 谁欠谁多少 | 누가 얼마를 빚졌나 | Кто кому сколько должен
You owe | Debes | Tu dois | Du schuldest | Você deve | Devi | あなたの借り | 你欠 | 내가 줄 돈 | Вы должны
You paid | Pagaste | Tu as payé | Du hast bezahlt | Você pagou | Hai pagato | あなたが支払い | 你付了款 | 내가 결제 | Вы заплатили
Your groups | Tus grupos | Tes groupes | Deine Gruppen | Seus grupos | I tuoi gruppi | あなたのグループ | 你的群组 | 내 그룹 | Ваши группы
Your share | Tu parte | Ta part | Dein Anteil | Sua parte | La tua quota | あなたの負担分 | 你的份额 | 내 몫 | Ваша доля
You’re owed | Te deben | On te doit | Du bekommst | Devem a você | Ti devono | 受け取り | 别人欠你 | 받을 돈 | Вам должны
owes you | te debe | te doit | schuldet dir | deve a você | ti deve | があなたに借りています | 欠你 | 나에게 빚짐 | должен(а) вам
you lent | prestaste | tu as prêté | du hast geliehen | você emprestou | hai prestato | あなたが貸した | 你借出 | 내가 빌려줌 | вы одолжили
you borrowed | pediste prestado | tu as emprunté | du hast geliehen bekommen | você pegou emprestado | hai preso in prestito | あなたが借りた | 你借入 | 내가 빌림 | вы заняли
Everyone square, every time. | Todos en paz, siempre. | Tout le monde quitte, à chaque fois. | Alle quitt, jedes Mal. | Todo mundo em dia, sempre. | Tutti pari, ogni volta. | みんなスッキリ、いつでも。 | 人人两清，每一次。 | 모두 깔끔하게, 언제나. | Все в расчёте, каждый раз.
Good evening. | Buenas noches. | Bonsoir. | Guten Abend. | Boa noite. | Buonasera. | こんばんは。 | 晚上好。 | 좋은 저녁이에요. | Добрый вечер.
Good morning. | Buenos días. | Bonjour. | Guten Morgen. | Bom dia. | Buongiorno. | おはようございます。 | 早上好。 | 좋은 아침이에요. | Доброе утро.
Good afternoon. | Buenas tardes. | Bonjour. | Guten Tag. | Boa tarde. | Buon pomeriggio. | こんにちは。 | 下午好。 | 좋은 오후예요. | Добрый день.
Group spent | Gasto del grupo | Dépenses du groupe | Gruppenausgaben | Gasto do grupo | Spesa del gruppo | グループの支出 | 群组支出 | 그룹 지출 | Расходы группы
Scan a bill | Escanear una cuenta | Scanner une addition | Rechnung scannen | Escanear uma conta | Scansiona un conto | 請求書をスキャン | 扫描账单 | 청구서 스캔 | Сканировать счёт
Settings and your account | Ajustes y tu cuenta | Réglages et ton compte | Einstellungen und dein Konto | Configurações e sua conta | Impostazioni e il tuo account | 設定とアカウント | 设置和你的账户 | 설정 및 계정 | Настройки и аккаунт
Smooth motion | Movimiento suave | Animations fluides | Sanfte Bewegung | Movimento suave | Movimento fluido | なめらかな動き | 流畅动效 | 부드러운 움직임 | Плавная анимация
Switch language as I type | Cambiar de idioma al escribir | Changer de langue selon ce que j’écris | Sprache beim Tippen wechseln | Mudar de idioma ao digitar | Cambia lingua mentre scrivo | 入力した言語に自動で切り替え | 根据输入自动切换语言 | 입력하는 언어로 자동 전환 | Менять язык по мере ввода
{x} owes you | {x} te debe | {x} te doit | {x} schuldet dir | {x} deve a você | {x} ti deve | {x}があなたに借りています | {x}欠你 | {x}님이 나에게 빚졌어요 | {x} должен(а) вам
You owe {x} | Le debes a {x} | Tu dois à {x} | Du schuldest {x} | Você deve a {x} | Devi a {x} | {x}に借りています | 你欠{x} | {x}님에게 빚졌어요 | Вы должны {x}
{x} paid you back | {x} te devolvió el dinero | {x} t’a remboursé | {x} hat dich zurückbezahlt | {x} te pagou de volta | {x} ti ha restituito | {x}が返金しました | {x}已还你钱 | {x}님이 갚았어요 | {x} вернул(а) вам долг
Delete {x} | Eliminar {x} | Supprimer {x} | {x} löschen | Excluir {x} | Elimina {x} | {x}を削除 | 删除{x} | {x} 삭제 | Удалить {x}
Remove {x} | Quitar {x} | Retirer {x} | {x} entfernen | Remover {x} | Rimuovi {x} | {x}を外す | 移除{x} | {x} 제거 | Убрать {x}
Remind me about {x} | Recuérdame {x} | Me rappeler {x} | Erinnere mich an {x} | Lembrar de {x} | Ricordami {x} | {x}をリマインド | 提醒我{x} | {x} 알림 받기 | Напомнить о {x}
Mark {x} as paid | Marcar a {x} como pagado | Marquer {x} comme payé | {x} als bezahlt markieren | Marcar {x} como pago | Segna {x} come pagato | {x}を支払い済みにする | 将{x}标记为已付 | {x}님 결제 완료로 표시 | Отметить, что {x} заплатил(а)
Pay {x} | Pagar a {x} | Payer {x} | {x} bezahlen | Pagar {x} | Paga {x} | {x}に支払う | 付款给{x} | {x}님에게 송금 | Заплатить {x}
Settled up with {x} | Cuentas saldadas con {x} | Réglé avec {x} | Mit {x} ausgeglichen | Contas acertadas com {x} | Conti saldati con {x} | {x}と精算しました | 已与{x}结清 | {x}님과 정산했어요 | Рассчитались с {x}
`;
const LX = { map: {}, pats: {} };
LX_ROWS.trim().split('\n').forEach(line => {
  const f = line.split(' | '); if (f.length !== 10) return;
  LX_CODES.forEach((c, i) => {
    if (f[0].includes('{x}')) {
      const esc_ = f[0].replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace('{x}', '([A-ZÀ-Þ0-9\\u00C0-\\uFFFF].*)'), to = f[i + 1];
      (LX.pats[c] = LX.pats[c] || []).push([new RegExp('^' + esc_ + '$'), m => to.replace('{x}', m[1])]);
    } else (LX.map[c] = LX.map[c] || new Map()).set(f[0], f[i + 1]);
  });
});

// ---------- translate(): remembers the English, restores it, keeps names ----------
const lxSeen = new Map();   // text node -> {o: english, t: translated}
const lxAttr = new Map();   // element -> {attr: {o, t}}
function lxLookup(s) {
  if (!LANG.map) return null;
  if (LANG.map.has(s)) return LANG.map.get(s);
  const ps = LX.pats[LANG.code]; if (ps) for (const [re, f] of ps) { const m = s.match(re); if (m) return f(m); }
  return null;
}
translate = function (root) {
  if (!root) return;
  if (!LANG.map) {   // English again: put every word back
    lxSeen.forEach((r, n) => { if (n.isConnected && n.nodeValue.trim() === r.t) n.nodeValue = n.nodeValue.replace(r.t, r.o); }); lxSeen.clear();
    lxAttr.forEach((o, el) => Object.keys(o).forEach(a => { if (el.getAttribute(a) === o[a].t) el.setAttribute(a, o[a].o); })); lxAttr.clear(); return;
  }
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  for (let n; (n = w.nextNode());) {
    if (n.parentElement && n.parentElement.closest('input,textarea,script,style,[data-nolang],.msgbody,.bubble .txt')) continue;
    const raw = n.nodeValue, s = raw.trim(); if (!s) continue;
    const rec = lxSeen.get(n), base = rec && rec.t === s ? rec.o : s, t = lxLookup(base);
    if (t != null && t !== s) { n.nodeValue = raw.replace(s, t); lxSeen.set(n, { o: base, t }); }
  }
  if (root.querySelectorAll) root.querySelectorAll('[placeholder],[aria-label],[title]').forEach(el => ['placeholder', 'aria-label', 'title'].forEach(a => {
    const v = el.getAttribute(a); if (!v) return; const o = (lxAttr.get(el) || {})[a], base = o && o.t === v ? o.o : v, t = lxLookup(base);
    if (t != null && t !== v) { el.setAttribute(a, t); const m = lxAttr.get(el) || {}; m[a] = { o: base, t }; lxAttr.set(el, m); }
  }));
  if (lxSeen.size > 6000) lxSeen.forEach((r, n) => { if (!n.isConnected) lxSeen.delete(n); });
};
{
  const _sl = setLang;
  setLang = function (code) {
    _sl(code);
    const ex = LX.map[LANG.code];
    if (ex) { LANG.map = LANG.map || new Map(); ex.forEach((v, k) => LANG.map.set(k, v)); }
    lxSeen.clear(); lxAttr.clear(); translate(document.body);
  };
}

// ---------- detecting what you type ----------
const LD_SCRIPTS = [['ja', /[぀-ヿ]/g, 2], ['ko', /[가-힯]/g, 2], ['hi', /[ऀ-ॿ]/g, 3], ['bn', /[ঀ-৿]/g, 3], ['ta', /[஀-௿]/g, 3],
  ['th', /[฀-๿]/g, 3], ['ar', /[؀-ۿ]/g, 3], ['ru', /[Ѐ-ӿ]/g, 4], ['zh', /[一-鿿]/g, 2]];
const LD_WORDS = {
  en: 'the and you for that with this have are was not but what your from they will would there their about which when can just like how all out get one our me my is it to of in on at be do we if so or an',
  es: 'estoy tengo quiero anoche ayer todos hola el la los las de que y en un una es por con para no se lo su al como más pero sus le ya o este sí porque esta entre cuando muy sin sobre también me hasta hay donde quien desde todo nos durante estoy gracias hola',
  fr: 'je suis nous vous dois très être fait peux veux le la les des du de un une et est en que qui dans pour pas sur au avec ce il elle nous vous ils je tu ne se son sa ses mais ou où plus par cette ont été très merci bonjour comme',
  de: 'der die das und ist nicht ein eine zu den dem mit von auf für ich du er sie es wir ihr auch als aber oder wie wenn noch nur bei nach über schon sehr danke hallo habe haben wird',
  pt: 'eu você não está obrigado ontem tudo muito fiz paguei o a os as de que e do da em um uma para com não se na no por mais mas foi ao ele ela seu sua ou ser quando muito há nos já está eu também só pelo pela até isso obrigado olá você',
  it: 'il lo la i gli le di che e un una è per con non si da in su al come più ma sono ho hai ha ci mi ti anche questo questa quando molto grazie ciao se nel della degli',
  nl: 'de het een en van ik te dat die in is niet op aan met als voor zijn er maar om hij zij ze wat ook nog naar bij dan wel dit uit hebben heb je wij jij dank hallo',
  pl: 'i w nie na to się z że do jest jak ale po co tak za od czy już tylko będzie mnie być dla mi ma przez tego więc jeszcze dziękuję cześć',
  ro: 'și în de la cu pe nu un o este care că se pentru mai din sunt am a ce dar sau fi lui ei ea noi voi mulțumesc bună foarte acest această',
  tr: 'bir ve bu da de için ile ne ben sen o biz siz ama çok daha gibi var yok mi mı mu değil olarak kadar sonra teşekkürler merhaba evet hayır',
  vi: 'và của là có không một những được trong cho với này đã tôi bạn anh chị em ở khi cũng như để rất xin chào cảm ơn',
  id: 'yang dan di ini itu dengan untuk tidak akan dari pada ke saya kamu kita mereka adalah juga atau sudah bisa ada apa karena terima kasih halo selamat',
  fil: 'ang ng sa na at ay mga ko mo ito ako ka siya kami tayo hindi para may kung pero lang din po salamat kumusta',
  sw: 'na ya wa kwa ni katika la za kuwa hii hiyo sana asante habari yako yangu sisi wewe mimi lakini pia hakuna'
};
const LD_SETS = {}, LD_DF = {};
Object.keys(LD_WORDS).forEach(k => { LD_SETS[k] = new Set(LD_WORDS[k].split(' ')); LD_SETS[k].forEach(w => LD_DF[w] = (LD_DF[w] || 0) + 1); });
const LD_HINTS = [['es', /[ñ¿¡]/g, 3], ['pt', /[ãõ]/g, 3], ['fr', /[œêèàù]|ç(?![a-z]{0,1}\b)/g, 1], ['de', /[ßäöü]/g, 1.5], ['pl', /[łąężźśńć]/g, 3], ['ro', /[ăâîșțşţ]/g, 2.5], ['tr', /[ğşıİ]/g, 2.5], ['vi', /[ươđạảấầẩẫậắằẳẵặẹẻẽếềểễệịỉọỏốồổỗộớờởỡợụủứừửữự]/g, 3]];
function langOf(text) {
  const letters = (text.match(/\p{L}/gu) || []); if (letters.length < 3) return null;
  if (/\p{Script=Latin}/u.test(text) === false || (text.match(/\p{Script=Latin}/gu) || []).length < letters.length * .5) {
    let best = null, bn = 0;
    for (const [c, re, min] of LD_SCRIPTS) { const n = (text.match(re) || []).length; if (n >= min && n > bn) { best = c; bn = n; } }
    if (!best) return null;
    if (best === 'zh' && /[぀-ヿ]/.test(text)) best = 'ja';
    if (best === 'ru' && /[іїєґ]/i.test(text)) best = 'uk';
    if (best === 'ar') { if (/[ٹڈڑںےۓ]/.test(text)) best = 'ur'; else if (/[پچژگ]/.test(text)) best = 'fa'; }
    return { lang: best, strong: bn >= 6 };
  }
  const words = text.toLowerCase().match(/\p{L}+/gu) || [], sc = {};
  Object.keys(LD_SETS).forEach(k => sc[k] = 0);
  words.forEach(w => Object.keys(LD_SETS).forEach(k => { if (LD_SETS[k].has(w)) sc[k] += (w.length > 2 ? 1.4 : .6) / Math.sqrt(LD_DF[w]); }));
  LD_HINTS.forEach(([k, re, wt]) => { const n = (text.toLowerCase().match(re) || []).length; if (n) sc[k] += Math.min(n, 3) * wt; });
  sc.en += 0; const r = Object.entries(sc).sort((a, b) => b[1] - a[1]), [top, ts] = r[0], second = r[1][1];
  if (ts < 2 || ts < second * 1.3 || words.length < 3 && ts < 2.6) return null;
  return { lang: top, strong: ts >= 3.6 && ts > second * 1.9 && words.length >= 5 };
}

let ldTimer = 0, ldPend = {}, ldLast = 0;
const ldOK = el => el && /^(INPUT|TEXTAREA)$/.test(el.tagName) && (el.tagName === 'TEXTAREA' || /^(text|search|)$/.test(el.type || '')) && !el.closest('[data-nolang]') && !/^(pin|lic|code|s-(share|server|chat)|f-amt|qx-amt)/.test(el.id || '') && !el.readOnly;
document.addEventListener('input', e => {
  const el = e.target; if (!ldOK(el) || S.settings.langAuto === false) return;
  clearTimeout(ldTimer); ldTimer = setTimeout(() => {
    const r = langOf(el.value || ''); if (!r) return;
    const cur = LANG.code || 'en';
    if (r.lang === cur) { ldPend = {}; return; }
    if (!LANGS.some(l => l[0] === r.lang)) return;
    ldPend[r.lang] = (ldPend[r.lang] || 0) + 1;
    if (r.strong || ldPend[r.lang] >= 2) langAutoSwitch(r.lang);
  }, 650);
}, true);
function langAutoSwitch(code) {
  if (Date.now() - ldLast < 8000) return; ldLast = Date.now(); ldPend = {};
  const before = S.settings.lang || 'auto', name = (LANGS.find(l => l[0] === code) || [0, code])[1];
  S.settings.lang = code; save(); setLang(code);
  const settingsOpen = route && route.v === 'settings';
  say(`${name} · ${LANG.map && LANG.map.get('Language') || 'Language'}`, () => { S.settings.lang = before; save(); setLang(before === 'auto' ? autoLang() : before); if (settingsOpen) render(); });
  if (settingsOpen) { const sel = document.getElementById('s-lang'); if (sel) sel.value = code; }
}

// ---------- Settings switch ----------
{
  const _ls = langSettings;
  langSettings = function () {
    const h = _ls(), on = S.settings.langAuto !== false;
    const row = `<div class="setrow"><div class="si" style="--c:#7A5AF8">${ms('keyboard')}</div><div class="grow"><div class="st">Switch language as I type</div><div class="sd">Type in another language and the whole app follows, with an Undo. Detected on this device; nothing is sent anywhere.</div></div><button class="toggle" data-a="langauto" aria-pressed="${on}" aria-label="Switch language as I type"><i></i></button></div>`;
    const k = h.lastIndexOf('</div></div>'); return k > 0 ? h.slice(0, k + 6) + row + h.slice(k + 6) : h;
  };
}
document.addEventListener('click', e => { const t = e.target.closest && e.target.closest('[data-a=langauto]'); if (!t) return; e.stopPropagation(); S.settings.langAuto = S.settings.langAuto === false; save(); render(); }, true);
// the first screen after a reload in a saved language
try { if (S.settings.lang && S.settings.lang !== 'auto') setTimeout(() => { setLang(S.settings.lang); }, 0); } catch (e) { /* ignore */ }
