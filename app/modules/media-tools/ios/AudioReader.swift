import AVFoundation

enum MediaToolsError: LocalizedError {
  case unreadable(String)
  case noAudioTrack
  case emptyAudioTrack
  case noFrame(Double)

  var errorDescription: String? {
    switch self {
    case .unreadable(let path): return "Cannot read \(path)"
    case .noAudioTrack: return "No audio track"
    case .emptyAudioTrack: return "Empty audio track"
    case .noFrame(let seconds): return "No frame at \(seconds) s"
    }
  }
}

// 파일의 첫 소리 트랙을 PCM으로 푼다. onSamples는 채널을 하나로 합친 -1..1 값과 그 sample rate를 받는다
func readAudio(
  _ path: String,
  from: Double = 0,
  to: Double? = nil,
  onSamples: (_ samples: ArraySlice<Float>, _ sampleRate: Int) -> Void
) throws {
  let asset = AVURLAsset(
    url: URL(fileURLWithPath: path),
    options: [AVURLAssetPreferPreciseDurationAndTimingKey: true])
  guard asset.isReadable else { throw MediaToolsError.unreadable(path) }
  guard let track = asset.tracks(withMediaType: .audio).first else { throw MediaToolsError.noAudioTrack }

  let start = CMTime(seconds: from, preferredTimescale: 1_000_000)
  var end = track.timeRange.end
  if let to { end = CMTimeMinimum(end, CMTime(seconds: to, preferredTimescale: 1_000_000)) }
  guard start < end else { return }

  let format = (track.formatDescriptions as! [CMFormatDescription]).first?.audioStreamBasicDescription
  let reader = try AVAssetReader(asset: asset)
  reader.timeRange = CMTimeRange(start: start, end: end)
  // 슬로 모션처럼 재생 시간을 늘린 영상도 늘린 시간대로 읽는다
  let output = AVAssetReaderAudioMixOutput(
    audioTracks: [track],
    audioSettings: [
      AVFormatIDKey: kAudioFormatLinearPCM,
      AVSampleRateKey: format?.mSampleRate ?? 44_100,
      AVLinearPCMBitDepthKey: 32,
      AVLinearPCMIsFloatKey: true,
      AVLinearPCMIsBigEndianKey: false,
      AVLinearPCMIsNonInterleaved: false,
    ])
  output.alwaysCopiesSampleData = false
  reader.add(output)
  guard reader.startReading() else { throw reader.error ?? MediaToolsError.unreadable(path) }

  // 첫 버퍼의 시각에서 세어 from 앞의 소리를 버린다. 트랙이 from보다 늦게 시작하면 빈 소리로 채운다
  var skip: Int?
  while let buffer = output.copyNextSampleBuffer() {
    autoreleasepool {
      guard
        let data = buffer.dataBuffer, data.dataLength > 0,
        let pcm = buffer.formatDescription?.audioStreamBasicDescription
      else { return }
      let rate = Int(pcm.mSampleRate)
      var samples = toMono(data, channels: Int(pcm.mChannelsPerFrame))
      var left = skip ?? Int((from - buffer.presentationTimeStamp.seconds) * pcm.mSampleRate)
      if left < 0 {
        samples = [Float](repeating: 0, count: -left) + samples
        left = 0
      }
      let dropped = min(left, samples.count)
      skip = left - dropped
      if dropped < samples.count { onSamples(samples[dropped...], rate) }
    }
  }
  if reader.status == .failed { throw reader.error ?? MediaToolsError.unreadable(path) }
}

private func toMono(_ data: CMBlockBuffer, channels: Int) -> [Float] {
  var all = [Float](repeating: 0, count: data.dataLength / MemoryLayout<Float>.size)
  all.withUnsafeMutableBytes { bytes in
    _ = CMBlockBufferCopyDataBytes(data, atOffset: 0, dataLength: bytes.count, destination: bytes.baseAddress!)
  }
  if channels == 1 { return all }
  return (0..<all.count / channels).map { i in
    var sum: Float = 0
    for c in 0..<channels { sum += all[i * channels + c] }
    return sum / Float(channels)
  }
}

struct Wave {
  let duration: Double
  let peaks: [Int]
}

// perSecond로 나눈 구간마다 가장 큰 소리를 0..100으로 적는다
func readWave(_ path: String, perSecond: Int) throws -> Wave {
  var peaks: [Int] = []
  var count = 0
  var rate = 0
  var peak: Float = 0
  try readAudio(path) { samples, sampleRate in
    rate = sampleRate
    for sample in samples {
      peak = max(peak, abs(sample))
      count += 1
      if count * perSecond / sampleRate > peaks.count {
        peaks.append(min(Int(peak * 100), 100))
        peak = 0
      }
    }
  }
  if count == 0 { throw MediaToolsError.emptyAudioTrack }
  return Wave(duration: Double(count) / Double(rate), peaks: peaks)
}

private let speechRate = 16_000

// 구간의 소리를 받아쓰기가 읽는 16kHz mono 16bit로 바꾼다. 소리 트랙이 없으면 빈 배열이다
func readSpeech(_ path: String, from: Double, to: Double) throws -> [Int16] {
  let size = Int(((to - from) * Double(speechRate)).rounded())
  var all: [Int16] = []
  all.reserveCapacity(size)
  var read = 0
  var sum: Float = 0
  var count: Float = 0
  do {
    try readAudio(path, from: from, to: to) { samples, rate in
      for sample in samples {
        sum += sample
        count += 1
        read += 1
        // 출력 한 칸에 드는 입력을 평균한다
        let until = read * speechRate / rate
        if until == all.count { continue }
        let value = Int16(max(-32768, min(32767, (sum / count * 32767).rounded())))
        while all.count < min(until, size) { all.append(value) }
        sum = 0
        count = 0
      }
    }
  } catch MediaToolsError.noAudioTrack {
    return []
  }
  return all
}

private let quietest = -70.0

// perSecond로 나눈 구간마다 평균 소리 크기(dB). 가장 큰 소리가 0이다
func levelsOf(_ samples: [Int16], perSecond: Int) -> [Double] {
  let step = speechRate / perSecond
  return (0..<samples.count / step).map { i in
    var sum = 0.0
    for n in i * step..<(i + 1) * step {
      let value = Double(samples[n]) / 32768
      sum += value * value
    }
    return max(quietest, 20 * log10((sum / Double(step)).squareRoot() + 1e-9))
  }
}

func writeWav(_ pieces: [[Int16]], gap: Int, output: String) throws {
  let bytes = pieces.reduce(0) { $0 + $1.count + gap } * 2
  var data = Data(capacity: 44 + bytes)
  func put<T: FixedWidthInteger>(_ value: T) {
    withUnsafeBytes(of: value.littleEndian) { data.append(contentsOf: $0) }
  }
  data.append(contentsOf: "RIFF".utf8)
  put(UInt32(36 + bytes))
  data.append(contentsOf: "WAVEfmt ".utf8)
  put(UInt32(16))
  put(UInt16(1))
  put(UInt16(1))
  put(UInt32(speechRate))
  put(UInt32(speechRate * 2))
  put(UInt16(2))
  put(UInt16(16))
  data.append(contentsOf: "data".utf8)
  put(UInt32(bytes))
  for piece in pieces {
    piece.withUnsafeBytes { data.append(contentsOf: $0) }
    data.append(Data(count: gap * 2))
  }
  try data.write(to: URL(fileURLWithPath: output))
}

struct SpeechPiece {
  let at: Double
  let length: Double
  let levels: [Double]
}

// 구간들을 사이를 띄워 WAV 하나로 잇고, 구간마다 들어간 자리와 소리 크기를 알린다. 큰 소리도 quiet보다 작은 구간은 빼고 nil로 알린다
func writeSpeech(
  _ spans: [(path: String, from: Double, to: Double)],
  gapSeconds: Double,
  quiet: Double,
  perSecond: Int,
  output: String
) throws -> [SpeechPiece?] {
  let gap = Int((gapSeconds * Double(speechRate)).rounded())
  var pieces: [[Int16]] = []
  var at = 0
  let places = try spans.map { span -> SpeechPiece? in
    let samples = try readSpeech(span.path, from: span.from, to: span.to)
    let levels = levelsOf(samples, perSecond: perSecond)
    if levels.isEmpty || levels.sorted()[(levels.count - 1) * 98 / 100] < quiet { return nil }
    pieces.append(samples)
    defer { at += samples.count + gap }
    return SpeechPiece(
      at: Double(at) / Double(speechRate), length: Double(samples.count) / Double(speechRate), levels: levels)
  }
  if !pieces.isEmpty { try writeWav(pieces, gap: gap, output: output) }
  return places
}
