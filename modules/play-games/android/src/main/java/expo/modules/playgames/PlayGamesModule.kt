package expo.modules.playgames

import android.app.Activity
import com.google.android.gms.games.PlayGames
import com.google.android.gms.games.PlayGamesSdk
import com.google.android.gms.games.SnapshotsClient
import com.google.android.gms.games.snapshot.SnapshotMetadataChange
import com.google.android.gms.tasks.Task
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

private const val RC_UI = 9101

class NoActivityException : CodedException("ERR_NO_ACTIVITY", "No current activity", null)
class GamesTaskException(cause: Throwable?) :
  CodedException("ERR_PLAY_GAMES", cause?.message ?: "Play Games task failed", cause)

/**
 * Bọc Play Games Services v2 cho JS (SPEC §9.2).
 * Mọi hàm trả Promise; lỗi → reject (JS tự nuốt, game vẫn chạy).
 */
class PlayGamesModule : Module() {
  private var initialized = false

  private fun activity(): Activity {
    val act = appContext.currentActivity ?: throw NoActivityException()
    if (!initialized) {
      PlayGamesSdk.initialize(act.applicationContext)
      initialized = true
    }
    return act
  }

  private fun <T> Task<T>.resolveWith(promise: Promise, map: (T) -> Any?) {
    addOnSuccessListener { promise.resolve(map(it)) }
    addOnFailureListener { promise.reject(GamesTaskException(it)) }
  }

  override fun definition() = ModuleDefinition {
    Name("PlayGames")

    OnCreate {
      appContext.reactContext?.applicationContext?.let {
        PlayGamesSdk.initialize(it)
        initialized = true
      }
    }

    AsyncFunction("isAuthenticated") { promise: Promise ->
      PlayGames.getGamesSignInClient(activity()).isAuthenticated()
        .resolveWith(promise) { it.isAuthenticated }
    }

    AsyncFunction("signIn") { promise: Promise ->
      PlayGames.getGamesSignInClient(activity()).signIn()
        .resolveWith(promise) { it.isAuthenticated }
    }

    AsyncFunction("submitScore") { leaderboardId: String, score: Double, promise: Promise ->
      PlayGames.getLeaderboardsClient(activity()).submitScoreImmediate(leaderboardId, score.toLong())
        .resolveWith(promise) { null }
    }

    AsyncFunction("showLeaderboard") { leaderboardId: String, promise: Promise ->
      val act = activity()
      PlayGames.getLeaderboardsClient(act).getLeaderboardIntent(leaderboardId)
        .resolveWith(promise) { intent -> act.startActivityForResult(intent, RC_UI); null }
    }

    AsyncFunction("unlockAchievement") { id: String, promise: Promise ->
      PlayGames.getAchievementsClient(activity()).unlockImmediate(id)
        .resolveWith(promise) { null }
    }

    AsyncFunction("incrementAchievement") { id: String, steps: Int, promise: Promise ->
      PlayGames.getAchievementsClient(activity()).incrementImmediate(id, steps)
        .resolveWith(promise) { null }
    }

    AsyncFunction("showAchievements") { promise: Promise ->
      val act = activity()
      PlayGames.getAchievementsClient(act).achievementsIntent
        .resolveWith(promise) { intent -> act.startActivityForResult(intent, RC_UI); null }
    }

    // Saved Games: xung đột được tự giải theo bản sửa gần nhất; JS gộp tiếp với bản trên máy.
    AsyncFunction("loadSnapshot") { name: String, promise: Promise ->
      val client = PlayGames.getSnapshotsClient(activity())
      client.open(name, true, SnapshotsClient.RESOLUTION_POLICY_MOST_RECENTLY_MODIFIED)
        .addOnSuccessListener { result ->
          val snapshot = result.data
          if (snapshot == null) {
            promise.resolve(null)
            return@addOnSuccessListener
          }
          try {
            val bytes = snapshot.snapshotContents.readFully()
            client.discardAndClose(snapshot)
            promise.resolve(if (bytes.isEmpty()) null else String(bytes, Charsets.UTF_8))
          } catch (e: Exception) {
            promise.reject(GamesTaskException(e))
          }
        }
        .addOnFailureListener { promise.reject(GamesTaskException(it)) }
    }

    AsyncFunction("saveSnapshot") { name: String, json: String, promise: Promise ->
      val client = PlayGames.getSnapshotsClient(activity())
      client.open(name, true, SnapshotsClient.RESOLUTION_POLICY_MOST_RECENTLY_MODIFIED)
        .addOnSuccessListener { result ->
          val snapshot = result.data
          if (snapshot == null) {
            promise.reject(GamesTaskException(null))
            return@addOnSuccessListener
          }
          snapshot.snapshotContents.writeBytes(json.toByteArray(Charsets.UTF_8))
          val change = SnapshotMetadataChange.Builder().setDescription("Nature Puzzle progress").build()
          client.commitAndClose(snapshot, change).resolveWith(promise) { null }
        }
        .addOnFailureListener { promise.reject(GamesTaskException(it)) }
    }
  }
}
