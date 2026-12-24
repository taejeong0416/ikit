import AVFoundation
import ExpoModulesCore
import UIKit

private let maxLongSide = 1920.0

struct SpeechSpan: Record {
  @Field var path: String = ""
  @Field var from: Double = 0
  @Field var to: Double = 0
}

public class MediaToolsModule: Module {
  // 오래 걸리는 읽기가 다른 모듈의 함수를 막지 않게 따로 돌린다
  private let queue = DispatchQueue(label: "ikit.MediaTools", qos: .userInitiated)

  public func definition() -> ModuleDefinition {
    Name("MediaTools")

    // 영상의 그 시각에 보이는 프레임을 JPEG로 저장
    AsyncFunction("saveFrame") { (video: String, seconds: Double, output: String) in
      let generator = AVAssetImageGenerator(asset: AVURLAsset(url: URL(fileURLWithPath: video)))
      generator.appliesPreferredTrackTransform = true
      generator.requestedTimeToleranceBefore = .zero
      generator.requestedTimeToleranceAfter = .zero
      generator.maximumSize = CGSize(width: maxLongSide, height: maxLongSide)
      let time = CMTime(seconds: seconds, preferredTimescale: 1_000_000)
      let frame = try generator.copyCGImage(at: time, actualTime: nil)
      guard let jpeg = UIImage(cgImage: frame).jpegData(compressionQuality: 0.95) else {
        throw MediaToolsError.noFrame(seconds)
      }
      try jpeg.write(to: URL(fileURLWithPath: output))
    }.runOnQueue(queue)

    // 소리 트랙의 길이(초)와 파형. 소리가 없거나 풀 수 없으면 실패한다
    AsyncFunction("readWave") { (path: String, perSecond: Int) -> [String: Any] in
      let wave = try readWave(path, perSecond: perSecond)
      return ["duration": wave.duration, "peaks": wave.peaks]
    }.runOnQueue(queue)

    // 구간의 소리 크기(dB). 소리 트랙이 없으면 빈 목록이다
    AsyncFunction("readLevels") { (path: String, from: Double, to: Double, perSecond: Int) -> [Double] in
      levelsOf(try readSpeech(path, from: from, to: to), perSecond: perSecond)
    }.runOnQueue(queue)

    // 여러 구간을 받아쓰기용 WAV 하나로 만들고 구간마다 들어간 자리와 소리 크기를 돌려준다
    AsyncFunction("writeSpeech") { (spans: [SpeechSpan], gap: Double, quiet: Double, perSecond: Int, output: String) -> [Any] in
      let pieces = try writeSpeech(
        spans.map { ($0.path, $0.from, $0.to) }, gapSeconds: gap, quiet: quiet, perSecond: perSecond, output: output)
      return pieces.map { piece -> Any in
        guard let piece else { return NSNull() }
        return ["at": piece.at, "length": piece.length, "levels": piece.levels] as [String: Any]
      }
    }.runOnQueue(queue)
  }
}
