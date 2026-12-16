# Themes for Sitecore: SIF template

A [Sitecore Installation Framework][1] (SIF) configuration that deploys the Themes for Sitecore module to a
Content Management site, on its own or as a step of your own install script.

| File | |
|---|---|
| `SitecoreThemes.json` | The SIF configuration: stops the site, deploys the Web Deploy package, starts the site. |
| `SitecoreThemes-SingleDeveloper.ps1` | Runs it against one site. |

You need SIF 2.4.1, Web Deploy 3.6 or later, and the module's Web Deploy package,
`themes-for-sitecore-<version>.scwdp.zip`, from the same [release][2] as this file.

## Deploy to an existing site

1. Put `themes-for-sitecore-<version>.scwdp.zip` in the same folder as `SitecoreThemes.json`.
2. In `SitecoreThemes-SingleDeveloper.ps1`, set `$SCInstallRoot` to that folder, and `$Prefix` or `$SitecoreSiteName`
   to match the CM site in IIS.
3. Run the script in Windows PowerShell as an administrator.

To update the module, replace the package with the newer one and run the script again. That overwrites
`App_Config\Include\SitecoreThemes\SitecoreThemes.config`, so keep settings of your own in a patch file that loads
after it.

## Add it to your install script

Copy `SitecoreThemes.json` beside your other SIF configurations, and run it once Sitecore is installed:

```powershell
$sitecoreThemesParams = @{
    Path = "$SCInstallRoot\SitecoreThemes.json"
    Package = (Get-ChildItem "$SCInstallRoot\themes-for-sitecore-*.scwdp.zip").FullName
    SiteName = $SitecoreSiteName
}

Install-SitecoreConfiguration @sitecoreThemesParams
```

| Parameter | |
|---|---|
| `Package` | The path to the Web Deploy package. Checked before anything is stopped. |
| `SiteName` | The name of the Content Management site in IIS. Its app pool must have the same name, as SIF's installs do. |

With separate CM and CD sites, deploy to the CM only: the module does nothing on a CD.

## Remove it

Stop the site, delete these from its webroot, and start it again:

- `bin\SitecoreThemes.dll`
- `App_Config\Include\SitecoreThemes`
- `sitecore modules\SitecoreThemes`

[1]: https://developers.sitecore.com/downloads/Sitecore_Installation_Framework
[2]: https://github.com/AdamNaj/ThemesForSitecore/releases
