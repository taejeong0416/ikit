package expo.modules.mediatools

import android.graphics.Bitmap
import android.media.MediaMetadataRetriever
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File

private const val MAX_LONG_SIDE = 1920

class MediaToolsModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("MediaTools")

    // 영상의 그 시각에 보이는 프레임을 JPEG로 저장
    AsyncFunction("saveFrame") { video: String, seconds: Double, output: String ->
      val retriever = MediaMetadataRetriever()
      try {
        retriever.setDataSource(video)
        val timeUs = (seconds * 1_000_000).toLong()
        val frame = retriever.getFrameAtTime(timeUs, MediaMetadataRetriever.OPTION_CLOSEST)
          ?: throw IllegalStateException("No frame at $seconds s")
        File(output).outputStream().use { shrink(frame).compress(Bitmap.CompressFormat.JPEG, 95, it) }
      } finally {
        retriever.release()
      }
      Unit
    }

    // 소리 트랙의 길이(초)와 파형. 소리가 없거나 풀 수 없으면 실패한다
    AsyncFunction("readWave") { path: String, perSecond: Int ->
      val wave = readWave(path, perSecond)
      mapOf("duration" to wave.duration, "peaks" to wave.peaks)
    }
  }

  private fun shrink(frame: Bitmap): Bitmap {
    val scale = MAX_LONG_SIDE.toFloat() / maxOf(frame.width, frame.height)
    if (scale >= 1) return frame
    return Bitmap.createScaledBitmap(frame, (frame.width * scale).toInt(), (frame.height * scale).toInt(), true)
  }
}
