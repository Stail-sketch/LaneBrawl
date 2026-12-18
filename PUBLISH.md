# 配布者向け

## Windows インストーラーの再ビルド

Windows x64 の PowerShell で、リポジトリのルートから次のコマンドを実行します。

```powershell
.\installer\build.ps1 -WindowsZip .\dist\1.0.0\LaneBrawl-Windows-v1.0.0.zip -OutDir .\dist\setup
```

公式 Node.js 24.24.0 x64 の ZIP を SHA-256 と実行ファイルの署名で確認し、node.exe と LICENSE を組み込みます。インストーラーは .NET Framework の C# コンパイラで作成します。配布物は生成された LaneBrawl-BrowserSetup-v1.0.0.exe だけです。ビルド用フォルダは公開しません。起動中の OBS があれば Session.exe が一時的にトラッカーを起動し、OBS を閉じた後に設定をマージします。

セットアップのバージョンは v1.0.0 です。アプリの自動更新と独立しており、初回起動時も最新版を確認します。セットアップ自体を更新するときは Setup.cs と build.ps1 の番号、README のリンクも更新します。インストーラーのソースはリポジトリの installer フォルダで管理します。

公開先は https://github.com/Stail-sketch/LaneBrawl です。GitHub 用 ZIP の中身だけをソースとして使ってください。配布前に [Riot 開発者ポータル](https://developer.riotgames.com/docs/lol#league-client-api) で製品と利用エンドポイントを登録し、配布に関する条件を確認してください。

## リリース作業

1. 初回は作成済みの v1.0.0 を使用できます。以降は GitHub 用 ZIP を展開したソースを修正し、この PC の同じ Windows アカウントで `node publish.cjs 1.0.1` のように新しい番号を指定します。出力は `dist/1.0.1/` に入ります。生成のみでアップロードは行いません。
2. GitHub Releases で `v1.0.1` のように番号を合わせたタグで下書きを作成します。生成された `LaneBrawl-Windows-v1.0.1.zip` と `LaneBrawl.update.json` の 2 点を添付します。JSON を改名・編集しないでください。GitHub 用 ZIP は開発ソースです。
3. 自分の OBS で動作確認後、正式版として公開し、Latest にします。通常の push やプレリリースだけでは更新されません。受け取り側では起動後と約 30 分ごとに確認されます。手動確認はドックのバージョン番号からできます。
4. 不具合の修正は必ず大きい番号で再リリースします。同じ番号の差し替えやダウングレードは行いません。

## 鍵と互換性

- 署名用秘密鍵はこの PC の `%LOCALAPPDATA%\LaneBrawlPublisher\Stail-sketch-LaneBrawl.dpapi` に Windows のユーザー保護をかけて保存します。配布やコミットは厳禁です。Windows プロファイルも含めて安全にバックアップしてください。別 PC にファイルだけ移しても復号できません。紛失時は新しい公開鍵の初回配布が必要です。
- 自動更新するのは `updates.cjs` の files リストにある 8 ファイルです。ブラウザ画面とトラッカーは既存のローダーのメッセージ形式、スナップショット、設定とセッションの互換性を保ってください。固定の起動部や更新機構を変更する場合は再インストールを案内してください。
- `frame.json`、`session.json`、`live-state.js`、`installed.json`、`versions/` は個人環境のファイルです。公開してはいけません。
- GitHub の [最新リリース API](https://docs.github.com/en/rest/releases/releases#get-the-latest-release) を利用します。公開リポジトリ専用でトークンは不要です。

