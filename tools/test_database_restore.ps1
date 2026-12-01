param(
    [string]$Database = 'lanay_ui_dev',
    [string]$RestoreDatabase = 'lanay_ui_dev_restore_test',
    [Parameter(Mandatory = $true)]
    [string]$CredentialFile,
    [string]$BackupDirectory = 'C:\LanayBackups',
    [string]$MysqlExecutable = 'C:\xampp\mysql\bin\mysql.exe'
)

$ErrorActionPreference = 'Stop'
if ($Database -ne 'lanay_ui_dev' -or $RestoreDatabase -ne 'lanay_ui_dev_restore_test') {
    throw 'Restore checks are restricted to lanay_ui_dev and its isolated lanay_ui_dev_restore_test database.'
}
if (-not (Test-Path -LiteralPath $MysqlExecutable -PathType Leaf)) {
    throw "mysql was not found at '$MysqlExecutable'."
}
if (-not (Test-Path -LiteralPath $CredentialFile -PathType Leaf)) {
    throw "The DPAPI-protected restore credential file was not found at '$CredentialFile'."
}

$backup = Get-ChildItem -LiteralPath $BackupDirectory -Filter "$Database-*.sql" -File |
    Sort-Object LastWriteTime -Descending |
    Select-Object -First 1
if (-not $backup) {
    throw "No $Database backup exists in '$BackupDirectory'."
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

$configPath = Join-Path $env:TEMP ("lanay-restore-" + [guid]::NewGuid().ToString('N') + '.cnf')
try {
    $escapedPassword = $password.Replace('\', '\\').Replace('"', '\"')
    @"
[client]
user=$user
password="$escapedPassword"
host=127.0.0.1
port=3306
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

    $tableQuery = @"
SELECT CONCAT(TABLE_TYPE, CHAR(9), TABLE_NAME)
FROM information_schema.tables
WHERE table_schema = DATABASE()
"@
    $tables = & $MysqlExecutable "--defaults-extra-file=$configPath" "--database=$RestoreDatabase" --batch --skip-column-names "--execute=$tableQuery"
    if ($LASTEXITCODE -ne 0) {
        throw "Could not inspect the isolated restore database (exit code $LASTEXITCODE)."
    }
    $dropStatements = @('SET FOREIGN_KEY_CHECKS=0')
    foreach ($line in $tables) {
        if (-not $line) { continue }
        $parts = $line -split "`t", 2
        $kind = if ($parts[0] -eq 'VIEW') { 'VIEW' } else { 'TABLE' }
        $name = $parts[1].Replace('`', '``')
        $dropStatements += "DROP $kind IF EXISTS ``$name``"
    }
    $dropStatements += 'SET FOREIGN_KEY_CHECKS=1'
    & $MysqlExecutable "--defaults-extra-file=$configPath" "--database=$RestoreDatabase" "--execute=$($dropStatements -join ';')"
    if ($LASTEXITCODE -ne 0) {
        throw "Could not clear the isolated restore database (exit code $LASTEXITCODE)."
    }

    $escapedMysql = $MysqlExecutable.Replace('"', '""')
    $escapedConfig = $configPath.Replace('"', '""')
    $escapedBackup = $backup.FullName.Replace('"', '""')
    $commandLine = '""{0}" --defaults-extra-file="{1}" --database="{2}" < "{3}""' -f `
        $escapedMysql, $escapedConfig, $RestoreDatabase, $escapedBackup
    & $env:ComSpec /d /s /c $commandLine
    if ($LASTEXITCODE -ne 0) {
        throw "Restoring '$($backup.Name)' failed with exit code $LASTEXITCODE."
    }

    $verification = @"
SELECT COUNT(*)
FROM information_schema.tables
WHERE table_schema = DATABASE() AND table_type = 'BASE TABLE'
  AND table_name IN ('orders', 'menu_items', 'order_items', 'payments')
"@
    $tableCount = & $MysqlExecutable "--defaults-extra-file=$configPath" "--database=$RestoreDatabase" --batch --skip-column-names "--execute=$verification"
    if ($LASTEXITCODE -ne 0 -or [int]($tableCount | Select-Object -Last 1) -ne 4) {
        throw 'Restore verification failed: expected core application tables were not found in the isolated database.'
    }
    Write-Output "Restore test passed using '$($backup.FullName)' into '$RestoreDatabase'."
} finally {
    if (Test-Path -LiteralPath $configPath) {
        Remove-Item -LiteralPath $configPath -Force
    }
}
