$repositoryRoot = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$configFile = Join-Path $repositoryRoot 'src\config\config.ts'

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    throw 'Node.js was not found. Install the version specified in .nvmrc and make sure node is on PATH.'
}
$configJson = & node -p 'JSON.stringify(require(process.argv[1]))' $configFile
if ($LASTEXITCODE -ne 0 -or -not $configJson) {
    throw 'Failed to load Mealie configuration from src\config\config.ts. Use the Node.js version specified in .nvmrc.'
}

$config = $configJson | ConvertFrom-Json -ErrorAction Stop
if (
    [string]::IsNullOrWhiteSpace([string]$config.mealieBaseUrl) -or
    [string]::IsNullOrWhiteSpace([string]$config.mealieComposeProject)
) {
    throw 'Mealie configuration must include a base URL and Compose project name.'
}

$baseUrl = [string]$config.mealieBaseUrl
$parsedBaseUrl = $null
if (-not [Uri]::TryCreate($baseUrl, [UriKind]::Absolute, [ref]$parsedBaseUrl)) {
    throw 'Mealie base URL in src\config\config.ts must be a valid absolute URL.'
}

$mealieComposeProject = [string]$config.mealieComposeProject
$env:MEALIE_BASE_URL = $baseUrl
$env:MEALIE_HOST_PORT = $parsedBaseUrl.Port.ToString()
