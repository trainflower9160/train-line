// 画面の行き先（公開してよい値だけ。シークレット・合言葉・シートの ID は置かない）
// LIFF_ID: LINE Developers の LIFF アプリの ID。API_URL: Apps Script のウェブアプリ（…/exec で終わる URL だけ）
window.TRAIN_CONFIG = {
  LIFF_ID: "2012842054-fFk564td",
  LIFF_ID_KESSEKI: "2012842054-SgR2Ln9Q",   // 欠席連絡の LIFF アプリの ID（宛先 …/kesseki/）。空なら LIFF_ID を使う（宛先が1つ上の …/train-line/ のとき）
  LIFF_ID_GOUHI: "2012842054-ZvjTvU9X",   // 小テスト合否の LIFF アプリの ID（宛先 …/gouhi/）。空のあいだ、画面は「準備中です」と出る
  LIFF_ID_NITTEI: "2012842054-LPkeakfk",   // テスト日程の LIFF アプリの ID（宛先 …/nittei/）。空のあいだ、画面は「準備中です」と出る
  LIFF_ID_SHOKUIN: "2012842054-SHSC2H7U",   // 職員の画面の LIFF アプリの ID（宛先 …/shokuin/。?p=daikou・kyou・jikanwari・manual で出すものを替える）
  LIFF_ID_SHINKI: "2012842054-hQ6JooKx",   // 新規の方の申込みの LIFF アプリの ID（宛先 …/shinki/。?p=taiken・nyuujuku で出すものを替える）
  LIFF_ID_MOUSHIKOMI: "2012842054-ni4fJsBD",   // 各種申込みの LIFF アプリの ID（宛先 …/moushikomi/）
  LIFF_ID_SHUKUDAI: "2012842054-yBD1AX5R",   // 今週の宿題の LIFF アプリの ID（宛先 …/shukudai/）。空のあいだ、画面は「準備中です」と出る
  LIFF_ID_HENKOU: "2012842054-1ADR0DvO",   // 登録変更届けの LIFF アプリの ID（宛先 …/henkou/。メニューには載せない＝リンクを送る）
  LIFF_ID_SEISEKI: "2012842054-lIKzWeZQ",   // 成績の写真の受け取りの LIFF アプリの ID（宛先 …/seiseki/）。空のあいだ、画面は「準備中です」と出る
  LIFF_ID_ZAISEKI: "2012842054-7YYwt7Rn",   // 在籍の登録の LIFF アプリの ID（宛先 …/zaiseki/。友だち追加のあいさつの「在籍している」から開く）
  LIFF_ID_MUSUBU: "2012842054-rXmJmxUp",   // 在籍の登録を結ぶ画面の LIFF アプリの ID（宛先 …/musubu/。在籍の登録の知らせの URL から職員が開く）
  LIFF_ID_KANRI: "2012842054-MFDICcFr",   // 管理者ページの LIFF アプリの ID（宛先 …/kanri/。タブ「職員」の C列に「管理」がある職員だけが使える）
  GOOGLE_ID_KANRI: "338477638833-2shst0dikr4a6tgdi84g21ltrqhdc6dr.apps.googleusercontent.com",   // 管理者ページの［Google でログイン］の OAuth クライアント ID（受け口の設定「管理者ページの Google クライアント」と同じ）
  LIFF_ID_NYUUTAI: "2012842054-7oOIKoSK",   // 入退室の記録の LIFF アプリの ID（宛先 …/nyuutai/）。空のあいだ、画面は「準備中です」と出る
  API_URL: "https://script.google.com/macros/s/AKfycbweZzNHsWopCFM1X6RMNAsBflmH7V-fTTbE2YIcJfapwd4YtfMPifQKp-FJVfKqdsBf/exec",
  LABEL: "テスト"   // 本番では空にする（見出しの横に出る）
};
