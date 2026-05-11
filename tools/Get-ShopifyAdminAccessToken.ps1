param(
    [string]$Shop = "wsut20-ce.myshopify.com",

    [string]$CredentialFile = (Join-Path $PSScriptRoot "..\.secrets\shopify_app_credentials.json"),

    [switch]$SaveToken
)

$ErrorActionPreference = "Stop"

function ConvertFrom-DpapiSecret {
    param([Parameter(Mandatory = $true)][string]$EncryptedValue)

    $secure = ConvertTo-SecureString $EncryptedValue
    $bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
    try {
        [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr)
    }
    finally {
        if ($bstr -ne [IntPtr]::Zero) {
            [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
        }
    }
}

function ConvertTo-DpapiSecret {
    param([Parameter(Mandatory = $true)][string]$PlainValue)

    ConvertTo-SecureString $PlainValue -AsPlainText -Force | ConvertFrom-SecureString
}

if (-not (Test-Path -LiteralPath $CredentialFile)) {
    throw "Credential file not found: $CredentialFile. Run tools\Set-ShopifyAppCredentialsForThisUser.ps1 first."
}

$shopInput = $Shop.Trim()
if ($shopInput -match "^https?://") {
    $shopDomain = ([Uri]$shopInput).Host.ToLowerInvariant()
}
else {
    $shopDomain = ($shopInput -split "/")[0].ToLowerInvariant()
}
if ($shopDomain -notmatch "\.myshopify\.com$") {
    $shopDomain = "$shopDomain.myshopify.com"
}
if ($shopDomain -notmatch "^[a-z0-9][a-z0-9-]*\.myshopify\.com$") {
    throw "Invalid Shopify shop domain after normalization: $shopDomain"
}

$creds = Get-Content -LiteralPath $CredentialFile -Raw | ConvertFrom-Json
$clientSecret = ConvertFrom-DpapiSecret -EncryptedValue $creds.client_secret_dpapi

$body = @{
    grant_type    = "client_credentials"
    client_id     = $creds.client_id
    client_secret = $clientSecret
}

$response = Invoke-RestMethod `
    -Method Post `
    -Uri "https://$shopDomain/admin/oauth/access_token" `
    -ContentType "application/x-www-form-urlencoded" `
    -Body $body

if (-not $response.access_token) {
    throw "Shopify did not return an access token. Confirm the app is installed on $shopDomain and has Admin API scopes."
}

$expiresAt = (Get-Date).ToUniversalTime().AddSeconds([int]$response.expires_in).ToString("o")

if ($SaveToken) {
    $tokenPath = Join-Path (Split-Path -Parent $CredentialFile) ("shopify_admin_token_{0}.json" -f ($shopDomain -replace "[^a-z0-9.-]", "_"))
    $tokenRecord = [ordered]@{
        provider = "shopify"
        shop = $shopDomain
        token_type = "admin_api"
        access_token_dpapi = ConvertTo-DpapiSecret -PlainValue $response.access_token
        scope = $response.scope
        expires_in = $response.expires_in
        expires_at_utc = $expiresAt
        saved_at_utc = (Get-Date).ToUniversalTime().ToString("o")
    }
    $tokenRecord | ConvertTo-Json | Set-Content -LiteralPath $tokenPath -Encoding UTF8
    Write-Host "Saved encrypted token: $tokenPath"
}

[pscustomobject]@{
    shop = $shopDomain
    scope = $response.scope
    expires_in = $response.expires_in
    expires_at_utc = $expiresAt
    access_token = $response.access_token
}

