/**
 * やなぎアンケート 設定ファイル
 *
 * Google Apps Script (GAS) をデプロイしたら、発行されたウェブアプリURLを
 * GAS_ENDPOINT に貼り付けてください。
 * 空文字のままの場合は「デモモード（このブラウザ内に保存）」で動作します。
 */
window.SURVEY_CONFIG = {
  // 例: "https://script.google.com/macros/s/AKfycb.../exec"
  GAS_ENDPOINT: "",

  // サイト内の「管理者閲覧画面」を開く合言葉（初期値: "yanagi-admin"）
  // 公開前に好きな合言葉へ変更してください。
  // ※ Googleスプレッドシートの共有設定（あなた＆アンティのみ）が本番の閲覧制限になります。
  ADMIN_PASSCODE: "yanagi-admin",
};
