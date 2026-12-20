package expo.modules.mediatools

import android.graphics.Bitmap
import android.media.MediaMetadataRetriever
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record
import java.io.File

private const val MAX_LONG_SIDE = 1920

class SpeechSpan : Record {
  @Field val path: String = ""
  @Field val from: Double = 0.0
  @Field val to: Double = 0.0
}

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

    // 구간의 소리 크기(dB). 소리 트랙이 없으면 빈 목록이다
    AsyncFunction("readLevels") { path: String, from: Double, to: Double, perSecond: Int ->
      levelsOf(readSpeech(path, from, to), perSecond)
    }

    // 여러 구간을 받아쓰기용 WAV 하나로 만들고 구간마다 들어간 자리와 소리 크기를 돌려준다
    AsyncFunction("writeSpeech") { spans: List<SpeechSpan>, gap: Double, quiet: Double, perSecond: Int, output: String ->
      writeSpeech(spans.map { Triple(it.path, it.from, it.to) }, gap, quiet, perSecond, File(output))
        .map { piece -> piece?.let { mapOf("at" to it.at, "length" to it.length, "levels" to it.levels) } }
    }
  }

  private fun shrink(frame: Bitmap): Bitmap {
    val scale = MAX_LONG_SIDE.toFloat() / maxOf(frame.width, frame.height)
    if (scale >= 1) return frame
    return Bitmap.createScaledBitmap(frame, (frame.width * scale).toInt(), (frame.height * scale).toInt(), true)
  }
}
