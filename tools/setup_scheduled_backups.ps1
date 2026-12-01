param(
    [string]$Database = 'lanay_ui_dev',
    [string]$BackupDirectory = 'C:\LanayBackups',
    [string]$MysqlExecutable = 'C:\xampp\mysql\bin\mysql.exe',
    [string]$DumpExecutable = 'C:\xampp\mysql\bin\mysqldump.exe',
    [string]$AdminCredentialFile = ''
)

$ErrorActionPreference = 'Stop'
if ($Database -ne 'lanay_ui_dev') {
    throw 'This installer is restricted to the explicitly authorized lanay_ui_dev database.'
}
if ((-not (Test-Path -LiteralPath $MysqlExecutable -PathType Leaf)) -or
    (-not (Test-Path -LiteralPath $DumpExecutable -PathType Leaf))) {
    throw 'XAMPP mysql.exe and mysqldump.exe must exist at the supplied paths.'
}

$taskUser = [System.Security.Principal.WindowsIdentity]::GetCurrent().Name
$credentialDirectory = Join-Path $env:APPDATA 'LanayNewUI\credentials'
New-Item -ItemType Directory -Path $credentialDirectory -Force | Out-Null
$directoryAcl = Get-Acl -LiteralPath $credentialDirectory
$directoryAcl.SetAccessRuleProtection($true, $false)
$directoryRule = New-Object System.Security.AccessControl.FileSystemAccessRule(
    $taskUser,
    'FullControl',
    'ContainerInherit,ObjectInherit',
    'None',
    'Allow'
)
$directoryAcl.SetAccessRule($directoryRule)
Set-Acl -LiteralPath $credentialDirectory -AclObject $directoryAcl
New-Item -ItemType Directory -Path $BackupDirectory -Force | Out-Null

$backupCredentialPath = Join-Path $credentialDirectory 'backup-database.credential.xml'
$restoreCredentialPath = Join-Path $credentialDirectory 'restore-test-database.credential.xml'
$credentialFilesExist = (Test-Path -LiteralPath $backupCredentialPath) -and
    (Test-Path -LiteralPath $restoreCredentialPath)
if ((Test-Path -LiteralPath $backupCredentialPath) -xor (Test-Path -LiteralPath $restoreCredentialPath)) {
    throw 'Only one scheduled database credential exists. Resolve the incomplete setup before continuing.'
}

if ($credentialFilesExist) {
    $backupCredential = Import-Clixml -LiteralPath $backupCredentialPath
    $restoreCredential = Import-Clixml -LiteralPath $restoreCredentialPath
    if ($backupCredential.UserName -ne 'lanay_backup' -or $restoreCredential.UserName -ne 'lanay_restore') {
        throw 'Existing credential files do not match the restricted backup and restore accounts.'
    }
} else {
    $random = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    try {
        $backupBytes = New-Object byte[] 32
        $restoreBytes = New-Object byte[] 32
        $random.GetBytes($backupBytes)
        $random.GetBytes($restoreBytes)
        $backupPassword = [System.BitConverter]::ToString($backupBytes).Replace('-', '')
        $restorePassword = [System.BitConverter]::ToString($restoreBytes).Replace('-', '')
    } finally {
        $random.Dispose()
    }
    $backupCredential = New-Object System.Management.Automation.PSCredential(
        'lanay_backup',
        (ConvertTo-SecureString $backupPassword -AsPlainText -Force)
    )
    $restoreCredential = New-Object System.Management.Automation.PSCredential(
        'lanay_restore',
        (ConvertTo-SecureString $restorePassword -AsPlainText -Force)
    )
    $backupCredential | Export-Clixml -LiteralPath $backupCredentialPath
    $restoreCredential | Export-Clixml -LiteralPath $restoreCredentialPath
}

if ([string]::IsNullOrWhiteSpace($AdminCredentialFile)) {
    $adminCredential = Get-Credential -Message 'Enter the local MariaDB administrator account used only to provision restricted Lanay backup accounts.'
} else {
    if (-not (Test-Path -LiteralPath $AdminCredentialFile -PathType Leaf)) {
        throw "Administrator credential file was not found at '$AdminCredentialFile'."
    }
    $adminCredential = Import-Clixml -LiteralPath $AdminCredentialFile
}
if (($adminCredential -isnot [System.Management.Automation.PSCredential]) -or
    ($adminCredential.UserName -notmatch '^[A-Za-z0-9_]+$')) {
    throw 'Provide a valid local MariaDB PSCredential.'
}

$adminConfig = Join-Path $credentialDirectory 'admin-temporary.cnf'
$sqlPath = Join-Path $credentialDirectory 'provision-temporary.sql'
$adminPassword = $adminCredential.GetNetworkCredential().Password
if ($adminPassword -match '[\r\n]') {
    throw 'The administrator password contains unsupported line breaks.'
}
$escapedAdminPassword = $adminPassword.Replace('\', '\\').Replace('"', '\"')
@"
[client]
user=$($adminCredential.UserName)
password="$escapedAdminPassword"
host=127.0.0.1
port=3306
"@ | Set-Content -LiteralPath $adminConfig -Encoding ASCII
$adminAcl = Get-Acl -LiteralPath $adminConfig
$adminAcl.SetAccessRuleProtection($true, $false)
$adminAcl.SetAccessRule((New-Object System.Security.AccessControl.FileSystemAccessRule(
    $taskUser,
    'FullControl',
    'Allow'
)))
Set-Acl -LiteralPath $adminConfig -AclObject $adminAcl

try {
    $userCount = & $MysqlExecutable "--defaults-extra-file=$adminConfig" --batch --skip-column-names `
        --execute="SELECT COUNT(*) FROM mysql.user WHERE Host = '127.0.0.1' AND User IN ('lanay_backup', 'lanay_restore')"
    if ($LASTEXITCODE -ne 0) {
        throw "Could not inspect local MariaDB accounts (exit code $LASTEXITCODE)."
    }
    if ([int]($userCount | Select-Object -Last 1) -gt 0 -and -not $credentialFilesExist) {
        throw 'A restricted account already exists but its protected credential files are missing. No credentials were changed.'
    }
    $backupPassword = $backupCredential.GetNetworkCredential().Password
    $restorePassword = $restoreCredential.GetNetworkCredential().Password
    $sql = @"
CREATE DATABASE IF NOT EXISTS lanay_ui_dev_restore_test CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS 'lanay_backup'@'127.0.0.1' IDENTIFIED BY '$backupPassword';
GRANT SELECT, SHOW VIEW, TRIGGER ON lanay_ui_dev.* TO 'lanay_backup'@'127.0.0.1';
CREATE USER IF NOT EXISTS 'lanay_restore'@'127.0.0.1' IDENTIFIED BY '$restorePassword';
GRANT ALL PRIVILEGES ON lanay_ui_dev_restore_test.* TO 'lanay_restore'@'127.0.0.1';
"@
    $sql | Set-Content -LiteralPath $sqlPath -Encoding ASCII
    $sqlAcl = Get-Acl -LiteralPath $sqlPath
    $sqlAcl.SetAccessRuleProtection($true, $false)
    $sqlAcl.SetAccessRule((New-Object System.Security.AccessControl.FileSystemAccessRule(
        $taskUser,
        'FullControl',
        'Allow'
    )))
    Set-Acl -LiteralPath $sqlPath -AclObject $sqlAcl
    $escapedMysql = $MysqlExecutable.Replace('"', '""')
    $escapedConfig = $adminConfig.Replace('"', '""')
    $escapedSql = $sqlPath.Replace('"', '""')
    $commandLine = '""{0}" --defaults-extra-file="{1}" --database=lanay_ui_dev --batch < "{2}""' -f `
        $escapedMysql, $escapedConfig, $escapedSql
    & $env:ComSpec /d /s /c $commandLine
    if ($LASTEXITCODE -ne 0) {
        throw "Could not grant the restricted database accounts (exit code $LASTEXITCODE)."
    }
} finally {
    if (Test-Path -LiteralPath $adminConfig) {
        Remove-Item -LiteralPath $adminConfig -Force
    }
    if (Test-Path -LiteralPath $sqlPath) {
        Remove-Item -LiteralPath $sqlPath -Force
    }
}

$jobDirectory = Join-Path $BackupDirectory 'LanayNewUIJobs'
New-Item -ItemType Directory -Path $jobDirectory -Force | Out-Null
$jobAcl = Get-Acl -LiteralPath $jobDirectory
$jobAcl.SetAccessRuleProtection($true, $false)
$jobAcl.SetAccessRule((New-Object System.Security.AccessControl.FileSystemAccessRule(
    $taskUser,
    'FullControl',
    'ContainerInherit,ObjectInherit',
    'None',
    'Allow'
)))
Set-Acl -LiteralPath $jobDirectory -AclObject $jobAcl
foreach ($scriptName in @('backup_database.ps1', 'test_database_restore.ps1')) {
    $sourceScript = Join-Path $PSScriptRoot $scriptName
    $installedScript = Join-Path $jobDirectory $scriptName
    if (Test-Path -LiteralPath $installedScript) {
        $sourceHash = (Get-FileHash -LiteralPath $sourceScript -Algorithm SHA256).Hash
        $installedHash = (Get-FileHash -LiteralPath $installedScript -Algorithm SHA256).Hash
        if ($sourceHash -ne $installedHash) {
            throw "A different '$scriptName' already exists in '$jobDirectory'. Review it before replacing scheduled job code."
        }
    } else {
        Copy-Item -LiteralPath $sourceScript -Destination $installedScript
    }
}
$powershellExecutable = Join-Path $PSHOME 'powershell.exe'
$backupScript = Join-Path $jobDirectory 'backup_database.ps1'
$restoreScript = Join-Path $jobDirectory 'test_database_restore.ps1'
$backupArguments = '-NoProfile -ExecutionPolicy Bypass -File "{0}" -Database lanay_ui_dev -CredentialFile "{1}" -OutputDirectory "{2}" -DumpExecutable "{3}"' -f `
    $backupScript, $backupCredentialPath, $BackupDirectory, $DumpExecutable
$restoreArguments = '-NoProfile -ExecutionPolicy Bypass -File "{0}" -Database lanay_ui_dev -RestoreDatabase lanay_ui_dev_restore_test -CredentialFile "{1}" -BackupDirectory "{2}" -MysqlExecutable "{3}"' -f `
    $restoreScript, $restoreCredentialPath, $BackupDirectory, $MysqlExecutable
$backupAction = New-ScheduledTaskAction -Execute $powershellExecutable -Argument $backupArguments
$restoreAction = New-ScheduledTaskAction -Execute $powershellExecutable -Argument $restoreArguments
$backupTrigger = New-ScheduledTaskTrigger -Daily -At '2:00AM'
$restoreTrigger = New-ScheduledTaskTrigger -Weekly -DaysOfWeek Sunday -At '3:00AM'
$principal = New-ScheduledTaskPrincipal -UserId $taskUser -LogonType Interactive -RunLevel Limited
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -ExecutionTimeLimit (New-TimeSpan -Hours 2) -MultipleInstances IgnoreNew
$backupTaskName = 'Lanay UI lanay_ui_dev daily backup'
$restoreTaskName = 'Lanay UI lanay_ui_dev weekly restore test'
foreach ($taskName in @($backupTaskName, $restoreTaskName)) {
    if (Get-ScheduledTask -TaskName $taskName -ErrorAction SilentlyContinue) {
        throw "Scheduled task '$taskName' already exists. Inspect it before changing this setup."
    }
}
Register-ScheduledTask -TaskName $backupTaskName -Action $backupAction -Trigger $backupTrigger `
    -Principal $principal -Settings $settings -Description 'Daily local backup of lanay_ui_dev using a restricted MariaDB account.' | Out-Null
Register-ScheduledTask -TaskName $restoreTaskName -Action $restoreAction -Trigger $restoreTrigger `
    -Principal $principal -Settings $settings -Description 'Weekly restore verification into the isolated lanay_ui_dev_restore_test database.' | Out-Null

Write-Output "Scheduled daily backup at 2:00 AM and weekly Sunday restore verification at 3:00 AM."
Write-Output "Backups: $BackupDirectory"
Write-Output "Protected credentials: $credentialDirectory"
