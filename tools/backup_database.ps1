param(
    [Parameter(Mandatory = $true)]
    [string]$Database,
    [string]$HostName = '127.0.0.1',
    [int]$Port = 3306,
    [Parameter(Mandatory = $true)]
    [string]$CredentialFile,
    [string]$OutputDirectory = 'C:\LanayBackups',
    [string]$DumpExecutable = 'C:\xampp\mysql\bin\mysqldump.exe'
)

$ErrorActionPreference = 'Stop'
if ($Database -notmatch '^[A-Za-z0-9_]+$') {
    throw 'Database must contain only letters, numbers, and underscores.'
}
if (-not (Test-Path -LiteralPath $DumpExecutable -PathType Leaf)) {
    throw "mysqldump was not found at '$DumpExecutable'. Pass its installed path with -DumpExecutable."
}
if (-not (Test-Path -LiteralPath $CredentialFile -PathType Leaf)) {
    throw "The DPAPI-protected credential file was not found at '$CredentialFile'."
}

$credential = Import-Clixml -LiteralPath $CredentialFile
if ($credential -isnot [System.Management.Automation.PSCredential]) {
    throw 'The credential file must contain a Windows-protected PSCredential.'
}
$user = $credential.UserName
$password = $credential.GetNetworkCredential().Password
if ($user -notmatch '^[A-Za-z0-9_]+$' -or $password -match '[\r\n]') {
    throw 'The saved database credential contains unsupported characters.'
}

New-Item -ItemType Directory -Path $OutputDirectory -Force | Out-Null
$timestamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$backupPath = Join-Path $OutputDirectory "$Database-$timestamp.sql"
if (Test-Path -LiteralPath $backupPath) {
    throw "Refusing to overwrite existing backup '$backupPath'."
}

$configPath = Join-Path $env:TEMP ("lanay-mysql-" + [guid]::NewGuid().ToString('N') + '.cnf')
try {
    $escapedPassword = $password.Replace('\', '\\').Replace('"', '\"')
    @"
[client]
user=$user
password="$escapedPassword"
host=$HostName
port=$Port
"@ | Set-Content -LiteralPath $configPath -Encoding ASCII
    $acl = Get-Acl -LiteralPath $configPath
    $acl.SetAccessRuleProtection($true, $false)
    $rule = New-Object System.Security.AccessControl.FileSystemAccessRule(
        [System.Security.Principal.WindowsIdentity]::GetCurrent().Name,
        'FullControl',
        'Allow'
    )
    $acl.SetAccessRule($rule)
    Set-Acl -LiteralPath $configPath -AclObject $acl

    $arguments = @(
        "--defaults-extra-file=$configPath",
        '--single-transaction',
        '--triggers',
        '--hex-blob',
        '--default-character-set=utf8mb4',
        "--result-file=$backupPath",
        $Database
    )
    & $DumpExecutable @arguments
    if ($LASTEXITCODE -ne 0) {
        throw "mysqldump failed with exit code $LASTEXITCODE."
    }

    Write-Output "Database backup created: $backupPath"
} catch {
    if (Test-Path -LiteralPath $backupPath) {
        Remove-Item -LiteralPath $backupPath -Force
    }
    throw
} finally {
    if (Test-Path -LiteralPath $configPath) {
        Remove-Item -LiteralPath $configPath -Force
    }
}
