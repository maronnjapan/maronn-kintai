#!/bin/bash

set -e

echo "Auth0 セットアップを開始します..."

# カラー出力用
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

# Auth0 CLI がインストールされているか確認
if ! command -v auth0 &> /dev/null; then
  echo -e "${RED}Error: Auth0 CLI がインストールされていません${NC}"
  echo "以下のコマンドでインストールしてください："
  echo "  brew install auth0/auth0-cli/auth0  # macOS"
  echo "  curl -sSfL https://raw.githubusercontent.com/auth0/auth0-cli/main/install.sh | sh  # Linux"
  exit 1
fi

# Auth0にログイン（必要なスコープを指定）
echo ""
echo "Auth0にログインします..."
echo -e "${YELLOW}注意: ブラウザが開きます。Auth0にログインしてください。${NC}"
auth0 login --scopes "create:client_grants,create:clients,read:clients,update:clients,create:resource_servers,read:resource_servers"

# 環境変数の確認
ENVIRONMENT=${ENVIRONMENT:-development}
echo -e "${YELLOW}環境: ${ENVIRONMENT}${NC}"

# アプリケーション名とAPI識別子
if [ "$ENVIRONMENT" = "production" ]; then
  APP_NAME="勤怠管理システム"
  M2M_APP_NAME="勤怠管理システム Management"
  API_NAME="勤怠管理 API"
  DEFAULT_API_IDENTIFIER="https://api.kintai.example.com"
else
  APP_NAME="勤怠管理システム (${ENVIRONMENT})"
  M2M_APP_NAME="勤怠管理システム Management (${ENVIRONMENT})"
  API_NAME="勤怠管理 API (${ENVIRONMENT})"
  DEFAULT_API_IDENTIFIER="https://api.kintai.example.com/${ENVIRONMENT}"
fi

# API識別子の入力
echo ""
echo "API Identifier (Audience) を入力してください:"
echo -e "${YELLOW}デフォルト: ${DEFAULT_API_IDENTIFIER}${NC}"
echo "（空欄の場合はデフォルト値を使用します）"
read -r API_IDENTIFIER

if [ -z "$API_IDENTIFIER" ]; then
  API_IDENTIFIER="$DEFAULT_API_IDENTIFIER"
fi

echo -e "使用するAPI Identifier: ${YELLOW}$API_IDENTIFIER${NC}"

# コールバックURLの設定
echo ""
echo "コールバックURLを入力してください"
echo "(例: http://localhost:8787/auth/callback,https://your-domain.workers.dev/auth/callback):"
read -r CALLBACK_URLS

if [ -z "$CALLBACK_URLS" ]; then
  echo -e "${RED}Error: コールバックURLは必須です${NC}"
  exit 1
fi

# ログアウトURLの設定
echo ""
echo "ログアウトURLを入力してください"
echo "(例: http://localhost:8787,https://your-domain.workers.dev):"
read -r LOGOUT_URLS

if [ -z "$LOGOUT_URLS" ]; then
  LOGOUT_URLS="http://localhost:8787"
fi

# Web OriginsとAllowed Origins (CORS)の設定
echo ""
echo "Allowed Origins (CORS) を入力してください"
echo "(例: http://localhost:8787,https://your-domain.workers.dev):"
read -r ALLOWED_ORIGINS

if [ -z "$ALLOWED_ORIGINS" ]; then
  ALLOWED_ORIGINS="http://localhost:8787"
fi

# ========================================
# Step 1: APIの作成
# ========================================
echo ""
echo "========================================="
echo "Step 1: Auth0 APIを作成します..."
echo "========================================="

# 既存のAPIをチェック
EXISTING_API=$(auth0 apis list --json 2>/dev/null | jq -r ".[] | select(.identifier==\"$API_IDENTIFIER\") | .id" || echo "")

if [ -n "$EXISTING_API" ]; then
  echo -e "${YELLOW}API '$API_NAME' は既に存在します (Identifier: $API_IDENTIFIER)${NC}"
  API_ID="$EXISTING_API"
else
  echo "API '$API_NAME' を作成中..."

  # APIを作成（スコープは勤怠管理向け）
  API_OUTPUT=$(auth0 apis create \
    --name "$API_NAME" \
    --identifier "$API_IDENTIFIER" \
    --scopes "read:attendance,write:attendance,read:users,write:users,admin:all" \
    --token-lifetime 86400 \
    --offline-access \
    --json 2>/dev/null || echo "{}")

  API_ID=$(echo "$API_OUTPUT" | jq -r '.id // empty')

  if [ -z "$API_ID" ]; then
    echo -e "${YELLOW}Warning: APIの作成に失敗した可能性があります。既存のAPIを確認します...${NC}"
    sleep 2
    API_ID=$(auth0 apis list --json 2>/dev/null | jq -r ".[] | select(.identifier==\"$API_IDENTIFIER\") | .id" || echo "")
  fi

  if [ -n "$API_ID" ]; then
    echo -e "${GREEN}✓ Auth0 APIを作成しました: $API_NAME${NC}"
    echo -e "  Identifier: ${YELLOW}$API_IDENTIFIER${NC}"
  else
    echo -e "${RED}Error: APIの作成に失敗しました${NC}"
    exit 1
  fi
fi

# ========================================
# Step 2: ログイン用アプリケーションの作成
# ========================================
echo ""
echo "========================================="
echo "Step 2: ログイン用アプリケーションを作成します..."
echo "========================================="

# 既存のアプリケーションをチェック
EXISTING_APP=$(auth0 apps list --json 2>/dev/null | jq -r ".[] | select(.name==\"$APP_NAME\") | .client_id" || echo "")

if [ -n "$EXISTING_APP" ]; then
  echo -e "${YELLOW}アプリケーション '$APP_NAME' は既に存在します${NC}"
  CLIENT_ID="$EXISTING_APP"

  # シークレットを取得
  APP_DETAILS=$(auth0 apps show "$CLIENT_ID" --reveal-secrets --json 2>/dev/null)
  CLIENT_SECRET=$(echo "$APP_DETAILS" | jq -r '.client_secret // empty')
else
  echo "アプリケーション '$APP_NAME' を作成中..."

  # Regular Web Applicationとして作成
  APP_OUTPUT=$(auth0 apps create \
    --name "$APP_NAME" \
    --type regular \
    --callbacks "$CALLBACK_URLS" \
    --logout-urls "$LOGOUT_URLS" \
    --origins "$ALLOWED_ORIGINS" \
    --web-origins "$ALLOWED_ORIGINS" \
    --grants "authorization_code,refresh_token" \
    --reveal-secrets \
    --json 2>/dev/null || echo "{}")

  CLIENT_ID=$(echo "$APP_OUTPUT" | jq -r '.client_id // empty')
  CLIENT_SECRET=$(echo "$APP_OUTPUT" | jq -r '.client_secret // empty')

  if [ -z "$CLIENT_ID" ]; then
    echo -e "${YELLOW}Warning: アプリケーションの作成に失敗した可能性があります。既存のアプリを確認します...${NC}"
    sleep 2
    CLIENT_ID=$(auth0 apps list --json 2>/dev/null | jq -r ".[] | select(.name==\"$APP_NAME\") | .client_id" || echo "")

    if [ -n "$CLIENT_ID" ]; then
      APP_DETAILS=$(auth0 apps show "$CLIENT_ID" --reveal-secrets --json 2>/dev/null)
      CLIENT_SECRET=$(echo "$APP_DETAILS" | jq -r '.client_secret // empty')
    fi
  fi

  if [ -n "$CLIENT_ID" ]; then
    echo -e "${GREEN}✓ ログイン用アプリケーションを作成しました: $APP_NAME${NC}"
    echo -e "  Client ID: ${YELLOW}$CLIENT_ID${NC}"
  else
    echo -e "${RED}Error: アプリケーションの作成に失敗しました${NC}"
    exit 1
  fi
fi

# ========================================
# Step 3: Machine to Machine アプリケーションの作成
# ========================================
echo ""
echo "========================================="
echo "Step 3: Management用 M2M アプリケーションを作成します..."
echo "========================================="

# 既存のM2Mアプリケーションをチェック
EXISTING_M2M_APP=$(auth0 apps list --json 2>/dev/null | jq -r ".[] | select(.name==\"$M2M_APP_NAME\") | .client_id" || echo "")

if [ -n "$EXISTING_M2M_APP" ]; then
  echo -e "${YELLOW}M2Mアプリケーション '$M2M_APP_NAME' は既に存在します${NC}"
  M2M_CLIENT_ID="$EXISTING_M2M_APP"

  # シークレットを取得
  M2M_APP_DETAILS=$(auth0 apps show "$M2M_CLIENT_ID" --reveal-secrets --json 2>/dev/null)
  M2M_CLIENT_SECRET=$(echo "$M2M_APP_DETAILS" | jq -r '.client_secret // empty')
else
  echo "M2Mアプリケーション '$M2M_APP_NAME' を作成中..."

  # Machine to Machine Applicationとして作成
  M2M_APP_OUTPUT=$(auth0 apps create \
    --name "$M2M_APP_NAME" \
    --type m2m \
    --grants "client_credentials" \
    --reveal-secrets \
    --json 2>/dev/null || echo "{}")

  M2M_CLIENT_ID=$(echo "$M2M_APP_OUTPUT" | jq -r '.client_id // empty')
  M2M_CLIENT_SECRET=$(echo "$M2M_APP_OUTPUT" | jq -r '.client_secret // empty')

  if [ -z "$M2M_CLIENT_ID" ]; then
    echo -e "${YELLOW}Warning: M2Mアプリケーションの作成に失敗した可能性があります。既存のアプリを確認します...${NC}"
    sleep 2
    M2M_CLIENT_ID=$(auth0 apps list --json 2>/dev/null | jq -r ".[] | select(.name==\"$M2M_APP_NAME\") | .client_id" || echo "")

    if [ -n "$M2M_CLIENT_ID" ]; then
      M2M_APP_DETAILS=$(auth0 apps show "$M2M_CLIENT_ID" --reveal-secrets --json 2>/dev/null)
      M2M_CLIENT_SECRET=$(echo "$M2M_APP_DETAILS" | jq -r '.client_secret // empty')
    fi
  fi

  if [ -n "$M2M_CLIENT_ID" ]; then
    echo -e "${GREEN}✓ M2Mアプリケーションを作成しました: $M2M_APP_NAME${NC}"
    echo -e "  Client ID: ${YELLOW}$M2M_CLIENT_ID${NC}"
  else
    echo -e "${RED}Error: M2Mアプリケーションの作成に失敗しました${NC}"
    exit 1
  fi
fi

# ========================================
# Step 4: M2MアプリにManagement API権限を付与
# ========================================
echo ""
echo "========================================="
echo "Step 4: M2MアプリにManagement API権限を付与します..."
echo "========================================="

# Auth0ドメインを取得
AUTH0_DOMAIN=$(auth0 tenants list --json 2>/dev/null | jq -r '.[0].name' | head -n 1)

if [ -z "$AUTH0_DOMAIN" ]; then
  echo -e "${RED}Error: Auth0ドメインの取得に失敗しました${NC}"
  exit 1
fi

# Management API Identifierを構築
MANAGEMENT_API_IDENTIFIER="https://${AUTH0_DOMAIN}/api/v2/"

echo "Management API へのClient Grantsを作成します..."
echo -e "対象API: ${YELLOW}$MANAGEMENT_API_IDENTIFIER${NC}"

# Client Grantsを作成（ユーザー管理に必要な権限）
# 既存のgrantをチェック
EXISTING_GRANT=$(auth0 api get "client-grants" --data "{\"client_id\": \"$M2M_CLIENT_ID\", \"audience\": \"$MANAGEMENT_API_IDENTIFIER\"}" 2>/dev/null | jq -r '.[0].id // empty' || echo "")

if [ -n "$EXISTING_GRANT" ]; then
  echo -e "${YELLOW}Client Grantは既に存在します${NC}"
else
  # Client Grantを作成
  GRANT_RESULT=$(auth0 api post "client-grants" --data "{
    \"client_id\": \"$M2M_CLIENT_ID\",
    \"audience\": \"$MANAGEMENT_API_IDENTIFIER\",
    \"scope\": [
      \"read:users\",
      \"create:users\",
      \"update:users\",
      \"delete:users\",
      \"read:users_app_metadata\",
      \"update:users_app_metadata\",
      \"create:users_app_metadata\",
      \"read:user_idp_tokens\"
    ]
  }" 2>/dev/null || echo "{}")

  GRANT_ID=$(echo "$GRANT_RESULT" | jq -r '.id // empty')

  if [ -n "$GRANT_ID" ]; then
    echo -e "${GREEN}✓ Management API へのアクセス権限を付与しました${NC}"
  else
    echo -e "${YELLOW}Warning: Client Grantの作成に失敗した可能性があります${NC}"
    echo "手動でAuth0ダッシュボードから設定してください："
    echo "  Applications > $M2M_APP_NAME > APIs > Auth0 Management API"
  fi
fi

# ========================================
# Step 5: 環境変数ファイルの生成
# ========================================
echo ""
echo "========================================="
echo "Step 5: 環境変数ファイルを生成します..."
echo "========================================="

# セッションシークレットを生成
SESSION_SECRET=$(openssl rand -base64 32)

# .env.local ファイルに保存
echo ".env.local を生成中..."

cat > .env.local << EOF
# Auth0 Configuration (ログイン用)
AUTH0_DOMAIN=${AUTH0_DOMAIN}
AUTH0_CLIENT_ID=${CLIENT_ID}
AUTH0_CLIENT_SECRET=${CLIENT_SECRET}
AUTH0_CALLBACK_URL=$(echo "$CALLBACK_URLS" | cut -d',' -f1)
AUTH0_AUDIENCE=${API_IDENTIFIER}

# Auth0 Management Configuration (ユーザー管理用 M2M)
AUTH0_MANAGEMENT_CLIENT_ID=${M2M_CLIENT_ID}
AUTH0_MANAGEMENT_CLIENT_SECRET=${M2M_CLIENT_SECRET}

# Session
SESSION_SECRET=${SESSION_SECRET}
EOF

echo -e "${GREEN}✓ 環境変数を .env.local に保存しました${NC}"

# .dev.vars ファイルに保存（Wrangler開発用）
echo ".dev.vars を生成中..."

cat > .dev.vars << EOF
# Auth0 Configuration (ログイン用)
AUTH0_DOMAIN=${AUTH0_DOMAIN}
AUTH0_CLIENT_ID=${CLIENT_ID}
AUTH0_CLIENT_SECRET=${CLIENT_SECRET}
AUTH0_CALLBACK_URL=$(echo "$CALLBACK_URLS" | cut -d',' -f1)
AUTH0_AUDIENCE=${API_IDENTIFIER}

# Auth0 Management Configuration (ユーザー管理用 M2M)
AUTH0_MANAGEMENT_CLIENT_ID=${M2M_CLIENT_ID}
AUTH0_MANAGEMENT_CLIENT_SECRET=${M2M_CLIENT_SECRET}

# Session
SESSION_SECRET=${SESSION_SECRET}

# Environment
ENVIRONMENT=${ENVIRONMENT}
EOF

echo -e "${GREEN}✓ 環境変数を .dev.vars に保存しました${NC}"

# .auth0-config.json に設定情報を保存
cat > .auth0-config.json << EOF
{
  "domain": "$AUTH0_DOMAIN",
  "loginApp": {
    "clientId": "$CLIENT_ID",
    "name": "$APP_NAME"
  },
  "managementApp": {
    "clientId": "$M2M_CLIENT_ID",
    "name": "$M2M_APP_NAME"
  },
  "api": {
    "identifier": "$API_IDENTIFIER",
    "id": "$API_ID",
    "name": "$API_NAME"
  },
  "environment": "$ENVIRONMENT"
}
EOF

echo -e "${GREEN}✓ 設定情報を .auth0-config.json に保存しました${NC}"

# Cloudflare Secretsにプッシュするか確認
echo ""
echo "Cloudflare Secrets に環境変数をプッシュしますか？ (y/N)"
read -r PUSH_SECRETS

if [ "$PUSH_SECRETS" = "y" ] || [ "$PUSH_SECRETS" = "Y" ]; then
  echo ""
  echo "Cloudflare Secrets に環境変数をプッシュします..."

  echo "$AUTH0_DOMAIN" | wrangler secret put AUTH0_DOMAIN
  echo "$CLIENT_ID" | wrangler secret put AUTH0_CLIENT_ID
  echo "$CLIENT_SECRET" | wrangler secret put AUTH0_CLIENT_SECRET
  # 本番用コールバックURLを使用（2番目のURL）
  PROD_CALLBACK=$(echo "$CALLBACK_URLS" | cut -d',' -f2)
  if [ -z "$PROD_CALLBACK" ]; then
    PROD_CALLBACK=$(echo "$CALLBACK_URLS" | cut -d',' -f1)
  fi
  echo "$PROD_CALLBACK" | wrangler secret put AUTH0_CALLBACK_URL
  echo "$API_IDENTIFIER" | wrangler secret put AUTH0_AUDIENCE
  echo "$M2M_CLIENT_ID" | wrangler secret put AUTH0_MANAGEMENT_CLIENT_ID
  echo "$M2M_CLIENT_SECRET" | wrangler secret put AUTH0_MANAGEMENT_CLIENT_SECRET
  echo "$SESSION_SECRET" | wrangler secret put SESSION_SECRET

  echo -e "${GREEN}✓ Cloudflare Secrets にプッシュしました${NC}"
else
  echo "Cloudflare Secrets へのプッシュをスキップしました"
  echo ""
  echo "後でプッシュする場合は、以下のコマンドを実行してください："
  echo -e "${YELLOW}pnpm run push:secrets${NC}"
fi

echo ""
echo "========================================="
echo "  Auth0セットアップが完了しました！"
echo "========================================="
echo ""
echo "作成された情報："
echo -e "  Auth0 Domain: ${YELLOW}$AUTH0_DOMAIN${NC}"
echo ""
echo "ログイン用アプリ:"
echo -e "  Name: ${YELLOW}$APP_NAME${NC}"
echo -e "  Client ID: ${YELLOW}$CLIENT_ID${NC}"
echo ""
echo "Management用 M2Mアプリ:"
echo -e "  Name: ${YELLOW}$M2M_APP_NAME${NC}"
echo -e "  Client ID: ${YELLOW}$M2M_CLIENT_ID${NC}"
echo ""
echo -e "API Identifier: ${YELLOW}$API_IDENTIFIER${NC}"
echo ""
echo "環境変数ファイル："
echo "  - .env.local (開発環境用)"
echo "  - .dev.vars (Wrangler開発用)"
echo "  - .auth0-config.json (設定参照用)"
echo ""
echo "次のステップ："
echo "1. wrangler.jsonc の Auth0 設定を確認してください"
echo "2. 開発サーバーを起動してください："
echo "   ${YELLOW}pnpm run dev${NC}"
echo ""
echo -e "${YELLOW}注意: Database Connectionの設定はAuth0ダッシュボードから行ってください${NC}"
echo "  - Authentication > Database > Create Connection"
echo "  - パスワードポリシー: 15文字以上に設定"
