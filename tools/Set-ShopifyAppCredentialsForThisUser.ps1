param(
    [string]$ClientId = "6b9ae2fbd4c35de51fbc483633090341",

    [string]$CredentialFile = (Join-Path $PSScriptRoot "..\.secrets\shopify_app_credentials.json")
)

$ErrorActionPreference = "Stop"

$secret = Read-Host "Paste Shopify client secret" -AsSecureString

$credentialDir = Split-Path -Parent $CredentialFile
if (-not (Test-Path -LiteralPath $credentialDir)) {
    New-Item -ItemType Directory -Path $credentialDir | Out-Null
}

$record = [ordered]@{
    provider = "shopify"
    purpose = "Arkos VETEK Shopify theme live edits"
    client_id = $ClientId
    api_contact_email = "digital.apar2024@gmail.com"
    saved_at_local = (Get-Date).ToString("o")
    storage = "client_secret encrypted with Windows DPAPI for the current Windows user account"
    client_secret_dpapi = $secret | ConvertFrom-SecureString
}

$record | ConvertTo-Json | Set-Content -LiteralPath $CredentialFile -Encoding UTF8

Write-Host "Saved encrypted Shopify app credentials for this Windows user:"
Write-Host $CredentialFile

