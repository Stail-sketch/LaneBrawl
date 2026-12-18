# Lane Brawl

Windows 版 OBS Studio 用のソロ・デュオ戦績オーバーレイです。LoL を同じ PC で起動してログインすると、現在ランク・LP・勝敗を表示します。通常は API キーの入力は不要です。

![Lane Brawl の表示例](installer/board.png)

**[配信中も使える Windows 版 Browser Setup をダウンロード](https://github.com/Stail-sketch/LaneBrawl/releases/download/v1.0.0/LaneBrawl-BrowserSetup-v1.0.0.exe)**

## 初回セットアップ

Windows 10 / 11 x64 の標準インストール版 OBS Studio 向けです。ポータブル版は対象外です。

### 配信中に追加する場合

1. OBS を開いたまま **LaneBrawl-BrowserSetup-v1.0.0.exe** を実行し、「インストール」を押します。シーンの選択欄は、手動追加を省略した場合の次回起動先です。
2. **設定ドック** は「ドック URL をコピー」を押し、OBS の「ドック」→「カスタムブラウザドック」を開きます。空いている行に名前「LANE」とコピーした URL を入力して「適用」を押します。
3. **配信用オーバーレイ** は「オーバーレイ URL をコピー」を押し、表示したいシーンの「ソース」→「＋」→「ブラウザ」→「新規作成」を選びます。「ローカルファイル」はオフのまま、既存の URL をすべて消して貼り付け、幅 **320**・高さ **152** にして「OK」を押します。スタジオモードでは本番への切り替え時に表示されます。
4. 反映されたらセットアップ画面を閉じて構いません。OBS が終了するまで補助アプリが動作し、終了後に自動起動と未登録の項目を設定します。配信中に OBS の設定ファイルを直接書き換えません。

**「OBSスクリプト待ち」が続く場合**　初期版の Browser Setup では、OBS の実行権限によって起動中の OBS を見失うことがありました。上のリンクから修正版（ファイルバージョン 1.0.0.3）を再ダウンロードし、OBS を開いたまま「インストール」を押してください。登録済みのドックとソースはそのまま使えます。補助アプリはオーバーレイの自動更新の対象外です。

**「LoLの起動待ち」の場合**　同じ PC で LoL クライアントにログインしてください。「接続中」になれば検知できています。今日の勝敗は接続後の試合から集計します。

すでに追加済みの項目は手順を省略できます。画面全体を配信している場合は、設定画面やローカル URL の映り込みに注意してください。URL で表示されない場合は、同じブラウザソースの「ローカルファイル」をオンにし、「表示ファイルの場所を開く」で見つかる `overlay.html` を選びます。幅と高さは同じです。

### OBS を閉じて自動登録する場合

1. OBS Studio を一度起動し、追加したいシーンコレクションを選んで終了します。
2. インストーラーを開き、表示先のシーンを確認して「インストール」を押します。Node.js は同梱しています。
3. OBS を起動して対象シーンを開きます。初回は下中央に追加されます。選択して移動・拡大縮小できます。ドックが見えない場合は「ドック」メニューで「LANE」を選びます。

セットアップは現在の Windows ユーザーの設定だけを変更します。既存のシーン内の配置を引き継ぎ、変更前の OBS 設定は `%LOCALAPPDATA%\LaneBrawl\Backups` に保存します。バックアップは共有しないでください。削除する場合は OBS を閉じ、Windows の「インストールされているアプリ」で「Lane Brawl」をアンインストールします。

インストーラーには Windows 用のコード署名がないため、SmartScreen の警告が表示される場合があります。[公式の配布ページ](https://github.com/Stail-sketch/LaneBrawl/releases/tag/v1.0.0) でファイル名と SHA-256 を確認してください。

## ZIP で手動セットアップする場合

1. Windows x64 に [Node.js 24](https://nodejs.org/) を標準の場所 `C:\Program Files\nodejs\node.exe` にインストールします。ブラウザソース対応の OBS Studio を使います。
2. [正式リリース](https://github.com/Stail-sketch/LaneBrawl/releases/latest) の Windows 用 ZIP を、書き込み可能で移動しない専用フォルダにすべて展開します。圧縮フォルダの中から起動しないでください。
3. OBS の「ツール」→「スクリプト」→「＋」で `lane.lua` を追加します。OBS 起動時にトラッカーも起動します。
4. 表示するシーンに「ブラウザ」ソースを追加します。「ローカルファイル」をオンにして `overlay.html` を選び、幅 944、高さ 448 に設定します。画面上で好みの大きさに縮小します。
5. エクスプローラーから `dock.html` をブラウザで開き、アドレス欄の `file:///` から始まる URL をコピーします。OBS の「ドック」→「カスタムブラウザドック」に名前「LANE」とその URL を登録して適用します。必要なら下段へドラッグします。幅 300、高さ 350 程度がおすすめです。
6. LoL のランク情報が反映されるまで数秒待ちます。標準の LoL フォルダは `C:\Riot Games\League of Legends` です。別の場所の場合は、環境変数 `LANE_LOL_DIR` に lockfile が作られるフォルダを指定して OBS を起動し直します。

## 表示と更新

- 「今日の成績」は OBS 起動後に最初のランクデータを取得してからの差分です。OBS の再起動と日本時間の午前 0 時にリセットします。「シーズン成績」はランクの累計記録です。
- 既定で今日 60 秒、シーズン 30 秒です。自動切り替えをオフにすると片方に固定できます。枠や設定は自動保存します。
- 自動更新は既定でオンです。起動後と約 30 分ごとに GitHub の正式リリースをチェックし、発行元の署名が確認できた新版に自動で切り替えます。バージョン表示をクリックすると確認状況がわかります。手動確認は 1 分間隔です。更新確認で GitHub に戦績や LoL の認証情報は送信しません。
- ランク集計、画面、アニメーションが更新対象です。OBS 自体・Node.js・Lua 起動部・更新基盤の更新には別途差し替えが必要です。自動更新を止める場合は OBS 終了後に `release.json` の `enabled` を false に変更します。
- 署名エラーや通信失敗時は現在の版を継続します。新版が起動できなければ前の版へ戻ります。復旧できない場合は OBS を閉じ、正規の ZIP を新しいフォルダに展開して `frame.json` だけコピーし、上記のパスを変更してください。
- 稼働中のフォルダを他の人に渡さないでください。戦績やローカル設定用データを含みます。配布には Windows 用 ZIP を使います。

本ソフトは非公式です。通常の接続には第三者利用が公式サポートされていない [League Client API](https://developer.riotgames.com/docs/lol#league-client-api) を使用しており、ゲーム更新で動作が変わる場合があります。

Lane Brawl is not endorsed by Riot Games and does not reflect the views or opinions of Riot Games or anyone officially involved in producing or managing Riot Games properties. Riot Games, and all associated properties are trademarks or registered trademarks of Riot Games, Inc.

