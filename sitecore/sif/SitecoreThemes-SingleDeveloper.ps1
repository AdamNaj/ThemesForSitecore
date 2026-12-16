# The Prefix used on Solr, Website and Database instances.
$Prefix = "XP0"
# The root folder with the WDP files.
$SCInstallRoot = "C:\ResourceFiles"
# The Sitecore site instance name.
$SitecoreSiteName = "$prefix.sc"
# The path to the Themes for Sitecore Package to Deploy.
$SitecoreThemesPackage = (Get-ChildItem "$SCInstallRoot\themes-for-sitecore-*.scwdp.zip").FullName

# Install Themes for Sitecore package
$sitecoreThemesParams = @{
    Path = "$SCInstallRoot\SitecoreThemes.json"
    Package = $SitecoreThemesPackage
    SiteName = $SitecoreSiteName
}

Push-Location $SCInstallRoot

Install-SitecoreConfiguration @sitecoreThemesParams *>&1 | Tee-Object SitecoreThemes-SingleDeveloper.log

Pop-Location
