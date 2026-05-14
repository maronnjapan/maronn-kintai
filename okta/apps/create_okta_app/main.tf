terraform {
  required_providers {
    okta = {
      source  = "okta/okta"
      version = "~> 4.0"
    }
  }
}

# Auto-generated from Jira ticket: KAN-31
resource "okta_app_oauth" "create_okta_app" {
  label  = "create okta app"
  type   = "web"
  status = "ACTIVE"

  redirect_uris             = ["https://example.com/callback"]
  post_logout_redirect_uris = ["https://example.com"]
  grant_types               = ["authorization_code"]
  response_types            = ["code"]
}

output "app_id" {
  value = okta_app_oauth.create_okta_app.id
}

output "client_id" {
  value = okta_app_oauth.create_okta_app.client_id
}
