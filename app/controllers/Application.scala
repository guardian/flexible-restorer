package controllers

import auth.PanDomainAuthActions
import com.gu.pandomainauth.PanDomainAuthSettingsRefresher
import com.gu.permissions.PermissionsProvider
import helpers.Loggable
import play.api.libs.ws.WSClient
import play.api.mvc._
import play.api.libs.json.Json

import scala.concurrent.ExecutionContext

import config.AppConfig
import helpers.ViteManifest



class Application(
  val controllerComponents: ControllerComponents,
  val config:AppConfig,
  override val wsClient: WSClient,
  override val permissions: PermissionsProvider,
  val panDomainSettings: PanDomainAuthSettingsRefresher,
  val viteManifest: ViteManifest
) extends BaseController with PanDomainAuthActions with Loggable {

  val clientConfig: String = Json.obj(
    "gaId" -> config.googleTrackingId
  ).toString()


  def index = AuthAction { implicit request: RequestHeader =>
    Ok(views.html.main("Composer Restorer", clientConfig, config.googleTrackingId, viteManifest))
  }

  def versionIndex(contentId: String) = AuthAction { implicit request: RequestHeader =>
    Ok(views.html.main(s"Composer Restorer - Versions of $contentId", clientConfig, config.googleTrackingId, viteManifest))
  }

  protected val parser: BodyParser[AnyContent] = controllerComponents.parsers.default
  protected val executionContext: ExecutionContext = controllerComponents.executionContext

}
