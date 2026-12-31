# Fadetouched for PowerShell

This script sets PSReadLine syntax colors. Use the [Windows Terminal](../windows-terminal/) theme for the background and cursor.

1. Run `$PROFILE` in PowerShell to find your profile.
2. Create the folder and profile file if needed.
3. Save [`fadetouched.ps1`](fadetouched.ps1) beside your profile.
4. Review the script before loading it.
5. Add this line after any PSReadLine color settings in your profile.

```powershell
. (Join-Path $PSScriptRoot 'fadetouched.ps1')
```

Open a new shell. If the colors stay the same, check for PSReadLine with `Get-Module -ListAvailable PSReadLine`.
