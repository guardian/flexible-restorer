package logic

import org.scalatest.flatspec._
import org.scalatest.matchers.should.Matchers._
import software.amazon.awssdk.services.s3.S3Client
import software.amazon.awssdk.services.s3.model.{ListObjectsRequest, ListObjectsResponse, S3Object}

import scala.jdk.CollectionConverters._

class SnapshotApiSpec extends AnyFlatSpec {
  private val keys = List(
    "5a65beade4b063d00a114104/2018-01-22T10:00:00.000Z.json",
    "5a65beade4b063d00a114104/2018-01-22T10:00:00.000Z.info.json",
    "5a65beade4b063d00a114104/2018-01-22T11:00:00.000Z.json",
    "5a65beade4b063d00a114104-other/2018-01-22T12:00:00.000Z.json",
    "54931ae2e4b019234074e3c8/2014-12-19T10:00:00.000Z.json"
  )

  // Mimics S3 prefix matching and records the prefixes requested
  private class FakeS3Client extends S3Client {
    var prefixes: List[String] = Nil
    override def serviceName(): String = "s3"
    override def close(): Unit = ()
    override def listObjects(request: ListObjectsRequest): ListObjectsResponse = {
      prefixes = prefixes :+ request.prefix()
      val matching = keys.filter(_.startsWith(request.prefix())).map(k => S3Object.builder().key(k).build())
      ListObjectsResponse.builder().contents(matching.asJava).build()
    }
  }

  "listForId" should "only return snapshots for exactly the requested content ID" in {
    val api = new SnapshotApi(new FakeS3Client)
    val ids = api.listForId("bucket", "5a65beade4b063d00a114104")
    ids.map(_.contentId).distinct should be(List("5a65beade4b063d00a114104"))
    ids.map(_.timestamp) should contain theSameElementsAs List("2018-01-22T10:00:00.000Z", "2018-01-22T11:00:00.000Z")
  }

  it should "not return any snapshots for a partial content ID" in {
    val s3 = new FakeS3Client
    val api = new SnapshotApi(s3)
    api.listForId("bucket", "5") should be(empty)
    api.listForId("bucket", "5a65beade4b063d00a11410") should be(empty)
    s3.prefixes should be(List("5/", "5a65beade4b063d00a11410/"))
  }
}
