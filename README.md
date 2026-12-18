# Lane Brawl

Windows 版 OBS Studio 用のソロ・デュオ戦績オーバーレイです。LoL を同じ PC で起動してログインすると、現在ランク・LP・勝敗を表示します。通常は API キーの入力は不要です。

![Lane Brawl の表示例](installer/board.png)

**[Windows 版インストーラーをダウンロード](https://github.com/Stail-sketch/LaneBrawl/releases/download/v1.0.0/LaneBrawl-Setup-v1.0.0.exe)**

## 初回セットアップ

1. Windows 10 / 11 x64 の標準インストール版 OBS Studio を一度起動し、追加したいシーンコレクションを選んで終了します。ポータブル版は対象外です。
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

