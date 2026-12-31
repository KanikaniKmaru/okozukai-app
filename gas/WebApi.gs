// ==========================================
// おこづかい帳 Webアプリ v1.0.0 バックエンドAPI
// ==========================================
const SHEET_V2 = '収支_v2';
const V2_HEADERS = ['id', 'date', 'category', 'amount', 'memo', 'is_parent_reimburse', 'created_at'];

/**
 * WebアプリからのPOSTリクエストを処理する
 */
function handleWebAppPost_(data) {
  try {
    const props = PropertiesService.getScriptProperties();
    const expectedPass = props.getProperty('APP_PASSCODE');

    if (!expectedPass) {
      return jsonResponse_({ ok: false, error: 'GASにAPP_PASSCODEが設定されていません' });
    }
    if (!data || String(data.passcode || '') !== String(expectedPass)) {
      return jsonResponse_({ ok: false, error: 'パスコードが違います' });
    }

    const action = data.action;
    const payload = data.payload || {};

    if (action === 'ping') {
      return jsonResponse_({ ok: true, version: '1.0.0' });
    }
    if (action === 'list') {
      return jsonResponse_({ ok: true, items: v2ListByMonth_(payload.ym) });
    }

    // 書き込み系は同時アクセス衝突を防ぐためロックする
    const lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try {
      if (action === 'add') {
        const item = v2AddRecord_(payload);
        return jsonResponse_({ ok: true, item: item });
      }
      if (action === 'update') {
        const item = v2UpdateRecord_(payload);
        return jsonResponse_({ ok: true, item: item });
      }
      if (action === 'delete') {
        const deleted = v2DeleteRecord_(payload.id);
        return jsonResponse_({ ok: true, deleted: deleted });
      }
      return jsonResponse_({ ok: false, error: '不明なaction: ' + action });
    } finally {
      lock.releaseLock();
    }
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err.message || err) });
  }
}

function jsonResponse_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * 収支_v2 シートを取得（なければ自動作成）
 */
function getOrCreateV2Sheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_V2);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_V2);
    sheet.getRange(1, 1, 1, V2_HEADERS.length).setValues([V2_HEADERS]);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function normalizeDateStr_(val) {
  if (!val) return '';
  if (val instanceof Date) {
    return Utilities.formatDate(val, 'Asia/Tokyo', 'yyyy-MM-dd');
  }
  return String(val).trim().slice(0, 10);
}

/**
 * 指定月（YYYY-MM）の一覧を取得
 */
function v2ListByMonth_(ym) {
  const sheet = getOrCreateV2Sheet_();
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) return [];

  const targetYM = String(ym || '').trim();
  const rows = sheet.getRange(2, 1, lastRow - 1, V2_HEADERS.length).getValues();
  const items = [];

  for (const row of rows) {
    const id = String(row[0] || '').trim();
    if (!id) continue;
    const dateStr = normalizeDateStr_(row[1]);
    if (targetYM && !dateStr.startsWith(targetYM)) continue;

    items.push({
      id: id,
      date: dateStr,
      category: String(row[2] || 'その他'),
      amount: Number(row[3]) || 0,
      memo: String(row[4] || ''),
      isParent: row[5] === true || String(row[5]).toUpperCase() === 'TRUE',
      createdAt: String(row[6] || '')
    });
  }
  return items;
}

/**
 * 新規追加
 */
function v2AddRecord_(p) {
  const sheet = getOrCreateV2Sheet_();
  const id = String(p.id || Utilities.getUuid().slice(0, 8));
  const dateStr = normalizeDateStr_(p.date) || Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyy-MM-dd');
  const category = String(p.category || 'その他').trim();
  const amount = Math.round(Number(p.amount) || 0);
  const memo = String(p.memo || '').trim();
  const isParent = Boolean(p.isParent);
  const createdAt = new Date().toISOString();

  // 日付が勝手にDate型変換されないよう先頭にアポストロフィを付けず書式指定で保存
  const nextRow = sheet.getLastRow() + 1;
  const range = sheet.getRange(nextRow, 1, 1, V2_HEADERS.length);
  range.setNumberFormats([['@', '@', '@', '#,##0', '@', '@', '@']]);
  range.setValues([[id, dateStr, category, amount, memo, isParent, createdAt]]);

  return { id, date: dateStr, category, amount, memo, isParent, createdAt };
}

/**
 * 更新
 */
function v2UpdateRecord_(p) {
  const targetId = String(p.id || '').trim();
  if (!targetId) throw new Error('idが指定されていません');

  const sheet = getOrCreateV2Sheet_();
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) throw new Error('対象データが見つかりません');

  const ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
  for (let i = 0; i < ids.length; i++) {
    if (String(ids[i][0]).trim() === targetId) {
      const rowNum = i + 2;
      const dateStr = normalizeDateStr_(p.date);
      const category = String(p.category || 'その他').trim();
      const amount = Math.round(Number(p.amount) || 0);
      const memo = String(p.memo || '').trim();
      const isParent = Boolean(p.isParent);

      const range = sheet.getRange(rowNum, 2, 1, 5);
      range.setNumberFormats([['@', '@', '#,##0', '@', '@']]);
      range.setValues([[dateStr, category, amount, memo, isParent]]);

      return { id: targetId, date: dateStr, category, amount, memo, isParent };
    }
  }
  throw new Error('指定されたidが見つかりません: ' + targetId);
}

/**
 * 削除
 */
function v2DeleteRecord_(id) {
  const targetId = String(id || '').trim();
  if (!targetId) throw new Error('idが指定されていません');

  const sheet = getOrCreateV2Sheet_();
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) return false;

  const ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
  for (let i = 0; i < ids.length; i++) {
    if (String(ids[i][0]).trim() === targetId) {
      sheet.deleteRow(i + 2);
      return true;
    }
  }
  return false;
}
