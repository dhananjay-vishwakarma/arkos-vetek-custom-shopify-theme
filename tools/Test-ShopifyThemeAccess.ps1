param(
    [string]$Shop = "wsut20-ce.myshopify.com",
    [string]$ThemeId = "159889096918"
)

$ErrorActionPreference = "Stop"

$tokenResponse = & (Join-Path $PSScriptRoot "Get-ShopifyAdminAccessToken.ps1") -Shop $Shop
$scopes = @($tokenResponse.scope -split ",")

if (-not ($scopes -contains "write_themes")) {
    throw "Token is missing write_themes scope."
}
if (-not ($scopes -contains "write_theme_code")) {
    throw "Token is missing write_theme_code scope."
}

$asset = Invoke-RestMethod `
    -Method Get `
    -Uri "https://$($tokenResponse.shop)/admin/api/2026-04/themes/$ThemeId/assets.json?asset[key]=layout/theme.liquid" `
    -Headers @{ "X-Shopify-Access-Token" = $tokenResponse.access_token }

[pscustomobject]@{
    shop = $tokenResponse.shop
    theme_id = $ThemeId
    has_write_themes = $true
    has_write_theme_code = $true
    readable_asset = $asset.asset.key
    asset_updated_at = $asset.asset.updated_at
    token_expires_at_utc = $tokenResponse.expires_at_utc
}

