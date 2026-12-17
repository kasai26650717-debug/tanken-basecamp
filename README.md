# 探検部 ベースキャンプ

探検部のための部内アプリです。Next.js と Firebase で動きます。

- **活動計画**：期間、参加者、部の装備、個人の持ち物リストに加えて、地図・リスク・緊急連絡体制などの項目を自由に追加できます。下山連絡の期限を過ぎると全員に警告が出ます。
- **装備管理**：数量、保管場所、所有者、状態、写真、点検・使用記録を管理します。計画から装備をまとめて貸出・返却できます。
- **掲示板**：2ch風のスレッド形式です（名無し、日替わりID、`>>1` アンカー、sage、あぼーん、1000レスで終了）。
- **部員名簿**：初回登録時に名前・学年・キャンパスを入力します。
- **通知**：部員登録、活動への参加、新しい計画、新しいスレッドがアプリ内のベルとポップアップで届きます。
- **リアルタイム同期**：誰かが編集すると、開いている全員の画面がすぐ更新されます。

リンクを知っている人は誰でもアカウントを作れます。プロフィールを登録した人だけが部のデータを読み書きできます（`firestore.rules` で制限）。

---

## セットアップ

### 1. Firebase プロジェクトを作る

1. [Firebase コンソール](https://console.firebase.google.com/)でプロジェクトを作成します。
2. **Authentication** →「始める」→ ログイン方法で **メール/パスワード** と **Google** を有効にします。
3. **Firestore Database** →「データベースを作成」→ 本番環境モード。ロケーションは `asia-northeast1`（東京）がおすすめです。
4. **Storage** →「始める」。写真の保存に使います。
   - 新しいプロジェクトで Storage を使うには、従量課金の **Blaze プラン**への切り替えが必要です。部活の規模なら無料枠に収まることがほとんどですが、念のため Google Cloud で予算アラートを設定しておくと安心です。
5. プロジェクトの設定 →「マイアプリ」→ ウェブアプリ（`</>`）を追加し、表示される設定値を控えます。

### 2. 環境変数

```bash
cp .env.local.example .env.local
```

`.env.local` に手順 1-5 の値を貼り付けます。

### 3. セキュリティルールを反映する

`.firebaserc` の `your-firebase-project-id` を自分のプロジェクト ID に書き換えてから実行します。

```bash
npx firebase login
```

```bash
npm run deploy:rules
```

### 4. 手元で動かす

```bash
npm install
```

```bash
npm run dev
```

http://localhost:3000 を開いて部員登録します。

### 5. 公開する（Vercel の例）

1. このフォルダを GitHub リポジトリにプッシュします。
2. [Vercel](https://vercel.com/) でリポジトリをインポートします。
3. Environment Variables に `.env.local` と同じ `NEXT_PUBLIC_FIREBASE_*` を登録します（`NEXT_PUBLIC_USE_EMULATORS` は不要）。
4. デプロイ後、Firebase コンソールの Authentication → 設定 →「承認済みドメイン」に Vercel のドメイン（例：`tanken.vercel.app`）を追加します。これを忘れると Google ログインが失敗します。
5. URL を部員に共有します。

Firebase App Hosting でも公開できます（Blaze プランが必要です）。

---

## エミュレーターで試す（本番データに触れずに開発する）

Java 25 以上が必要です。

```bash
npm run emulators
```

別のターミナルで、`.env.local` に `NEXT_PUBLIC_USE_EMULATORS=1` を書いてから起動します。

```bash
npm run dev
```

エミュレーターの管理画面は http://localhost:4000 です。

---

## 部外者対策について

リンクを知っている人なら誰でも登録できる仕組みです。リンクが外に漏れると部外者も入れます。気になる場合は次のような対策を追加できます。

- 招待コードを入力しないと登録できないようにする
- 特定のメールドメイン（例：`@keio.jp`）だけ登録を許可する
- 管理者が承認するまで使えないようにする

## フォルダ構成

```
src/app/login, onboarding    ログイン・初回登録
src/app/(main)/              ログイン後の画面（ホーム・計画・装備・掲示板・部員・プロフィール）
src/components/              共通部品（認証・データ同期・通知ベル・編集フォーム）
src/lib/                     Firebase 初期化、型、データ操作
firestore.rules              データベースのアクセス制限
storage.rules                写真のアクセス制限
artifact/index.html          最初に作った claude.ai 版（参考）
```
