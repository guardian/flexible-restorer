import Dependencies._

name := "restorer2"

version := "1.0.0"

ThisBuild / scalaVersion := "3.3.8"

// -unchecked and -deprecation are already added by the PlayScala plugin
scalacOptions += "-feature"

libraryDependencies ++= dependencies

lazy val mainProject = project.in(file("."))
  .enablePlugins(PlayScala, JDebPackaging, SystemdPlugin)
  .settings(
    Universal / javaOptions ++= Seq(
          "-Dpidfile.path=/dev/null"
     )
  )
  .settings(Defaults.coreDefaultSettings: _*)
  .settings(
    routesGenerator := InjectedRoutesGenerator,
    Universal / packageName := s"editorial-tools:flexible:${name.value}",
    Compile / doc / sources := Seq.empty,
    Compile / packageDoc / publishArtifact := false,
    // ECS bind mounts are root-owned unless the image declares a matching VOLUME
    dockerExposedVolumes := Seq("/tmp")
  )

Debian / serverLoading := Some(ServerLoader.Systemd)
debianPackageDependencies := Seq("java11-runtime-headless")
maintainer := "Digital CMS <digitalcms.dev@guardian.co.uk>"
packageSummary := "flexible-restorer"
packageDescription := """content restorer for flexible content"""
