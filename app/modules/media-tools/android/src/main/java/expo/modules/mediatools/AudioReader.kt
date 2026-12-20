package expo.modules.mediatools

import android.media.AudioFormat
import android.media.MediaCodec
import android.media.MediaExtractor
import android.media.MediaFormat
import java.nio.ByteOrder
import kotlin.math.abs

private const val WAIT_US = 10_000L

// 파일의 첫 소리 트랙을 PCM으로 푼다. onSamples는 채널을 하나로 합친 -1..1 값과 그 sample rate를 받는다
fun readAudio(path: String, onSamples: (samples: FloatArray, sampleRate: Int) -> Unit) {
  val extractor = MediaExtractor()
  var codec: MediaCodec? = null
  try {
    extractor.setDataSource(path)
    val track = (0 until extractor.trackCount).firstOrNull {
      extractor.getTrackFormat(it).getString(MediaFormat.KEY_MIME)?.startsWith("audio/") == true
    } ?: throw IllegalStateException("No audio track")
    extractor.selectTrack(track)
    val format = extractor.getTrackFormat(track)
    val decoder = MediaCodec.createDecoderByType(format.getString(MediaFormat.KEY_MIME)!!)
    codec = decoder
    decoder.configure(format, null, null, 0)
    decoder.start()

    var output = format
    var inputDone = false
    val info = MediaCodec.BufferInfo()
    while (true) {
      // 빈 입력 버퍼를 모두 채워야 디코더가 쉬지 않는다
      while (!inputDone) {
        val index = decoder.dequeueInputBuffer(0)
        if (index < 0) break
        val size = extractor.readSampleData(decoder.getInputBuffer(index)!!, 0)
        inputDone = size < 0
        if (inputDone) {
          decoder.queueInputBuffer(index, 0, 0, 0, MediaCodec.BUFFER_FLAG_END_OF_STREAM)
        } else {
          decoder.queueInputBuffer(index, 0, size, extractor.sampleTime, 0)
          extractor.advance()
        }
      }
      val index = decoder.dequeueOutputBuffer(info, WAIT_US)
      if (index == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED) output = decoder.outputFormat
      if (index < 0) continue
      if (info.size > 0) {
        val buffer = decoder.getOutputBuffer(index)!!
        buffer.position(info.offset).limit(info.offset + info.size)
        onSamples(toMono(buffer.order(ByteOrder.nativeOrder()), output), output.getInteger(MediaFormat.KEY_SAMPLE_RATE))
      }
      decoder.releaseOutputBuffer(index, false)
      if (info.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM != 0) break
    }
  } finally {
    codec?.release()
    extractor.release()
  }
}

private fun toMono(buffer: java.nio.ByteBuffer, format: MediaFormat): FloatArray {
  val channels = format.getInteger(MediaFormat.KEY_CHANNEL_COUNT)
  val floats = format.containsKey(MediaFormat.KEY_PCM_ENCODING) &&
    format.getInteger(MediaFormat.KEY_PCM_ENCODING) == AudioFormat.ENCODING_PCM_FLOAT
  val all = if (floats) {
    val source = buffer.asFloatBuffer()
    FloatArray(source.remaining()) { source.get() }
  } else {
    val source = buffer.asShortBuffer()
    FloatArray(source.remaining()) { source.get() / 32768f }
  }
  if (channels == 1) return all
  return FloatArray(all.size / channels) { i ->
    var sum = 0f
    for (c in 0 until channels) sum += all[i * channels + c]
    sum / channels
  }
}

class Wave(val duration: Double, val peaks: List<Int>)

// perSecond로 나눈 구간마다 가장 큰 소리를 0..100으로 적는다
fun readWave(path: String, perSecond: Int): Wave {
  val peaks = mutableListOf<Int>()
  var count = 0L
  var rate = 0
  var peak = 0f
  readAudio(path) { samples, sampleRate ->
    rate = sampleRate
    for (sample in samples) {
      peak = maxOf(peak, abs(sample))
      count++
      if (count * perSecond / sampleRate > peaks.size) {
        peaks.add((peak * 100).toInt().coerceAtMost(100))
        peak = 0f
      }
    }
  }
  if (count == 0L) throw IllegalStateException("Empty audio track")
  return Wave(count.toDouble() / rate, peaks)
}
