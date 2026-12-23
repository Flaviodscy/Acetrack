import AVFoundation
import Combine
import CoreImage
import Foundation

/// Manages the rear smartphone camera (`AVCaptureSession`, 1080p @ 60fps when available),
/// streams `CVPixelBuffer` frames to the Core ML ball detector, and records raw match video
/// to a temporary `.mov` file for dead-time trimmed highlight export.
final class CameraCaptureManager: NSObject, ObservableObject {
    @Published var isRunning: Bool = false
    @Published var permissionDenied: Bool = false
    @Published var recordedVideoURL: URL?

    let session = AVCaptureSession()
    var onVideoFrame: ((CVPixelBuffer, TimeInterval) -> Void)?

    private let sessionQueue = DispatchQueue(label: "com.acetrack.camera.session")
    private let videoQueue = DispatchQueue(label: "com.acetrack.camera.frames", qos: .userInteractive)
    private var assetWriter: AVAssetWriter?
    private var writerInput: AVAssetWriterInput?
    private var recordingStartPTS: CMTime?
    private var isWriting: Bool = false

    func requestAndStart() {
        switch AVCaptureDevice.authorizationStatus(for: .video) {
        case .authorized:
            configureAndStart()
        case .notDetermined:
            AVCaptureDevice.requestAccess(for: .video) { [weak self] granted in
                DispatchQueue.main.async {
                    if granted {
                        self?.configureAndStart()
                    } else {
                        self?.permissionDenied = true
                    }
                }
            }
        default:
            DispatchQueue.main.async {
                self.permissionDenied = true
            }
        }
    }

    func stop() {
        sessionQueue.async { [weak self] in
            guard let self else { return }
            self.finishRecording()
            if self.session.isRunning {
                self.session.stopRunning()
            }
            DispatchQueue.main.async {
                self.isRunning = false
            }
        }
    }

    func startRecording() {
        videoQueue.async { [weak self] in
            guard let self, !self.isWriting else { return }
            let url = FileManager.default.temporaryDirectory
                .appendingPathComponent("acetrack-match-\(UUID().uuidString).mov")
            try? FileManager.default.removeItem(at: url)

            guard let writer = try? AVAssetWriter(outputURL: url, fileType: .mov) else { return }
            let settings: [String: Any] = [
                AVVideoCodecKey: AVVideoCodecType.hevc,
                AVVideoWidthKey: 1920,
                AVVideoHeightKey: 1080
            ]
            let input = AVAssetWriterInput(mediaType: .video, outputSettings: settings)
            input.expectsMediaDataInRealTime = true
            if writer.canAdd(input) {
                writer.add(input)
                writer.startWriting()
                self.assetWriter = writer
                self.writerInput = input
                self.recordingStartPTS = nil
                self.isWriting = true
                DispatchQueue.main.async {
                    self.recordedVideoURL = url
                }
            }
        }
    }

    func finishRecording() {
        guard isWriting, let writer = assetWriter, let input = writerInput else { return }
        isWriting = false
        input.markAsFinished()
        writer.finishWriting { [weak self] in
            self?.assetWriter = nil
            self?.writerInput = nil
            self?.recordingStartPTS = nil
        }
    }

    private func configureAndStart() {
        sessionQueue.async { [weak self] in
            guard let self else { return }
            self.session.beginConfiguration()
            self.session.sessionPreset = .hd1920x1080

            guard let camera = AVCaptureDevice.default(.builtInWideAngleCamera, for: .video, position: .back),
                  let input = try? AVCaptureDeviceInput(device: camera),
                  self.session.canAddInput(input) else {
                self.session.commitConfiguration()
                return
            }
            self.session.addInput(input)

            // Prefer 60fps on Apple Silicon / A13+ devices for crisp fast-ball tracking.
            if let format60 = camera.formats.first(where: { format in
                let dims = CMVideoFormatDescriptionGetDimensions(format.formatDescription)
                let supports60 = format.videoSupportedFrameRateRanges.contains { $0.maxFrameRate >= 60 }
                return dims.width == 1920 && dims.height == 1080 && supports60
            }) {
                try? camera.lockForConfiguration()
                camera.activeFormat = format60
                camera.activeVideoMinFrameDuration = CMTime(value: 1, timescale: 60)
                camera.activeVideoMaxFrameDuration = CMTime(value: 1, timescale: 60)
                camera.unlockForConfiguration()
            }

            let output = AVCaptureVideoDataOutput()
            output.alwaysDiscardsLateVideoFrames = true
            output.videoSettings = [
                kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA
            ]
            output.setSampleBufferDelegate(self, queue: self.videoQueue)
            if self.session.canAddOutput(output) {
                self.session.addOutput(output)
            }

            if let connection = output.connection(with: .video),
               connection.isVideoRotationAngleSupported(0) {
                connection.videoRotationAngle = 0
            }

            self.session.commitConfiguration()
            self.session.startRunning()

            DispatchQueue.main.async {
                self.isRunning = true
            }
        }
    }
}

extension CameraCaptureManager: AVCaptureVideoDataOutputSampleBufferDelegate {
    func captureOutput(
        _ output: AVCaptureOutput,
        didOutput sampleBuffer: CMSampleBuffer,
        from connection: AVCaptureConnection
    ) {
        guard let pixelBuffer = CMSampleBufferGetImageBuffer(sampleBuffer) else { return }
        let pts = CMSampleBufferGetPresentationTimeStamp(sampleBuffer)
        let timestamp = CMTimeGetSeconds(pts)

        if isWriting, let writer = assetWriter, let input = writerInput {
            if recordingStartPTS == nil {
                writer.startSession(atSourceTime: pts)
                recordingStartPTS = pts
            }
            if input.isReadyForMoreMediaData {
                input.append(sampleBuffer)
            }
        }

        onVideoFrame?(pixelBuffer, timestamp)
    }
}
