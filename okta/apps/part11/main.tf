terraform {
  required_providers {
    okta = {
      source  = "okta/okta"
      version = "~> 4.0"
    }
  }
}

# Auto-generated from Jira ticket: KAN-16
resource "okta_app_oauth" "part11" {
  label  = "動作確認part11"
  type   = "web"
  status = "ACTIVE"

  redirect_uris             = ["https://example.com/callback"]
  post_logout_redirect_uris = ["https://example.com"]
  grant_types               = ["authorization_code"]
  response_types            = ["code"]
}

output "app_id" {
  value = okta_app_oauth.part11.id
}

output "client_id" {
  value = okta_app_oauth.part11.client_id
}
