/**
 * やなぎアンケート用 Google Apps Script (GAS)
 *
 * 役割:
 * - POST: 匿名アンケート回答を受け取り、Googleスプレッドシートに1行追記する
 * - GET:  合言葉（ADMIN_PASSCODE）が一致したときだけ、管理者（作成者＆アンティ）向けに全回答をJSONで返す
 *
 * Googleスプレッドシートを「プロジェクト永領2」フォルダ内に作成しておけば、
 * 作成者もアンティ（Antigravity）も直接スプレッドシートから全回答を確認できます！
 */

// 公開前に好きな合言葉へ変更してください
const ADMIN_PASSCODE = "yanagi-admin";
const SHEET_NAME = "回答一覧";

function getOrCreateSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
    sheet.appendRow([
      "回答日時",
      "性格",
      "人物像・イメージ",
      "あだ名・呼び方",
      "口癖・よく言うセリフ",
      "印象的なエピソード",
      "その他ひとこと",
    ]);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function jsonResponse_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON
  );
}

// 匿名回答の受信
function doPost(e) {
  try {
    const data = JSON.parse(e.postData.contents || "{}");
    const sheet = getOrCreateSheet_();

    sheet.appendRow([
      data.submittedAt || new Date().toISOString(),
      (data.personality || "").slice(0, 800),
      (data.persona || "").slice(0, 800),
      (data.nickname || "").slice(0, 200),
      (data.catchphrase || "").slice(0, 500),
      (data.episode || "").slice(0, 1200),
      (data.other || "").slice(0, 600),
    ]);

    return jsonResponse_({ ok: true });
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err) });
  }
}

// 管理者（作成者＆アンティ）用の一覧取得
function doGet(e) {
  const passcode = (e && e.parameter && e.parameter.passcode) || "";
  if (passcode !== ADMIN_PASSCODE) {
    return jsonResponse_({ ok: false, error: "unauthorized" });
  }

  const sheet = getOrCreateSheet_();
  const values = sheet.getDataRange().getValues();
  if (values.length <= 1) {
    return jsonResponse_({ ok: true, responses: [] });
  }

  const responses = values
    .slice(1)
    .reverse()
    .map((row) => ({
      submittedAt: row[0],
      personality: row[1] || "",
      persona: row[2] || "",
      nickname: row[3] || "",
      catchphrase: row[4] || "",
      episode: row[5] || "",
      other: row[6] || "",
    }));

  return jsonResponse_({ ok: true, responses });
}
