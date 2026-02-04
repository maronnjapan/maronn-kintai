#!/bin/bash

set -e

echo "Cloudflare セットアップを開始します..."

# カラー出力用
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

# 環境変数の確認
ENVIRONMENT=${ENVIRONMENT:-development}

echo -e "${YELLOW}環境: ${ENVIRONMENT}${NC}"

# D1データベースの作成
echo ""
echo "D1データベースを作成します..."

if [ "$ENVIRONMENT" = "production" ]; then
  DB_NAME="kintai-db"
else
  DB_NAME="kintai-db-${ENVIRONMENT}"
fi

# 既存のデータベースをチェック
EXISTING_DB=$(wrangler d1 list --json 2>/dev/null | jq -r ".[] | select(.name==\"$DB_NAME\") | .uuid" || echo "")

if [ -n "$EXISTING_DB" ]; then
  echo -e "${YELLOW}データベース '$DB_NAME' は既に存在します (ID: $EXISTING_DB)${NC}"
  DB_ID="$EXISTING_DB"
else
  echo "データベース '$DB_NAME' を作成中..."
  DB_OUTPUT=$(wrangler d1 create "$DB_NAME" --json)
  DB_ID=$(echo "$DB_OUTPUT" | jq -r '.uuid')
  echo -e "${GREEN}✓ D1データベースを作成しました: $DB_NAME (ID: $DB_ID)${NC}"
fi

# 設定ファイルに書き込み
echo ""
echo "設定を .cloudflare-config.json に保存します..."

cat > .cloudflare-config.json << EOF
{
  "database_id": "$DB_ID",
  "database_name": "$DB_NAME",
  "environment": "$ENVIRONMENT"
}
EOF

echo -e "${GREEN}✓ Cloudflare設定を .cloudflare-config.json に保存しました${NC}"

# wrangler.jsonc の更新案内
echo ""
echo "wrangler.jsonc の database_id を更新してください："
echo -e "${YELLOW}database_id: $DB_ID${NC}"

# マイグレーションの適用
echo ""
echo "マイグレーションを確認します..."

# src/db/schema.sql または migrations ディレクトリをチェック
SCHEMA_FILE="src/db/schema.sql"
MIGRATIONS_DIR="migrations"

if [ -f "$SCHEMA_FILE" ]; then
  echo -e "スキーマファイルが見つかりました: ${YELLOW}$SCHEMA_FILE${NC}"
  echo "スキーマを適用しますか？ (y/N)"
  read -r APPLY_SCHEMA

  if [ "$APPLY_SCHEMA" = "y" ] || [ "$APPLY_SCHEMA" = "Y" ]; then
    if [ "$ENVIRONMENT" = "production" ]; then
      echo "本番環境にスキーマを適用します..."
      wrangler d1 execute "$DB_NAME" --remote --file="$SCHEMA_FILE"
    else
      echo "ローカル環境にスキーマを適用します..."
      wrangler d1 execute "$DB_NAME" --local --file="$SCHEMA_FILE"
    fi
    echo -e "${GREEN}✓ スキーマを適用しました${NC}"
  else
    echo "スキーマの適用をスキップしました"
  fi
elif [ -d "$MIGRATIONS_DIR" ] && [ "$(ls -A $MIGRATIONS_DIR/*.sql 2>/dev/null)" ]; then
  echo "マイグレーションファイルが見つかりました。適用しますか？ (y/N)"
  read -r APPLY_MIGRATIONS

  if [ "$APPLY_MIGRATIONS" = "y" ] || [ "$APPLY_MIGRATIONS" = "Y" ]; then
    if [ "$ENVIRONMENT" = "production" ]; then
      echo "本番環境にマイグレーションを適用します..."
      wrangler d1 migrations apply "$DB_NAME" --remote
    else
      echo "ローカル環境にマイグレーションを適用します..."
      wrangler d1 migrations apply "$DB_NAME" --local
    fi
    echo -e "${GREEN}✓ マイグレーションを適用しました${NC}"
  else
    echo "マイグレーションをスキップしました"
  fi
else
  echo -e "${YELLOW}マイグレーションファイルが見つかりません${NC}"
fi

echo ""
echo -e "${GREEN}✓ Cloudflareセットアップが完了しました！${NC}"
echo ""
echo "次のステップ："
echo "1. wrangler.jsonc の database_id を以下に更新してください："
echo -e "   ${YELLOW}$DB_ID${NC}"
echo "2. Auth0のセットアップを実行してください："
echo "   ${YELLOW}pnpm run setup:auth0${NC}"
