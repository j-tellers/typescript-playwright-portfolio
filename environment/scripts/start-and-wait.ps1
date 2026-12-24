param(
    [ValidateRange(1, 3600)]
    [int]$TimeoutSeconds = 120
)

$composeFile = Join-Path (Split-Path -Parent $PSScriptRoot) 'docker-compose.yml'
$repositoryRoot = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$runDetailsDirectory = Join-Path $repositoryRoot 'test-results'
$runDetailsFile = Join-Path $runDetailsDirectory 'mealie-run.json'
New-Item -ItemType Directory -Path $runDetailsDirectory -Force | Out-Null

$runDetails = [ordered]@{
    selectedImage = 'unavailable'
    fallbackUsed = $false
    imageId = 'unavailable'
    registryDigest = 'unavailable'
    mealieVersion = 'unavailable'
    startupStatus = 'unavailable'
}

function Write-RunDetails {
    $runDetails | ConvertTo-Json -Depth 5 | Set-Content -Path $runDetailsFile -Encoding UTF8
}

Write-RunDetails
try {
    . (Join-Path $PSScriptRoot 'load-compose-config.ps1')
}
catch {
    $runDetails.startupStatus = 'configuration-error'
    Write-RunDetails
    Write-Error "Unable to load Mealie configuration: $($_.Exception.Message)"
    exit 1
}
$healthUrl = "$env:MEALIE_BASE_URL/api/app/about"
$expectedPort = "127.0.0.1:$env:MEALIE_HOST_PORT"
$composeArguments = @('compose', '-p', $mealieComposeProject, '-f', $composeFile)

if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
    $runDetails.startupStatus = 'docker-not-found'
    Write-RunDetails
    Write-Error 'Docker was not found. Install Docker Desktop and make sure docker is on PATH.'
    exit 1
}

& docker info --format '{{.ServerVersion}}'
if ($LASTEXITCODE -ne 0) {
    $runDetails.startupStatus = 'docker-unavailable'
    Write-RunDetails
    Write-Error 'Docker is not responding. Start Docker Desktop and try again.'
    exit 1
}

if ($env:MEALIE_IMAGE) {
    Write-Host "Pulling selected Mealie image $env:MEALIE_IMAGE."
    $runDetails.selectedImage = $env:MEALIE_IMAGE
    Write-RunDetails
    & docker pull $env:MEALIE_IMAGE
    if ($LASTEXITCODE -ne 0) {
        $runDetails.startupStatus = 'image-pull-failed'
        Write-RunDetails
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
        $runDetails.selectedImage = $latestImage
        $runDetails.fallbackUsed = $false
        Write-RunDetails
    }
    else {
        Write-Warning 'Could not pull the latest Mealie image. Checking for a local image.'
        $runDetails.startupStatus = 'latest-pull-failed'
        Write-RunDetails

        if ($env:CI -eq 'true' -or $env:GITHUB_ACTIONS -eq 'true') {
            $runDetails.startupStatus = 'latest-pull-failed-ci-no-fallback'
            Write-RunDetails
            Write-Error 'Could not pull the latest Mealie image in CI. Local fallback is disabled in CI.'
            exit 1
        }

        $localImages = @(& docker image ls 'ghcr.io/mealie-recipes/mealie' --format '{{.Repository}}:{{.Tag}}')
        if ($LASTEXITCODE -ne 0) {
            $runDetails.startupStatus = 'local-image-list-failed'
            Write-RunDetails
            Write-Error 'Could not list local Mealie images. Check the Docker error above.'
            exit 1
        }

        $stableLocalImages = $localImages | ForEach-Object {
            $candidateImage = [string]$_
            $stableTagMatch = [regex]::Match($candidateImage, '^ghcr\.io/mealie-recipes/mealie:v(?<major>[0-9]+)\.(?<minor>[0-9]+)\.(?<patch>[0-9]+)$')
            if ($stableTagMatch.Success) {
                [pscustomobject]@{
                    image = $candidateImage
                    major = [int]$stableTagMatch.Groups['major'].Value
                    minor = [int]$stableTagMatch.Groups['minor'].Value
                    patch = [int]$stableTagMatch.Groups['patch'].Value
                }
            }
        }

        $localImage = $stableLocalImages |
            Sort-Object -Property @(
                @{ Expression = 'major'; Descending = $true },
                @{ Expression = 'minor'; Descending = $true },
                @{ Expression = 'patch'; Descending = $true }
            ) |
            Select-Object -First 1 -ExpandProperty image
        if ([string]::IsNullOrWhiteSpace($localImage)) {
            $runDetails.startupStatus = 'no-local-stable-image'
            Write-RunDetails
            Write-Error 'No local stable Mealie image is available. Restore registry access and try again.'
            exit 1
        }
        $env:MEALIE_IMAGE = $localImage
        $runDetails.selectedImage = $localImage
        $runDetails.fallbackUsed = $true
        $runDetails.startupStatus = 'fallback-selected'
        Write-Warning "Using local Mealie image $localImage; it may not be the latest release."
        Write-RunDetails
    }
}

& docker @composeArguments up -d --pull never mealie
if ($LASTEXITCODE -ne 0) {
    $runDetails.startupStatus = 'container-start-failed'
    Write-RunDetails
    Write-Error "Mealie could not start. Check the Docker error above, Docker Compose availability, and whether port $env:MEALIE_HOST_PORT is in use."
    exit 1
}

$containerIdOutput = @(& docker @composeArguments ps -q mealie)
if ($LASTEXITCODE -ne 0 -or $containerIdOutput.Count -eq 0) {
    $runDetails.startupStatus = 'container-id-unavailable'
    Write-RunDetails
    Write-Error 'Could not identify the running Mealie container.'
    exit 1
}
$containerId = $containerIdOutput[0].Trim()
if ([string]::IsNullOrWhiteSpace($containerId)) {
    $runDetails.startupStatus = 'container-id-unavailable'
    Write-RunDetails
    Write-Error 'Could not identify the running Mealie container.'
    exit 1
}

$imageIdOutput = @(& docker inspect --format '{{.Image}}' $containerId)
if ($LASTEXITCODE -ne 0 -or $imageIdOutput.Count -eq 0) {
    $runDetails.startupStatus = 'image-id-unavailable'
    Write-RunDetails
    Write-Error 'Could not identify the Mealie image used by the container.'
    exit 1
}
$imageId = $imageIdOutput[0].Trim()
if ([string]::IsNullOrWhiteSpace($imageId)) {
    $runDetails.startupStatus = 'image-id-unavailable'
    Write-RunDetails
    Write-Error 'Could not identify the Mealie image used by the container.'
    exit 1
}
$runDetails.imageId = $imageId

$imageDigestsJson = & docker image inspect --format '{{json .RepoDigests}}' $imageId
if ($LASTEXITCODE -eq 0 -and $imageDigestsJson) {
    try {
        $imageDigests = $imageDigestsJson | ConvertFrom-Json
        if ($imageDigests -and $imageDigests.Count -gt 0) {
            $runDetails.registryDigest = [string]$imageDigests[0]
        }
    }
    catch {
        $runDetails.registryDigest = 'unavailable'
    }
}

$imageLabels = & docker image inspect --format '{{json .Config.Labels}}' $imageId
if ($LASTEXITCODE -eq 0 -and $imageLabels -and $imageLabels -ne 'null') {
    try {
        $labels = $imageLabels | ConvertFrom-Json
        $imageVersion = $labels.'org.opencontainers.image.version'
        if ($imageVersion) {
            $runDetails.mealieVersion = [string]$imageVersion
        }
    }
    catch {
        $runDetails.mealieVersion = 'unavailable'
    }
}

if ($runDetails.mealieVersion -eq 'unavailable') {
    Write-Warning "Mealie image version is unavailable; image ID: $imageId"
}
else {
    Write-Host "Mealie version: $($runDetails.mealieVersion) (image ID: $imageId)"
}

if ($runDetails.registryDigest -ne 'unavailable') {
    Write-Host "Registry digest: $($runDetails.registryDigest)"
}
else {
    Write-Warning 'Registry digest is unavailable.'
}

if ($runDetails.fallbackUsed) {
    Write-Warning "Local fallback used: $($runDetails.selectedImage)"
}
else {
    Write-Host "Fallback used: false"
}
Write-RunDetails

$publishedPort = @(& docker @composeArguments port mealie 9000)
if ($LASTEXITCODE -ne 0 -or $publishedPort.Count -ne 1 -or $publishedPort[0].Trim() -ne $expectedPort) {
    $runDetails.startupStatus = 'port-mapping-invalid'
    Write-RunDetails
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
            $runDetails.startupStatus = 'ready'
            Write-RunDetails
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

$serviceStatus = @(& docker @composeArguments ps --format '{{.Name}}: {{.State}} ({{.Status}})' mealie)
if ($LASTEXITCODE -ne 0 -or $serviceStatus.Count -eq 0) {
    $serviceStatus = @('Service status unavailable; check Docker Compose.')
}
$runDetails.startupStatus = 'readiness-timeout'
Write-RunDetails
Write-Error "Mealie did not become ready within $TimeoutSeconds seconds. Last readiness error: $lastError. Service status: $($serviceStatus -join '; '). Check Mealie logs for details."
exit 1