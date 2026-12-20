package expo.modules.mediatools

import android.media.AudioFormat
import android.media.MediaCodec
import android.media.MediaExtractor
import android.media.MediaFormat
import java.io.File
import java.nio.ByteBuffer
import java.nio.ByteOrder
import kotlin.math.abs
import kotlin.math.log10
import kotlin.math.roundToInt
import kotlin.math.sqrt

private const val WAIT_US = 10_000L

class NoAudioTrackException : IllegalStateException("No audio track")

// 파일의 첫 소리 트랙을 PCM으로 푼다. onSamples는 채널을 하나로 합친 -1..1 값과 그 sample rate를 받는다
fun readAudio(
  path: String,
  from: Double = 0.0,
  to: Double = Double.MAX_VALUE,
  onSamples: (samples: FloatArray, sampleRate: Int) -> Unit,
) {
  val extractor = MediaExtractor()
  var codec: MediaCodec? = null
  try {
    extractor.setDataSource(path)
    val track = (0 until extractor.trackCount).firstOrNull {
      extractor.getTrackFormat(it).getString(MediaFormat.KEY_MIME)?.startsWith("audio/") == true
    } ?: throw NoAudioTrackException()
    extractor.selectTrack(track)
    if (from > 0) extractor.seekTo((from * 1_000_000).toLong(), MediaExtractor.SEEK_TO_PREVIOUS_SYNC)
    val format = extractor.getTrackFormat(track)
    val decoder = MediaCodec.createDecoderByType(format.getString(MediaFormat.KEY_MIME)!!)
    codec = decoder
    decoder.configure(format, null, null, 0)
    decoder.start()

    var output = format
    var inputDone = false
    // 첫 버퍼의 시각에서 세어 from 앞의 소리를 버린다. 트랙이 from보다 늦게 시작하면 빈 소리로 채운다
    var skip: Long? = null
    val info = MediaCodec.BufferInfo()
    while (true) {
      // 빈 입력 버퍼를 모두 채워야 디코더가 쉬지 않는다
      while (!inputDone) {
        val index = decoder.dequeueInputBuffer(0)
        if (index < 0) break
        val size = extractor.readSampleData(decoder.getInputBuffer(index)!!, 0)
        inputDone = size < 0 || extractor.sampleTime > to * 1_000_000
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
        val rate = output.getInteger(MediaFormat.KEY_SAMPLE_RATE)
        var samples = toMono(buffer.order(ByteOrder.nativeOrder()), output)
        var left = skip ?: ((from - info.presentationTimeUs / 1_000_000.0) * rate).toLong()
        if (left < 0) {
          samples = FloatArray((-left).toInt()) + samples
          left = 0
        }
        val dropped = minOf(left, samples.size.toLong()).toInt()
        skip = left - dropped
        if (dropped < samples.size) onSamples(if (dropped == 0) samples else samples.copyOfRange(dropped, samples.size), rate)
      }
      decoder.releaseOutputBuffer(index, false)
      if (info.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM != 0) break
    }
  } finally {
    codec?.release()
    extractor.release()
  }
}

private fun toMono(buffer: ByteBuffer, format: MediaFormat): FloatArray {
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

private const val SPEECH_RATE = 16_000

// 구간의 소리를 받아쓰기가 읽는 16kHz mono 16bit로 바꾼다. 소리 트랙이 없으면 빈 배열이다
fun readSpeech(path: String, from: Double, to: Double): ShortArray {
  val all = ShortArray(((to - from) * SPEECH_RATE).roundToInt())
  var size = 0
  var read = 0L
  var sum = 0f
  var count = 0
  try {
    readAudio(path, from, to) { samples, rate ->
      for (sample in samples) {
        sum += sample
        count++
        read++
        // 출력 한 칸에 드는 입력을 평균한다
        val until = read * SPEECH_RATE / rate
        if (until == size.toLong()) continue
        val value = (sum / count * 32767).roundToInt().coerceIn(-32768, 32767).toShort()
        while (size < minOf(until, all.size.toLong())) all[size++] = value
        sum = 0f
        count = 0
      }
    }
  } catch (e: NoAudioTrackException) {
    return ShortArray(0)
  }
  return all.copyOf(size)
}

private const val QUIETEST = -70.0

// perSecond로 나눈 구간마다 평균 소리 크기(dB). 가장 큰 소리가 0이다
fun levelsOf(samples: ShortArray, perSecond: Int): List<Double> {
  val step = SPEECH_RATE / perSecond
  return List(samples.size / step) { i ->
    var sum = 0.0
    for (n in i * step until (i + 1) * step) sum += (samples[n] / 32768.0).let { it * it }
    maxOf(QUIETEST, 20 * log10(sqrt(sum / step) + 1e-9))
  }
}

fun writeWav(pieces: List<ShortArray>, gap: Int, output: File) {
  val bytes = pieces.sumOf { it.size + gap } * 2
  val buffer = ByteBuffer.allocate(44 + bytes).order(ByteOrder.LITTLE_ENDIAN)
  buffer.put("RIFF".toByteArray()).putInt(36 + bytes).put("WAVEfmt ".toByteArray())
  buffer.putInt(16).putShort(1).putShort(1).putInt(SPEECH_RATE).putInt(SPEECH_RATE * 2).putShort(2).putShort(16)
  buffer.put("data".toByteArray()).putInt(bytes)
  for (piece in pieces) {
    for (sample in piece) buffer.putShort(sample)
    buffer.position(buffer.position() + gap * 2)
  }
  output.writeBytes(buffer.array())
}

class SpeechPiece(val at: Double, val length: Double, val levels: List<Double>)

// 구간들을 사이를 띄워 WAV 하나로 잇고, 구간마다 들어간 자리와 소리 크기를 알린다. 큰 소리도 quiet보다 작은 구간은 빼고 null로 알린다
fun writeSpeech(
  spans: List<Triple<String, Double, Double>>,
  gapSeconds: Double,
  quiet: Double,
  perSecond: Int,
  output: File,
): List<SpeechPiece?> {
  val gap = (gapSeconds * SPEECH_RATE).roundToInt()
  val pieces = mutableListOf<ShortArray>()
  var at = 0
  val places = spans.map { (path, from, to) ->
    val samples = readSpeech(path, from, to)
    val levels = levelsOf(samples, perSecond)
    if (levels.isEmpty() || levels.sorted()[(levels.size - 1) * 98 / 100] < quiet) return@map null
    pieces.add(samples)
    SpeechPiece(at.toDouble() / SPEECH_RATE, samples.size.toDouble() / SPEECH_RATE, levels).also { at += samples.size + gap }
  }
  if (pieces.isNotEmpty()) writeWav(pieces, gap, output)
  return places
}
