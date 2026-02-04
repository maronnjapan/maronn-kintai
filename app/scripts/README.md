# 勤怠管理システム セットアップスクリプト

Cloudflare と Auth0 の環境を自動セットアップするためのスクリプト集です。

## 前提条件

以下のツールがインストールされている必要があります：

- **Node.js** 18以上
- **pnpm** パッケージマネージャー
- **wrangler** Cloudflare CLI
- **jq** JSONパーサー
- **auth0** Auth0 CLI

### インストール方法

```bash
# wrangler
pnpm add -g wrangler

# jq
# macOS
brew install jq
# Ubuntu/Debian
sudo apt-get install jq

# auth0 CLI
# macOS
brew install auth0/auth0-cli/auth0
# Linux
curl -sSfL https://raw.githubusercontent.com/auth0/auth0-cli/main/install.sh | sh
```

## セットアップ

### 一括セットアップ

すべての環境を一度にセットアップします：

```bash
pnpm run setup
```

### 個別セットアップ

Cloudflare と Auth0 を個別にセットアップすることもできます：

```bash
# Cloudflare D1 データベースのみ
pnpm run setup:cloudflare

# Auth0 のみ
pnpm run setup:auth0
```

## 設定入力項目

### Auth0 セットアップ時の入力項目

| 項目 | 説明 | 例 |
|------|------|-----|
| API Identifier | Auth0 API の識別子 | `https://api.kintai.example.com` |
| Callback URLs | 認証後のリダイレクトURL | `http://localhost:8787/auth/callback` |
| Logout URLs | ログアウト後のリダイレクトURL | `http://localhost:8787` |
| Allowed Origins | CORS許可オリジン | `http://localhost:8787` |

## 生成されるファイル

| ファイル | 説明 |
|----------|------|
| `.cloudflare-config.json` | D1データベースID等の設定 |
| `.auth0-config.json` | Auth0アプリケーション情報 |
| `.env.local` | 開発環境用の環境変数 |
| `.dev.vars` | Wrangler開発サーバー用の環境変数 |

## 本番デプロイ

本番環境にデプロイする前に、Cloudflare Secrets に環境変数をプッシュしてください：

```bash
pnpm run push:secrets
```

## 環境変数一覧

### ログイン用 Auth0 設定

| 変数名 | 説明 |
|--------|------|
| `AUTH0_DOMAIN` | Auth0 テナントドメイン |
| `AUTH0_CLIENT_ID` | ログイン用アプリのClient ID |
| `AUTH0_CLIENT_SECRET` | ログイン用アプリのClient Secret |
| `AUTH0_CALLBACK_URL` | 認証コールバックURL |
| `AUTH0_AUDIENCE` | Auth0 API Identifier |

### 管理用 Auth0 設定（Machine to Machine）

| 変数名 | 説明 |
|--------|------|
| `AUTH0_MANAGEMENT_CLIENT_ID` | M2MアプリのClient ID |
| `AUTH0_MANAGEMENT_CLIENT_SECRET` | M2MアプリのClient Secret |

### その他

| 変数名 | 説明 |
|--------|------|
| `SESSION_SECRET` | セッション署名用シークレット |

## 注意事項

- `.env.local`、`.dev.vars`、`.auth0-config.json` は機密情報を含むため、Gitにコミットしないでください
- 本番環境では必ず `wrangler secret` で環境変数を設定してください
- Auth0 のセットアップ時には、ユーザー作成・パスワードリセット用の Machine to Machine アプリも自動作成されます
