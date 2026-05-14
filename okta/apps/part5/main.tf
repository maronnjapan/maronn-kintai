terraform {
  required_providers {
    okta = {
      source  = "okta/okta"
      version = "~> 4.0"
    }
  }
}

# Auto-generated from Jira ticket: KAN-24
resource "okta_app_oauth" "part5" {
  label  = "アプリ作成part5"
  type   = "web"
  status = "ACTIVE"

  redirect_uris             = ["https://example.com/callback"]
  post_logout_redirect_uris = ["https://example.com"]
  grant_types               = ["authorization_code"]
  response_types            = ["code"]
}

output "app_id" {
  value = okta_app_oauth.part5.id
}

output "client_id" {
  value = okta_app_oauth.part5.client_id
}
