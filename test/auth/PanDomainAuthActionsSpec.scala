package auth

import com.gu.pandomainauth.model.{AuthenticatedUser, User}
import com.gu.pandomainauth.service.CookieUtils
import com.gu.pandomainauth.{PanDomainAuthSettingsRefresher, S3BucketLoader}
import com.gu.permissions.{PermissionDefinition, PermissionsProvider}
import config.AppConfig
import org.scalatest.BeforeAndAfterAll
import org.scalatest.flatspec.AnyFlatSpec
import org.scalatest.matchers.should.Matchers
import permissions.Permissions
import play.api.libs.typedmap.TypedMap
import play.api.libs.ws.WSClient
import play.api.mvc.*
import play.api.mvc.request.{Cell, RemoteConnection, RequestAttrKey, RequestFactory, RequestTarget}

import java.io.{ByteArrayInputStream, InputStream}
import java.net.URLDecoder
import java.nio.charset.StandardCharsets.UTF_8
import java.security.KeyPairGenerator
import java.time.Instant
import java.time.temporal.ChronoUnit.HOURS
import java.util.Base64
import java.util.concurrent.Executors.newScheduledThreadPool
import scala.concurrent.duration.*
import scala.concurrent.{Await, ExecutionContext, Future}

class PanDomainAuthActionsSpec extends AnyFlatSpec with Matchers with BeforeAndAfterAll {

  private val scheduler = newScheduledThreadPool(1)

  override def afterAll(): Unit = scheduler.shutdown()

  private val settingsFile: String = {
    val keyPair = KeyPairGenerator.getInstance("RSA").generateKeyPair()
    def base64(bytes: Array[Byte]) = Base64.getEncoder.encodeToString(bytes)
    s"""publicKey=${base64(keyPair.getPublic.getEncoded)}
       |privateKey=${base64(keyPair.getPrivate.getEncoded)}
       |cookieName=gutoolsAuth-assym
       |clientId=client-id
       |clientSecret=client-secret
       |discoveryDocumentUrl=https://example.com/discovery
       |""".stripMargin
  }

  private val userWithAccess = "has.access@guardian.co.uk"

  private val authActions = new PanDomainAuthActions {
    override val config: AppConfig = null
    override val permissions: PermissionsProvider = new PermissionsProvider {
      override def storeIsEmpty: Boolean = false
      override def hasPermission(permission: PermissionDefinition, userEmail: String): Boolean =
        permission == Permissions.RestorerAccess && userEmail == userWithAccess
      override def listPermissions(userEmail: String): Map[PermissionDefinition, Boolean] = Map.empty
      override def allUserEmails(): Set[String] = Set(userWithAccess)
    }
    override val wsClient: WSClient = null
    override val controllerComponents: ControllerComponents =
      DefaultControllerComponents(null, null, null, null, null, ExecutionContext.parasitic)
    override val panDomainSettings: PanDomainAuthSettingsRefresher = new PanDomainAuthSettingsRefresher(
      domain = "example.com",
      system = "restorer",
      s3BucketLoader = new S3BucketLoader {
        override def inputStreamFetching(key: String): InputStream = new ByteArrayInputStream(settingsFile.getBytes(UTF_8))
      },
      settingsFileKey = "example.com.settings",
      scheduler = scheduler
    )
    override def authCallbackUrl: String = "https://restorer.example.com/oauthCallback"
  }

  private def signingAndVerification = authActions.panDomainSettings.settings.signingAndVerification

  private def authCookieFor(email: String, multiFactor: Boolean = true): String = CookieUtils.generateCookieData(
    AuthenticatedUser(
      User("Test", "User", email, None),
      authenticatingSystem = "composer",
      authenticatedIn = Set("composer"), // not yet authorised in restorer, so `validateUser` will be run
      expires = Instant.now().plus(1, HOURS),
      multiFactor = multiFactor
    ),
    signingAndVerification
  )

  private def requestWithCookies(cookies: (String, String)*): RequestHeader = RequestFactory.plain.createRequestHeader(
    RemoteConnection("127.0.0.1", secure = true, clientCertificateChain = None),
    "GET",
    RequestTarget("/content/123/versions", "/content/123/versions", Map.empty),
    "HTTP/1.1",
    Headers(),
    TypedMap(RequestAttrKey.Cookies -> Cell(Cookies(cookies.map { case (name, value) => Cookie(name, value) })))
  )

  private def await(result: Future[Result]): Result = Await.result(result, 5.seconds)

  private def pageResponseFor(email: String, multiFactor: Boolean = true): Result = await(
    authActions.AuthAction.authenticateRequest(
      requestWithCookies("gutoolsAuth-assym" -> authCookieFor(email, multiFactor))
    )(user => Future.successful(Results.Ok(s"Hello ${user.email}")))
  )

  private def authErrorMessageIn(result: Result): String = {
    result.header.status shouldBe 303
    val location = result.header.headers("Location")
    location should startWith("/authError?message=")
    URLDecoder.decode(location.stripPrefix("/authError?message="), UTF_8)
  }

  "AuthAction" should "allow a Guardian user with 2FA and the restorer_access permission" in {
    val response = pageResponseFor(userWithAccess)

    response.header.status shouldBe 200
    val reissuedCookie = response.newCookies.find(_.name == "gutoolsAuth-assym").getOrElse(fail("auth cookie not re-issued"))
    val reissuedUser = CookieUtils.parseCookieData(reissuedCookie.value, signingAndVerification)
      .getOrElse(fail("re-issued auth cookie is not valid"))
    reissuedUser.authenticatedIn shouldBe Set("composer", "restorer")
  }

  it should "redirect to the auth error page if the user doesn't have the restorer_access permission" in {
    authErrorMessageIn(pageResponseFor("no.access@guardian.co.uk")) shouldBe
      "user no.access@guardian.co.uk not valid for restorer"
  }

  it should "redirect to the auth error page if the user doesn't have 2FA" in {
    authErrorMessageIn(pageResponseFor(userWithAccess, multiFactor = false)) shouldBe
      s"user $userWithAccess not valid for restorer"
  }

  "processLogout" should "redirect to the auth error page, and wipe the auth cookie" in {
    val response = authActions.processLogout(using requestWithCookies("gutoolsAuth-assym" -> authCookieFor(userWithAccess)))

    authErrorMessageIn(response) shouldBe "logged out"
    response.newCookies.find(_.name == "gutoolsAuth-assym").map(_.maxAge) shouldBe Some(Some(Cookie.DiscardedMaxAge))
  }
}
