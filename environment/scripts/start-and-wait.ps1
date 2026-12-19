param(
    [ValidateRange(1, 3600)]
    [int]$TimeoutSeconds = 120
)

$composeFile = Join-Path (Split-Path -Parent $PSScriptRoot) 'docker-compose.yml'
try {
    . (Join-Path $PSScriptRoot 'load-compose-config.ps1')
}
catch {
    Write-Error "Unable to load Mealie configuration: $($_.Exception.Message)"
    exit 1
}
$healthUrl = "$env:MEALIE_BASE_URL/api/app/about"
$expectedPort = "127.0.0.1:$env:MEALIE_HOST_PORT"

if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
    Write-Error 'Docker was not found. Install Docker Desktop and make sure docker is on PATH.'
    exit 1
}

& docker info --format '{{.ServerVersion}}'
if ($LASTEXITCODE -ne 0) {
    Write-Error 'Docker is not responding. Start Docker Desktop and try again.'
    exit 1
}

if ($env:MEALIE_IMAGE) {
    Write-Host "Pulling selected Mealie image $env:MEALIE_IMAGE."
    & docker pull $env:MEALIE_IMAGE
    if ($LASTEXITCODE -ne 0) {
        Write-Error "Could not pull selected Mealie image $env:MEALIE_IMAGE."
        exit 1
    }
}
else {
    $latestImage = 'ghcr.io/mealie-recipes/mealie:latest'
    Write-Host 'Checking for the latest Mealie image.'
    & docker pull $latestImage
    if ($LASTEXITCODE -eq 0) {
        $env:MEALIE_IMAGE = $latestImage
    }
    else {
        Write-Warning 'Could not pull the latest Mealie image. Checking for a local image.'
        $localImages = @(& docker image ls 'ghcr.io/mealie-recipes/mealie' --format '{{.Repository}}:{{.Tag}}')
        if ($LASTEXITCODE -ne 0) {
            Write-Error 'Could not list local Mealie images. Check the Docker error above.'
            exit 1
        }

        $localImage = $localImages | Where-Object {
            $_ -match '^ghcr\.io/mealie-recipes/mealie:(latest|v[0-9]+\.[0-9]+\.[0-9]+)$'
        } | Select-Object -First 1
        if (-not $localImage) {
            Write-Error 'No local stable Mealie image is available. Restore registry access and try again.'
            exit 1
        }
        $env:MEALIE_IMAGE = $localImage
        Write-Warning "Using local Mealie image $localImage; it may not be the latest release."
    }
}

& docker compose -p $mealieComposeProject -f $composeFile up -d --pull never mealie
if ($LASTEXITCODE -ne 0) {
    Write-Error "Mealie could not start. Check the Docker error above, Docker Compose availability, and whether port $env:MEALIE_HOST_PORT is in use."
    exit 1
}

$containerId = & docker compose -p $mealieComposeProject -f $composeFile ps -q mealie
if ($LASTEXITCODE -ne 0 -or -not $containerId) {
    Write-Error 'Could not identify the running Mealie container.'
    exit 1
}
$imageId = & docker inspect --format '{{.Image}}' $containerId
if ($LASTEXITCODE -ne 0 -or -not $imageId) {
    Write-Error 'Could not identify the Mealie image used by the container.'
    exit 1
}
$imageLabels = & docker image inspect --format '{{json .Config.Labels}}' $imageId
if ($LASTEXITCODE -ne 0 -or -not $imageLabels) {
    Write-Error 'Could not inspect the Mealie image version.'
    exit 1
}
$imageVersion = ($imageLabels | ConvertFrom-Json).'org.opencontainers.image.version'
if (-not $imageVersion) {
    Write-Warning "Mealie image version is unavailable; image ID: $imageId"
}
else {
    Write-Host "Mealie version: $imageVersion (image ID: $imageId)"
}

$publishedPort = @(& docker compose -p $mealieComposeProject -f $composeFile port mealie 9000)
if ($LASTEXITCODE -ne 0 -or $publishedPort.Count -ne 1 -or $publishedPort[0].Trim() -ne $expectedPort) {
    Write-Error "Mealie does not have the expected $expectedPort port mapping. Check the Compose service and, if appropriate, recreate its container without removing the volume."
    exit 1
}

$timer = [System.Diagnostics.Stopwatch]::StartNew()
$lastError = 'No response received.'
Write-Host "Waiting up to $TimeoutSeconds seconds for Mealie at $healthUrl"

while ($timer.Elapsed.TotalSeconds -lt $TimeoutSeconds) {
    try {
        $requestTimeout = [int][Math]::Max(1, [Math]::Min(5, [Math]::Ceiling($TimeoutSeconds - $timer.Elapsed.TotalSeconds)))
        $response = Invoke-WebRequest -Uri $healthUrl -UseBasicParsing -TimeoutSec $requestTimeout -ErrorAction Stop
        if ($response.StatusCode -ge 200 -and $response.StatusCode -lt 300) {
            Write-Host "Mealie is ready at $env:MEALIE_BASE_URL"
            exit 0
        }
        $lastError = "HTTP status $($response.StatusCode)"
    }
    catch {
        $lastError = $_.Exception.Message
    }

    $remainingSeconds = $TimeoutSeconds - $timer.Elapsed.TotalSeconds
    if ($remainingSeconds -gt 0) {
        Start-Sleep -Milliseconds ([int][Math]::Min(2000, $remainingSeconds * 1000))
    }
}

$serviceStatus = @(& docker compose -p $mealieComposeProject -f $composeFile ps --format '{{.Name}}: {{.State}} ({{.Status}})' mealie)
if ($LASTEXITCODE -ne 0 -or $serviceStatus.Count -eq 0) {
    $serviceStatus = @('Service status unavailable; check Docker Compose.')
}
Write-Error "Mealie did not become ready within $TimeoutSeconds seconds. Last readiness error: $lastError. Service status: $($serviceStatus -join '; '). Check Mealie logs for details."
exit 1